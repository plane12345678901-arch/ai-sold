# Project notes

- The server-side AI key comes from `getKey()` in `server/minddo-key.js`.
- The helper caches the key until `expiresAt`, then requests a replacement from MindDo.
- Browser code must never import the helper or receive the MindDo token or AI key.
- OpenAI invalid-key errors refresh the key and retry once only; other errors are not retried in a loop.
- A server route should show `error.message` to the user and keep `error.fix` in server logs only.
- OpenAI model found with “luna” in its name: `gpt-5.6-luna`.
- Maybe Later: put in a game.
- Saves on this computer only for now.
- Run command: `/Users/clemboi/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node server/server.js`
- Vercel setup: deploy the project root; Vercel automatically serves the page and runs `api/check.js` as the server function.
- Vercel environment settings needed: `KEYGEN_URL` and `KEYGEN_TOKEN` only. Add them in Vercel Project Settings → Environment Variables; do not upload `.env`.
- The same `server/check-game.js` is shared by local Node and Vercel, and it reads the AI instructions from `BRIEF.md`.

## MVP status

- Checking: works by comparing screenshot layout, colors, edges, shapes, proportions, and optional names.
- Art and concept: works by comparing the screenshot’s visual clues and optional written game concepts separately.
- Unknown original: works with a safe checklist instead of guessing which creator is first.
- GitHub Pages: the workflow in `.github/workflows/pages.yml` publishes the browser page, but Pages cannot run the Node AI server. Use the Vercel deployment for live AI checks.
- Game: works with a screenshot upload, optional original screenshot, and recent browser-only checks.
- AI: connected through the server with `getKey()` and `gpt-5.6-luna`; it answers only when Check Game is pressed.
- Safe answers: works with uncertainty language, no automatic punishment, and friendly errors.

## Next

- Test on known human-made and AI-assisted examples and track mistakes.
- Add a real image/search evidence source only after checking privacy and permissions.
