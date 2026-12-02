// Free background reminders. A free web cron (cron-job.org) opens this URL every 5 minutes;
// this function then sends push notifications (FCM) to each user's saved devices, even when
// the app is closed. Needs Vercel env vars: FIREBASE_SERVICE_ACCOUNT and CRON_SECRET.
import admin from "firebase-admin";

const TZ = "Asia/Kolkata";
const WINDOW_MIN = 10; // a reminder still fires if the cron call is up to 10 minutes late
const MEAL_DEADLINES = { Breakfast: 10, Lunch: 15, Dinner: 22 };
const GETDAY_TO_KEY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

let app;
function init() {
  if (app) return app;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is missing");
  const cred = JSON.parse(raw);
  if (cred.private_key) cred.private_key = cred.private_key.replace(/\\n/g, "\n");
  app = admin.apps.length ? admin.app() : admin.initializeApp({ credential: admin.credential.cert(cred) });
  return app;
}

const sanitizeKey = (k) => k.replace(/\//g, "_");
export const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
// true when a reminder set for `hhmm` should fire now (never early, up to WINDOW_MIN late)
export const isDue = (nowMin, hhmm) => { const t = toMin(hhmm); if (t == null) return false; const d = nowMin - t; return d >= 0 && d < WINDOW_MIN; };
export function nowParts(date = new Date()) {
  const f = (opts) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts }).format(date);
  const [h, m] = f({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).split(":").map(Number);
  const dateStr = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  return { hour: h, nowMin: h * 60 + m, dateStr };
}

async function run() {
  init();
  const db = admin.firestore();
  const read = async (uid, key, fb) => {
    const s = await db.collection("users").doc(uid).collection("data").doc(sanitizeKey(key)).get();
    if (!s.exists) return fb;
    const v = s.data().value; return v !== undefined ? JSON.parse(v) : fb;
  };
  const write = (uid, key, value) => db.collection("users").doc(uid).collection("data").doc(sanitizeKey(key)).set({ value: JSON.stringify(value), updatedAt: Date.now() });

  const { hour, nowMin, dateStr } = nowParts();
  let sent = 0, users = 0;
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    pageToken = page.pageToken;
    for (const user of page.users) {
      const uid = user.uid;
      const tokenSnap = await db.collection("users").doc(uid).collection("data").doc("push-tokens").get();
      const tokens = tokenSnap.exists ? tokenSnap.data().tokens || [] : [];
      if (!tokens.length) continue;
      users++;

      const push = async (title, body, tag) => {
        const res = await admin.messaging().sendEachForMulticast({
          tokens, notification: { title, body },
          webpush: { notification: { icon: "/icon-192.png", badge: "/icon-192.png", vibrate: [250, 120, 250, 120, 250], tag: tag || undefined, requireInteraction: false }, headers: { Urgency: "high" } },
          android: { priority: "high", notification: { defaultVibrateTimings: true } },
        });
        sent += res.successCount;
        const dead = tokens.filter((t, i) => !res.responses[i].success && /registration-token-not-registered|invalid-argument|invalid-registration/.test(res.responses[i].error?.code || ""));
        if (dead.length) await db.collection("users").doc(uid).collection("data").doc("push-tokens").set({ tokens: admin.firestore.FieldValue.arrayRemove(...dead) }, { merge: true });
      };

      const [meals, water, settings, habits, habitLog, workoutLog, plan, tasks, flags, wr] = await Promise.all([
        read(uid, `meals:${dateStr}`, []), read(uid, `water:${dateStr}`, { ml: 0 }), read(uid, "settings", {}),
        read(uid, "habits", []), read(uid, `habit-log:${dateStr}`, { completed: [] }), read(uid, `workout-log:${dateStr}`, { completed: [] }),
        read(uid, "workout-plan", {}), read(uid, "tasks", []), read(uid, `reminders-sent:${dateStr}`, {}), read(uid, "water-reminder", {}),
      ]);
      const next = { ...flags }; let changed = false;
      const once = async (key, fn) => { if (next[key]) return; next[key] = true; changed = true; await fn(); };

      for (const t of tasks) if (t.remindAt && !t.done && isDue(nowMin, t.remindAt)) await once(`task_${t.id}_${t.remindAt}`, () => push("Task reminder", t.text, `task-${t.id}`));
      for (const h of habits) if (h.remindAt && !(habitLog.completed || []).includes(h.id) && isDue(nowMin, h.remindAt)) await once(`habit_${h.id}_${h.remindAt}`, () => push("Habit reminder", `Time for: ${h.name}`, `habit-${h.id}`));

      for (const [type, dl] of Object.entries(MEAL_DEADLINES)) {
        if (!meals.some((m) => m.type === type) && hour >= dl && hour < dl + 3) await once(`meal_${type}`, () => push("Meal not logged", `You haven't logged your ${type.toLowerCase()} yet today.`, `meal-${type}`));
      }

      const goal = settings.waterGoal || 3000;
      const every = Number(wr.everyMin) || 0;
      if (every >= 15) {
        const from = toMin(wr.from || "07:00"), to = toMin(wr.to || "22:00");
        if (nowMin >= from && nowMin <= to && (water.ml || 0) < goal) {
          const slot = Math.floor((nowMin - from) / every);
          const slotStart = from + slot * every;
          if (nowMin - slotStart < WINDOW_MIN) await once(`waterint_${slot}`, () => push("Time to drink water 💧", `${water.ml || 0}/${goal} ml so far. Have a glass now.`, "water"));
        }
      } else {
        const expected = Math.min(1, Math.max(0, (hour - 8) / 12)) * goal;
        if (hour >= 8 && hour <= 20 && hour % 2 === 0 && nowMin % 60 < WINDOW_MIN && (water.ml || 0) < expected) await once(`water_${hour}`, () => push("Water reminder", `You're behind on water today. ${water.ml || 0}/${goal} ml so far.`, "water"));
      }

      if (hour === 20 && nowMin % 60 < WINDOW_MIN) {
        await once("evening", async () => {
          const dayKey = GETDAY_TO_KEY[new Date(dateStr + "T00:00:00Z").getUTCDay()];
          const ex = (plan[dayKey] && plan[dayKey].exercises) || [];
          const done = (workoutLog.completed || []).filter((id) => ex.some((e) => e.id === id)).length;
          if (ex.length && done < ex.length) await push("Workout not done", `${done}/${ex.length} exercises completed today.`, "workout");
          if (habits.length && (habitLog.completed || []).length < habits.length) await push("Habits not done", `${(habitLog.completed || []).length}/${habits.length} habits completed today.`, "habits");
        });
      }
      if (changed) await write(uid, `reminders-sent:${dateStr}`, next);
    }
  } while (pageToken);
  return { ok: true, users, sent, at: `${dateStr} ${String(Math.floor(nowMin / 60)).padStart(2, "0")}:${String(nowMin % 60).padStart(2, "0")} IST` };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  const given = (req.headers.authorization || "").replace(/^Bearer /i, "") || (req.query && req.query.key) || "";
  if (!secret || given !== secret) { res.status(401).json({ error: "Unauthorized." }); return; }
  try { res.status(200).json(await run()); }
  catch (e) { console.error("cron failed", e); res.status(500).json({ error: String(e.message || e).slice(0, 200) }); }
}
export const config = { maxDuration: 60 };
