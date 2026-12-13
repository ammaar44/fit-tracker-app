/**
 * Free AI gateway for Fit Tracker (Vercel serverless function + Google Gemini free tier).
 *
 * The browser calls POST /api/ai with the user's Firebase login token. This function checks the
 * token, builds the prompt, calls Gemini with a key that only exists on the server
 * (Vercel env var GEMINI_API_KEY), and returns the answer.
 *
 * Tasks: chat | food | exercise | plan | timetable | doubt | focus | health | habits | form | workoutday | daynote
 */

// Model lists are tried in order; if Google says a name isn't available (404) the next one is used.
// You can force a model first with the optional Vercel env vars GEMINI_MODEL_SMART / GEMINI_MODEL_FAST.
const SMART_DEFAULTS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]; // food, plans, timetable, tutoring, coach
const FAST_DEFAULTS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"]; // focus snapshots
const modelList = (envName, defaults) => [process.env[envName], ...defaults].filter((m, i, a) => m && a.indexOf(m) === i);
const smartModels = () => modelList("GEMINI_MODEL_SMART", SMART_DEFAULTS);
const fastModels = () => modelList("GEMINI_MODEL_FAST", FAST_DEFAULTS);

const MAX_IMAGE_B64 = 1_500_000;
const MAX_TEXT = 4000;
// Best-effort per-user throttle (resets when the serverless instance restarts). Gemini's own free-tier
// limits are the real cap, and the free tier can't generate a bill.
const THROTTLE = { focus: { perMin: 8 }, form: { perMin: 14 }, other: { perMin: 12 } };

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const COMMON = `You are the AI inside "Fit Tracker", a personal app for fitness, food, habits and studying.
Be practical, specific and short. Default context: India (IST). Indian/South Indian foods are common.
Write plain text only: no markdown symbols (no #, *, **). Use short lines and simple hyphens for lists.
If the user is under 18, never suggest dieting, calorie restriction, fat-burners or supplements; focus on balanced eating, sleep, safe training and healthy habits.
You are not a doctor. For pain, injury, dizziness or medical worries, tell them to see a doctor or trainer.`;

const JSON_ONLY = `Respond with ONLY valid JSON. No markdown fences, no commentary.`;

const PROMPTS = {
  chat: () =>
    `${COMMON}
You are the user's personal coach. You are given today's data from their tracker as JSON. Use it (calories, water, workout, habits, goals, mood, tasks) to give specific, actionable answers. Keep replies under 120 words unless asked for more. If you need one missing detail, ask one short question.`,

  food: () =>
    `${COMMON}
Identify the food in the photo (or, if only a text "query" is given, the dish or drink named in it, any cuisine in the world) and estimate nutrition for one normal serving (or the portion visible in a photo).
${JSON_ONLY}
Schema: {"is_food": boolean, "items": [{"name": string, "portion": string, "calories": integer, "protein_g": integer, "carbs_g": integer, "fat_g": integer}], "confidence": number between 0 and 1, "question": string or null, "options": array of 2-4 short strings or null}
Rules: list each distinct dish separately (e.g. idli, sambar, chutney). If confidence is below 0.65 or similar dishes are possible (e.g. sambar vs rasam, dosa vs uttapam), set "question" to one short question and give "options". If "hint" is provided, trust it over your own guess. If there is no food, set is_food=false and items=[].`,

  health: () =>
    `${COMMON}
You read a screenshot or photo of a smartwatch / fitness band / health app screen and extract today's numbers.
${JSON_ONLY}
Schema: {"is_health_screen": boolean, "steps": integer or null, "heart_rate": integer or null, "sleep_hours": number or null, "calories_burned": integer or null, "distance_km": number or null, "active_minutes": integer or null}
Rules: only fill values clearly visible; use null for anything not shown. Heart rate is beats per minute. Convert sleep to decimal hours. If it is not a health screen, set is_health_screen=false and all values null.`,

  habits: () =>
    `${COMMON}
Build a daily habit schedule with a clock time for each habit.
${JSON_ONLY}
Schema: {"summary": string (max 20 words), "habits": [{"name": string (max 50 chars), "time": "HH:MM", "category": "Health"|"Fitness"|"Mind"|"Study"|"Sleep"|"Work"|"Social"}]}
How to think (do this silently, then output JSON):
1. Find the person's real goal ("mainGoal", "focus areas") and their biggest obstacles ("struggle", "quit"). Every habit must clearly serve one of them. No generic filler.
2. Respect their life: never place a habit inside "busyHours" or "tuitionOrOnlineClasses" unless it takes under 5 minutes (a quick habit like water or stretching is fine); use the free windows and their "best times of day". Total minutes of all habits must fit "Time available per day". "Effort level": Easy start = 2 to 10 min habits, Balanced = 10 to 25, Challenging = 20 to 45 but realistic.
3. Make each habit a precise action with an amount or duration and a trigger moment (e.g. "After waking: drink 500 ml water", "Study 25 min, phone in another room", "10 min walk after lunch", "Plan tomorrow's top 3 tasks", "Screens off 30 min before bed"). Name max 50 characters, start with a verb.
4. Spread them across the whole day between wakeTime and sleepTime, at least 45 minutes apart (at least 20 minutes apart when there are more than 10 habits; some tiny habits may share a time slot), in time order. Include one calm wind-down habit 30 to 60 minutes before sleepTime, and at most one nutrition habit and one water habit (two of each when there are more than 10 habits).
5. Use the exact count asked in answers "Number of habits" (if "no preference", choose 5 to 7; up to 20 is allowed, and with many habits make most of them tiny and quick so the day stays realistic). Do not repeat or rephrase anything in "existingHabits". If "quit" is given, add a replacement habit that beats the bad habit.
6. Use age, body details and the workout in the app: do not add a workout habit on top of "todaysWorkout"; add mobility, walking or recovery instead. Under 18: no dieting, enough sleep.
7. "summary" is one friendly sentence (max 22 words) saying how this plan will make their day better, using their goal.`,

  form: () =>
    `${COMMON}
You are a live workout form coach watching one still frame from the person's camera during exercise. Judge posture and technique only from what is visible.
${JSON_ONLY}
Schema: {"state": "good"|"fix"|"rest"|"away"|"phone"|"unclear", "exercise": string (what they seem to be doing, or ""), "feedback": string (max 18 words, spoken aloud, imperative, friendly), "issue": string or null (short name of the form problem, e.g. "knees caving in", "back rounded"), "safety": boolean}
Rules: "good" = form looks fine, praise briefly. "fix" = a clear technique problem; give ONE specific correction. "rest" = standing or resting between sets. "away" = nobody visible. "phone" = looking at or holding a phone. "unclear" = body not fully visible or too dark; tell them how to move the camera (e.g. "Step back so I can see your whole body"). Set safety=true only for a risk of injury. Never diagnose medical conditions. If "exercise" is given in the input, assume that is the exercise. Do not invent problems when form looks fine.`,

  workoutday: () =>
    `${COMMON}
Create the exercise list for ONE workout day, ready to add to the person's plan.
${JSON_ONLY}
Schema: {"exercises": [{"name": string (max 40 chars), "sets": integer 1-8, "reps": integer 1-100}]}
Rules: 5 to 8 exercises that match the requested focus, equipment, level and time. Start with the biggest compound movement, finish with core or stretching. Use common exercise names. For timed holds (plank etc.) put the seconds in reps and write "(sec)" in the name. Do not repeat exercises already listed in "existing". Keep it safe: for under-18s use bodyweight or light loads and no max-effort lifts.`,

  daynote: () =>
    `${COMMON}
Write the person's own short diary note for today from the data in the input.
${JSON_ONLY}
Schema: {"title": string (max 50 chars), "content": string}
Rules: plain text in first person ("I"), 4 to 8 short lines. Mention what was done today (workout, meals and calories, water, habits, goals, focus, mood) using only the numbers given, never invent any. Name one or two wins and give one gentle idea for tomorrow. If something was not done, say it kindly without guilt. No medical advice.`,

  exercise: () =>
    `${COMMON}
Identify the gym machine, equipment or exercise shown in the photo.
${JSON_ONLY}
Schema: {"name": string, "type": "machine"|"free weight"|"bodyweight"|"cardio"|"unknown", "muscles": [string], "sets": integer, "reps": integer, "tips": [up to 3 short form tips], "confidence": number 0-1, "question": string or null, "options": array of 2-4 strings or null}
Rules: "name" must be a common exercise name (e.g. "Lat Pulldown"). Suggest beginner-safe sets/reps. If unsure what it is, set "question" with "options". If "hint" is given, trust it.`,

  plan: () =>
    `${COMMON}
Create a weekly workout plan.
${JSON_ONLY}
Schema: {"summary": string (max 25 words), "plan": {"Mon": {"name": string, "exercises": [{"name": string, "sets": integer, "reps": integer}]}, "Tue": ..., "Wed": ..., "Thu": ..., "Fri": ..., "Sat": ..., "Sun": ...}}
Rules: include all 7 keys. Train exactly the requested number of days, spread sensibly with rest days between hard sessions. Rest day = {"name":"Rest","exercises":[]}. Day names like "Push", "Pull", "Legs", "Upper", "Full Body", "Skills", "Conditioning". Fit the session length (about 1 exercise per 8-10 minutes, 3-8 exercises). Use ONLY the equipment listed. Use common exercise names; for timed holds or intervals put the seconds (max 60) in reps and write "(sec)" in the name. Reps are integers 1-60.
Styles: build the week in the requested "styles". Calisthenics = bodyweight skills and progressions (push-ups, pull-ups, dips, squats variations, core, holds). Hybrid = strength plus conditioning/running in the same week. Gym/bodybuilding = split-based muscle building with machines and free weights. Powerlifting = squat, bench, deadlift focus. CrossFit/functional/HIIT = mixed circuits. Yoga/mobility/pilates = flexibility and control. Running/endurance, boxing/martial arts, kettlebell, resistance bands, dance and sports training follow their own usual exercises. If several styles or "Mix it up" are given, blend them sensibly across the days.
Safety: "avoid" lists body parts or injuries; never program exercises that load them, use safer alternatives, and keep everything beginner-safe for under-18s. Match the level. Respect "notes". This is fitness guidance, not medical advice.
If an image is attached it may show the person's own body (starting condition) and/or their gym, equipment or space. Use it quietly to choose sensible exercise selection, volume, intensity and progression (for example build, posture or mobility limits you can plainly see) and to use the equipment visible. Never judge, rate or shame the body, never give weight, body-fat or medical numbers, never diagnose, and do not describe the person's appearance in the output. If the photo is unclear or irrelevant, ignore it.`,

  timetable: () =>
    `${COMMON}
Create a realistic weekly timetable for a student/learner.
${JSON_ONLY}
Schema: {"summary": string (max 25 words), "week": {"Mon": [{"start": "HH:MM", "end": "HH:MM", "title": string, "kind": "study"|"class"|"workout"|"meal"|"rest"|"sleep"|"free"}], "Tue": ..., ..., "Sun": ...}}
Rules: 24-hour times. Blocks sorted, no overlaps, covering wake time to bedtime. Respect school/college hours (kind "class") on the given days only. Include meals, short breaks (study blocks of 25-50 min then a break), a wind-down before sleep, and sleep of at least 8 hours for under-18s (7 otherwise). Place workouts ONLY on the "workoutDays" given, at the preferred time, about 60 minutes. Spread subjects fairly, giving harder or exam-near subjects more time and putting hard subjects when the person is freshest. Include a light weekly revision block. Block titles must be specific (e.g. "Maths: Quadratic equations practice"). Follow the tickable "answers" (study style, best focus times, weekend plan, things to include, priority, break length, travel time; "no preference" means you decide) and "anythingElse".`,

  doubt: () =>
    `${COMMON}
You are a patient, friendly tutor. Explain step by step in simple language. Keep it short (under 180 words). If an image of a question is attached, read it first. If the question is unclear, ask one clarifying question instead of guessing. End with one quick question to check understanding. If "subject" is given, assume that subject context.`,

  focus: () =>
    `You are a focus-checking assistant for a study app. You see one low-resolution webcam snapshot of a person who is supposed to be studying. Do not identify who they are.
${JSON_ONLY}
Schema: {"state": "focused"|"phone"|"away"|"sleepy"|"other"|"unsure", "confidence": number 0-1, "reason": string (max 10 words), "question": string or null, "options": array of 2-3 short strings or null}
Meaning: focused = looking at a book, notes, laptop screen or writing. phone = clearly holding or looking down at / using a phone. away = nobody in view. sleepy = eyes closed, head down or resting. other = talking, eating, looking elsewhere, playing, with something else clearly taking attention.
Rules: Be fair. Brief glances are fine. Use "phone" only if the phone is clearly in use. If a phone is visible but you cannot tell if it is used for study, or the image is dark/blurred, or you are below 0.6 confidence, use state "unsure" and ask ONE short, friendly question with options; the FIRST option must start with "Yes" (everything is fine) and the SECOND must start with "No" (they got distracted). If a "note" from the user is provided, trust it. If "phone_ok" is true, the user said using the phone is fine right now, so do not report "phone".`,
};

export function extractJSON(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/```json|```/g, "").trim();
  try { return JSON.parse(cleaned); } catch (e) { /* look for an object inside */ }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (e) { return null; }
}

const cap = (s, n = MAX_TEXT) => (typeof s === "string" ? s.slice(0, n) : "");

function checkImage(b64) {
  if (typeof b64 !== "string" || b64.length < 100) throw new HttpError(400, "Missing image.");
  if (b64.length > MAX_IMAGE_B64) throw new HttpError(400, "Image too large.");
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) throw new HttpError(400, "Bad image data.");
}

const imagePart = (b64) => ({ inline_data: { mime_type: "image/jpeg", data: b64 } });

/** Client payload -> { models, maxOut, system, contents, json, bucket } */
export function buildRequest(data) {
  const task = data && data.task;
  if (typeof task !== "string" || !Object.prototype.hasOwnProperty.call(PROMPTS, task)) throw new HttpError(400, "Unknown task.");
  const system = PROMPTS[task]();
  const ctxJson = (obj) => cap(JSON.stringify(obj || {}), 6000);

  switch (task) {
    case "chat":
    case "doubt": {
      const msgs = Array.isArray(data.messages) ? data.messages.slice(-10) : [];
      if (msgs.length === 0) throw new HttpError(400, "No message.");
      const contents = msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: cap(String(m.content || ""), 2000) }] }));
      while (contents.length && contents[0].role !== "user") contents.shift();
      if (contents.length === 0 || contents[contents.length - 1].role !== "user") throw new HttpError(400, "Last message must be from the user.");
      const last = contents[contents.length - 1];
      const prefix = task === "chat" ? `Tracker data (JSON): ${ctxJson(data.context)}\n\n` : data.subject ? `Subject: ${cap(data.subject, 100)}\n\n` : "";
      last.parts[0].text = prefix + last.parts[0].text;
      if (task === "doubt" && data.image) { checkImage(data.image); last.parts.unshift(imagePart(data.image)); }
      return { models: fastModels(), think: "minimal", maxOut: task === "chat" ? 1500 : 2000, system, contents, json: false, bucket: "other" };
    }
    case "workoutday": {
      const input = ctxJson({ day: cap(data.day, 12), focus: cap(data.focus, 80), equipment: cap(data.equipment, 40), level: cap(data.level, 20), minutes: Number(data.minutes) || 45, age: data.age, existing: Array.isArray(data.existing) ? data.existing.slice(0, 20).map((x) => cap(x, 40)) : [] });
      return { models: fastModels(), think: "low", maxOut: 1500, system, contents: [{ role: "user", parts: [{ text: `Input (JSON): ${input}` }] }], json: true, bucket: "other" };
    }
    case "daynote": {
      const input = ctxJson(data.snapshot || {});
      return { models: fastModels(), think: "low", maxOut: 900, system, contents: [{ role: "user", parts: [{ text: `Today's data (JSON): ${input}` }] }], json: true, bucket: "other" };
    }
    case "habits": {
      const input = ctxJson({
        wakeTime: data.wakeTime, sleepTime: data.sleepTime, age: data.age, body: data.body, role: cap(data.role, 40), mainGoal: cap(data.mainGoal, 200),
        busyHours: data.busyFrom && data.busyTo ? `${cap(data.busyFrom, 5)}-${cap(data.busyTo, 5)}` : null, tuitionOrOnlineClasses: data.tuitionFrom && data.tuitionTo ? `${cap(data.tuitionFrom, 5)}-${cap(data.tuitionTo, 5)}` : null, mode: cap(data.mode, 40), quit: cap(data.quit, 200),
        answers: data.answers, anythingElse: cap(data.anythingElse, 300), existingHabits: data.existing, goalsInApp: data.goals, todaysWorkout: cap(data.workout, 80),
      });
      return { models: smartModels(), think: "low", maxOut: 3000, system, contents: [{ role: "user", parts: [{ text: `Person's details (JSON): ${input}` }] }], json: true, bucket: "other" };
    }
    case "form": {
      checkImage(data.image);
      const bits = ["Look at this frame."];
      if (data.exercise) bits.push(`exercise: ${cap(data.exercise, 60)}`);
      if (data.lastFeedback) bits.push(`your previous feedback (do not repeat it word for word): ${cap(data.lastFeedback, 120)}`);
      return { models: fastModels(), think: "minimal", maxOut: 500, system, contents: [{ role: "user", parts: [imagePart(data.image), { text: bits.join("\n") }] }], json: true, bucket: "form" };
    }
    case "health": {
      checkImage(data.image);
      return { models: fastModels(), think: "minimal", maxOut: 600, system, contents: [{ role: "user", parts: [imagePart(data.image), { text: "Extract the health numbers." }] }], json: true, bucket: "other" };
    }
    case "food":
    case "exercise": {
      if (task === "food" && !data.image) {
        const q = cap(data.query, 120).trim();
        if (!q) throw new HttpError(400, "Type a dish name.");
        return { models: fastModels(), think: "minimal", maxOut: 1200, system, contents: [{ role: "user", parts: [{ text: `query: ${q}\nEstimate one normal serving.` }] }], json: true, bucket: "other" };
      }
      checkImage(data.image);
      const hint = cap(data.hint, 200);
      const text = hint ? `hint: ${hint}\nAnalyze the photo.` : "Analyze the photo.";
      return { models: fastModels(), think: "minimal", maxOut: 2000, system, contents: [{ role: "user", parts: [imagePart(data.image), { text }] }], json: true, bucket: "other" };
    }
    case "plan": {
      const input = cap(JSON.stringify(data.input || {}), 3500);
      const parts = [];
      if (data.image) { checkImage(data.image); parts.push(imagePart(data.image)); }
      parts.push({ text: `Input (JSON): ${input}` });
      return { models: smartModels(), think: "low", maxOut: 8000, system, contents: [{ role: "user", parts }], json: true, bucket: "other" };
    }
    case "timetable": {
      const input = cap(JSON.stringify(data.input || {}), 3000);
      return { models: smartModels(), think: "low", maxOut: task === "plan" ? 8000 : 12000, system, contents: [{ role: "user", parts: [{ text: `Input (JSON): ${input}` }] }], json: true, bucket: "other" };
    }
    case "focus": {
      checkImage(data.image);
      const bits = [];
      if (data.topic) bits.push(`studying: ${cap(data.topic, 100)}`);
      if (data.note) bits.push(`note: ${cap(data.note, 200)}`);
      bits.push(`phone_ok: ${data.phoneOk ? "true" : "false"}`);
      return { models: fastModels(), think: "minimal", maxOut: 1000, system, contents: [{ role: "user", parts: [imagePart(data.image), { text: bits.join("\n") }] }], json: true, bucket: "focus" };
    }
    default:
      throw new HttpError(400, "Unknown task.");
  }
}

export function sanitizeForm(d) {
  const states = ["good", "fix", "rest", "away", "phone", "unclear"];
  return {
    state: states.includes(d && d.state) ? d.state : "unclear",
    exercise: cap(d && d.exercise, 60),
    feedback: cap(d && d.feedback, 160),
    issue: typeof (d && d.issue) === "string" ? d.issue.slice(0, 60) : null,
    safety: !!(d && d.safety),
  };
}

export function sanitizeFocus(d) {
  const states = ["focused", "phone", "away", "sleepy", "other", "unsure"];
  const state = states.includes(d && d.state) ? d.state : "unsure";
  const confidence = Math.max(0, Math.min(1, Number(d && d.confidence) || 0));
  const options = Array.isArray(d && d.options) ? d.options.filter((o) => typeof o === "string").slice(0, 3).map((o) => o.slice(0, 60)) : null;
  return {
    state, confidence, reason: cap(d && d.reason, 80),
    question: typeof (d && d.question) === "string" ? d.question.slice(0, 160) : null,
    options: options && options.length ? options : null,
  };
}

// Overridable in tests.
export const deps = {
  fetch: (...args) => fetch(...args),
  env: () => process.env,
};

/** Confirms the Firebase login token is real and returns the user's uid. */
async function verifyUser(idToken) {
  const key = deps.env().FIREBASE_API_KEY || deps.env().VITE_FIREBASE_API_KEY;
  if (!key) throw new HttpError(500, "Server is missing the Firebase API key setting.");
  if (!idToken) throw new HttpError(401, "Please sign in.");
  const r = await deps.fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }),
  });
  if (!r.ok) throw new HttpError(401, "Please sign in again.");
  const j = await r.json();
  const uid = j && j.users && j.users[0] && j.users[0].localId;
  if (!uid) throw new HttpError(401, "Please sign in again.");
  return uid;
}

const hits = new Map(); // `${uid}:${bucket}` -> [timestamps]
function throttle(uid, bucket) {
  const now = Date.now();
  const k = `${uid}:${bucket}`;
  const arr = (hits.get(k) || []).filter((t) => now - t < 60000);
  if (arr.length >= THROTTLE[bucket].perMin) throw new HttpError(429, "Slow down a little and try again in a minute.");
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) hits.clear();
}

function googleMessage(body) {
  try { const m = JSON.parse(body)?.error?.message; if (m) return String(m).replace(/\s+/g, " ").slice(0, 220); } catch (e) { /* not json */ }
  return String(body || "").replace(/\s+/g, " ").slice(0, 160);
}

async function runGemini(spec) {
  const apiKey = deps.env().GEMINI_API_KEY;
  if (!apiKey) throw new HttpError(500, "AI isn't set up yet. The server key is missing.");

  let last = null; // { model, status, msg } of the most recent failure
  for (const model of spec.models) {
    const generationConfig = { maxOutputTokens: spec.maxOut };
    if (spec.json) generationConfig.responseMimeType = "application/json";
    // Turn off "thinking" on 2.5 models so the whole token budget goes to the answer (faster too).
    if (/^gemini-2\.5/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
    // Gemini 3 models "think" a lot by default, which is slow. Ask for minimal thinking.
    let useThink = /^gemini-3/.test(model) && spec.think;
    if (useThink) generationConfig.thinkingConfig = { thinkingLevel: spec.think };

    let res; let preread = null;
    for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await deps.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: spec.system }] }, contents: spec.contents, generationConfig }),
      });
    } catch (err) {
      console.error("Gemini request failed:", model, err);
      last = { model, status: 0, msg: "network error" };
      break;
    }
    // If this model rejects the thinking option, retry the same model once without it.
    if (res.status === 400 && useThink && attempt === 0) {
      preread = await res.text().catch(() => "");
      if (/think/i.test(preread)) { delete generationConfig.thinkingConfig; useThink = false; preread = null; continue; }
    }
    break;
    }
    if (!res) continue;
    if (res.ok) {
      const out = await res.json();
      const parts = (out.candidates && out.candidates[0] && out.candidates[0].content && out.candidates[0].content.parts) || [];
      const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("\n").trim();
      if (text) return text;
      const why = (out.candidates && out.candidates[0] && out.candidates[0].finishReason) || (out.promptFeedback && out.promptFeedback.blockReason) || "empty answer";
      console.error("Gemini empty answer", model, why);
      last = { model, status: 200, msg: `no text (${why})` };
      continue;
    }
    const body = preread != null ? preread : await res.text().catch(() => "");
    const msg = googleMessage(body);
    console.error("Gemini error", model, res.status, body.slice(0, 500));
    last = { model, status: res.status, msg };
    // A bad key will fail on every model, so stop right away.
    if (res.status === 401 || res.status === 403 || (res.status === 400 && /API key/i.test(body))) {
      throw new HttpError(500, "The AI key is invalid or not allowed. Check the server key.");
    }
    // Anything else (model missing, overloaded, per-model limit, bad option): try the next model name.
  }

  if (last && last.status === 429) throw new HttpError(429, "The free AI limit was reached for now. Try again in a bit (daily limits reset around 12:30 PM IST).");
  if (last && last.status === 404) throw new HttpError(500, "No AI model is available right now. Try again later.");
  throw new HttpError(502, last ? `AI service error (${last.model}, ${last.status || "no reply"}): ${last.msg}` : "AI service error.");
}

export async function process_(body, authHeader) {
  const token = /^Bearer (.+)$/i.exec(authHeader || "")?.[1];
  const uid = await verifyUser(token);
  const spec = buildRequest(body);
  throttle(uid, spec.bucket);
  const text = await runGemini(spec);
  if (!spec.json) {
    if (!text) throw new HttpError(502, "The AI returned an empty answer. Please try again.");
    return { text };
  }
  const data = extractJSON(text);
  if (!data) throw new HttpError(502, "Couldn't read the AI's answer. Please try again.");
  return { data: body.task === "focus" ? sanitizeFocus(data) : body.task === "form" ? sanitizeForm(data) : data };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "Use POST." }); return; }
  try {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { throw new HttpError(400, "Bad request."); } }
    const out = await process_(body || {}, req.headers.authorization);
    res.status(200).json(out);
  } catch (e) {
    if (e instanceof HttpError) { res.status(e.status).json({ error: e.message }); return; }
    console.error("Unexpected error", e);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}

export const config = { maxDuration: 60 };
