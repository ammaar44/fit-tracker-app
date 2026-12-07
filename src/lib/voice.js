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
export function speakAI(text, { force = false, max = 700, onEnd } = {}) {
  try {
    if (!force && !getVoice()) { onEnd && onEnd(); return; }
    if (!window.speechSynthesis) { onEnd && onEnd(); return; }
    let t = clean(text); if (!t) return;
    if (t.length > max) { const cut = t.slice(0, max); t = cut.slice(0, Math.max(cut.lastIndexOf(". "), 200)) + "."; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.rate = 1.0; u.pitch = 1.0; u.lang = "en-IN";
    if (onEnd) { u.onend = () => onEnd(); u.onerror = () => onEnd(); }
    const v = pickVoice(); if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) { /* voice not available */ }
}

// ---- voice input (speech to text) ----
let lastVoiceAt = 0;
export const markVoiceInput = () => { lastVoiceAt = Date.now(); };
// If the person spoke to the app recently, answers are read aloud automatically. Otherwise they get a Listen button.
export const voiceModeActive = () => Date.now() - lastVoiceAt < 10 * 60 * 1000;
export const canListen = () => typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export function startListening({ onResult, onEnd, onError, lang = "en-IN" }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
  stopSpeaking();
  const r = new SR(); r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = (e) => { let t = ""; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; onResult && onResult(t.trim(), e.results[e.results.length - 1].isFinal); };
  r.onerror = (e) => { onError && onError(e && e.error); };
  r.onend = () => { onEnd && onEnd(); };
  try { r.start(); markVoiceInput(); } catch (e) { return null; }
  return r;
}
