// Server-only MindDo key helper. Do not import this file from browser code.
// Requires Node.js 18+ for the built-in fetch API.
const fs = require('node:fs');
const path = require('node:path');

let cachedKey = null;
let cachedExpiresAt = 0;

function loadLocalEnv() {
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const name = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
    if (!process.env[name]) process.env[name] = value;
  }
}

loadLocalEnv();

class MindDoKeyError extends Error {
  constructor(message, fix) {
    super(message);
    this.name = 'MindDoKeyError';
    this.fix = fix;
  }
}

function safeError(error, fallbackMessage, fallbackFix) {
  const payload = error && typeof error === 'object' ? error : {};
  const message = typeof payload.message === 'string' ? payload.message : fallbackMessage;
  const fix = typeof payload.fix === 'string' ? payload.fix : fallbackFix;
  return new MindDoKeyError(message, fix);
}

function isExpired() {
  return !cachedKey || Date.now() >= cachedExpiresAt;
}

async function requestKey() {
  const baseUrl = process.env.KEYGEN_URL;
  const token = process.env.KEYGEN_TOKEN;
  if (!baseUrl || baseUrl === 'paste-here' || !token || token === 'paste-here') {
    throw new MindDoKeyError(
      'MindDo is not configured.',
      'Put your real KEYGEN_URL and KEYGEN_TOKEN values in .env.'
    );
  }

  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/lookup-key`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    throw new MindDoKeyError(
      'MindDo could not be reached.',
      'Check KEYGEN_URL, your network connection, and that the MindDo service is running.'
    );
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    // Keep the response body out of errors so secrets are never exposed.
  }

  if (!response.ok) {
    throw safeError(body?.error, 'MindDo could not provide an AI key.', 'Check your MindDo URL and token.');
  }

  const apiKey = body?.apiKey;
  const expiresAt = Date.parse(body?.expiresAt || '');
  if (typeof apiKey !== 'string' || !apiKey || !Number.isFinite(expiresAt)) {
    throw new MindDoKeyError(
      'MindDo returned an invalid key response.',
      'Make sure the response contains apiKey and a valid expiresAt timestamp.'
    );
  }

  cachedKey = apiKey;
  cachedExpiresAt = expiresAt;
  return cachedKey;
}

async function getKey() {
  if (!isExpired()) return cachedKey;
  try {
    return await requestKey();
  } catch (error) {
    // The fix is for server logs; the caller can show only error.message.
    if (error?.fix) console.error('[MindDo] Fix:', error.fix);
    throw error;
  }
}

function invalidateKey() {
  cachedKey = null;
  cachedExpiresAt = 0;
}

function isInvalidKeyError(error) {
  const status = error?.status ?? error?.statusCode;
  const message = String(error?.message || '').toLowerCase();
  return status === 401 || status === 403 || /invalid (api )?key|incorrect api key|unauthorized/.test(message);
}

// Runs an OpenAI request once, refreshes after an invalid-key response, then
// retries once only. The callback receives the server-only key and must not
// send it to browser code.
async function withOpenAIKey(requestWithKey) {
  try {
    return await requestWithKey(await getKey());
  } catch (error) {
    if (!isInvalidKeyError(error)) throw error;
    invalidateKey();
    return requestWithKey(await getKey());
  }
}

module.exports = { getKey, invalidateKey, withOpenAIKey, MindDoKeyError };
