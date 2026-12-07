import React, { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, X, Pencil, Mic, Check, ImagePlus } from "lucide-react";
import AiSays from "./AiSays";
import { MicBtn } from "./VoiceInput";
import { TimeInput, fmt12 } from "./ui";
import { speakAI, stopSpeaking, startListening, canListen, markVoiceInput } from "./lib/voice";
import { fileToBase64 } from "./lib/ai";

// "Create with AI": the AI greets you, then asks one question at a time. Tap an option, type, or talk.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

export function parseTime(txt) {
  const t = String(txt || "").toLowerCase().replace(/\./g, "").replace(/o'?clock/g, "");
  const m = /(\d{1,2})(?:\s*[:\s]\s*(\d{2}))?\s*(am|pm|a m|p m)?/.exec(t.replace(/(\d)(am|pm)/, "$1 $2"));
  if (!m) return null;
  let h = Number(m[1]); const mi = m[2] ? Number(m[2]) : 0; const ap = (m[3] || "").replace(" ", "");
  if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}
export function matchOptions(options, txt) {
  const t = String(txt || "").toLowerCase(); if (!t.trim()) return [];
  const hit = [];
  options.forEach((o, i) => {
    const l = String(o).toLowerCase();
    if (/no preference|^none$/.test(l) && !/none|no pref/.test(t)) return;
    const words = l.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    const nums = l.match(/\d+/g) || [];
    if (t.includes(l) || words.some((w) => t.includes(w.slice(0, Math.max(4, w.length - 2)))) || (nums.length && nums.some((n) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(t)))) hit.push(o);
  });
  if (hit.length) return hit;
  const num = /(?:option|number)?\s*(\d)\b/.exec(t) || (Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(t)) && [0, WORDS[Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(t))]]);
  if (num && options[Number(num[1]) - 1]) return [options[Number(num[1]) - 1]];
  return [];
}

export default function AiInterview({ theme, name, role, questions, onDone, onClose, doneLabel = "Build it" }) {
  const [stage, setStage] = useState("greet");
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState({});
  const [text, setText] = useState("");
  const [talk, setTalk] = useState(false);
  const [hint, setHint] = useState("");
  const fileRef = useRef(null);
  const R = useRef({}).current;
  const vis = questions.filter((q) => !q.when || q.when(ans));
  const q = vis[Math.min(idx, vis.length - 1)];
  const last = idx >= vis.length - 1;
  R.talk = talk; R.q = q; R.ans = ans; R.idx = idx; R.vis = vis;

  const greeting = `Hi ${name || "there"}! I'm your ${role}. I'll ask you a few quick questions, one at a time. Tap an option, type your own answer, or just talk to me. You can skip any question.`;

  const finish = (a) => {
    stopSpeaking(); R.rec && R.rec.stop && R.rec.stop();
    const out = {}; questions.forEach((x) => { const v = a[x.id]; out[x.id] = v !== undefined ? v : x.type === "time" ? x.def : x.type === "text" ? "" : x.type === "photo" ? null : []; });
    onDone(out);
  };
  const advance = (a) => { if (R.idx >= R.vis.length - 1 || (R.vis.length === 0)) { finish(a); } else { setIdx(R.idx + 1); setText(""); setHint(""); } };
  const setAndAdvance = (id, val, adv = true) => { const a = { ...R.ans, [id]: val }; setAns(a); R.ans = a; if (adv) advance(a); };

  const skip = () => { const a = { ...R.ans }; delete a[R.q.id]; setAns(a); R.ans = a; advance(a); };
  const submit = (raw, fromVoice) => {
    const t = String(raw || "").trim(); const cq = R.q; if (!cq) return;
    if (!t) return;
    if (/^(skip|no preference|any|anything|you decide|not sure|pass)$/i.test(t)) { skip(); return; }
    if (cq.type === "time") { const tm = parseTime(t); if (!tm) { setHint("Say or type a time like 6:30 am."); return; } setAndAdvance(cq.id, tm); return; }
    if (cq.type === "text") { setAndAdvance(cq.id, t); return; }
    if (cq.type === "photo") { skip(); return; }
    const m = matchOptions(cq.options, t); const picked = m.length ? m : [t];
    if (cq.multi) { const cur = R.ans[cq.id] || []; const merged = [...cur, ...picked.filter((x) => !cur.includes(x))]; setAndAdvance(cq.id, merged, !!fromVoice); setText(""); }
    else setAndAdvance(cq.id, [picked[0]]);
  };
  const toggleOpt = (o) => {
    const cur = R.ans[q.id] || [];
    if (q.multi) setAndAdvance(q.id, cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o], false);
    else setAndAdvance(q.id, [o]);
  };
  const onPhoto = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { setAndAdvance(q.id, { b64: await fileToBase64(f), url: URL.createObjectURL(f) }); } catch (er) { setHint("Couldn't read that photo."); } };

  // ---- talk mode: read the question aloud, then listen for the answer ----
  const listenNow = () => {
    if (!R.talk) return;
    R.rec = startListening({
      onResult: (t, final) => { setText(t); if (final) { R.heard = t; } },
      onEnd: () => { const t = R.heard; R.heard = ""; if (R.talk && t) { submit(t, true); } else if (R.talk) setHint("I didn't hear anything. Tap the mic to answer."); },
      onError: () => {},
    });
  };
  useEffect(() => {
    if (!talk) return;
    if (stage === "greet") { speakAI(greeting, { force: true, max: 400, onEnd: () => { if (R.talk) setStage("ask"); } }); return; }
    if (!q) return;
    const opts = q.options ? ` Options: ${q.options.slice(0, 8).map((o, i) => `${i + 1}, ${o}`).join(". ")}.` : "";
    speakAI(`${q.label}${opts}`, { force: true, max: 500, onEnd: listenNow });
    return () => { stopSpeaking(); try { R.rec && R.rec.stop(); } catch (e) {} };
  }, [talk, stage, idx]); // eslint-disable-line
  useEffect(() => () => { stopSpeaking(); try { R.rec && R.rec.stop(); } catch (e) {} }, []); // eslint-disable-line

  const card = { background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 16, overflow: "hidden" };
  const talkBtn = canListen() && (
    <button onClick={() => { markVoiceInput(); setTalk(!talk); setHint(""); }} style={{ display: "inline-flex", alignItems: "center", gap: 5, background: talk ? theme.accent : "transparent", color: talk ? "#fff" : theme.muted, border: `1px solid ${talk ? theme.accent : theme.border}`, borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}><Mic size={13} /> {talk ? "Talking…" : "Talk"}</button>
  );

  if (stage === "greet") {
    return (
      <div style={{ ...card, padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <AiSays theme={theme} text={greeting} />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={() => { stopSpeaking(); setStage("ask"); }} style={{ flex: 1, background: theme.accent, color: "#fff", border: "none", borderRadius: 12, padding: "10px", fontWeight: 800, cursor: "pointer" }}>Let's start</button>
          {talkBtn}
          <button onClick={onClose} style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}><X size={16} /></button>
        </div>
      </div>
    );
  }
  if (!q) return null;
  const sel = ans[q.id];
  const selArr = Array.isArray(sel) ? sel : [];
  const custom = selArr.filter((x) => !(q.options || []).includes(x));
  const rowBase = { display: "flex", alignItems: "center", gap: 12, padding: "9px 12px", borderRadius: 12, cursor: "pointer", border: "none", background: "transparent", width: "100%", textAlign: "left", color: theme.text };
  return (
    <div style={card}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px 8px" }}>
        <div style={{ flex: 1, fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{q.label}{q.multi ? " (pick any)" : ""}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 2, color: theme.muted, fontSize: 12, whiteSpace: "nowrap" }}>
          <button disabled={idx === 0} onClick={() => { setIdx(idx - 1); setText(""); setHint(""); }} style={{ background: "none", border: "none", color: idx === 0 ? theme.border : theme.muted, cursor: "pointer", padding: 2 }}><ChevronLeft size={16} /></button>
          {idx + 1} of {vis.length}
          <button disabled={last} onClick={() => { setIdx(idx + 1); setText(""); setHint(""); }} style={{ background: "none", border: "none", color: last ? theme.border : theme.muted, cursor: "pointer", padding: 2 }}><ChevronRight size={16} /></button>
          <button onClick={onClose} style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: 2, marginLeft: 4 }}><X size={16} /></button>
        </div>
      </div>
      <div style={{ padding: "0 8px 8px" }}>
        {q.type === "choice" && q.options.map((o, i) => {
          const on = selArr.includes(o);
          return (
            <button key={o} onClick={() => toggleOpt(o)} style={{ ...rowBase, background: on ? `${theme.accent}22` : "transparent" }}>
              <span style={{ width: 28, height: 28, borderRadius: 8, background: on ? theme.accent : theme.surface2, color: on ? "#fff" : theme.muted, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{on ? <Check size={14} /> : i + 1}</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{o}</span>
            </button>
          );
        })}
        {q.type === "choice" && custom.map((o) => <div key={o} style={{ ...rowBase, cursor: "default", background: `${theme.accent}22` }}><span style={{ width: 28, height: 28, borderRadius: 8, background: theme.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Check size={14} /></span><span style={{ fontSize: 14, fontWeight: 600 }}>{o}</span></div>)}
        {q.type === "time" && (
          <div style={{ padding: "6px 8px", display: "flex", alignItems: "center", gap: 10 }}>
            <TimeInput theme={theme} value={typeof sel === "string" ? sel : q.def} onChange={(v) => { const a = { ...R.ans, [q.id]: v }; setAns(a); R.ans = a; }} />
            <button onClick={() => advance({ ...R.ans, [q.id]: typeof sel === "string" ? sel : q.def })} style={{ background: theme.accent, color: "#fff", border: "none", borderRadius: 10, padding: "7px 14px", fontWeight: 700, cursor: "pointer" }}>{last ? doneLabel : "Next"}</button>
          </div>
        )}
        {q.type === "photo" && (
          <div style={{ padding: "6px 8px", display: "flex", alignItems: "center", gap: 10 }}>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={onPhoto} />
            {sel && sel.url ? <img src={sel.url} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10 }} /> : null}
            <button onClick={() => fileRef.current && fileRef.current.click()} style={{ display: "flex", alignItems: "center", gap: 6, background: theme.surface2, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 10, padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}><ImagePlus size={15} /> {sel && sel.url ? "Change photo" : "Add photo"}</button>
            {sel && sel.url && <button onClick={() => advance(R.ans)} style={{ background: theme.accent, color: "#fff", border: "none", borderRadius: 10, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>{last ? doneLabel : "Next"}</button>}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 8px 4px", borderTop: `1px solid ${theme.border}`, marginTop: 4 }}>
          <span style={{ width: 28, height: 28, borderRadius: 8, background: theme.surface2, color: theme.muted, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Pencil size={13} /></span>
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(text, false); }} placeholder={q.type === "choice" ? "Something else" : q.placeholder || "Type your answer"} style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: theme.text, fontSize: 14 }} />
          <MicBtn theme={theme} value="" onChange={(t) => setText(t)} />
          {text.trim() && <button onClick={() => submit(text, false)} style={{ background: theme.accent, color: "#fff", border: "none", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}>Send</button>}
          <button onClick={skip} style={{ background: theme.surface2, color: theme.text, border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 600, cursor: "pointer" }}>Skip</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 8px 2px", minHeight: 30 }}>
          {talkBtn}
          {hint && <span style={{ fontSize: 11, color: "#ffb020", marginLeft: 8 }}>{hint}</span>}
          {q.multi && q.type === "choice" && <button onClick={() => advance(R.ans)} style={{ background: theme.accent, color: "#fff", border: "none", borderRadius: 10, padding: "7px 16px", fontWeight: 800, cursor: "pointer", marginLeft: "auto" }}>{last ? doneLabel : "Next"}</button>}
          {!q.multi && q.type === "text" && last && <button onClick={() => (text.trim() ? submit(text, false) : finish(R.ans))} style={{ background: theme.accent, color: "#fff", border: "none", borderRadius: 10, padding: "7px 16px", fontWeight: 800, cursor: "pointer", marginLeft: "auto" }}>{doneLabel}</button>}
        </div>
      </div>
    </div>
  );
}
