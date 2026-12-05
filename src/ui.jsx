import React from "react";

// Small UI helpers that match the look of the existing app (same styles as the ones in App.jsx).

export function Card({ theme, children, style }) {
  return <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: theme.radius, padding: 16, ...style }}>{children}</div>;
}

export function Pill({ active, theme, onClick, children, style, disabled }) {
  return <button disabled={disabled} onClick={onClick} style={{
    padding: "8px 14px", borderRadius: theme.pill, border: `1px solid ${active ? theme.accent : theme.border}`,
    background: active ? theme.accent : "transparent", color: active ? "#fff" : theme.text,
    fontWeight: 600, fontSize: 13, cursor: disabled ? "not-allowed" : "pointer", whiteSpace: "nowrap", opacity: disabled ? 0.5 : 1, ...style,
  }}>{children}</button>;
}

export function IconBtn({ theme, onClick, children, danger, active }) {
  return <button onClick={onClick} style={{
    display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 8,
    border: `1px solid ${active ? theme.accent : theme.border}`, background: active ? theme.accent : "transparent",
    color: danger ? "#e5484d" : active ? "#fff" : theme.muted, cursor: "pointer", flexShrink: 0,
  }}>{children}</button>;
}

export function SectionTitle({ theme, icon, children, right }) {
  const Icon = icon;
  return <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8 }}>
    <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>{Icon && <Icon size={16} color={theme.accent} />} {children}</div>
    {right}
  </div>;
}

export const inputStyleBase = (theme) => ({ padding: "8px 10px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.bg, color: theme.text, fontSize: 13, width: "100%" });

export function dashedBtn(theme) {
  return { marginTop: 12, width: "100%", padding: "9px", borderRadius: 10, border: `1px dashed ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 };
}

export function PrimaryBtn({ theme, onClick, disabled, children, style }) {
  return <button disabled={disabled} onClick={onClick} style={{
    padding: "9px 14px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13,
    cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, ...style,
  }}>{children}</button>;
}

export function GhostBtn({ theme, onClick, disabled, children, style }) {
  return <button disabled={disabled} onClick={onClick} style={{
    padding: "9px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13,
    cursor: disabled ? "not-allowed" : "pointer", ...style,
  }}>{children}</button>;
}

export function ErrorText({ children }) {
  return children ? <div style={{ fontSize: 12, color: "#e5484d" }}>{children}</div> : null;
}

export function Label({ theme, children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, color: theme.muted, marginBottom: 4 }}>{children}</div>;
}

export function Popup({ theme, title, onClose, children, actions }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 380, background: theme.surface, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 18, boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
        {title && <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>{title}</div>}
        <div style={{ fontSize: 13, lineHeight: 1.55, color: theme.text }}>{children}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 14, justifyContent: "flex-end" }}>
          {actions}
          <button onClick={onClose} style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 13, cursor: "pointer" }}>{actions ? "Cancel" : "Got it"}</button>
        </div>
      </div>
    </div>
  );
}

// Small round "i" button that opens a popup with short steps (used instead of helper text).
export function InfoButton({ theme, title, steps }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button aria-label="Help" onClick={() => setOpen(true)} style={{ width: 22, height: 22, borderRadius: "50%", border: `1px solid ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 12, fontWeight: 700, cursor: "pointer", lineHeight: 1, padding: 0 }}>i</button>
      {open && (
        <Popup theme={theme} title={title} onClose={() => setOpen(false)}>
          <ol style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>{steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
        </Popup>
      )}
    </>
  );
}


/* ---------- 12-hour time (stored as "HH:MM" 24h so reminders keep working) ---------- */
export function fmt12(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v || "");
  if (!m) return v || "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}
export function TimeInput({ theme, value, onChange, clearable, autoFocus, style }) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value || "");
  const h24 = m ? Number(m[1]) : null;
  const cur = m ? { h: String(h24 % 12 || 12), m: m[2], a: h24 >= 12 ? "PM" : "AM" } : { h: "", m: "", a: "" };
  const emit = (k, v) => {
    const n = { h: cur.h || "8", m: cur.m || "00", a: cur.a || "AM", [k]: v };
    const hh = (Number(n.h) % 12) + (n.a === "PM" ? 12 : 0);
    onChange(`${String(hh).padStart(2, "0")}:${n.m}`);
  };
  const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
  if (cur.m && !mins.includes(cur.m)) mins.push(cur.m), mins.sort();
  const sel = { ...inputStyleBase(theme), width: "auto", padding: "6px 4px", fontSize: 13, minWidth: 0, flex: "0 0 auto" };
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center", ...style }}>
      <select autoFocus={autoFocus} style={sel} value={cur.h} onChange={(e) => emit("h", e.target.value)}>
        {!cur.h && <option value="">--</option>}
        {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
      </select>
      <span style={{ color: theme.muted }}>:</span>
      <select style={sel} value={cur.m} onChange={(e) => emit("m", e.target.value)}>
        {!cur.m && <option value="">--</option>}
        {mins.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <select style={sel} value={cur.a} onChange={(e) => emit("a", e.target.value)}>
        {!cur.a && <option value="">--</option>}
        <option value="AM">AM</option><option value="PM">PM</option>
      </select>
      {clearable && value ? <button onClick={() => onChange("")} title="Clear" style={{ background: "none", border: "none", color: "#e5484d", cursor: "pointer", fontSize: 14, padding: "0 2px" }}>✕</button> : null}
    </div>
  );
}


/* ---------- Pleasant, clearly audible alert chime (two soft rising notes) ---------- */
export function chime(volume = 0.5) {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    [[659.25, 0], [880, 0.22], [1318.5, 0.46]].forEach(([f, at]) => {
      const t = ctx.currentTime + at;
      [["sine", 1, 1], ["triangle", 2, 0.25]].forEach(([type, mult, amp]) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = type; o.frequency.value = f * (mult === 2 ? 1 : 1);
        if (mult === 2) o.frequency.value = f * 2;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(volume * amp, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(comp); o.start(t); o.stop(t + 1);
      });
    });
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1800);
  } catch (e) { /* audio not allowed */ }
}
