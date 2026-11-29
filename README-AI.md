# AI features: free setup (no billing)

Runs on **Vercel's free plan** (a serverless function in `api/ai.js`) and **Google's free Gemini AI tier**.
No Firebase Functions, no credit card, no Anthropic key.

## What was added
- **AI tab**: coach chat, AI workout plan, AI timetable, study doubt solver (type or photo).
- **Fuel tab**: "Scan meal with AI camera".
- **Train tab**: "Scan equipment / exercise with AI camera".
- **Focus tab**: "Smart focus (AI camera)" detects phone use, looking away, sleepiness, or leaving the app, and asks questions.

## Files (copy into your project, same folders)
- NEW: `api/ai.js`, `src/AiFeatures.jsx`, `src/ui.jsx`, `README-AI.md`
- REPLACED: `src/App.jsx`, `src/lib/ai.js`
Do not use the older `functions/ai.js` or the changed `functions/index.js` if you got them earlier. Your `functions/` folder stays exactly as it was.

## Make it live
1. Get a free Gemini key: https://aistudio.google.com/apikey (sign in with Google, click "Create API key").
2. Vercel dashboard > your project > Settings > Environment Variables > add:
   - Name `GEMINI_API_KEY`, Value = your key, all environments. Save.
3. Copy the files in, then `git add . && git commit -m "Add AI" && git push`. Vercel redeploys.
   (If you added the variable after a deploy, also click Deployments > the latest one > Redeploy.)
4. Open the site, sign in, and test the AI tab.

## Notes
- Free-tier limits are set by Google (per minute and per day). If you hit them the app says so and works again later.
- Google's free tier may use prompts and photos to improve its products. Don't scan things you want kept private.
- Models can be changed with optional env vars `GEMINI_MODEL_SMART` and `GEMINI_MODEL_FAST` (defaults: `gemini-2.5-flash`, `gemini-2.5-flash-lite`).
- `npm run dev` has no `/api`, so AI only works on the deployed site (or with `vercel dev`).
- Camera needs HTTPS (Vercel is fine) and camera permission. Smart focus works while the app is open on screen.
