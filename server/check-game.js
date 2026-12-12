// Shared server-side AI request used by both local Node and Vercel.
const fs = require('node:fs');
const path = require('node:path');
const { withOpenAIKey } = require('./minddo-key');

const ROOT = path.resolve(__dirname, '..');
const MODEL = 'gpt-5.6-luna';
const brief = fs.readFileSync(path.join(ROOT, 'BRIEF.md'), 'utf8');
const instructionsStart = brief.indexOf('## My AI’s instructions');
const systemInstructions = instructionsStart === -1 ? brief : brief.slice(instructionsStart);

function makeUserMessage(input) {
  const visual = input.visualScore === null ? 'No comparison screenshot was supplied.' : `The local visual clue score is ${input.visualScore}%.`;
  const names = input.titleScore === null ? 'No two game names were supplied.' : `The local game-name clue score is ${input.titleScore}%.`;
  const concepts = input.conceptScore === null ? 'No two concept descriptions were supplied.' : `The local concept clue score is ${input.conceptScore}%.`;
  const originalPlan = input.originalUnknown ? 'The user does not know which game is original. Do not choose a winner. Give a short checklist: compare release dates, earliest public posts, official creator pages, and project evidence.' : 'The user supplied an original comparison game.';
  return `Give a short, simple explanation for a middle-school project. ${visual} ${names} ${concepts}
Suspected game name: ${input.suspectedName || 'not provided'}
Original game name: ${input.originalName || 'not provided'}
Suspected game concept: ${input.suspectedConcept || 'not provided'}
Original game concept: ${input.originalConcept || 'not provided'}
${originalPlan}
Explain what the clues can and cannot show. Never call it proof, never accuse a creator, and suggest one safe next step.`;
}

function isImageDataUrl(value) {
  return typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(value);
}

async function checkGame(input) {
  const content = [{ type: 'input_text', text: makeUserMessage(input) }];
  if (isImageDataUrl(input.suspectedImage)) content.push({ type: 'input_image', image_url: input.suspectedImage });
  if (isImageDataUrl(input.originalImage)) content.push({ type: 'input_image', image_url: input.originalImage });

  return withOpenAIKey(async (apiKey) => {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, instructions: systemInstructions, input: [{ role: 'user', content }] })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiError = body?.error || {};
      const error = new Error(apiError.message || 'The AI could not answer.');
      error.status = response.status;
      error.fix = apiError.fix || 'Check the OpenAI model, internet connection, and server configuration.';
      throw error;
    }
    const answer = body.output_text || body.output?.flatMap((item) => item.content || []).map((item) => item.text).filter(Boolean).join('\n');
    if (!answer) throw Object.assign(new Error('The AI returned an empty answer.'), { fix: 'Try the check again with a clearer screenshot.' });
    return answer;
  });
}

module.exports = { checkGame };
