// Helpers that keep Smart focus working when the user switches app / tab.
// - keep-alive: a silent audio stream so phones don't freeze the page while it is in the background
// - alarm: loud, pleasant repeating chime that plays through the same stream (so it is audible in background)
// - wake lock: keeps the screen on while the app is visible during a session
// - notification: a local notification (with vibration) shown while the user is away

export function createKeepAlive() {
  const C = window.AudioContext || window.webkitAudioContext;
  const ctx = new C();
  const comp = ctx.createDynamicsCompressor();
  let audio = null;
  try {
    const dest = ctx.createMediaStreamDestination();
    comp.connect(dest);
    audio = new Audio(); audio.srcObject = dest.stream; audio.play().catch(() => {});
  } catch (e) { comp.connect(ctx.destination); }
  // inaudible tone keeps the audio session "active"
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.frequency.value = 30; g.gain.value = 0.002; o.connect(g); g.connect(comp); o.start();
  try {
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: "Smart focus is on", artist: "Fit Tracker" });
  } catch (e) { /* ignore */ }

  const alarm = () => {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const t0 = ctx.currentTime + 0.05;
    // three rising notes, played twice: clearly loud but musical, not a harsh siren
    [659.25, 880, 1174.66, 659.25, 880, 1174.66].forEach((f, i) => {
      const t = t0 + i * 0.28 + (i >= 3 ? 0.25 : 0);
      [["sine", f, 1], ["triangle", f * 2, 0.3]].forEach(([type, fr, amp]) => {
        const os = ctx.createOscillator(); const gn = ctx.createGain();
        os.type = type; os.frequency.value = fr;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.95 * amp, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        os.connect(gn); gn.connect(comp); os.start(t); os.stop(t + 0.55);
      });
    });
  };
  const stop = () => {
    try { o.stop(); } catch (e) {}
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
