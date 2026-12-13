import React, { useState, useEffect, useMemo } from "react";
import { Flame, Plus, Check, Trash2, Pencil, X, Repeat } from "lucide-react";
import { Card, SectionTitle, PrimaryBtn, GhostBtn, IconBtn, inputStyleBase, TimeInput, fmt12 } from "./ui";
import { loadJSON } from "./lib/storage";

export const CATS = { Health: "#22c55e", Fitness: "#f97316", Mind: "#a78bfa", Study: "#38bdf8", Sleep: "#6366f1", Work: "#eab308", Social: "#ec4899", Other: "" };
const dayStr = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() - offset); return d.toISOString().slice(0, 10); };
const dayLetter = (offset) => { const d = new Date(); d.setDate(d.getDate() - offset); return "SMTWTFS"[d.getDay()]; };
const created = (h) => { const n = Number(String(h.id).slice(1, 14)); return Number.isFinite(n) ? n : 0; };
const existedOn = (h, offset) => { const d = new Date(); d.setDate(d.getDate() - offset); d.setHours(23, 59, 59, 999); return created(h) <= d.getTime(); };
const group = (h) => { if (!h.remindAt) return "Anytime"; const hr = Number(h.remindAt.slice(0, 2)); return hr < 12 ? "Morning" : hr < 17 ? "Afternoon" : "Evening"; };
const GROUPS = ["Morning", "Afternoon", "Evening", "Anytime"];

function Ring({ pct, size = 92, stroke = 9, color, track, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))} style={{ transition: "stroke-dashoffset .5s" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>{children}</div>
    </div>
  );
}

export default function HabitsPro({ theme, habits, habitLog, toggleHabit, addHabit, updateHabit, deleteHabit, ReminderControl }) {
  const [hist, setHist] = useState({});
  const [name, setName] = useState(""); const [cat, setCat] = useState("Health"); const [time, setTime] = useState("");
  const [editId, setEditId] = useState(null); const [draft, setDraft] = useState(null);
  const inputStyle = inputStyleBase(theme);
  const today = dayStr();

  useEffect(() => {
    let alive = true;
    (async () => {
      const m = {};
      for (let i = 1; i < 60; i++) { const d = dayStr(i); const v = await loadJSON(`habit-log:${d}`, null); if (v && Array.isArray(v.completed)) m[d] = v.completed; }
      if (alive) setHist(m);
    })();
    return () => { alive = false; };
  }, [today]);

  const doneOn = (h, off) => (off === 0 ? habitLog.completed.includes(h.id) : !!(hist[dayStr(off)] && hist[dayStr(off)].includes(h.id)));
  const dayPct = (off) => { const hs = habits.filter((h) => existedOn(h, off)); if (!hs.length) return null; return hs.filter((h) => doneOn(h, off)).length / hs.length; };
  const streak = (h) => { let n = 0, off = doneOn(h, 0) ? 0 : 1; for (; off < 60; off++) { if (!existedOn(h, off)) break; if (doneOn(h, off)) n++; else break; } return n; };
  const rate = (days) => { let s = 0, c = 0; for (let i = 0; i < days; i++) { const p = dayPct(i); if (p != null) { s += p; c++; } } return c ? Math.round((s / c) * 100) : 0; };

  const stats = useMemo(() => {
    const t = dayPct(0) || 0; const done = habits.filter((h) => doneOn(h, 0)).length;
    const best = habits.reduce((m, h) => Math.max(m, streak(h)), 0);
    let perfect = 0; for (let i = 0; i < 30; i++) if (dayPct(i) === 1) perfect++;
    return { t, done, best, w: rate(7), m: rate(30), perfect };
  }, [habits, habitLog, hist]); // eslint-disable-line

  const col = (h) => CATS[h.cat] || theme.accent;
  const startEdit = (h) => { setEditId(h.id); setDraft({ name: h.name, cat: h.cat || "Other", remindAt: h.remindAt || "" }); };
  const saveEdit = () => { if (draft && draft.name.trim()) updateHabit(editId, { name: draft.name.trim(), cat: draft.cat, remindAt: draft.remindAt || null }); setEditId(null); };
  const add = () => { if (!name.trim()) return; addHabit(name.trim(), { cat, remindAt: time || null }); setName(""); setTime(""); };
  const msg = !habits.length ? "No habits yet" : stats.t === 1 ? "All done today" : `${habits.length - stats.done} left today`;

  return (
    <>
      <Card theme={theme}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Ring pct={stats.t} color={theme.accent} track={theme.surface2}>
            <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{Math.round(stats.t * 100)}%</div>
            <div style={{ fontSize: 10, color: theme.muted }}>{stats.done}/{habits.length}</div>
          </Ring>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{msg}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 10, textAlign: "center" }}>
              {[["Best streak", `${stats.best}d`], ["7 days", `${stats.w}%`], ["30 days", `${stats.m}%`]].map(([k, v]) => (
                <div key={k} style={{ background: theme.surface2, borderRadius: 10, padding: "6px 2px" }}><div style={{ fontSize: 15, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 10, color: theme.muted }}>{k}</div></div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
          {[6, 5, 4, 3, 2, 1, 0].map((off) => { const p = dayPct(off); return (
            <div key={off} style={{ textAlign: "center", flex: 1 }}>
              <div style={{ fontSize: 10, color: off === 0 ? theme.accent : theme.muted, fontWeight: off === 0 ? 800 : 500 }}>{dayLetter(off)}</div>
              <div style={{ width: 26, height: 26, margin: "4px auto 0", borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: p == null ? theme.surface2 : p === 1 ? theme.accent : `${theme.accent}${Math.round(20 + (p || 0) * 70).toString(16).padStart(2, "0")}`, border: off === 0 ? `2px solid ${theme.accent}` : "none", opacity: p == null ? 0.5 : 1 }}>
                {p === 1 && <Check size={13} color="#fff" />}
              </div>
            </div>); })}
        </div>
      </Card>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Repeat}>Daily habits</SectionTitle>
        {GROUPS.map((g) => {
          const list = habits.filter((h) => group(h) === g).sort((a, b) => String(a.remindAt || "99").localeCompare(String(b.remindAt || "99")));
          if (!list.length) return null;
          return (
            <div key={g} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: theme.muted, margin: "6px 2px" }}>{g}</div>
              {list.map((h) => {
                const done = doneOn(h, 0), st = streak(h), c = col(h);
                if (editId === h.id && draft) return (
                  <div key={h.id} style={{ background: theme.surface2, borderRadius: 12, padding: 10, marginBottom: 8, display: "flex", flexDirection: "column", gap: 8 }}>
                    <input style={inputStyle} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {Object.keys(CATS).map((k) => <button key={k} onClick={() => setDraft({ ...draft, cat: k })} style={{ padding: "4px 10px", borderRadius: 999, fontSize: 12, cursor: "pointer", border: `1px solid ${draft.cat === k ? (CATS[k] || theme.accent) : theme.border}`, background: draft.cat === k ? `${CATS[k] || theme.accent}30` : "transparent", color: theme.text }}>{k}</button>)}
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <TimeInput theme={theme} value={draft.remindAt} onChange={(v) => setDraft({ ...draft, remindAt: v })} clearable />
                      <div style={{ flex: 1 }} />
                      <IconBtn theme={theme} danger onClick={() => { deleteHabit(h.id); setEditId(null); }}><Trash2 size={13} /></IconBtn>
                      <GhostBtn theme={theme} onClick={() => setEditId(null)}>Cancel</GhostBtn>
                      <PrimaryBtn theme={theme} onClick={saveEdit}>Save</PrimaryBtn>
                    </div>
                  </div>
                );
                return (
                  <div key={h.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", marginBottom: 6, borderRadius: 12, background: done ? `${c}14` : theme.surface2, borderLeft: `4px solid ${c}` }}>
                    <div onClick={() => toggleHabit(h.id)} style={{ cursor: "pointer", width: 26, height: 26, borderRadius: 13, flex: "none", border: `2px solid ${done ? c : theme.border}`, background: done ? c : "transparent", display: "flex", alignItems: "center", justifyContent: "center", transition: "all .2s" }}>{done && <Check size={15} color="#fff" />}</div>
                    <div onClick={() => toggleHabit(h.id)} style={{ flex: 1, minWidth: 0, cursor: "pointer" }}>
                      <div style={{ fontSize: 14, fontWeight: 600, textDecoration: done ? "line-through" : "none", color: done ? theme.muted : theme.text, overflow: "hidden", textOverflow: "ellipsis" }}>{h.name}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
                        {[6, 5, 4, 3, 2, 1, 0].map((off) => <span key={off} style={{ width: 7, height: 7, borderRadius: 4, background: !existedOn(h, off) ? "transparent" : doneOn(h, off) ? c : theme.border, border: !existedOn(h, off) ? `1px dashed ${theme.border}` : "none" }} />)}
                        {h.remindAt && <span style={{ fontSize: 11, color: theme.muted, marginLeft: 4 }}>{fmt12(h.remindAt)}</span>}
                      </div>
                    </div>
                    {st > 0 && <div style={{ display: "flex", alignItems: "center", gap: 2, fontWeight: 800, fontSize: 13, color: st >= 3 ? "#f97316" : theme.muted }}><Flame size={15} />{st}</div>}
                    <IconBtn theme={theme} onClick={() => startEdit(h)}><Pencil size={12} /></IconBtn>
                  </div>
                );
              })}
            </div>
          );
        })}
        {!habits.length && <div style={{ fontSize: 13, color: theme.muted, padding: "6px 2px" }}>Add your first habit below, or build a full routine with AI.</div>}
        <div style={{ borderTop: `1px solid ${theme.border}`, marginTop: 8, paddingTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <input style={inputStyle} placeholder="New habit, e.g. Drink a glass of water" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {Object.keys(CATS).map((k) => <button key={k} onClick={() => setCat(k)} style={{ padding: "4px 10px", borderRadius: 999, fontSize: 12, cursor: "pointer", border: `1px solid ${cat === k ? (CATS[k] || theme.accent) : theme.border}`, background: cat === k ? `${CATS[k] || theme.accent}30` : "transparent", color: theme.text }}>{k}</button>)}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <TimeInput theme={theme} value={time} onChange={setTime} clearable />
            <PrimaryBtn theme={theme} disabled={!name.trim()} onClick={add} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Plus size={14} /> Add habit</PrimaryBtn>
          </div>
        </div>
      </Card>

      {habits.length > 0 && (
        <Card theme={theme}>
          <SectionTitle theme={theme} icon={Flame} right={<span style={{ fontSize: 12, color: theme.muted }}>{stats.perfect} perfect days</span>}>Last 5 weeks</SectionTitle>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 5 }}>
            {Array.from({ length: 35 }, (_, i) => 34 - i).map((off) => { const p = dayPct(off); return <div key={off} title={dayStr(off)} style={{ aspectRatio: "1", borderRadius: 6, background: p == null ? theme.surface2 : p === 0 ? theme.border : `${theme.accent}${Math.round(40 + p * 215).toString(16).padStart(2, "0")}`, opacity: p == null ? 0.4 : 1, outline: off === 0 ? `2px solid ${theme.accent}` : "none" }} />; })}
          </div>
        </Card>
      )}
    </>
  );
}
