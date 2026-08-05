/**
 * Scheduled Cloud Functions for Fit Tracker.
 *
 * Three jobs:
 *  1. sendParentDailyEmail   — every hour, emails a parent (if configured) that day's log once
 *                              it hits 9:00 PM IST, for each user who has set a parentEmail.
 *  2. sendWeeklyStatsEmail   — once a week (Sunday 6:00 PM IST), emails EVERY signed-in user
 *                              their own 7-day summary (separate from parental control).
 *  3. checkAndSendReminders — every 15 minutes, pushes a notification (even if the app/browser
 *                              is closed) if a meal deadline has passed and isn't logged, if
 *                              water is behind pace, or if workout/habits aren't done by evening.
 *
 * SETUP (see README.md for the full walkthrough):
 *  - Requires the Blaze (pay-as-you-go) plan — still free at this app's scale, but Cloud
 *    Functions + Cloud Scheduler need billing enabled on the Firebase project.
 *  - `firebase deploy --only functions` from the project root after `cd functions && npm install`.
 *  - Set GMAIL_USER / GMAIL_APP_PASSWORD in functions/.env (see .env.example in this folder).
 *  - All times below assume Asia/Kolkata (IST). If your users span other timezones, store a
 *    `timezone` field per user in their "settings" doc and swap the hardcoded TZ below for it.
 */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

admin.initializeApp();
const db = admin.firestore();
const TZ = "Asia/Kolkata";

const GETDAY_TO_KEY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MEAL_DEADLINES = { Breakfast: 10, Lunch: 15, Dinner: 22 }; // hour of day (24h), IST

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

function sanitizeKey(key) {
  return key.replace(/\//g, "_");
}

async function readKey(uid, key, fallback = null) {
  const snap = await db.collection("users").doc(uid).collection("data").doc(sanitizeKey(key)).get();
  if (!snap.exists) return fallback;
  const raw = snap.data().value;
  return raw !== undefined ? JSON.parse(raw) : fallback;
}

async function writeKey(uid, key, value) {
  await db.collection("users").doc(uid).collection("data").doc(sanitizeKey(key))
    .set({ value: JSON.stringify(value), updatedAt: Date.now() });
}

function dateStrInTz(offsetDays = 0, tz = TZ) {
  const now = new Date(Date.now() - offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function hourInTz(tz = TZ) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
}

// Returns "HH:MM" floored to the current 15-minute bucket, so a reminder set for e.g. 7:05
// still fires on this function's 7:00 run (it runs every 15 minutes, not every minute).
function currentQuarterBucket(tz = TZ) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [h, m] = parts.split(":").map(Number);
  return `${String(h).padStart(2, "0")}:${String(Math.floor(m / 15) * 15).padStart(2, "0")}`;
}
function quarterBucketOf(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${String(h).padStart(2, "0")}:${String(Math.floor(m / 15) * 15).padStart(2, "0")}`;
}

async function getAllUsers() {
  const users = [];
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function buildDailySummaryText(uid, dateStr) {
  const dayKey = GETDAY_TO_KEY[new Date(dateStr + "T00:00:00Z").getUTCDay()];
  const [plan, workoutLog, meals, water, habits, habitLog, settings] = await Promise.all([
    readKey(uid, "workout-plan", {}),
    readKey(uid, `workout-log:${dateStr}`, { completed: [] }),
    readKey(uid, `meals:${dateStr}`, []),
    readKey(uid, `water:${dateStr}`, { ml: 0 }),
    readKey(uid, "habits", []),
    readKey(uid, `habit-log:${dateStr}`, { completed: [] }),
    readKey(uid, "settings", {}),
  ]);
  const todaysPlan = plan[dayKey] || { name: "Rest", exercises: [] };
  const totalEx = todaysPlan.exercises.length;
  const doneEx = workoutLog.completed.filter((id) => todaysPlan.exercises.some((e) => e.id === id)).length;
  const calories = meals.reduce((s, m) => s + Number(m.calories || 0), 0);
  const waterGoal = settings.waterGoal || 3000;
  const calorieGoal = settings.calorieGoal || 2200;

  const lines = [
    `Daily log for ${dateStr}`,
    ``,
    `Workout (${todaysPlan.name}): ${totalEx === 0 ? "Rest day" : `${doneEx}/${totalEx} exercises completed`}`,
    `Water: ${water.ml || 0} ml / ${waterGoal} ml goal`,
    `Calories: ${calories} kcal / ${calorieGoal} kcal goal${calories > calorieGoal ? "  ⚠ exceeded" : ""}`,
    `Habits: ${habitLog.completed.length}/${habits.length} completed`,
    meals.length ? `\nMeals logged:\n${meals.map((m) => `  - ${m.name} (${m.type}) — ${m.calories} kcal`).join("\n")}` : `\nNo meals logged yet.`,
  ];
  return lines.join("\n");
}

// ---------- 1. Parental daily email ----------
exports.sendParentDailyEmail = onSchedule({ schedule: "every 60 minutes", timeZone: TZ }, async () => {
  if (hourInTz() !== 21) return; // only fire in the 9 PM IST hour
  const dateStr = dateStrInTz(0);
  const users = await getAllUsers();

  for (const user of users) {
    const settings = await readKey(user.uid, "settings", {});
    if (!settings.parentEmail) continue;

    const sentFlag = await readKey(user.uid, "parent-email-sent", {});
    if (sentFlag.date === dateStr) continue; // already sent today

    const summary = await buildDailySummaryText(user.uid, dateStr);
    try {
      await transporter.sendMail({
        from: `"Fit Tracker" <${process.env.GMAIL_USER}>`,
        to: settings.parentEmail,
        subject: `Daily log for ${user.displayName || user.email || "your child"} — ${dateStr}`,
        text: summary,
      });
      await writeKey(user.uid, "parent-email-sent", { date: dateStr });
    } catch (err) {
      console.error(`Failed to send parent email for ${user.uid}:`, err);
    }
  }
});

// ---------- 2. Weekly stats email (separate from parental control, goes to the user themselves) ----------
exports.sendWeeklyStatsEmail = onSchedule({ schedule: "0 18 * * 0", timeZone: TZ }, async () => {
  const users = await getAllUsers();
  for (const user of users) {
    if (!user.email) continue;
    let totalCal = 0, totalWater = 0, workoutsDone = 0, habitPctSum = 0, days = 0;
    for (let i = 0; i < 7; i++) {
      const ds = dateStrInTz(i);
      const [meals, water, workoutLog, plan, habits, habitLog] = await Promise.all([
        readKey(user.uid, `meals:${ds}`, []), readKey(user.uid, `water:${ds}`, { ml: 0 }),
        readKey(user.uid, `workout-log:${ds}`, { completed: [] }), readKey(user.uid, "workout-plan", {}),
        readKey(user.uid, "habits", []), readKey(user.uid, `habit-log:${ds}`, { completed: [] }),
      ]);
      const dayKey = GETDAY_TO_KEY[new Date(ds + "T00:00:00Z").getUTCDay()];
      const todaysPlan = plan[dayKey] || { exercises: [] };
      const totalEx = todaysPlan.exercises.length;
      const doneEx = workoutLog.completed.filter((id) => todaysPlan.exercises.some((e) => e.id === id)).length;
      if (totalEx > 0 && doneEx >= totalEx) workoutsDone++;
      totalCal += meals.reduce((s, m) => s + Number(m.calories || 0), 0);
      totalWater += water.ml || 0;
      habitPctSum += habits.length ? habitLog.completed.length / habits.length : 0;
      days++;
    }
    const text = [
      `Your 7-day summary`,
      ``,
      `Average calories/day: ${Math.round(totalCal / days)}`,
      `Average water/day: ${Math.round(totalWater / days)} ml`,
      `Workouts completed: ${workoutsDone}/7`,
      `Average habit completion: ${Math.round((habitPctSum / days) * 100)}%`,
    ].join("\n");
    try {
      await transporter.sendMail({
        from: `"Fit Tracker" <${process.env.GMAIL_USER}>`,
        to: user.email,
        subject: `Your weekly Fit Tracker summary`,
        text,
      });
    } catch (err) {
      console.error(`Failed to send weekly email for ${user.uid}:`, err);
    }
  }
});

// ---------- 3. Push reminders: meals, water, workout/habits ----------
async function sendPush(uid, title, body) {
  const tokenDoc = await db.collection("users").doc(uid).collection("data").doc("push-tokens").get();
  const tokens = tokenDoc.exists ? tokenDoc.data().tokens || [] : [];
  if (tokens.length === 0) return;
  try {
    await admin.messaging().sendEachForMulticast({ tokens, notification: { title, body } });
  } catch (err) {
    console.error(`Push failed for ${uid}:`, err);
  }
}

exports.checkAndSendReminders = onSchedule({ schedule: "every 15 minutes", timeZone: TZ }, async () => {
  const dateStr = dateStrInTz(0);
  const hour = hourInTz();
  const users = await getAllUsers();

  for (const user of users) {
    const uid = user.uid;
    const [meals, water, settings, habits, habitLog, workoutLog, plan, tasks, sentFlags] = await Promise.all([
      readKey(uid, `meals:${dateStr}`, []), readKey(uid, `water:${dateStr}`, { ml: 0 }),
      readKey(uid, "settings", {}), readKey(uid, "habits", []), readKey(uid, `habit-log:${dateStr}`, { completed: [] }),
      readKey(uid, `workout-log:${dateStr}`, { completed: [] }), readKey(uid, "workout-plan", {}),
      readKey(uid, "tasks", []),
      readKey(uid, `reminders-sent:${dateStr}`, {}),
    ]);
    const nextSent = { ...sentFlags };
    let changed = false;
    const nowBucket = currentQuarterBucket();

    // Optional per-task reminders (only for tasks that have a remindAt time set and aren't done)
    for (const t of tasks) {
      if (!t.remindAt || t.done) continue;
      const key = `task_${t.id}_${quarterBucketOf(t.remindAt)}`;
      if (quarterBucketOf(t.remindAt) === nowBucket && !nextSent[key]) {
        await sendPush(uid, "Task reminder", t.text);
        nextSent[key] = true; changed = true;
      }
    }

    // Optional per-habit reminders (only for habits that have a remindAt time set and aren't done today)
    for (const h of habits) {
      if (!h.remindAt || habitLog.completed.includes(h.id)) continue;
      const key = `habit_${h.id}_${quarterBucketOf(h.remindAt)}`;
      if (quarterBucketOf(h.remindAt) === nowBucket && !nextSent[key]) {
        await sendPush(uid, "Habit reminder", `Time for: ${h.name}`);
        nextSent[key] = true; changed = true;
      }
    }

    // Meal deadline reminders
    for (const [type, deadlineHour] of Object.entries(MEAL_DEADLINES)) {
      const key = `meal_${type}`;
      const loggedThisType = meals.some((m) => m.type === type);
      if (!loggedThisType && hour >= deadlineHour && !nextSent[key]) {
        await sendPush(uid, "Meal not logged", `You haven't logged your ${type.toLowerCase()} yet today.`);
        nextSent[key] = true; changed = true;
      }
    }

    // Water pacing reminder — checks every 2 hours between 8am and 8pm
    const waterGoal = settings.waterGoal || 3000;
    const expectedByNow = Math.min(1, Math.max(0, (hour - 8) / 12)) * waterGoal;
    if (hour >= 8 && hour <= 20 && hour % 2 === 0 && water.ml < expectedByNow && nextSent[`water_${hour}`] !== true) {
      await sendPush(uid, "Water reminder", `You're behind on water today — ${water.ml || 0}/${waterGoal} ml so far.`);
      nextSent[`water_${hour}`] = true; changed = true;
    }

    // Evening workout/habit reminder (once, at 8 PM)
    if (hour === 20 && !nextSent.evening) {
      const dayKey = GETDAY_TO_KEY[new Date(dateStr + "T00:00:00Z").getUTCDay()];
      const todaysPlan = plan[dayKey] || { exercises: [] };
      const totalEx = todaysPlan.exercises.length;
      const doneEx = workoutLog.completed.filter((id) => todaysPlan.exercises.some((e) => e.id === id)).length;
      if (totalEx > 0 && doneEx < totalEx) await sendPush(uid, "Workout not done", `${doneEx}/${totalEx} exercises completed today.`);
      if (habits.length > 0 && habitLog.completed.length < habits.length) await sendPush(uid, "Habits not done", `${habitLog.completed.length}/${habits.length} habits completed today.`);
      nextSent.evening = true; changed = true;
    }

    if (changed) await writeKey(uid, `reminders-sent:${dateStr}`, nextSent);
  }
});
