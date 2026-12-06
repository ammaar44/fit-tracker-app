// Helpers that keep Smart focus working when the user switches app / tab.
// - keep-alive: a silent audio stream so phones don't freeze the page while it is in the background
// - alarm: loud, pleasant repeating chime that plays through the same stream (so it is audible in background)
// - wake lock: keeps the screen on while the app is visible during a session
// - notification: a local notification (with vibration) shown while the user is away

// Loud buzzer: three harsh-but-short "BZZT" bursts. Used for distraction / away alerts.
export function playBuzzer(ctx, dest, volume = 0.9) {
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const t0 = ctx.currentTime + 0.03;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * 0.42;
    [[440, "square"], [466, "square"], [220, "sawtooth"]].forEach(([f, type], k) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      const peak = volume * (k === 2 ? 0.5 : 0.45);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.setValueAtTime(peak, t + 0.28); g.gain.linearRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.35);
    });
  }
}
export function buzzer() {
  try {
    const C = window.AudioContext || window.webkitAudioContext; const ctx = new C();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    playBuzzer(ctx, comp);
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 2200);
  } catch (e) { /* audio not allowed */ }
  try { navigator.vibrate?.([300, 120, 300, 120, 300]); } catch (e) { /* not supported */ }
}

// A looping silent clip: phones keep the page alive while "media" is playing.
export function silentAudio() {
  const sr = 8000, n = sr; const buf = new ArrayBuffer(44 + n * 2); const v = new DataView(buf);
  const w = (o, s) => { for (let k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, (k % 40 < 20 ? 1 : -1) * 2, true); // practically silent
  const a = new Audio(URL.createObjectURL(new Blob([buf], { type: "audio/wav" }))); a.loop = true; a.volume = 0.02; return a;
}

export function createKeepAlive() {
  const C = window.AudioContext || window.webkitAudioContext;
  const ctx = new C();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  let audio = null;
  try { audio = silentAudio(); audio.play().catch(() => {}); } catch (e) { audio = null; }
  try {
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: "Smart focus is on", artist: "Fit Tracker" });
  } catch (e) { /* ignore */ }
  const alarm = () => { playBuzzer(ctx, comp); try { navigator.vibrate?.([300, 120, 300, 120, 300]); } catch (e) {} };
  const stop = () => {
    try { audio && audio.pause(); } catch (e) {}
    try { ctx.close(); } catch (e) {}
    try { if ("mediaSession" in navigator) navigator.mediaSession.metadata = null; } catch (e) {}
  };
  return { alarm, stop, resume: () => { if (ctx.state === "suspended") ctx.resume().catch(() => {}); try { audio && audio.play().catch(() => {}); } catch (e) {} } };
}

export async function requestWake() {
  try { if (navigator.wakeLock) return await navigator.wakeLock.request("screen"); } catch (e) { /* not allowed */ }
  return null;
}

export async function notifyAway(title, body) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    const opts = { body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "focus-away", renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 300] };
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch (e) { /* ignore */ }
}
export function closeAwayNotification() {
  try { navigator.serviceWorker?.getRegistration().then((r) => r && r.getNotifications({ tag: "focus-away" }).then((l) => l.forEach((n) => n.close()))); } catch (e) {}
}
