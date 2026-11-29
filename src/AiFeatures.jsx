import React, { useState, useEffect, useRef } from "react";
import { Camera, Sparkles, Eye, Send, Check, X, Plus, Dumbbell, CalendarClock, GraduationCap, Image as ImageIcon, Square as StopIcon, Play } from "lucide-react";
import { Card, Pill, IconBtn, SectionTitle, inputStyleBase, dashedBtn, PrimaryBtn, GhostBtn, ErrorText, Label } from "./ui";
import { callAI, fileToBase64, videoFrame, sigDiff } from "./lib/ai";
import { loadJSON, saveJSON } from "./lib/storage";

const DAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GETDAY_TO_KEY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const todayKey = () => GETDAY_TO_KEY[new Date().getDay()];
const clampInt = (v, lo, hi, fallback) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback; };

function defaultMealType() {
  const h = new Date().getHours();
  if (h < 11) return "Breakfast"; if (h < 16) return "Lunch"; if (h < 19) return "Snack"; return "Dinner";
}

/* ======================= Shared: photo picker ======================= */
function usePhoto() {
  const inputRef = useRef(null);
  const open = () => inputRef.current?.click();
  const input = (onB64, onError) => (
    <input ref={inputRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }}
      onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        try { onB64(await fileToBase64(f)); } catch (err) { onError?.("Couldn't read that photo. Try again."); }
      }} />
  );
  return { open, input };
}

function OptionButtons({ theme, question, options, onPick }) {
  return (
    <div style={{ background: theme.surface2, borderRadius: 10, padding: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{question}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {(options || []).map((o) => <Pill key={o} theme={theme} onClick={() => onPick(o)} style={{ padding: "6px 12px", fontSize: 12 }}>{o}</Pill>)}
      </div>
    </div>
  );
}

/* ======================= Camera: scan a meal ======================= */
export function ScanMeal({ theme, onAdd }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [img, setImg] = useState(null);
  const [result, setResult] = useState(null);
  const [items, setItems] = useState([]);
  const [type, setType] = useState(defaultMealType());
  const photo = usePhoto();
  const inputStyle = inputStyleBase(theme);

  const analyze = async (b64, hint) => {
    setBusy(true); setError("");
    const res = await callAI("food", { image: b64, hint });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const d = res.data || {};
    setResult(d);
    setItems((Array.isArray(d.items) ? d.items : []).map((it, i) => ({
      key: i, name: String(it.name || "Food").slice(0, 60), portion: it.portion || "",
      calories: clampInt(it.calories, 0, 5000, 0), protein_g: clampInt(it.protein_g, 0, 500, 0),
      carbs_g: clampInt(it.carbs_g, 0, 800, 0), fat_g: clampInt(it.fat_g, 0, 500, 0),
    })));
  };

  const onPhoto = (b64) => { setImg(b64); setPreview(`data:image/jpeg;base64,${b64}`); setResult(null); setItems([]); analyze(b64); };
  const total = items.reduce((s, i) => s + Number(i.calories || 0), 0);
  const reset = () => { setImg(null); setPreview(null); setResult(null); setItems([]); setError(""); };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 6 }}>
      {photo.input(onPhoto, setError)}
      {!preview && (
        <PrimaryBtn theme={theme} onClick={photo.open} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Camera size={15} /> Take a photo of your meal
        </PrimaryBtn>
      )}
      {preview && (
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <img src={preview} alt="meal" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10, border: `1px solid ${theme.border}` }} />
          <div style={{ fontSize: 12, color: theme.muted, flex: 1 }}>{busy ? "Analyzing your meal…" : result ? "Check the estimate below, edit anything that looks off." : ""}</div>
          <GhostBtn theme={theme} onClick={reset} style={{ padding: "6px 10px", fontSize: 12 }}>Retake</GhostBtn>
        </div>
      )}
      <ErrorText>{error}</ErrorText>

      {result && result.is_food === false && <div style={{ fontSize: 13, color: theme.muted }}>I couldn't see food in this photo. Try a closer, brighter shot.</div>}

      {result && result.question && !busy && (
        <OptionButtons theme={theme} question={result.question} options={result.options} onPick={(o) => analyze(img, o)} />
      )}

      {items.length > 0 && (
        <>
          <select style={inputStyle} value={type} onChange={(e) => setType(e.target.value)}>
            {["Breakfast", "Lunch", "Dinner", "Snack"].map((t) => <option key={t}>{t}</option>)}
          </select>
          {items.map((it) => (
            <div key={it.key} style={{ background: theme.surface2, borderRadius: 10, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input style={{ ...inputStyle, flex: 1, fontWeight: 600 }} value={it.name} onChange={(e) => setItems(items.map((x) => x.key === it.key ? { ...x, name: e.target.value } : x))} />
                <input style={{ ...inputStyle, width: 72 }} type="number" value={it.calories} onChange={(e) => setItems(items.map((x) => x.key === it.key ? { ...x, calories: Number(e.target.value) } : x))} />
                <span style={{ fontSize: 11, color: theme.muted }}>kcal</span>
                <IconBtn theme={theme} danger onClick={() => setItems(items.filter((x) => x.key !== it.key))}><X size={12} /></IconBtn>
              </div>
              <div style={{ fontSize: 11, color: theme.muted }}>{it.portion ? `${it.portion} · ` : ""}P{it.protein_g} · C{it.carbs_g} · F{it.fat_g}</div>
            </div>
          ))}
          <PrimaryBtn theme={theme} onClick={() => { onAdd(items.map((it) => ({ name: it.name, type, calories: Number(it.calories) || 0, protein_g: it.protein_g, carbs_g: it.carbs_g, fat_g: it.fat_g }))); reset(); }}>
            Add {items.length} item{items.length > 1 ? "s" : ""} to log · {total} kcal
          </PrimaryBtn>
        </>
      )}
      <div style={{ fontSize: 10, color: theme.muted }}>AI estimates are approximate. Photos go to Google's free Gemini AI (which may use them to improve its products) and aren't saved by this app.</div>
    </div>
  );
}

/* ======================= Camera: scan equipment / exercise ======================= */
export function ScanExercise({ theme, dayName, onAdd }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [img, setImg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const [added, setAdded] = useState(false);
  const photo = usePhoto();
  const inputStyle = inputStyleBase(theme);

  const analyze = async (b64, hint) => {
    setBusy(true); setError(""); setAdded(false);
    const res = await callAI("exercise", { image: b64, hint });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setResult(res.data);
    setSets(clampInt(res.data?.sets, 1, 10, 3)); setReps(clampInt(res.data?.reps, 1, 60, 10));
  };
  const onPhoto = (b64) => { setImg(b64); setPreview(`data:image/jpeg;base64,${b64}`); setResult(null); analyze(b64); };
  const reset = () => { setImg(null); setPreview(null); setResult(null); setError(""); setAdded(false); };

  if (!open) return <button onClick={() => setOpen(true)} style={dashedBtn(theme)}><Camera size={14} /> Scan equipment / exercise with AI camera</button>;

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Camera} right={<IconBtn theme={theme} onClick={() => { setOpen(false); reset(); }}><X size={14} /></IconBtn>}>Scan exercise</SectionTitle>
      {photo.input(onPhoto, setError)}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {!preview && <PrimaryBtn theme={theme} onClick={photo.open} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Camera size={15} /> Photo of a machine or exercise</PrimaryBtn>}
        {preview && (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <img src={preview} alt="exercise" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10, border: `1px solid ${theme.border}` }} />
            <div style={{ fontSize: 12, color: theme.muted, flex: 1 }}>{busy ? "Identifying…" : ""}</div>
            <GhostBtn theme={theme} onClick={reset} style={{ padding: "6px 10px", fontSize: 12 }}>Retake</GhostBtn>
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        {result && result.question && !busy && <OptionButtons theme={theme} question={result.question} options={result.options} onPick={(o) => analyze(img, o)} />}
        {result && !busy && result.name && (
          <div style={{ background: theme.surface2, borderRadius: 10, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{result.name}</div>
            {Array.isArray(result.muscles) && result.muscles.length > 0 && <div style={{ fontSize: 12, color: theme.muted }}>Works: {result.muscles.join(", ")}</div>}
            {Array.isArray(result.tips) && result.tips.map((t, i) => <div key={i} style={{ fontSize: 12 }}>• {t}</div>)}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input style={{ ...inputStyle, width: 56 }} type="number" value={sets} onChange={(e) => setSets(Number(e.target.value))} />
              <span style={{ color: theme.muted, fontSize: 12 }}>sets ×</span>
              <input style={{ ...inputStyle, width: 56 }} type="number" value={reps} onChange={(e) => setReps(Number(e.target.value))} />
              <span style={{ color: theme.muted, fontSize: 12 }}>reps</span>
            </div>
            <PrimaryBtn theme={theme} disabled={added} onClick={() => { onAdd({ name: String(result.name).slice(0, 50), sets: clampInt(sets, 1, 10, 3), reps: clampInt(reps, 1, 60, 10) }); setAdded(true); }}>
              {added ? <><Check size={14} style={{ verticalAlign: "-2px" }} /> Added to {dayName}</> : `Add to ${dayName}'s plan`}
            </PrimaryBtn>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ======================= Chat thread (coach + doubt solver) ======================= */
function ChatThread({ theme, task, placeholder, quick, context, subject, allowImage, emptyHint }) {
  const [thread, setThread] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [img, setImg] = useState(null);
  const endRef = useRef(null);
  const photo = usePhoto();
  const inputStyle = inputStyleBase(theme);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [thread, busy]);

  const send = async (text) => {
    const t = (text ?? input).trim();
    if (!t && !img) return;
    const userText = t || "Please explain the question in the photo.";
    const next = [...thread, { role: "user", text: userText, withImage: !!img }];
    setThread(next); setInput(""); setBusy(true); setError("");
    const payload = { messages: next.slice(-10).map((m) => ({ role: m.role, content: m.text })) };
    if (task === "chat") payload.context = context;
    if (subject) payload.subject = subject;
    if (img) payload.image = img;
    setImg(null);
    const res = await callAI(task, payload);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setThread((th) => [...th, { role: "assistant", text: res.text || "…" }]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {allowImage && photo.input((b64) => setImg(b64), setError)}
      {thread.length === 0 && <div style={{ fontSize: 12, color: theme.muted }}>{emptyHint}</div>}
      {thread.length === 0 && quick && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {quick.map((q) => <Pill key={q} theme={theme} onClick={() => send(q)} style={{ padding: "6px 12px", fontSize: 12 }}>{q}</Pill>)}
        </div>
      )}
      {thread.length > 0 && (
        <div style={{ maxHeight: 320, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {thread.map((m, i) => (
            <div key={i} style={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%", padding: "8px 12px", borderRadius: 12, fontSize: 13, lineHeight: 1.45, whiteSpace: "pre-wrap",
              background: m.role === "user" ? theme.accent : theme.surface2, color: m.role === "user" ? "#fff" : theme.text,
            }}>{m.withImage ? "📷 " : ""}{m.text}</div>
          ))}
          {busy && <div style={{ alignSelf: "flex-start", fontSize: 12, color: theme.muted }}>Thinking…</div>}
          <div ref={endRef} />
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {img && <div style={{ fontSize: 11, color: theme.muted, display: "flex", alignItems: "center", gap: 6 }}><ImageIcon size={12} /> Photo attached <button onClick={() => setImg(null)} style={{ background: "none", border: "none", color: "#e5484d", cursor: "pointer", fontSize: 11 }}>remove</button></div>}
      <div style={{ display: "flex", gap: 6 }}>
        {allowImage && <IconBtn theme={theme} onClick={photo.open}><Camera size={14} /></IconBtn>}
        <input style={inputStyle} placeholder={placeholder} value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !busy) send(); }} />
        <PrimaryBtn theme={theme} disabled={busy || (!input.trim() && !img)} onClick={() => send()} style={{ padding: "9px 12px" }}><Send size={14} /></PrimaryBtn>
      </div>
      {thread.length > 0 && <button onClick={() => { setThread([]); setError(""); }} style={{ alignSelf: "flex-start", background: "none", border: "none", color: theme.muted, fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>Clear chat</button>}
    </div>
  );
}

export function DoubtSolver({ theme, subject }) {
  return (
    <ChatThread theme={theme} task="doubt" subject={subject} allowImage
      placeholder="Type your doubt…" emptyHint="Stuck on something? Type it, or tap the camera to snap the question from your book."
      quick={null} />
  );
}

/* ======================= Smart focus (camera distraction detection) ======================= */
function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 660; g.gain.value = 0.08;
    o.start(); o.stop(ctx.currentTime + 0.25); setTimeout(() => ctx.close(), 500);
  } catch (e) { /* audio not allowed */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch (e) { /* not supported */ }
}

const STATE_LABEL = { focused: "Focused", phone: "On phone", away: "Away", sleepy: "Sleepy", other: "Distracted", unsure: "Checking…" };
const DISTRACTION_MSG = {
  phone: "Looks like you're on your phone.",
  away: "You've stepped away from your desk.",
  sleepy: "You look sleepy. A short stretch might help.",
  other: "Something else has your attention.",
};
const fmtSecs = (s) => (s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)}s`);

export function SmartFocus({ theme, distractionsToday, onDistraction }) {
  const [running, setRunning] = useState(false);
  const [consent, setConsent] = useState(false);
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState(null);
  const [alertBox, setAlertBox] = useState(null);
  const [showDoubt, setShowDoubt] = useState(false);
  const [counts, setCounts] = useState({ total: 0, focused: 0 });
  const [camError, setCamError] = useState("");
  const [aiError, setAiError] = useState("");
  const [onBreak, setOnBreak] = useState(false);
  const videoRef = useRef(null);
  const checkRef = useRef(null);
  const onDistractionRef = useRef(onDistraction);
  onDistractionRef.current = onDistraction;
  const s = useRef({ running: false, busy: false, stream: null, timer: null, lastSig: null, lastApiAt: 0, lastState: "", bad: 0, phoneOkUntil: 0, pausedUntil: 0, note: "", lastAlertAt: 0, alertOpen: false, hiddenAt: 0, topic: "" }).current;
  s.topic = topic;

  useEffect(() => { (async () => { const c = await loadJSON("ai-camera-consent", null); if (c?.ok) setConsent(true); })(); }, []);

  const stopStream = () => { s.stream?.getTracks().forEach((t) => t.stop()); s.stream = null; if (videoRef.current) videoRef.current.srcObject = null; };
  const stopAll = () => { s.running = false; clearInterval(s.timer); s.timer = null; stopStream(); };
  useEffect(() => () => stopAll(), []); // eslint-disable-line

  const startCamera = async () => {
    setCamError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      s.stream?.getTracks().forEach((t) => t.stop());
      s.stream = stream;
      const v = videoRef.current; v.srcObject = stream; await v.play().catch(() => {});
      return true;
    } catch (e) {
      setCamError(e?.name === "NotAllowedError" ? "Camera permission is blocked. Allow camera access for this site in your browser settings." : "Couldn't open the camera on this device.");
      return false;
    }
  };

  const raiseAlert = (a) => { s.alertOpen = true; s.lastAlertAt = Date.now(); setAlertBox(a); beep(); };
  const distract = (kind, extraMsg) => {
    if (s.alertOpen || Date.now() - s.lastAlertAt < 60000) return;
    s.bad = 0;
    onDistractionRef.current?.(1);
    raiseAlert({ kind: "distracted", message: extraMsg || DISTRACTION_MSG[kind] || DISTRACTION_MSG.other });
  };

  const handleResult = (d) => {
    s.lastState = d.state;
    setStatus(d);
    setCounts((c) => ({ total: c.total + 1, focused: c.focused + (d.state === "focused" ? 1 : 0) }));
    if (d.state === "focused") { s.bad = 0; s.note = ""; return; }
    if (d.state === "unsure") {
      if (!s.alertOpen && d.question) raiseAlert({ kind: "ask", question: d.question, options: d.options || ["Yes, all good", "No, I got distracted"] });
      return;
    }
    if (d.state === "phone" && Date.now() < s.phoneOkUntil) { s.bad = 0; return; }
    s.bad += 1;
    if (s.bad >= 2 || d.confidence >= 0.85) distract(d.state);
  };

  const check = async () => {
    if (!s.running || s.busy || document.hidden) return;
    if (Date.now() < s.pausedUntil) return;
    const v = videoRef.current;
    if (!v || v.readyState < 2) return;
    const track = s.stream?.getVideoTracks()[0];
    if (!track || track.readyState !== "live") { await startCamera(); return; }
    const frame = videoFrame(v);
    if (!frame) return;
    // Save cost: if the picture barely changed since a "focused" result, don't ask the AI again yet.
    if (s.lastState === "focused" && Date.now() - s.lastApiAt < 60000 && sigDiff(frame.sig, s.lastSig) < 6) {
      setCounts((c) => ({ total: c.total + 1, focused: c.focused + 1 }));
      return;
    }
    s.busy = true; s.lastSig = frame.sig;
    const res = await callAI("focus", { image: frame.image, topic: s.topic, note: s.note, phoneOk: Date.now() < s.phoneOkUntil });
    s.busy = false; s.lastApiAt = Date.now();
    if (!s.running) return;
    if (!res.ok) { setAiError(res.error); return; }
    setAiError(""); handleResult(res.data);
  };
  checkRef.current = check;

  // Leaving the app (switching to another app / tab) counts as a distraction too.
  useEffect(() => {
    const onVis = () => {
      if (!s.running) return;
      if (document.hidden) { s.hiddenAt = Date.now(); return; }
      if (!s.hiddenAt) return;
      const secs = (Date.now() - s.hiddenAt) / 1000; s.hiddenAt = 0;
      if (secs >= 20 && Date.now() >= s.pausedUntil && !s.alertOpen) {
        onDistractionRef.current?.(1);
        raiseAlert({ kind: "distracted", message: `You left the app for ${fmtSecs(secs)}.` });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []); // eslint-disable-line

  const start = async () => {
    if (!consent) return;
    if (!(await startCamera())) return;
    saveJSON("ai-camera-consent", { ok: true });
    Object.assign(s, { running: true, busy: false, lastSig: null, lastApiAt: 0, lastState: "", bad: 0, phoneOkUntil: 0, pausedUntil: 0, note: "", alertOpen: false, lastAlertAt: 0 });
    setRunning(true); setStatus(null); setAlertBox(null); setCounts({ total: 0, focused: 0 }); setAiError(""); setOnBreak(false);
    clearInterval(s.timer);
    s.timer = setInterval(() => checkRef.current?.(), 20000);
    setTimeout(() => checkRef.current?.(), 3000);
  };
  const stop = () => { stopAll(); setRunning(false); setAlertBox(null); s.alertOpen = false; };

  const dismiss = () => { s.alertOpen = false; setAlertBox(null); };
  const answerQuestion = (opt) => {
    dismiss();
    s.note = `User said: ${opt}`;
    if (/^yes/i.test(opt)) s.phoneOkUntil = Date.now() + 10 * 60000;
    else if (/^no/i.test(opt)) { s.lastAlertAt = 0; onDistractionRef.current?.(1); raiseAlert({ kind: "distracted", message: "Thanks for being honest. Let's get back to it." }); }
  };
  const takeBreak = () => { s.pausedUntil = Date.now() + 5 * 60000; dismiss(); setOnBreak(true); setTimeout(() => setOnBreak(false), 5 * 60000); };

  const inputStyle = inputStyleBase(theme);
  const dot = status?.state === "focused" ? "#2FBF71" : status?.state === "unsure" ? theme.accent3 : status ? "#e5484d" : theme.muted;
  const pct = counts.total ? Math.round((counts.focused / counts.total) * 100) : 0;

  return (
    <Card theme={theme} style={{ width: "100%" }}>
      <SectionTitle theme={theme} icon={Eye}>Smart focus (AI camera)</SectionTitle>
      <div style={{ fontSize: 12, color: theme.muted, marginBottom: 10 }}>
        Prop your phone or laptop so the front camera sees you and your desk. If you pick up your phone, look away or leave the app, it nudges you and asks if you have a doubt.
      </div>

      <video ref={videoRef} playsInline muted style={{ display: running ? "block" : "none", width: 112, height: 84, objectFit: "cover", borderRadius: 10, transform: "scaleX(-1)", background: "#000", marginBottom: 10 }} />

      {!running ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input style={inputStyle} placeholder="What are you studying? (optional) e.g. Physics" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, color: theme.muted, cursor: "pointer" }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 2 }} />
            <span>I allow Fit Tracker to send small camera snapshots to Google's free Gemini AI to check my focus. The app doesn't save them, but Google may use free-tier data to improve its products.</span>
          </label>
          <PrimaryBtn theme={theme} disabled={!consent} onClick={start} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Play size={14} /> Start smart focus</PrimaryBtn>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: onBreak ? theme.muted : dot, display: "inline-block" }} />
              {onBreak ? "On a break" : status ? STATE_LABEL[status.state] : "Starting…"}
            </div>
            <GhostBtn theme={theme} onClick={stop} style={{ padding: "6px 12px", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}><StopIcon size={12} /> Stop</GhostBtn>
          </div>
          {status?.reason && !onBreak && <div style={{ fontSize: 12, color: theme.muted }}>{status.reason}</div>}
          <div style={{ display: "flex", gap: 16, fontSize: 12, color: theme.muted }}>
            <span>Focused checks: <b style={{ color: theme.text }}>{pct}%</b></span>
            <span>Distractions today: <b style={{ color: theme.text }}>{distractionsToday}</b></span>
          </div>
        </div>
      )}

      <ErrorText>{camError}</ErrorText>
      {running && <ErrorText>{aiError}</ErrorText>}

      {alertBox && alertBox.kind === "distracted" && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "rgba(229,72,77,0.12)", border: "1px solid rgba(229,72,77,0.35)" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#e5484d", marginBottom: 4 }}>{alertBox.message}</div>
          <div style={{ fontSize: 12, marginBottom: 8 }}>Everything okay? Is there something you're stuck on?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <Pill theme={theme} active onClick={dismiss} style={{ padding: "6px 12px", fontSize: 12 }}>I'm back</Pill>
            <Pill theme={theme} onClick={() => { dismiss(); setShowDoubt(true); }} style={{ padding: "6px 12px", fontSize: 12 }}>I have a doubt</Pill>
            <Pill theme={theme} onClick={takeBreak} style={{ padding: "6px 12px", fontSize: 12 }}>Break 5 min</Pill>
          </div>
        </div>
      )}
      {alertBox && alertBox.kind === "ask" && (
        <div style={{ marginTop: 12 }}>
          <OptionButtons theme={theme} question={alertBox.question} options={alertBox.options} onPick={answerQuestion} />
        </div>
      )}

      <button onClick={() => setShowDoubt((v) => !v)} style={dashedBtn(theme)}><GraduationCap size={14} /> {showDoubt ? "Hide doubt solver" : "Ask a doubt"}</button>
      {showDoubt && <div style={{ marginTop: 12 }}><DoubtSolver theme={theme} subject={topic} /></div>}
    </Card>
  );
}

/* ======================= AI workout plan builder ======================= */
function normalizePlan(plan) {
  if (!plan || typeof plan !== "object") return null;
  const stamp = Date.now();
  const out = {};
  let trainDays = 0;
  DAY_KEYS.forEach((d, di) => {
    const p = plan[d] || {};
    const exercises = (Array.isArray(p.exercises) ? p.exercises : []).slice(0, 10).map((e, i) => ({
      id: `e${stamp}${di}${i}`, name: String(e.name || "Exercise").slice(0, 50), sets: clampInt(e.sets, 1, 10, 3), reps: clampInt(e.reps, 1, 60, 10),
    }));
    if (exercises.length) trainDays++;
    out[d] = { name: exercises.length ? String(p.name || "Workout").slice(0, 30) : "Rest", exercises };
  });
  return trainDays > 0 ? out : null;
}

function PlanBuilder({ theme, ctx, savePlan }) {
  const [goal, setGoal] = useState("Build muscle");
  const [level, setLevel] = useState("Beginner");
  const [days, setDays] = useState(4);
  const [equipment, setEquipment] = useState("Full gym");
  const [minutes, setMinutes] = useState(60);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState("");
  const [applied, setApplied] = useState(false);
  const inputStyle = inputStyleBase(theme);

  const generate = async () => {
    setBusy(true); setError(""); setPreview(null); setApplied(false);
    const res = await callAI("plan", { input: { goal, level, daysPerWeek: days, equipment, minutesPerSession: minutes, notes, profile: { age: ctx.age, heightCm: ctx.profile?.heightCm, weightKg: ctx.profile?.weightKg } } });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const norm = normalizePlan(res.data?.plan);
    if (!norm) { setError("The AI's plan wasn't usable. Please try again."); return; }
    setPreview(norm); setSummary(String(res.data?.summary || "").slice(0, 200));
  };

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Dumbbell}>AI workout plan</SectionTitle>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><Label theme={theme}>Goal</Label>
            <select style={inputStyle} value={goal} onChange={(e) => setGoal(e.target.value)}>{["Build muscle", "Lose fat", "Get stronger", "Stay fit", "Improve stamina"].map((o) => <option key={o}>{o}</option>)}</select></div>
          <div style={{ flex: 1 }}><Label theme={theme}>Level</Label>
            <select style={inputStyle} value={level} onChange={(e) => setLevel(e.target.value)}>{["Beginner", "Intermediate", "Advanced"].map((o) => <option key={o}>{o}</option>)}</select></div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><Label theme={theme}>Equipment</Label>
            <select style={inputStyle} value={equipment} onChange={(e) => setEquipment(e.target.value)}>{["Full gym", "Dumbbells at home", "Bodyweight only", "Resistance bands"].map((o) => <option key={o}>{o}</option>)}</select></div>
          <div style={{ flex: 1 }}><Label theme={theme}>Time / session</Label>
            <select style={inputStyle} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[30, 45, 60, 75, 90].map((o) => <option key={o} value={o}>{o} min</option>)}</select></div>
        </div>
        <div><Label theme={theme}>Days per week</Label>
          <div style={{ display: "flex", gap: 6 }}>{[2, 3, 4, 5, 6].map((n) => <Pill key={n} theme={theme} active={days === n} onClick={() => setDays(n)} style={{ padding: "6px 14px" }}>{n}</Pill>)}</div></div>
        <input style={inputStyle} placeholder="Notes (optional): injuries, favourite exercises…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <PrimaryBtn theme={theme} disabled={busy} onClick={generate}>{busy ? "Building your plan…" : "Build my plan"}</PrimaryBtn>
        <ErrorText>{error}</ErrorText>
      </div>

      {preview && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          {summary && <div style={{ fontSize: 12, color: theme.muted }}>{summary}</div>}
          {DAY_KEYS.map((d) => (
            <div key={d} style={{ background: theme.surface2, borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{d} · {preview[d].name}</div>
              {preview[d].exercises.map((e) => <div key={e.id} style={{ fontSize: 12, color: theme.muted }}>{e.name} · {e.sets}×{e.reps}</div>)}
            </div>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <PrimaryBtn theme={theme} disabled={applied} style={{ flex: 1 }} onClick={() => { savePlan(preview); setApplied(true); }}>
              {applied ? <><Check size={14} style={{ verticalAlign: "-2px" }} /> Applied. See the Train tab</> : "Use this plan"}
            </PrimaryBtn>
            <GhostBtn theme={theme} onClick={generate} disabled={busy}>Redo</GhostBtn>
          </div>
          {!applied && <div style={{ fontSize: 11, color: theme.muted }}>Using it replaces your current weekly plan.</div>}
        </div>
      )}
    </Card>
  );
}

/* ======================= AI timetable builder ======================= */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS = ["study", "class", "workout", "meal", "rest", "sleep", "free"];
function normalizeWeek(week) {
  if (!week || typeof week !== "object") return null;
  const out = {}; let count = 0;
  DAY_KEYS.forEach((d) => {
    const blocks = (Array.isArray(week[d]) ? week[d] : [])
      .filter((b) => b && TIME_RE.test(b.start) && TIME_RE.test(b.end) && b.title)
      .map((b) => ({ start: b.start, end: b.end, title: String(b.title).slice(0, 80), kind: KINDS.includes(b.kind) ? b.kind : "free" }))
      .sort((a, b) => a.start.localeCompare(b.start));
    count += blocks.length; out[d] = blocks;
  });
  return count > 0 ? out : null;
}

function TimetableBuilder({ theme, ctx, plan, addTasks }) {
  const [wake, setWake] = useState("06:00");
  const [sleep, setSleep] = useState("22:30");
  const [hasClass, setHasClass] = useState(true);
  const [classFrom, setClassFrom] = useState("09:00");
  const [classTo, setClassTo] = useState("16:00");
  const [classDays, setClassDays] = useState("Mon-Fri");
  const [subjects, setSubjects] = useState("");
  const [goalText, setGoalText] = useState("");
  const [studyHours, setStudyHours] = useState(3);
  const [workoutTime, setWorkoutTime] = useState("Evening");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(null); // { week, summary, createdAt }
  const [selDay, setSelDay] = useState(todayKey());
  const [withReminders, setWithReminders] = useState(false);
  const [addedMsg, setAddedMsg] = useState("");
  const inputStyle = inputStyleBase(theme);

  useEffect(() => { (async () => { const t = await loadJSON("timetable", null); if (t?.week) setSaved(t); })(); }, []);

  const generate = async () => {
    setBusy(true); setError(""); setAddedMsg("");
    const workoutDays = DAY_KEYS.filter((d) => (plan?.[d]?.exercises || []).length > 0);
    const input = {
      wakeTime: wake, bedTime: sleep, classes: hasClass ? { from: classFrom, to: classTo, days: classDays } : null,
      subjects: subjects.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12), goalOrExam: goalText,
      selfStudyHoursPerDay: studyHours, workoutDays: workoutTime === "No workout" ? [] : workoutDays, workoutPreferredTime: workoutTime,
      age: ctx.age,
    };
    const res = await callAI("timetable", { input });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const week = normalizeWeek(res.data?.week);
    if (!week) { setError("The AI's timetable wasn't usable. Please try again."); return; }
    const next = { week, summary: String(res.data?.summary || "").slice(0, 200), createdAt: Date.now() };
    setSaved(next); saveJSON("timetable", next);
  };

  const dayBlocks = saved?.week?.[selDay] || [];
  const kindColor = (k) => ({ study: theme.accent, class: theme.accent2, workout: theme.accent3, meal: theme.accent4 || theme.accent2 }[k] || theme.muted);
  const addToTasks = () => {
    const list = dayBlocks.filter((b) => b.kind === "study" || b.kind === "workout").map((b) => ({ text: `${b.start} ${b.title}`, remindAt: withReminders ? b.start : undefined }));
    if (!list.length) { setAddedMsg("No study or workout blocks today."); return; }
    addTasks(list); setAddedMsg(`Added ${list.length} tasks.`);
  };

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={CalendarClock}>AI timetable</SectionTitle>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><Label theme={theme}>Wake up</Label><input style={inputStyle} type="time" value={wake} onChange={(e) => setWake(e.target.value)} /></div>
          <div style={{ flex: 1 }}><Label theme={theme}>Bedtime</Label><input style={inputStyle} type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} /></div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={hasClass} onChange={(e) => setHasClass(e.target.checked)} /> I have school / college / work hours
        </label>
        {hasClass && (
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}><Label theme={theme}>From</Label><input style={inputStyle} type="time" value={classFrom} onChange={(e) => setClassFrom(e.target.value)} /></div>
            <div style={{ flex: 1 }}><Label theme={theme}>To</Label><input style={inputStyle} type="time" value={classTo} onChange={(e) => setClassTo(e.target.value)} /></div>
            <div style={{ flex: 1 }}><Label theme={theme}>Days</Label>
              <select style={inputStyle} value={classDays} onChange={(e) => setClassDays(e.target.value)}>{["Mon-Fri", "Mon-Sat", "Mon-Thu"].map((o) => <option key={o}>{o}</option>)}</select></div>
          </div>
        )}
        <div><Label theme={theme}>Subjects (comma separated)</Label><input style={inputStyle} placeholder="Maths, Physics, Chemistry, English" value={subjects} onChange={(e) => setSubjects(e.target.value)} /></div>
        <div><Label theme={theme}>Exam / goal (optional)</Label><input style={inputStyle} placeholder="e.g. Unit test in 2 weeks, weak in Physics" value={goalText} onChange={(e) => setGoalText(e.target.value)} /></div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><Label theme={theme}>Self-study / day</Label>
            <select style={inputStyle} value={studyHours} onChange={(e) => setStudyHours(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((o) => <option key={o} value={o}>{o} hr</option>)}</select></div>
          <div style={{ flex: 1 }}><Label theme={theme}>Workout time</Label>
            <select style={inputStyle} value={workoutTime} onChange={(e) => setWorkoutTime(e.target.value)}>{["Morning", "Evening", "No workout"].map((o) => <option key={o}>{o}</option>)}</select></div>
        </div>
        <PrimaryBtn theme={theme} disabled={busy} onClick={generate}>{busy ? "Building your timetable…" : saved ? "Rebuild timetable" : "Build my timetable"}</PrimaryBtn>
        <div style={{ fontSize: 11, color: theme.muted }}>Workout slots follow the days in your Train plan.</div>
        <ErrorText>{error}</ErrorText>
      </div>

      {saved?.week && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          {saved.summary && <div style={{ fontSize: 12, color: theme.muted }}>{saved.summary}</div>}
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
            {DAY_KEYS.map((d) => <Pill key={d} theme={theme} active={selDay === d} onClick={() => { setSelDay(d); setAddedMsg(""); }} style={{ padding: "6px 12px", fontSize: 12 }}>{d}{d === todayKey() ? " •" : ""}</Pill>)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {dayBlocks.length === 0 && <div style={{ fontSize: 13, color: theme.muted }}>Nothing scheduled.</div>}
            {dayBlocks.map((b, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 10px", borderRadius: 10, background: theme.surface2 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: kindColor(b.kind), flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: theme.muted, width: 86, flexShrink: 0 }}>{b.start}–{b.end}</span>
                <span style={{ fontSize: 13 }}>{b.title}</span>
              </div>
            ))}
          </div>
          {selDay === todayKey() && dayBlocks.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: theme.muted, cursor: "pointer" }}>
                <input type="checkbox" checked={withReminders} onChange={(e) => setWithReminders(e.target.checked)} /> Also set a reminder at each start time
              </label>
              <GhostBtn theme={theme} onClick={addToTasks} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Plus size={14} /> Add today's study and workout blocks to Tasks</GhostBtn>
              {addedMsg && <div style={{ fontSize: 12, color: theme.accent }}>{addedMsg}</div>}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/* ======================= The AI tab ======================= */
export function AiTab({ theme, ctx, plan, savePlan, addTasks }) {
  const [subject, setSubject] = useState("");
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Sparkles}>AI coach</SectionTitle>
        <ChatThread theme={theme} task="chat" context={ctx.snapshot}
          placeholder="Ask your coach anything…" emptyHint="Your coach can see today's meals, water, workout, habits and goals."
          quick={["Review my day", "What should I eat next?", "I'm low on energy", "Plan my evening"]} />
      </Card>

      <PlanBuilder theme={theme} ctx={ctx} savePlan={savePlan} />
      <TimetableBuilder theme={theme} ctx={ctx} plan={plan} addTasks={addTasks} />

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={GraduationCap}>Study doubts</SectionTitle>
        <input style={{ ...inputStyle, marginBottom: 10 }} placeholder="Subject (optional) e.g. Chemistry" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <DoubtSolver theme={theme} subject={subject} />
      </Card>

      <div style={{ fontSize: 11, color: theme.muted, textAlign: "center", padding: "0 8px" }}>
        Meal scanning is in the Fuel tab, exercise scanning in Train, and camera focus checks in Focus.
      </div>
    </div>
  );
}
