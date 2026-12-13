import React, { useState, useEffect, useRef } from "react";
import { Camera, Sparkles, Eye, Send, Check, X, Plus, Dumbbell, CalendarClock, GraduationCap, Image as ImageIcon, Square as StopIcon, Play, Minus, Heart, Footprints, Watch, Search } from "lucide-react";
import { Card, Pill, IconBtn, SectionTitle, inputStyleBase, dashedBtn, PrimaryBtn, GhostBtn, ErrorText, Label, Popup, InfoButton, TimeInput, fmt12, chime } from "./ui";
import AiSays from "./AiSays";
import { VoiceField, MicBtn } from "./VoiceInput";
import AiInterview from "./AiInterview";
import PoseCoach from "./Coach";
import { speakAI } from "./lib/voice";
import { createKeepAlive, requestWake, notifyAway, closeAwayNotification, buzzer } from "./lib/bgfocus";
import { callAI, fileToBase64, videoFrame, sigDiff } from "./lib/ai";
import { loadJSON, saveJSON } from "./lib/storage";
import { CUISINES, FOOD_DB, searchFoods } from "./foodDb";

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
  const [say, setSay] = useState("");
  const photo = usePhoto();
  const inputStyle = inputStyleBase(theme);

  const analyze = async (b64, hint) => {
    setBusy(true); setError("");
    const res = await callAI("food", { image: b64, hint });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const d = res.data || {};
    setResult(d);
    const its = (Array.isArray(d.items) ? d.items : []);
    if (its.length) { const kc = its.reduce((a, it) => a + clampInt(it.calories, 0, 5000, 0), 0); const pr = its.reduce((a, it) => a + clampInt(it.protein_g, 0, 500, 0), 0); setSay(`I can see ${its.map((it) => String(it.name || "food")).slice(0, 4).join(", ")}. That is about ${kc} calories and ${pr} grams of protein. Check the numbers, fix anything that looks off, then add it to your log.`); }
    else if (d.is_food === false) setSay("I could not see any food in this photo. Try a closer, brighter shot.");
    setItems(its.map((it, i) => ({
      key: i, name: String(it.name || "Food").slice(0, 60), portion: it.portion || "",
      calories: clampInt(it.calories, 0, 5000, 0), protein_g: clampInt(it.protein_g, 0, 500, 0),
      carbs_g: clampInt(it.carbs_g, 0, 800, 0), fat_g: clampInt(it.fat_g, 0, 500, 0),
    })));
  };

  const onPhoto = (b64) => { setImg(b64); setPreview(`data:image/jpeg;base64,${b64}`); setResult(null); setItems([]); analyze(b64); };
  const total = items.reduce((s, i) => s + Number(i.calories || 0), 0);
  const reset = () => { setSay(""); setImg(null); setPreview(null); setResult(null); setItems([]); setError(""); };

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
      <AiSays theme={theme} text={say} />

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
    </div>
  );
}


/* ======================= Big food menu: all cuisines + AI search ======================= */
export function FoodBrowser({ theme, onAdd }) {
  const [type, setType] = useState(defaultMealType());
  const [cuisine, setCuisine] = useState(CUISINES[0]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState(1);
  const [aiItems, setAiItems] = useState([]);
  const [say, setSay] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputStyle = inputStyleBase(theme);
  const searching = q.trim().length > 0;
  const list = searching ? searchFoods(q) : FOOD_DB[cuisine] || [];

  const askAI = async () => {
    setBusy(true); setError(""); setAiItems([]); setSay("");
    const res = await callAI("food", { query: q.trim() });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const d = res.data || {};
    const items = (Array.isArray(d.items) ? d.items : []).map((it) => ({
      name: String(it.name || q).slice(0, 60), unit: it.portion || "serving", cuisine: "AI",
      calories: clampInt(it.calories, 0, 5000, 0), protein_g: clampInt(it.protein_g, 0, 500, 0),
      carbs_g: clampInt(it.carbs_g, 0, 800, 0), fat_g: clampInt(it.fat_g, 0, 500, 0),
    }));
    if (!items.length) setError("AI couldn't find that dish. Try a simpler name.");
    else setSay(`I found ${items.length} match${items.length > 1 ? "es" : ""} for ${q.trim()}. ${items[0].name} is about ${items[0].calories} calories per ${items[0].unit}, with ${items[0].protein_g} grams of protein. Tap one to add it.`);
    setAiItems(items);
  };
  const row = (item, key) => {
    const active = selected && selected.name === item.name && selected.unit === item.unit;
    return (
      <div key={key} onClick={() => { setSelected(item); setQty(1); }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: 10, cursor: "pointer", background: active ? theme.surface2 : "transparent", border: `1px solid ${active ? theme.accent : theme.border}` }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{item.name}</div>
          <div style={{ fontSize: 11, color: theme.muted }}>~{item.calories} kcal / {item.unit}{searching && item.cuisine !== "AI" ? ` · ${item.cuisine}` : ""} · P{item.protein_g}</div>
        </div>
        {active && <Check size={16} color={theme.accent} />}
      </div>
    );
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 6 }}>
      <select style={inputStyle} value={type} onChange={(e) => setType(e.target.value)}>{["Breakfast", "Lunch", "Dinner", "Snack"].map((t) => <option key={t}>{t}</option>)}</select>
      <div style={{ position: "relative" }}>
        <VoiceField theme={theme} style={{ ...inputStyle, boxSizing: "border-box" }} placeholder="Search any food (e.g. paneer, sushi, shawarma)" value={q} onChange={(v) => { setQ(v); setAiItems([]); setError(""); setSelected(null); }} />
      </div>
      {!searching && (
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
          {CUISINES.map((c) => <Pill key={c} theme={theme} active={cuisine === c} onClick={() => { setCuisine(c); setSelected(null); }} style={{ padding: "5px 10px", fontSize: 11, whiteSpace: "nowrap", flexShrink: 0 }}>{c}</Pill>)}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
        {list.map((it, i) => row(it, `l${i}`))}
        {searching && list.length === 0 && <div style={{ fontSize: 12, color: theme.muted }}>Not in the menu. Ask AI below.</div>}
        {aiItems.map((it, i) => row(it, `a${i}`))}
      </div>
      {searching && (
        <PrimaryBtn theme={theme} onClick={askAI} disabled={busy} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Sparkles size={14} /> {busy ? "Asking AI…" : `Find "${q.trim().slice(0, 24)}" with AI`}
        </PrimaryBtn>
      )}
      <ErrorText>{error}</ErrorText>
      {selected && (
        <div style={{ background: theme.surface2, borderRadius: 10, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 12, color: theme.muted }}>Quantity ({selected.unit})</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <IconBtn theme={theme} onClick={() => setQty((v) => Math.max(1, v - 1))}><Minus size={12} /></IconBtn>
              <span style={{ fontWeight: 700, fontSize: 14, minWidth: 16, textAlign: "center" }}>{qty}</span>
              <IconBtn theme={theme} onClick={() => setQty((v) => v + 1)}><Plus size={12} /></IconBtn>
            </div>
          </div>
          <div style={{ fontSize: 12, color: theme.muted }}>≈ {selected.calories * qty} kcal · P{selected.protein_g * qty} · C{selected.carbs_g * qty} · F{selected.fat_g * qty}</div>
          <PrimaryBtn theme={theme} onClick={() => { onAdd({ name: qty > 1 ? `${selected.name} ×${qty}` : selected.name, type, calories: selected.calories * qty, protein_g: selected.protein_g * qty, carbs_g: selected.carbs_g * qty, fat_g: selected.fat_g * qty }); setSelected(null); setQty(1); }}>Add to log</PrimaryBtn>
        </div>
      )}
    </div>
  );
}

/* ======================= Watch & health: steps, heart rate, sleep ======================= */
const isoDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() - offset); return d.toISOString().slice(0, 10); };
const HEALTH_FIELDS = [
  ["steps", "Steps", 0, 100000], ["heart_rate", "Heart rate (bpm)", 20, 250], ["sleep_hours", "Sleep (hours)", 0, 24],
  ["calories_burned", "Calories burned", 0, 10000], ["distance_km", "Distance (km)", 0, 200], ["active_minutes", "Active minutes", 0, 1440],
];

export function HealthSync({ theme }) {
  const date = isoDay(0);
  const [data, setData] = useState({});
  const [goal, setGoal] = useState(8000);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [live, setLive] = useState(null); // live BLE heart rate
  const [bleState, setBleState] = useState("idle");
  const bleRef = useRef(null);
  const fileRef = useRef(null);
  const inputStyle = inputStyleBase(theme);
  const canBle = typeof navigator !== "undefined" && !!navigator.bluetooth;

  const refreshHistory = async () => {
    const days = [];
    for (let i = 0; i < 7; i++) { const d = isoDay(i); const v = await loadJSON(`health:${d}`, null); days.push({ d, v }); }
    setHistory(days.reverse());
  };
  useEffect(() => { (async () => {
    setData((await loadJSON(`health:${date}`, {})) || {});
    const g = await loadJSON("health-goal", 8000); if (Number(g) > 0) setGoal(Number(g));
    refreshHistory();
  })(); return () => { try { bleRef.current && bleRef.current.gatt && bleRef.current.gatt.disconnect(); } catch (e) {} }; }, []); // eslint-disable-line

  const save = async (next) => { setData(next); await saveJSON(`health:${date}`, next); refreshHistory(); };
  const setField = (k, v) => { const next = { ...data }; if (v === "" || v == null) delete next[k]; else next[k] = Number(v); save(next); };

  const onScreenshot = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    setBusy(true); setError(""); setNote("");
    try {
      const b64 = await fileToBase64(f);
      const res = await callAI("health", { image: b64 });
      if (!res.ok) { setError(res.error); setBusy(false); return; }
      const d = res.data || {};
      if (d.is_health_screen === false) { setError("That doesn't look like a watch or health app screen."); setBusy(false); return; }
      const next = { ...data }; let n = 0;
      for (const [k, , lo, hi] of HEALTH_FIELDS) {
        const v = Number(d[k]);
        if (d[k] != null && Number.isFinite(v) && v >= lo && v <= hi) { next[k] = v; n++; }
      }
      if (n) { await save(next); setNote(`Read ${n} value${n > 1 ? "s" : ""} from your screenshot. Check them below.`); }
      else setError("I couldn't read any numbers. Try a clearer screenshot.");
    } catch (err) { setError("Couldn't read that image. Try again."); }
    setBusy(false);
  };

  const connectHR = async () => {
    setError(""); setBleState("connecting");
    try {
      const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      bleRef.current = dev;
      dev.addEventListener("gattserverdisconnected", () => { setBleState("idle"); });
      const server = await dev.gatt.connect();
      const svc = await server.getPrimaryService("heart_rate");
      const ch = await svc.getCharacteristic("heart_rate_measurement");
      await ch.startNotifications();
      ch.addEventListener("characteristicvaluechanged", (ev) => {
        const dv = ev.target.value; const flags = dv.getUint8(0);
        const bpm = flags & 1 ? dv.getUint16(1, true) : dv.getUint8(1);
        if (bpm > 20 && bpm < 250) setLive(bpm);
      });
      setBleState("connected");
    } catch (err) {
      setBleState("idle");
      if (err && err.name !== "NotFoundError") setError("Couldn't connect. On your watch, turn on 'Heart rate broadcast' (or similar), then try again.");
    }
  };
  const disconnectHR = () => { try { bleRef.current && bleRef.current.gatt && bleRef.current.gatt.disconnect(); } catch (e) {} setBleState("idle"); setLive(null); };

  const steps = Number(data.steps) || 0;
  const pct = Math.max(0, Math.min(100, Math.round((steps / goal) * 100)));
  const maxSteps = Math.max(goal, ...history.map((h) => Number(h.v && h.v.steps) || 0));

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Watch} right={<InfoButton theme={theme} title="Add your watch data" steps={["Open your watch app (Fitbit, Noise, boAt, Mi Fit, Apple Health, Samsung Health, Google Fit...).","Take a screenshot of today's steps, sleep or heart rate.","Tap \"Import from watch app screenshot\" here and pick it.","Live heart rate needs Chrome and a watch with heart rate broadcast turned on."]} />}>Health</SectionTitle>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <Footprints size={22} color={theme.accent} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{steps.toLocaleString()} <span style={{ fontSize: 12, fontWeight: 500, color: theme.muted }}>/ {goal.toLocaleString()} steps</span></div>
          <div style={{ height: 6, borderRadius: 4, background: theme.surface2, marginTop: 4, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: theme.accent }} /></div>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={onScreenshot} />
      <PrimaryBtn theme={theme} onClick={() => fileRef.current && fileRef.current.click()} disabled={busy} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 8 }}>
        <ImageIcon size={15} /> {busy ? "Reading screenshot…" : "Import from watch app screenshot"}
      </PrimaryBtn>
      {note && <AiSays theme={theme} text={note} style={{ marginBottom: 8 }} />}
      <ErrorText>{error}</ErrorText>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
        {HEALTH_FIELDS.map(([k, label, lo, hi]) => (
          <div key={k}>
            <Label theme={theme}>{label}</Label>
            <input style={inputStyle} type="number" inputMode="decimal" min={lo} max={hi} value={data[k] == null ? "" : data[k]} placeholder="—" onChange={(e) => setField(k, e.target.value)} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: theme.muted }}>Daily step goal</span>
        <input style={{ ...inputStyle, width: 90 }} type="number" value={goal} onChange={(e) => { const v = Math.max(0, Number(e.target.value) || 0); setGoal(v || 1); saveJSON("health-goal", v || 1); }} />
      </div>

      <div style={{ background: theme.surface2, borderRadius: 10, padding: 10, marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Heart size={16} color={theme.accent} />
          <div style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{bleState === "connected" ? (live ? `${live} bpm (live)` : "Connected, waiting for heart rate…") : "Live heart rate (Bluetooth)"}</div>
          {bleState === "connected"
            ? <>
                {live && <GhostBtn theme={theme} onClick={() => setField("heart_rate", live)} style={{ padding: "5px 9px", fontSize: 11 }}>Save</GhostBtn>}
                <GhostBtn theme={theme} onClick={disconnectHR} style={{ padding: "5px 9px", fontSize: 11 }}>Stop</GhostBtn>
              </>
            : <GhostBtn theme={theme} onClick={connectHR} disabled={!canBle || bleState === "connecting"} style={{ padding: "5px 9px", fontSize: 11 }}>{bleState === "connecting" ? "Connecting…" : "Connect"}</GhostBtn>}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 64 }}>
        {history.map((h) => { const v = Number(h.v && h.v.steps) || 0; return (
          <div key={h.d} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
            <div style={{ width: "100%", height: Math.max(3, Math.round((v / maxSteps) * 46)), background: v >= goal ? theme.accent : theme.surface2, border: `1px solid ${theme.border}`, borderRadius: 4 }} title={`${v} steps`} />
            <div style={{ fontSize: 9, color: theme.muted }}>{new Date(h.d + "T00:00:00").toLocaleDateString(undefined, { weekday: "narrow" })}</div>
          </div>); })}
      </div>
    </Card>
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
  const [say, setSay] = useState("");
  const photo = usePhoto();
  const inputStyle = inputStyleBase(theme);

  const analyze = async (b64, hint) => {
    setBusy(true); setError(""); setAdded(false);
    const res = await callAI("exercise", { image: b64, hint });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setResult(res.data);
    if (res.data && res.data.name) setSay(`This looks like ${res.data.name}. ${res.data.muscles ? "It works your " + (Array.isArray(res.data.muscles) ? res.data.muscles.join(", ") : res.data.muscles) + ". " : ""}I suggest ${clampInt(res.data.sets, 1, 10, 3)} sets of ${clampInt(res.data.reps, 1, 60, 10)} reps. You can change them before adding.`);
    setSets(clampInt(res.data?.sets, 1, 10, 3)); setReps(clampInt(res.data?.reps, 1, 60, 10));
  };
  const onPhoto = (b64) => { setImg(b64); setPreview(`data:image/jpeg;base64,${b64}`); setResult(null); analyze(b64); };
  const reset = () => { setSay(""); setImg(null); setPreview(null); setResult(null); setError(""); setAdded(false); };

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
        <AiSays theme={theme} text={say} />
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
    speakAI(res.text);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {allowImage && photo.input((b64) => setImg(b64), setError)}
      {thread.length === 0 && emptyHint && <div style={{ fontSize: 12, color: theme.muted }}>{emptyHint}</div>}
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
        <MicBtn theme={theme} value={input} onChange={setInput} />
        <PrimaryBtn theme={theme} disabled={busy || (!input.trim() && !img)} onClick={() => send()} style={{ padding: "9px 12px" }}><Send size={14} /></PrimaryBtn>
      </div>
      {thread.length > 0 && <button onClick={() => { setThread([]); setError(""); }} style={{ alignSelf: "flex-start", background: "none", border: "none", color: theme.muted, fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>Clear chat</button>}
    </div>
  );
}

export function DoubtSolver({ theme, subject }) {
  return (
    <ChatThread theme={theme} task="doubt" subject={subject} allowImage
      placeholder="Type your doubt…"
      quick={null} />
  );
}

/* ======================= Camera permission popup ======================= */
function CameraConsent({ theme, onAllow, onClose }) {
  return (
    <Popup theme={theme} title="Allow camera checks?" onClose={onClose} actions={<PrimaryBtn theme={theme} onClick={onAllow} style={{ padding: "8px 14px" }}>Allow</PrimaryBtn>}>
      Small snapshots from your camera are sent to an online AI service to check you. This app doesn't save them. The service may use them to improve its products.
    </Popup>
  );
}

/* ======================= Smart focus (camera distraction detection) ======================= */
function beep() { buzzer(); }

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
  const [askConsent, setAskConsent] = useState(false);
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
  const s = useRef({ running: false, busy: false, stream: null, timer: null, lastSig: null, lastApiAt: 0, lastState: "", bad: 0, phoneOkUntil: 0, pausedUntil: 0, note: "", lastAlertAt: 0, alertOpen: false, hiddenAt: 0, topic: "", ka: null, wake: null, awayT: null, alarmT: null, away: false }).current;
  s.topic = topic;

  useEffect(() => { (async () => { const c = await loadJSON("ai-camera-consent", null); if (c?.ok) setConsent(true); })(); }, []);

  const stopStream = () => { s.stream?.getTracks().forEach((t) => t.stop()); s.stream = null; if (videoRef.current) videoRef.current.srcObject = null; };
  const stopAway = () => { clearTimeout(s.awayT); clearInterval(s.alarmT); s.awayT = null; s.alarmT = null; s.away = false; closeAwayNotification(); };
  const stopAll = () => { s.running = false; clearInterval(s.timer); s.timer = null; stopAway(); stopStream(); try { s.wake && s.wake.release(); } catch (e) {} s.wake = null; if (s.ka) { s.ka.stop(); s.ka = null; } };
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

  const raiseAlert = (a) => { s.alertOpen = true; s.lastAlertAt = Date.now(); setAlertBox(a); if (s.ka) s.ka.alarm(); else beep(); setTimeout(() => speakAI(a.kind === "ask" ? a.question : a.message), 1500); };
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
    if (s.bad >= 2 || d.confidence >= 0.75) distract(d.state);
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
    const gap = Date.now() - s.lastApiAt;
    if (gap < 9000) return; // fastest safe pace for the free AI limit
    // Nothing changed since a "focused" result: skip the AI for a while (saves the free limit), but re-check at least every 30s
    if (s.lastState === "focused" && gap < 30000 && sigDiff(frame.sig, s.lastSig) < 6) {
      if (Date.now() - (s.lastCountAt || 0) > 9000) { s.lastCountAt = Date.now(); setCounts((cc) => ({ total: cc.total + 1, focused: cc.focused + 1 })); }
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

  // Leaving the app (other app, other browser tab, locked screen) = loud alert after 4 seconds, repeated until you come back.
  useEffect(() => {
    const onVis = () => {
      if (!s.running) return;
      if (document.hidden) {
        s.hiddenAt = Date.now();
        if (Date.now() < s.pausedUntil) return;
        clearTimeout(s.awayT);
        s.awayT = setTimeout(() => {
          if (!s.running || !document.hidden) return;
          s.away = true;
          onDistractionRef.current?.(1);
          const ring = () => { s.ka && s.ka.alarm(); notifyAway("Come back to focus", "You left your study session. Open Fit Tracker now."); };
          ring(); clearInterval(s.alarmT); s.alarmT = setInterval(ring, 5000);
        }, 4000);
        return;
      }
      s.ka && s.ka.resume();
      requestWake().then((w) => { if (s.running) s.wake = w; });
      const wasAway = s.away; stopAway();
      if (!s.hiddenAt) return;
      const secs = (Date.now() - s.hiddenAt) / 1000; s.hiddenAt = 0;
      if (wasAway) { s.lastAlertAt = Date.now(); setAlertBox({ kind: "distracted", message: `You were away for ${fmtSecs(secs)}.` }); s.alertOpen = true; }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []); // eslint-disable-line

  const start = async () => {
    if (!(await startCamera())) return;
    saveJSON("ai-camera-consent", { ok: true });
    try { if (!s.ka) s.ka = createKeepAlive(); } catch (e) { s.ka = null; }
    requestWake().then((w) => { if (s.running) s.wake = w; });
    try { if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
    Object.assign(s, { running: true, busy: false, lastSig: null, lastApiAt: 0, lastState: "", bad: 0, phoneOkUntil: 0, pausedUntil: 0, note: "", alertOpen: false, lastAlertAt: 0 });
    setRunning(true); setStatus(null); setAlertBox(null); setCounts({ total: 0, focused: 0 }); setAiError(""); setOnBreak(false);
    clearInterval(s.timer);
    s.timer = setInterval(() => checkRef.current?.(), 2000);
    setTimeout(() => checkRef.current?.(), 1500);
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
      <SectionTitle theme={theme} icon={Eye}>Smart focus</SectionTitle>
      {askConsent && <CameraConsent theme={theme} onClose={() => setAskConsent(false)} onAllow={() => { setConsent(true); saveJSON("ai-camera-consent", { ok: true, at: Date.now() }); setAskConsent(false); start(); }} />}

      <video ref={videoRef} playsInline muted style={{ display: running ? "block" : "none", width: 112, height: 84, objectFit: "cover", borderRadius: 10, transform: "scaleX(-1)", background: "#000", marginBottom: 10 }} />

      {!running ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <VoiceField theme={theme} style={inputStyle} placeholder="What are you studying? (optional) e.g. Physics" value={topic} onChange={setTopic} />
          <PrimaryBtn theme={theme} onClick={() => (consent ? start() : setAskConsent(true))} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Play size={14} /> Start smart focus</PrimaryBtn>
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

/* ======================= The AI tab ======================= */

/* ======================= Live workout coach (camera form check) ======================= */
function speak(text) {
  try {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.lang = "en-IN";
    window.speechSynthesis.speak(u);
  } catch (e) { /* voice not available */ }
}
const FORM_COLOR = { good: "#2fb344", fix: "#f59f00", rest: "#8a8f9c", away: "#8a8f9c", phone: "#e5484d", unclear: "#8a8f9c" };
const FORM_LABEL = { good: "Good form", fix: "Fix this", rest: "Resting", away: "Not in view", phone: "On phone", unclear: "Can't see well" };

export function WorkoutCoachAI({ theme, defaultExercise }) {
  const [askConsent, setAskConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [consent, setConsent] = useState(false);
  const [exercise, setExercise] = useState(defaultExercise || "");
  const [facing, setFacing] = useState("user");
  const [voice, setVoice] = useState(true);
  const [now, setNow] = useState(null);
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState({ checks: 0, good: 0, fix: 0, phone: 0 });
  const [summary, setSummary] = useState(null);
  const [camError, setCamError] = useState("");
  const [aiError, setAiError] = useState("");
  const videoRef = useRef(null);
  const s = useRef({ running: false, busy: false, stream: null, timer: null, lastSpoken: "", lastSpokeAt: 0, phoneRun: 0, issues: {}, exercise: "", voice: true, last: "" }).current;
  s.exercise = exercise; s.voice = voice;

  useEffect(() => { (async () => { const c = await loadJSON("ai-camera-consent", null); if (c && c.ok) setConsent(true); })(); }, []);
  const stopAll = () => {
    s.running = false; clearInterval(s.timer); s.timer = null;
    if (s.stream) s.stream.getTracks().forEach((t) => t.stop());
    s.stream = null; if (videoRef.current) videoRef.current.srcObject = null;
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  };
  useEffect(() => () => stopAll(), []); // eslint-disable-line

  const check = async () => {
    if (!s.running || s.busy || !videoRef.current) return;
    const frame = videoFrame(videoRef.current, 512, 0.6);
    if (!frame) return;
    s.busy = true;
    const res = await callAI("form", { image: frame.image, exercise: s.exercise, lastFeedback: s.last });
    s.busy = false;
    if (!s.running) return;
    if (!res.ok) { setAiError(res.error); return; }
    setAiError("");
    const d = res.data || {};
    setNow(d);
    s.last = d.feedback || s.last;
    setStats((p) => ({ checks: p.checks + 1, good: p.good + (d.state === "good" ? 1 : 0), fix: p.fix + (d.state === "fix" ? 1 : 0), phone: p.phone }));
    if (d.state === "fix" && d.issue) s.issues[d.issue] = (s.issues[d.issue] || 0) + 1;
    setLog((l) => (d.feedback && (d.state === "fix" || d.state === "phone") ? [{ t: Date.now(), state: d.state, text: d.feedback }, ...l].slice(0, 6) : l));

    let say = "";
    if (d.state === "phone") {
      s.phoneRun += 1;
      if (s.phoneRun === 2) { say = "Phone down. Focus on your set."; setStats((p) => ({ ...p, phone: p.phone + 1 })); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} }
    } else {
      s.phoneRun = 0;
      if (d.state === "fix" || d.state === "unclear") say = d.feedback;
      else if (d.state === "good" && Date.now() - s.lastSpokeAt > 40000) say = d.feedback || "Nice form.";
    }
    if (say && s.voice && say !== s.lastSpoken) { speak(say); s.lastSpoken = say; s.lastSpokeAt = Date.now(); }
  };

  const start = async () => {
    setCamError(""); setSummary(null); setLog([]); setNow(null); setAiError("");
    s.issues = {}; s.phoneRun = 0; s.lastSpoken = ""; s.last = "";
    setStats({ checks: 0, good: 0, fix: 0, phone: 0 });
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      s.stream = stream;
      const v = videoRef.current; v.srcObject = stream; await v.play().catch(() => {});
    } catch (e) {
      setCamError(e && e.name === "NotAllowedError" ? "Camera permission is blocked. Allow camera access for this site in your browser settings." : "Couldn't open the camera on this device.");
      return;
    }
    s.running = true; setRunning(true);
    setTimeout(check, 1500);
    s.timer = setInterval(check, 5000);
  };
  const stop = () => {
    const issues = Object.entries(s.issues).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    stopAll(); setRunning(false); setNow(null);
    setSummary((prev) => ({ issues }));
  };
  const acceptConsent = () => { setConsent(true); saveJSON("ai-camera-consent", { ok: true, at: Date.now() }); };
  const inputStyle = inputStyleBase(theme);
  const color = now ? FORM_COLOR[now.state] : theme.border;

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Eye}>Live workout coach</SectionTitle>
      {askConsent && <CameraConsent theme={theme} onClose={() => setAskConsent(false)} onAllow={() => { acceptConsent(); setAskConsent(false); start(); }} />}
      {(
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input style={{ ...inputStyle, flex: 1 }} placeholder="Exercise (optional) e.g. squat" value={exercise} onChange={(e) => setExercise(e.target.value)} />
            <select style={{ ...inputStyle, width: 110 }} value={facing} onChange={(e) => setFacing(e.target.value)} disabled={running}>
              <option value="user">Front cam</option><option value="environment">Back cam</option>
            </select>
          </div>
          <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: `3px solid ${color}`, background: "#000", display: running ? "block" : "none" }}>
            <video ref={videoRef} playsInline muted style={{ width: "100%", display: "block", transform: facing === "user" ? "scaleX(-1)" : "none" }} />
            {now && (
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "8px 10px", background: "rgba(0,0,0,0.65)", color: "#fff" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color }}>{FORM_LABEL[now.state]}{now.exercise ? ` · ${now.exercise}` : ""}</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{now.feedback}</div>
              </div>
            )}
          </div>
          <ErrorText>{camError || aiError}</ErrorText>
          <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
            {!running
              ? <PrimaryBtn theme={theme} onClick={() => (consent ? start() : setAskConsent(true))} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Play size={14} /> Start coaching</PrimaryBtn>
              : <PrimaryBtn theme={theme} onClick={stop} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><StopIcon size={14} /> Stop</PrimaryBtn>}
            <label style={{ fontSize: 12, color: theme.muted, display: "flex", alignItems: "center", gap: 4 }}><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Voice</label>
          </div>
          {running && <div style={{ fontSize: 11, color: theme.muted, marginTop: 6 }}>Checks: {stats.checks} · Good: {stats.good} · Fixes: {stats.fix} · Phone: {stats.phone}</div>}
          {log.length > 0 && (
            <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
              {log.map((l) => <div key={l.t} style={{ fontSize: 12, color: l.state === "phone" ? "#e5484d" : theme.text }}>• {l.text}</div>)}
            </div>
          )}
          {summary && !running && (
            <div style={{ marginTop: 10, background: theme.surface2, borderRadius: 10, padding: 10, fontSize: 13 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Session summary</div>
              <div style={{ color: theme.muted }}>{stats.checks} checks · {stats.good} good · {stats.fix} fixes · phone {stats.phone} time{stats.phone === 1 ? "" : "s"}.</div>
              {summary.issues.length > 0 ? <div style={{ marginTop: 4 }}>Work on: {summary.issues.join(", ")}.</div> : stats.checks > 0 ? <div style={{ marginTop: 4 }}>No repeated form problems. Nice work.</div> : null}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* ======================= Tickable question set (used before AI builds something) ======================= */
function QuestionSet({ theme, questions, answers, setAnswers, extra, setExtra, extraLabel }) {
  const pick = (q, o) => {
    const cur = answers[q.id] || [];
    if (q.multi) setAnswers({ ...answers, [q.id]: cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o] });
    else setAnswers({ ...answers, [q.id]: cur[0] === o ? [] : [o] });
  };
  return (
    <>
      {questions.map((q) => (
        <div key={q.id}>
          <Label theme={theme}>{q.label}{q.multi ? " (pick any)" : ""}</Label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {q.options.map((o) => <Pill key={o} theme={theme} active={(answers[q.id] || []).includes(o)} onClick={() => pick(q, o)} style={{ padding: "5px 11px", fontSize: 12 }}>{o}</Pill>)}
          </div>
        </div>
      ))}
      <div>
        <Label theme={theme}>{extraLabel || "Anything else?"}</Label>
        <VoiceField theme={theme} style={inputStyleBase(theme)} placeholder="Type or speak anything that helps (optional)" value={extra} onChange={setExtra} />
      </div>
    </>
  );
}
const answerMap = (questions, answers) => Object.fromEntries(questions.map((q) => [q.label, answers[q.id] && answers[q.id].length ? answers[q.id] : "no preference"]));

const HABIT_QS = [
  { id: "focus", label: "Focus areas", multi: true, options: ["Fitness", "Study", "Sleep", "Mindset", "Nutrition", "Productivity", "Hobbies", "Social"] },
  { id: "struggle", label: "Biggest struggles", multi: true, options: ["Procrastination", "Low energy", "Phone distraction", "Irregular sleep", "Staying consistent", "Stress"] },
  { id: "time", label: "Time available per day", options: ["15 min", "30 min", "1 hour", "2 hours or more"] },
  { id: "effort", label: "Effort level", options: ["Easy start", "Balanced", "Challenging"] },
  { id: "when", label: "Best times of day", multi: true, options: ["Morning", "Afternoon", "Evening", "Night"] },
  { id: "count", label: "Number of habits", options: ["3", "5", "8", "10", "12", "15", "20"] },
  { id: "busy", label: "How busy are your days?", options: ["Very busy", "Normal", "Flexible"] },
];
const TT_QS = [
  { id: "style", label: "Study style", options: ["Pomodoro (25/5)", "Long blocks (50/10)", "Mixed"] },
  { id: "focus", label: "Best focus time", multi: true, options: ["Early morning", "Morning", "Afternoon", "Evening", "Late night"] },
  { id: "priority", label: "Priority", options: ["Weakest subjects first", "Exam-near first", "Balanced"] },
  { id: "weekend", label: "Weekend plan", options: ["Same as weekdays", "Lighter", "Mostly rest", "Catch-up"] },
  { id: "include", label: "Include", multi: true, options: ["Meals", "Revision", "Hobbies", "Screen-free time", "Walk / exercise", "Reading"] },
  { id: "breaks", label: "Break length", options: ["Short (5 min)", "Medium (10 min)", "Long (15-20 min)"] },
  { id: "travel", label: "Travel time each day", options: ["None", "Under 30 min", "30-60 min", "Over 1 hour"] },
];


const ASK = {
  focus: "Which areas do you want to improve?", struggle: "What do you struggle with most?", time: "How much time can you give each day?", effort: "How hard should we go?",
  when: "When are you most free?", count: "How many habits do you want?", busy: "How busy are your days?",
  style: "How do you like to study?", priority: "What should I prioritise?", weekend: "What about weekends?", include: "What else should I include?", breaks: "How long should your breaks be?", travel: "How much time do you spend travelling each day?",
};
const toIv = (qs) => qs.map((q) => ({ ...q, type: "choice", label: ASK[q.id] || q.label }));
const HABIT_IV = [
  { id: "wake", type: "time", label: "What time do you usually wake up?", def: "06:30" },
  { id: "sleep", type: "time", label: "And what time do you go to sleep?", def: "22:30" },
  { id: "role", type: "choice", label: "What do you do most of the day?", options: ["School student", "College student", "Working", "Student and working", "Home / other"] },
  { id: "hasBusy", type: "choice", label: "Do you have fixed class or work hours?", options: ["Yes", "No"] },
  { id: "busyFrom", type: "time", label: "When do they start?", def: "09:00", when: (a) => (a.hasBusy || [])[0] === "Yes" },
  { id: "busyTo", type: "time", label: "When do they end?", def: "17:00", when: (a) => (a.hasBusy || [])[0] === "Yes" },
  { id: "hasTuition", type: "choice", label: "Do you have tuition or online classes after school or college?", options: ["Yes", "No"], when: (a) => /student/i.test((a.role || [])[0] || "") },
  { id: "tutFrom", type: "time", label: "When do they start?", def: "17:00", when: (a) => /student/i.test((a.role || [])[0] || "") && (a.hasTuition || [])[0] === "Yes" },
  { id: "tutTo", type: "time", label: "When do they end?", def: "19:00", when: (a) => /student/i.test((a.role || [])[0] || "") && (a.hasTuition || [])[0] === "Yes" },
  { id: "mainGoal", type: "choice", label: "What is the ONE thing you want most right now?", options: ["Lose weight", "Build muscle", "Score better in studies", "More energy", "Better sleep", "Less stress", "Be more disciplined", "Build a career skill"] },
  { id: "mode", type: "choice", label: "What do you want to do?", options: ["Build good habits", "Quit bad habits", "Both"] },
  { id: "quit", type: "text", label: "Which bad habit do you want to quit?", placeholder: "e.g. late-night phone, junk food, smoking", when: (a) => (a.mode || [])[0] !== "Build good habits" },
  ...toIv(HABIT_QS),
  { id: "extra", type: "text", label: "Anything else you want me to know?", placeholder: "e.g. exam in March, knee pain, vegetarian" },
];
const TT_IV = [
  { id: "wake", type: "time", label: "What time do you wake up?", def: "06:00" },
  { id: "sleep", type: "time", label: "What time do you go to bed?", def: "22:30" },
  { id: "hasClass", type: "choice", label: "Do you have school, college or work hours?", options: ["Yes", "No"] },
  { id: "classFrom", type: "time", label: "When do they start?", def: "09:00", when: (a) => (a.hasClass || [])[0] !== "No" },
  { id: "classTo", type: "time", label: "When do they end?", def: "16:00", when: (a) => (a.hasClass || [])[0] !== "No" },
  { id: "classDays", type: "choice", label: "Which days?", options: ["Mon-Fri", "Mon-Sat", "Mon-Thu"], when: (a) => (a.hasClass || [])[0] !== "No" },
  { id: "subjects", type: "text", label: "Which subjects are you studying?", placeholder: "Maths, Physics, English" },
  { id: "goalText", type: "text", label: "Do you have an exam or goal?", placeholder: "e.g. Board exam in March" },
  { id: "studyHours", type: "choice", label: "How many hours of self-study each day?", options: ["1 hour", "2 hours", "3 hours", "4 hours", "5 hours", "6 hours"] },
  { id: "workoutTime", type: "choice", label: "When do you want to work out?", options: ["Morning", "Evening", "No workout"] },
  ...toIv(TT_QS),
  { id: "extra", type: "text", label: "Anything else you want me to know?", placeholder: "Anything that helps" },
];
const PLAN_IV = [
  { id: "goal", type: "choice", label: "What is your main goal?", options: ["Fat loss", "Build muscle", "Get stronger", "Stamina", "Stay fit", "Athletic performance", "Flexibility"] },
  { id: "level", type: "choice", label: "What is your fitness level?", options: ["Beginner", "Intermediate", "Advanced"] },
  { id: "styles", type: "choice", multi: true, label: "Which workout styles do you like?", options: ["Mix it up", "All styles", "Gym / bodybuilding", "Calisthenics", "Hybrid", "Powerlifting", "CrossFit / functional", "HIIT", "Running / endurance", "Boxing / martial arts", "Yoga / mobility", "Pilates", "Kettlebell", "Resistance bands", "Street workout", "Dance / Zumba", "Swimming", "Cycling", "Sports training"] },
  { id: "equipment", type: "choice", multi: true, label: "What equipment do you have?", options: ["Full gym", "Dumbbells", "Barbell and bench", "Kettlebells", "Resistance bands", "Pull-up bar", "Cardio machines", "Outdoors / park", "Bodyweight only"] },
  { id: "days", type: "choice", label: "How many days a week can you train?", options: ["1", "2", "3", "4", "5", "6", "7"] },
  { id: "minutes", type: "choice", label: "How long is each session?", options: ["20 min", "30 min", "45 min", "60 min", "75 min", "90 min", "120 min"] },
  { id: "avoid", type: "choice", multi: true, label: "Any body parts to protect?", options: ["Knees", "Lower back", "Shoulders", "Neck", "Wrists", "Elbows", "Hips", "Ankles"] },
  { id: "notes", type: "text", label: "Any injuries or other things to skip?", placeholder: "Anything else that helps" },
  { id: "photo", type: "photo", label: "Add a photo of your body, gym or equipment? It is optional." },
];

/* ======================= Daily habits with times (AI) ======================= */
export function HabitPlanner({ theme, ctx, habits, addHabits }) {
  const [open, setOpen] = useState(false);
  const [wake, setWake] = useState("06:30");
  const [sleep, setSleep] = useState("22:30");
  const [goals, setGoals] = useState("");
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState([]);
  const [say, setSay] = useState("");
  const [iv, setIv] = useState(false);
  const inputStyle = inputStyleBase(theme);
  const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t));

  const generate = async (o) => {
    setBusy(true); setError(""); setList([]);
    const one = (k) => { const v = o && o[k]; return Array.isArray(v) ? v.join(", ") : v || ""; };
    const sn = (ctx && ctx.snapshot) || {};
    const res = await callAI("habits", {
      wakeTime: one("wake") || wake, sleepTime: one("sleep") || sleep, answers: answerMap(HABIT_QS, o || answers), anythingElse: String(o && o.extra != null ? o.extra : goals).slice(0, 300),
      existing: habits.map((h) => h.name).slice(0, 20), age: ctx && ctx.age, role: one("role"), mainGoal: one("mainGoal"), mode: one("mode"), quit: one("quit"),
      busyFrom: one("hasBusy") === "Yes" ? one("busyFrom") : "", busyTo: one("hasBusy") === "Yes" ? one("busyTo") : "",
      tuitionFrom: one("hasTuition") === "Yes" ? one("tutFrom") : "", tuitionTo: one("hasTuition") === "Yes" ? one("tutTo") : "",
      body: { heightCm: sn.heightCm || null, weightKg: sn.weightKg || null }, goals: (sn.goals || []).slice(0, 5), workout: sn.todaysWorkout && sn.todaysWorkout.name,
    });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const items = (Array.isArray(res.data && res.data.habits) ? res.data.habits : []).slice(0, 20)
      .map((h, i) => ({ key: i, name: String(h.name || "").slice(0, 50), cat: ["Health", "Fitness", "Mind", "Study", "Sleep", "Work", "Social"].includes(h.category) ? h.category : "Other", time: validTime(h.time) ? h.time : "" })).filter((h) => h.name)
      .sort((x, y) => String(x.time || "99").localeCompare(String(y.time || "99")));
    if (!items.length) setError("AI didn't return any habits. Try again.");
    else setSay(`Here are ${items.length} habits for you: ${items.slice(0, 4).map((h) => h.name).join(", ")}${items.length > 4 ? " and more" : ""}. Change any name or time, remove the ones you do not want, then add them.`);
    setList(items);
  };
  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Sparkles}>AI habit schedule</SectionTitle>
      {!open ? (
        <PrimaryBtn theme={theme} onClick={() => { setOpen(true); setIv(true); }} style={{ width: "100%" }}>Create with AI</PrimaryBtn>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {iv && <AiInterview theme={theme} name={ctx && ctx.profile && ctx.profile.name} role="habit coach" questions={HABIT_IV} doneLabel="Build my habits" onClose={() => { setIv(false); setOpen(false); }} onDone={(a) => { setIv(false); generate(a); }} />}
          {busy && <div style={{ fontSize: 13, color: theme.muted }}>Building your habits…</div>}
          {!iv && !busy && <GhostBtn theme={theme} onClick={() => setIv(true)}>Ask me again</GhostBtn>}
          <ErrorText>{error}</ErrorText>
          {list.length > 0 && <AiSays theme={theme} text={say} />}
          {list.map((h) => (
            <div key={h.key} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", background: theme.surface2, borderRadius: 10, padding: 8 }}>
              <input style={{ ...inputStyle, flex: 1 }} value={h.name} onChange={(e) => setList(list.map((x) => x.key === h.key ? { ...x, name: e.target.value } : x))} />
              <TimeInput theme={theme} value={h.time} onChange={(v) => setList(list.map((x) => x.key === h.key ? { ...x, time: v } : x))} />
              <IconBtn theme={theme} danger onClick={() => setList(list.filter((x) => x.key !== h.key))}><X size={12} /></IconBtn>
            </div>
          ))}
          {list.length > 0 && <PrimaryBtn theme={theme} onClick={() => { addHabits(list.map((h) => ({ name: h.name.trim(), cat: h.cat, remindAt: validTime(h.time) ? h.time : null })).filter((h) => h.name)); setList([]); setOpen(false); }}>Add {list.length} habits (with reminders)</PrimaryBtn>}
        </div>
      )}
    </Card>
  );
}

/* ======================= AI weekly workout planner (asks, builds, you approve) ======================= */
function normalizePlan(plan) {
  if (!plan || typeof plan !== "object") return null;
  const out = {}; let trainDays = 0;
  DAY_KEYS.forEach((d) => {
    const p = plan[d] || {};
    const exercises = (Array.isArray(p.exercises) ? p.exercises : []).slice(0, 10).map((e) => ({
      name: String(e.name || "Exercise").slice(0, 50), sets: clampInt(e.sets, 1, 10, 3), reps: clampInt(e.reps, 1, 60, 10),
    }));
    if (exercises.length) trainDays++;
    out[d] = { name: exercises.length ? String(p.name || "Workout").slice(0, 30) : "Rest", exercises };
  });
  return trainDays > 0 ? out : null;
}

export function AiWeekPlanner({ theme, ctx, plan, savePlan }) {
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState("Build muscle");
  const [level, setLevel] = useState("Beginner");
  const [days, setDays] = useState(4);
  const [equipment, setEquipment] = useState(["Full gym"]);
  const [styles, setStyles] = useState(["Mix it up"]);
  const [avoid, setAvoid] = useState([]);
  const [minutes, setMinutes] = useState(60);
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);   // { b64, url }
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [sel, setSel] = useState({});        // "Mon:0" -> true
  const [added, setAdded] = useState({});    // day -> true
  const [say, setSay] = useState("");
  const [iv, setIv] = useState(false);
  const inputStyle = inputStyleBase(theme);

  const generate = async (o) => {
    setBusy(true); setError(""); setPreview(null); setAdded({});
    const pick1 = (v, d) => (Array.isArray(v) && v.length ? v[0] : d);
    const g = o ? { goal: pick1(o.goal, goal), level: pick1(o.level, level), styles: o.styles && o.styles.length ? o.styles : ["Mix it up"], equipment: o.equipment && o.equipment.length ? o.equipment : equipment, days: Number(pick1(o.days, days)) || days, minutes: Number(String(pick1(o.minutes, minutes)).replace(/\D/g, "")) || minutes, avoid: o.avoid || [], notes: o.notes || "", photo: o.photo || null }
      : { goal, level, styles, equipment, days, minutes, avoid, notes, photo };
    const res = await callAI("plan", { image: g.photo ? g.photo.b64 : undefined, input: { goal: g.goal, level: g.level, styles: g.styles, equipment: g.equipment, daysPerWeek: g.days, minutesPerSession: g.minutes, avoid: g.avoid, notes: String(g.notes).slice(0, 300), profile: { age: ctx && ctx.age, heightCm: ctx && ctx.profile && ctx.profile.heightCm, weightKg: ctx && ctx.profile && ctx.profile.weightKg } } });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const norm = normalizePlan(res.data && res.data.plan);
    if (!norm) { setError("The plan wasn't usable. Try again."); return; }
    const all = {};
    DAY_KEYS.forEach((d) => norm[d].exercises.forEach((_, i) => { all[`${d}:${i}`] = true; }));
    setSel(all); setPreview(norm);
    const dn = DAY_KEYS.filter((d) => norm[d].exercises.length);
    setSay(`Your week is ready: ${dn.length} training day${dn.length === 1 ? "" : "s"}, ${dn.map((d) => `${d} ${norm[d].name}`).slice(0, 5).join(", ")}. You can edit any exercise, sets or reps, then add all, only the ticked ones, or one day at a time.`);
  };

  const addPicked = (onlyDay, all) => {
    const stamp = Date.now();
    const merged = { ...(plan || {}) };
    const newAdded = { ...added };
    DAY_KEYS.forEach((d, di) => {
      if (onlyDay && d !== onlyDay) return;
      const picked = preview[d].exercises.filter((_, i) => all || sel[`${d}:${i}`]);
      if (!picked.length) return;
      const cur = merged[d] || { name: "", exercises: [] };
      const have = new Set((cur.exercises || []).map((e) => String(e.name).toLowerCase()));
      const fresh = picked.filter((e) => !have.has(e.name.toLowerCase())).map((e, i) => ({ id: `e${stamp}${di}${i}`, ...e }));
      merged[d] = { name: (cur.exercises || []).length && cur.name && cur.name !== "Rest" ? cur.name : preview[d].name, exercises: [...(cur.exercises || []), ...fresh] };
      newAdded[d] = true;
    });
    savePlan(merged); setAdded(newAdded);
  };
  const editEx = (d, i, patch) => setPreview({ ...preview, [d]: { ...preview[d], exercises: preview[d].exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) } });
  const delEx = (d, i) => {
    const ex = preview[d].exercises.filter((_, j) => j !== i);
    const ns = { ...sel }; preview[d].exercises.forEach((_, j) => { delete ns[`${d}:${j}`]; }); ex.forEach((_, j) => { ns[`${d}:${j}`] = !!sel[`${d}:${j >= i ? j + 1 : j}`]; });
    setSel(ns); setPreview({ ...preview, [d]: { ...preview[d], exercises: ex } });
  };
  const addEx = (d) => { const n = preview[d].exercises.length; setSel({ ...sel, [`${d}:${n}`]: true }); setPreview({ ...preview, [d]: { ...preview[d], exercises: [...preview[d].exercises, { name: "New exercise", sets: 3, reps: 10 }] } }); };
  const toggleIn = (list, setList, v, single) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const pickStyle = (v) => {
    if (v === "Mix it up" || v === "All styles") { setStyles([v]); return; }
    const base = styles.filter((x) => x !== "Mix it up" && x !== "All styles");
    setStyles(base.includes(v) ? (base.filter((x) => x !== v).length ? base.filter((x) => x !== v) : ["Mix it up"]) : [...base, v]);
  };
  const onPhoto = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    try { setPhoto({ b64: await fileToBase64(f), url: URL.createObjectURL(f) }); } catch (err) { setError("Couldn't read that photo."); }
  };
  const chip = (label, on, onClick) => <Pill key={label} theme={theme} active={on} onClick={onClick} style={{ padding: "5px 11px", fontSize: 12 }}>{label}</Pill>;
  const tickedCount = Object.values(sel).filter(Boolean).length;
  const toggleDay = (d, on) => { const n = { ...sel }; preview[d].exercises.forEach((_, i) => { n[`${d}:${i}`] = on; }); setSel(n); };
  const selectAll = (on) => { const n = {}; DAY_KEYS.forEach((d) => preview[d].exercises.forEach((_, i) => { n[`${d}:${i}`] = on; })); setSel(n); };

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Sparkles}>AI workout plan</SectionTitle>
      {!open ? (
        <PrimaryBtn theme={theme} onClick={() => { setOpen(true); setIv(true); }} style={{ width: "100%" }}>Create with AI</PrimaryBtn>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {iv && <AiInterview theme={theme} name={ctx && ctx.profile && ctx.profile.name} role="personal trainer" questions={PLAN_IV} doneLabel="Build my week" onClose={() => { setIv(false); setOpen(false); }} onDone={(a) => { setIv(false); generate(a); }} />}
          {busy && <div style={{ fontSize: 13, color: theme.muted }}>Building your week…</div>}
          {!iv && !busy && <GhostBtn theme={theme} onClick={() => setIv(true)}>{preview ? "Ask me again" : "Start questions"}</GhostBtn>}
          <ErrorText>{error}</ErrorText>

          {preview && (
            <>
              <AiSays theme={theme} text={say} />
              <div style={{ display: "flex", gap: 8 }}>
                <PrimaryBtn theme={theme} style={{ flex: 1 }} onClick={() => { selectAll(true); addPicked(null, true); }}>Add all</PrimaryBtn>
                <GhostBtn theme={theme} style={{ flex: 1 }} disabled={!tickedCount} onClick={() => addPicked(null)}>Add ticked ({tickedCount})</GhostBtn>
              </div>
              {DAY_KEYS.filter((d) => preview[d].exercises.length).map((d) => {
                const n = preview[d].exercises.length; const on = preview[d].exercises.filter((_, i) => sel[`${d}:${i}`]).length;
                return (
                  <div key={d} style={{ background: theme.surface2, borderRadius: 10, padding: "8px 10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <input type="checkbox" checked={on === n} onChange={(e) => toggleDay(d, e.target.checked)} />
                      <div style={{ flex: 1, fontSize: 13, fontWeight: 700 }}>{d} · {preview[d].name}</div>
                      <GhostBtn theme={theme} disabled={!on || added[d]} onClick={() => addPicked(d)} style={{ padding: "4px 10px", fontSize: 11 }}>{added[d] ? "Added ✓" : "Add day"}</GhostBtn>
                    </div>
                    {preview[d].exercises.map((e, i) => (
                      <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", padding: "3px 0" }}>
                        <input type="checkbox" checked={!!sel[`${d}:${i}`]} onChange={(ev) => setSel({ ...sel, [`${d}:${i}`]: ev.target.checked })} />
                        <input style={{ ...inputStyle, flex: 1, minWidth: 0, padding: "5px 8px", fontSize: 12 }} value={e.name} onChange={(ev) => editEx(d, i, { name: ev.target.value })} />
                        <input style={{ ...inputStyle, width: 42, padding: "5px 4px", fontSize: 12, textAlign: "center" }} type="number" value={e.sets} onChange={(ev) => editEx(d, i, { sets: Number(ev.target.value) })} />
                        <span style={{ color: theme.muted, fontSize: 12 }}>×</span>
                        <input style={{ ...inputStyle, width: 42, padding: "5px 4px", fontSize: 12, textAlign: "center" }} type="number" value={e.reps} onChange={(ev) => editEx(d, i, { reps: Number(ev.target.value) })} />
                        <IconBtn theme={theme} danger onClick={() => delEx(d, i)}><X size={12} /></IconBtn>
                      </div>
                    ))}
                    <button onClick={() => addEx(d)} style={{ background: "none", border: "none", color: theme.accent, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: "4px 0" }}>+ Add exercise</button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </Card>
  );
}

/* ======================= AI timetable (Habits tab) with tick-off ======================= */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS = ["study", "class", "workout", "meal", "rest", "sleep", "free"];
export const TICK_KINDS = ["study", "class", "workout", "meal", "rest"];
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

export function TimetableCard({ theme, ctx, plan, onTick, onSaved }) {
  const [open, setOpen] = useState(false);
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
  const [ttAnswers, setTtAnswers] = useState({});
  const [ttExtra, setTtExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [say, setSay] = useState("");
  const [iv, setIv] = useState(false);
  const [selDay, setSelDay] = useState(todayKey());
  const [done, setDone] = useState([]);
  const date = isoDay(0);
  const inputStyle = inputStyleBase(theme);

  useEffect(() => { (async () => {
    const t = await loadJSON("timetable", null); if (t && t.week) setSaved(t);
    const d = await loadJSON(`timetable-log:${date}`, []); if (Array.isArray(d)) setDone(d);
  })(); }, []); // eslint-disable-line

  const generate = async (o) => {
    setBusy(true); setError("");
    const g = o ? {
      wake: o.wake, sleep: o.sleep, hasClass: (o.hasClass || [])[0] !== "No", classFrom: o.classFrom, classTo: o.classTo, classDays: (o.classDays || [])[0] || "Mon-Fri",
      subjects: o.subjects || "", goalText: o.goalText || "", studyHours: Number(String((o.studyHours || [])[0] || "3").replace(/\D/g, "")) || 3, workoutTime: (o.workoutTime || [])[0] || "Evening", answers: o, extra: o.extra || "",
    } : { wake, sleep, hasClass, classFrom, classTo, classDays, subjects, goalText, studyHours, workoutTime, answers: ttAnswers, extra: ttExtra };
    const workoutDays = DAY_KEYS.filter((d) => ((plan && plan[d] && plan[d].exercises) || []).length > 0);
    const input = {
      wakeTime: g.wake, bedTime: g.sleep, classes: g.hasClass ? { from: g.classFrom, to: g.classTo, days: g.classDays } : null,
      subjects: String(g.subjects).split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12), goalOrExam: g.goalText,
      selfStudyHoursPerDay: g.studyHours, workoutDays: g.workoutTime === "No workout" ? [] : workoutDays, workoutPreferredTime: g.workoutTime, age: ctx && ctx.age,
      answers: answerMap(TT_QS, g.answers), anythingElse: String(g.extra).slice(0, 300),
    };
    const res = await callAI("timetable", { input });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const week = normalizeWeek(res.data && res.data.week);
    if (!week) { setError("The timetable wasn't usable. Try again."); return; }
    const summary = String((res.data && res.data.summary) || "").slice(0, 200);
    setDraft(week); setOpen(false); setSelDay(todayKey());
    setSay(`Your timetable is ready. ${summary} Look through each day, change any time, title or type, add or remove blocks, then press Save.`);
  };
  const updBlock = (i, patch) => setDraft({ ...draft, [selDay]: draft[selDay].map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const delBlock = (i) => setDraft({ ...draft, [selDay]: draft[selDay].filter((_, j) => j !== i) });
  const addBlock = () => setDraft({ ...draft, [selDay]: [...(draft[selDay] || []), { start: "09:00", end: "10:00", title: "New block", kind: "free" }] });
  const copyDay = (d) => setDraft({ ...draft, [d]: (draft[selDay] || []).map((b) => ({ ...b })) });
  const saveDraft = () => {
    const week = {};
    DAY_KEYS.forEach((d) => { week[d] = (draft[d] || []).filter((b) => TIME_RE.test(b.start) && TIME_RE.test(b.end) && String(b.title || "").trim()).map((b) => ({ start: b.start, end: b.end, title: String(b.title).trim().slice(0, 80), kind: KINDS.includes(b.kind) ? b.kind : "free" })).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 30); });
    const next = { week, summary: (saved && saved.summary) || "", createdAt: Date.now() };
    setSaved(next); saveJSON("timetable", next); onSaved && onSaved(next); setDraft(null); setSay("");
  };

  const key = (b) => `${b.start}|${b.title}`;
  const toggle = (b) => {
    const k = key(b); const on = !done.includes(k);
    const next = on ? [...done, k] : done.filter((x) => x !== k);
    setDone(next); saveJSON(`timetable-log:${date}`, next); onTick && onTick(date, on ? 1 : -1);
  };
  const weekView = draft || (saved && saved.week);
  const dayBlocks = (weekView && weekView[selDay]) || [];
  const kindColor = (k) => ({ study: theme.accent, class: theme.accent2, workout: theme.accent3, meal: theme.accent4 || theme.accent2 }[k] || theme.muted);
  const isToday = selDay === todayKey();

  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={CalendarClock} right={<div style={{ display: "flex", gap: 6 }}>{saved && !draft && <GhostBtn theme={theme} onClick={() => setDraft(JSON.parse(JSON.stringify(saved.week)))} style={{ padding: "4px 10px", fontSize: 11 }}>Edit</GhostBtn>}<GhostBtn theme={theme} onClick={() => { const n = !open; setOpen(n); setIv(n); }} style={{ padding: "4px 10px", fontSize: 11 }}>{open ? "Close" : "Create with AI"}</GhostBtn></div>}>Timetable</SectionTitle>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {iv && <AiInterview theme={theme} name={ctx && ctx.profile && ctx.profile.name} role="study and routine planner" questions={TT_IV} doneLabel="Build my timetable" onClose={() => { setIv(false); setOpen(false); }} onDone={(a) => { setIv(false); generate(a); }} />}
          {busy && <div style={{ fontSize: 13, color: theme.muted }}>Building your timetable…</div>}
          {!iv && !busy && <GhostBtn theme={theme} onClick={() => setIv(true)}>Ask me again</GhostBtn>}
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {draft && <AiSays theme={theme} text={say} style={{ marginBottom: 8 }} />}
      {weekView ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
            {DAY_KEYS.map((d) => <Pill key={d} theme={theme} active={selDay === d} onClick={() => setSelDay(d)} style={{ padding: "6px 12px", fontSize: 12 }}>{d}{d === todayKey() ? " •" : ""}</Pill>)}
          </div>
          {dayBlocks.length === 0 && <div style={{ fontSize: 13, color: theme.muted }}>Nothing scheduled.</div>}
          {draft && dayBlocks.map((b, i) => (
            <div key={i} style={{ background: theme.surface2, borderRadius: 10, padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <TimeInput theme={theme} value={b.start} onChange={(v) => updBlock(i, { start: v })} />
                <span style={{ color: theme.muted }}>–</span>
                <TimeInput theme={theme} value={b.end} onChange={(v) => updBlock(i, { end: v })} />
                <IconBtn theme={theme} danger onClick={() => delBlock(i)}><X size={12} /></IconBtn>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <input style={{ ...inputStyle, flex: 1, minWidth: 0 }} value={b.title} onChange={(e) => updBlock(i, { title: e.target.value })} />
                <select style={{ ...inputStyle, width: 92 }} value={b.kind} onChange={(e) => updBlock(i, { kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
              </div>
            </div>
          ))}
          {draft && (
            <>
              <button onClick={addBlock} style={{ background: "none", border: `1px dashed ${theme.border}`, color: theme.accent, borderRadius: 10, padding: "8px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>+ Add block to {selDay}</button>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: theme.muted }}>Copy {selDay} to:</span>
                {DAY_KEYS.filter((d) => d !== selDay).map((d) => <Pill key={d} theme={theme} onClick={() => copyDay(d)} style={{ padding: "3px 9px", fontSize: 11 }}>{d}</Pill>)}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <PrimaryBtn theme={theme} style={{ flex: 1 }} onClick={saveDraft}>Save timetable</PrimaryBtn>
                <GhostBtn theme={theme} onClick={() => { setDraft(null); setSay(""); }}>Cancel</GhostBtn>
              </div>
            </>
          )}
          {!draft && dayBlocks.map((b, i) => {
            const tickable = isToday && TICK_KINDS.includes(b.kind); const on = done.includes(key(b));
            return (
              <div key={i} onClick={tickable ? () => toggle(b) : undefined} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 10px", borderRadius: 10, background: theme.surface2, cursor: tickable ? "pointer" : "default", opacity: on ? 0.6 : 1 }}>
                {tickable
                  ? <span style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${on ? theme.accent : theme.border}`, background: on ? theme.accent : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{on && <Check size={12} color="#fff" />}</span>
                  : <span style={{ width: 8, height: 8, borderRadius: "50%", background: kindColor(b.kind), flexShrink: 0, margin: "0 5px" }} />}
                <span style={{ fontSize: 11, color: theme.muted, width: 128, flexShrink: 0 }}>{fmt12(b.start)} – {fmt12(b.end)}</span>
                <span style={{ fontSize: 13, textDecoration: on ? "line-through" : "none" }}>{b.title}</span>
              </div>
            );
          })}
        </div>
      ) : !open && <div style={{ fontSize: 13, color: theme.muted }}>No timetable yet.</div>}
    </Card>
  );
}

/* ======================= AI inside the Train tab ======================= */
export function WorkoutCoach(props) { return <PoseCoach {...props} Fallback={WorkoutCoachAI} Consent={CameraConsent} />; }

export function WorkoutAI({ theme, ctx, plan, savePlan, exerciseName }) {
  return (
    <>
      <AiWeekPlanner theme={theme} ctx={ctx} plan={plan} savePlan={savePlan} />
      <WorkoutCoach theme={theme} defaultExercise={exerciseName} />
    </>
  );
}

/* ======================= Health tab (watch data) ======================= */
export function HealthTab({ theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <HealthSync theme={theme} />
    </div>
  );
}

export function AiTab({ theme, ctx }) {
  const [subject, setSubject] = useState("");
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Sparkles}>AI coach</SectionTitle>
        <ChatThread theme={theme} task="chat" context={ctx.snapshot}
          placeholder="Ask your coach anything…"
          quick={["Review my day", "What should I eat next?", "I'm low on energy", "Plan my evening"]} />
      </Card>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={GraduationCap}>Study doubts</SectionTitle>
        <div style={{ marginBottom: 10 }}><VoiceField theme={theme} style={inputStyle} placeholder="Subject (optional) e.g. Chemistry" value={subject} onChange={setSubject} /></div>
        <DoubtSolver theme={theme} subject={subject} />
      </Card>
    </div>
  );
}
