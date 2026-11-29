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
