// Small server for Game Checker 3000. The browser never receives the AI key.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { checkGame } = require('./check-game');

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.resolve(__dirname, '..');

function json(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
  });
  response.end(JSON.stringify(value));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 12_000_000) {
        reject(new Error('The upload is too large.'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('The request was not valid JSON.')); }
    });
    request.on('error', reject);
  });
}

function serveFile(response, pathname) {
  const publicFiles = new Set(['/','/index.html','/styles.css','/app.js','/storage.js']);
  if (!publicFiles.has(pathname)) return json(response, 404, { error: { message: 'Page not found.' } });
  const requested = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.resolve(ROOT, `.${requested}`);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) return json(response, 404, { error: { message: 'Page not found.' } });
  fs.readFile(filePath, (error, data) => {
    if (error) return json(response, 404, { error: { message: 'Page not found.' } });
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.md': 'text/plain' };
    response.writeHead(200, { 'Content-Type': `${types[path.extname(filePath)] || 'application/octet-stream'}; charset=utf-8` });
    response.end(data);
  });
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') return json(response, 204, {});
  if (request.method === 'POST' && request.url === '/api/check') {
    try {
      const input = await readBody(request);
      const answer = await checkGame(input);
      return json(response, 200, { answer });
    } catch (error) {
      if (error?.fix) console.error('[Game Checker] Fix:', error.fix);
      return json(response, 500, { error: { message: error.message || 'Please check the internet and try again.' } });
    }
  }
  if (request.method === 'GET') return serveFile(response, new URL(request.url, 'http://localhost').pathname);
  return json(response, 405, { error: { message: 'Method not allowed.' } });
});

server.listen(PORT, () => console.log(`Game Checker 3000 running at http://localhost:${PORT}`));
