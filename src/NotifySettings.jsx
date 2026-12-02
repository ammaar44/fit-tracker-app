import React, { useState, useEffect } from "react";
import { inputStyleBase } from "./ui";
import { loadJSON, saveJSON } from "./lib/storage";

// Extra reminder options shown inside Settings > Reminders. Saved as "water-reminder";
// the background reminder job (api/cron.js) reads it.
export default function NotifySettings({ theme }) {
  const [wr, setWr] = useState({ everyMin: 0, from: "07:00", to: "22:00" });
  const [msg, setMsg] = useState("");
  const inputStyle = inputStyleBase(theme);
  useEffect(() => { (async () => { const v = await loadJSON("water-reminder", null); if (v) setWr((p) => ({ ...p, ...v })); })(); }, []);
  const update = (patch) => { const next = { ...wr, ...patch }; setWr(next); saveJSON("water-reminder", next); };

  const test = async () => {
    setMsg("");
    try {
      if (!("Notification" in window)) { setMsg("This browser can't show notifications."); return; }
      if (Notification.permission !== "granted") { setMsg("Turn on push notifications first."); return; }
      try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch (e) {}
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      const opts = { body: "Alerts are working. This is how reminders will look.", icon: "/icon-192.png", vibrate: [250, 120, 250, 120, 250], tag: "test" };
      if (reg) await reg.showNotification("Fit Tracker test", opts); else new Notification("Fit Tracker test", opts);
      setMsg("Sent. Check your notification bar.");
    } catch (e) { setMsg("Couldn't show a test notification."); }
  };

  return (
    <div style={{ marginTop: 6, marginBottom: 8 }}>
      <div style={{ fontSize: 12, color: theme.muted, marginBottom: 6 }}>💧 Water reminder every</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
        <select style={{ ...inputStyle, width: 120 }} value={wr.everyMin} onChange={(e) => update({ everyMin: Number(e.target.value) })}>
          <option value={0}>Smart (default)</option><option value={30}>30 min</option><option value={45}>45 min</option>
          <option value={60}>1 hour</option><option value={90}>1.5 hours</option><option value={120}>2 hours</option>
        </select>
        <span style={{ fontSize: 12, color: theme.muted }}>from</span>
        <input type="time" style={{ ...inputStyle, width: 100 }} value={wr.from} onChange={(e) => update({ from: e.target.value })} />
        <span style={{ fontSize: 12, color: theme.muted }}>to</span>
        <input type="time" style={{ ...inputStyle, width: 100 }} value={wr.to} onChange={(e) => update({ to: e.target.value })} />
      </div>
      <div style={{ fontSize: 11, color: theme.muted, marginBottom: 8 }}>Stops for the day once you reach your water goal. Habit and task reminders use the "Remind me" time you set on each one.</div>
      <button onClick={test} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 12, cursor: "pointer" }}>Send test notification</button>
      {msg && <span style={{ fontSize: 12, color: theme.muted, marginLeft: 8 }}>{msg}</span>}
    </div>
  );
}
