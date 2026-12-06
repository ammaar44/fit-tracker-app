import { useState, useEffect } from "react";

// One global "AI voice" switch. When on, every AI feature reads its answer out loud.
const KEY = "ft-voice";
const subs = new Set();
export const getVoice = () => { try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } };
export const setVoice = (on) => {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
  if (!on) stopSpeaking();
  subs.forEach((f) => f(on));
};
export function useVoice() {
  const [on, setOn] = useState(getVoice());
  useEffect(() => { subs.add(setOn); return () => subs.delete(setOn); }, []);
  return [on, setVoice];
}

const clean = (t) => String(t || "")
  .replace(/```[\s\S]*?```/g, " ")
  .replace(/[*_#>`~|]/g, "")
  .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
  .replace(/\s+/g, " ").trim();

let voiceObj = null;
function pickVoice() {
  try {
    if (voiceObj) return voiceObj;
    const vs = window.speechSynthesis.getVoices() || [];
    voiceObj = vs.find((v) => /en-IN/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang) && /female|google|natural/i.test(v.name)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  } catch (e) { /* ignore */ }
  return voiceObj;
}
export function stopSpeaking() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
export function speakAI(text, { force = false, max = 700 } = {}) {
  try {
    if (!force && !getVoice()) return;
    if (!window.speechSynthesis) return;
    let t = clean(text); if (!t) return;
    if (t.length > max) { const cut = t.slice(0, max); t = cut.slice(0, Math.max(cut.lastIndexOf(". "), 200)) + "."; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.rate = 1.0; u.pitch = 1.0; u.lang = "en-IN";
    const v = pickVoice(); if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) { /* voice not available */ }
}
