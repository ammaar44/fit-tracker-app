import React, { useRef, useState } from "react";
import { Mic } from "lucide-react";
import { startListening, canListen } from "./lib/voice";

// Microphone button: tap, speak, and your words are typed into the field.
export function MicBtn({ theme, value, onChange, style }) {
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");
  const rec = useRef(null);
  if (!canListen()) return null;
  const toggle = () => {
    if (on && rec.current) { try { rec.current.stop(); } catch (e) {} return; }
    const base = value ? String(value).trim() + " " : ""; setMsg("");
    rec.current = startListening({
      onResult: (t) => onChange(base + t),
      onEnd: () => setOn(false),
      onError: (er) => { setOn(false); if (er === "not-allowed" || er === "service-not-allowed") setMsg("Allow microphone access for this site."); },
    });
    if (rec.current) setOn(true);
  };
  return (
    <>
      <button type="button" onClick={toggle} title={on ? "Listening… tap to stop" : "Speak"} style={{ flexShrink: 0, width: 34, height: 34, borderRadius: "50%", border: `1px solid ${on ? theme.accent : theme.border}`, background: on ? theme.accent : "transparent", color: on ? "#fff" : theme.muted, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", animation: on ? "ftPulse 1s infinite" : "none", ...style }}><Mic size={15} /></button>
      {msg && <span style={{ fontSize: 11, color: "#e5484d" }}>{msg}</span>}
      <style>{"@keyframes ftPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,107,53,.5)}50%{box-shadow:0 0 0 6px rgba(255,107,53,0)}}"}</style>
    </>
  );
}

// A text field with a mic button. onChange receives the new text (a string).
export function VoiceField({ theme, value, onChange, placeholder, style, onKeyDown }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", width: "100%" }}>
      <input style={{ ...style, flex: 1, minWidth: 0, width: "auto" }} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} />
      <MicBtn theme={theme} value={value} onChange={onChange} />
    </div>
  );
}
