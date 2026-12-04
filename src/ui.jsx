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
