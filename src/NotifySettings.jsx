import React, { useState, useEffect } from "react";
import { inputStyleBase, InfoButton } from "./ui";
import { loadJSON, saveJSON } from "./lib/storage";
import { registerForPush } from "./lib/firebase";

// Extra reminder options shown inside Settings > Reminders. Saved as "water-reminder";
// the background reminder job (api/cron.js) reads it.
export default function NotifySettings({ theme }) {
  const [wr, setWr] = useState({ everyMin: 120, from: "07:00", to: "22:00", meals: { Breakfast: "08:00", Lunch: "13:00", Dinner: "20:00" } });
  const [msg, setMsg] = useState("");
  const inputStyle = inputStyleBase(theme);
  useEffect(() => { (async () => { const v = await loadJSON("water-reminder", null); if (v) setWr((p) => ({ ...p, ...v })); })(); }, []);
  const update = (patch) => { const next = { ...wr, ...patch }; setWr(next); saveJSON("water-reminder", next); };

  const [connecting, setConnecting] = useState(false);
  const connect = async () => {
    setMsg(""); setConnecting(true);
    try {
      if (!("Notification" in window)) throw new Error("This browser can't show notifications.");
      if (Notification.permission !== "granted") { const p = await Notification.requestPermission(); if (p !== "granted") throw new Error("Notifications are blocked. Allow them in your phone's site settings."); }
      await registerForPush();
      setMsg("Phone connected ✓ Now tap Send test notification.");
    } catch (e) { setMsg("Couldn't connect: " + String((e && e.message) || e).slice(0, 160)); }
    setConnecting(false);
  };

  const test = async () => {
    setMsg("");
    try {
      if (!("Notification" in window)) { setMsg("This browser can't show notifications."); return; }
      if (Notification.permission !== "granted") { setMsg("Turn on push notifications first."); return; }
      try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch (e) {}
      if (!navigator.serviceWorker) { setMsg("This browser can't run background notifications. Open the installed app, or use Chrome."); return; }
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) { await navigator.serviceWorker.register("/firebase-messaging-sw.js"); reg = await navigator.serviceWorker.ready; }
      await reg.showNotification("Fit Tracker test", { body: "Alerts are working. This is how reminders will look.", icon: "/icon-192.png", vibrate: [250, 120, 250, 120, 250], tag: "test" });
      setMsg("Sent. Check your notification bar.");
    } catch (e) { setMsg("Couldn't show it: " + String((e && e.message) || e).slice(0, 160)); }
  };

  return (
    <div style={{ marginTop: 6, marginBottom: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}><span style={{ fontSize: 12, color: theme.muted }}>💧 Water reminder every</span><InfoButton theme={theme} title="Get reminders on your phone" steps={["Tap Enable push notifications and choose Allow.","Install the app: browser menu, then Add to Home screen. On iPhone use Safari, Share, then Add to Home Screen.","Android: phone Settings, Apps, Chrome, Battery, then Unrestricted.","Tap Connect this phone, then Send test notification."]} /></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
        <select style={{ ...inputStyle, width: 120 }} value={wr.everyMin || 120} onChange={(e) => update({ everyMin: Number(e.target.value) })}>
          <option value={60}>1 hour</option><option value={90}>1.5 hours</option>
          <option value={120}>2 hours (default)</option><option value={180}>3 hours</option>
        </select>
        <span style={{ fontSize: 12, color: theme.muted }}>from</span>
        <input type="time" style={{ ...inputStyle, width: 100 }} value={wr.from} onChange={(e) => update({ from: e.target.value })} />
        <span style={{ fontSize: 12, color: theme.muted }}>to</span>
        <input type="time" style={{ ...inputStyle, width: 100 }} value={wr.to} onChange={(e) => update({ to: e.target.value })} />
      </div>
      <div style={{ fontSize: 12, color: theme.muted, marginBottom: 6 }}>🍽️ Meal reminders (clear a time to turn it off)</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        {["Breakfast", "Lunch", "Dinner"].map((t) => (
          <div key={t}>
            <div style={{ fontSize: 11, color: theme.muted }}>{t}</div>
            <input type="time" style={{ ...inputStyle, width: 100 }} value={(wr.meals && wr.meals[t]) || ""} onChange={(e) => update({ meals: { ...(wr.meals || {}), [t]: e.target.value } })} />
          </div>
        ))}
      </div>
      <button onClick={connect} disabled={connecting} style={{ padding: "7px 12px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", marginRight: 8 }}>{connecting ? "Connecting…" : "Connect this phone"}</button>
      <button onClick={test} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 12, cursor: "pointer" }}>Send test notification</button>
      {msg && <span style={{ fontSize: 12, color: theme.muted, marginLeft: 8 }}>{msg}</span>}
    </div>
  );
}
