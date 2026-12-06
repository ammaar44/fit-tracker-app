import React, { useEffect, useState, useRef } from "react";
import { Volume2 } from "lucide-react";
import { speakAI, getVoice } from "./lib/voice";

// A chat-style bubble where the AI "talks": types the message out and, if AI voice is on, reads it aloud.
export default function AiSays({ theme, text, style }) {
  const [shown, setShown] = useState("");
  const done = useRef("");
  useEffect(() => {
    if (!text) { setShown(""); return; }
    if (done.current === text) { setShown(text); return; }
    done.current = text;
    speakAI(text);
    let i = 0; const step = Math.max(1, Math.ceil(text.length / 90));
    setShown("");
    const t = setInterval(() => { i += step; setShown(text.slice(0, i)); if (i >= text.length) clearInterval(t); }, 25);
    return () => clearInterval(t);
  }, [text]);
  if (!text) return null;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", ...style }}>
      <div style={{ width: 28, height: 28, borderRadius: "50%", background: theme.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>🤖</div>
      <div style={{ background: theme.surface2, borderRadius: "4px 14px 14px 14px", padding: "8px 12px", fontSize: 13, lineHeight: 1.45, flex: 1 }}>
        {shown}
        <button onClick={() => speakAI(text, { force: true })} title="Listen" style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", marginLeft: 6, verticalAlign: "middle", padding: 0 }}><Volume2 size={13} /></button>
      </div>
    </div>
  );
}
