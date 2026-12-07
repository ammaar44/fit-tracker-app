import React, { useEffect, useState, useRef } from "react";
import { Volume2, Square } from "lucide-react";
import { speakAI, stopSpeaking, voiceModeActive, getVoice } from "./lib/voice";

// A chat-style bubble where the AI "talks". It types the message out and has a speaker button below it to listen.
// If you used the microphone recently, it is also read aloud automatically (when AI voice is on).
export default function AiSays({ theme, text, style }) {
  const [shown, setShown] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const done = useRef("");
  const poll = useRef(null);
  const watch = () => { clearInterval(poll.current); poll.current = setInterval(() => { try { if (!window.speechSynthesis.speaking) { setSpeaking(false); clearInterval(poll.current); } } catch (e) { clearInterval(poll.current); } }, 400); };
  const listen = () => { if (speaking) { stopSpeaking(); setSpeaking(false); return; } speakAI(text, { force: true }); setSpeaking(true); watch(); };
  useEffect(() => () => clearInterval(poll.current), []);
  useEffect(() => {
    if (!text) { setShown(""); return; }
    if (done.current === text) { setShown(text); return; }
    done.current = text;
    if (voiceModeActive() && getVoice()) { speakAI(text); setSpeaking(true); watch(); }
    let i = 0; const step = Math.max(1, Math.ceil(text.length / 90));
    setShown("");
    const t = setInterval(() => { i += step; setShown(text.slice(0, i)); if (i >= text.length) clearInterval(t); }, 25);
    return () => clearInterval(t);
  }, [text]);
  if (!text) return null;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", ...style }}>
      <div style={{ width: 28, height: 28, borderRadius: "50%", background: theme.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>🤖</div>
      <div style={{ flex: 1 }}>
        <div style={{ background: theme.surface2, borderRadius: "4px 14px 14px 14px", padding: "8px 12px", fontSize: 13, lineHeight: 1.45 }}>{shown}</div>
        <button onClick={listen} style={{ marginTop: 4, display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", color: speaking ? theme.accent : theme.muted, cursor: "pointer", fontSize: 12, fontWeight: 600, padding: "2px 4px" }}>
          {speaking ? <Square size={13} /> : <Volume2 size={14} />} {speaking ? "Stop" : "Listen"}
        </button>
      </div>
    </div>
  );
}
