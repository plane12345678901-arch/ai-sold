// Vercel serverless function. API keys stay on the server.
const { checkGame } = require('../server/check-game');

module.exports = async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: { message: 'Method not allowed.' } });
  }

  try {
    const answer = await checkGame(request.body || {});
    return response.status(200).json({ answer });
  } catch (error) {
    if (error?.fix) console.error('[Game Checker] Fix:', error.fix);
    return response.status(500).json({ error: { message: error.message || 'Please check the internet and try again.' } });
  }
};
