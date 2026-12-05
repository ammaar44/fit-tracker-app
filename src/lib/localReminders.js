import { useEffect, useRef } from "react";
import { loadJSON } from "./storage";
import { chime } from "../ui";

// While the app is open on screen, background push can't show anything, so this plays a soft sound and shows the
// reminder itself. (When the app is closed or hidden, the server reminders from api/cron.js take over.)
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

async function show(title, body, tag) {
  chime(0.3);
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    const opts = { body, icon: "/icon-192.png", badge: "/icon-192.png", tag, vibrate: [200, 100, 200], silent: false };
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch (e) { /* ignore */ }
}

export function useLocalReminders(data) {
  const ref = useRef(data); ref.current = data;
  const fired = useRef(new Set());
  const wrRef = useRef(null);
  useEffect(() => {
    let alive = true;
    const loadWr = async () => { const v = await loadJSON("water-reminder", null); if (alive) wrRef.current = v; };
    loadWr(); const lt = setInterval(loadWr, 5 * 60000);
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      const d = ref.current; const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
      const due = (t) => { const m = toMin(t); return m !== null && nowMin >= m && nowMin < m + 10; };
      const once = (key, fn) => { const k = `${d.date}|${key}`; if (fired.current.has(k)) return; fired.current.add(k); fn(); };
      (d.tasks || []).forEach((t) => { if (t.remindAt && !t.done && due(t.remindAt)) once(`task_${t.id}_${t.remindAt}`, () => show("Task reminder", t.text, `task-${t.id}`)); });
      const doneH = (d.habitLog && d.habitLog.completed) || [];
      (d.habits || []).forEach((h) => { if (h.remindAt && !doneH.includes(h.id) && due(h.remindAt)) once(`habit_${h.id}_${h.remindAt}`, () => show("Habit reminder", `Time for: ${h.name}`, `habit-${h.id}`)); });
      const wr = wrRef.current || {};
      const meals = wr.meals || { Breakfast: "08:00", Lunch: "13:00", Dinner: "20:00" };
      Object.entries(meals).forEach(([name, t]) => { if (t && due(t)) once(`meal_${name}_${t}`, () => show(`${name} time`, "Log your meal when you eat.", `meal-${name}`)); });
      const every = Number(wr.everyMin) || 120, from = toMin(wr.from || "07:00"), to = toMin(wr.to || "22:00");
      if (from !== null && to !== null && (d.water || 0) < (d.waterGoal || 0)) {
        for (let m = from; m <= to; m += every) if (nowMin >= m && nowMin < m + 10) once(`water_${m}`, () => show("Drink water", "Time for a glass of water.", "water"));
      }
    };
    const t = setInterval(tick, 20000); tick();
    return () => { alive = false; clearInterval(t); clearInterval(lt); };
  }, []);
}
