import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { onAuthChange, signInWithGoogle, signOutUser } from "./lib/firebase";


const FLOATERS = [
  { e: "🏋️", l: "8%", t: "7%", d: 0, s: 30 }, { e: "🥗", r: "9%", t: "9%", d: -1.2, s: 28 }, { e: "👟", l: "14%", t: "30%", d: -2.4, s: 24 },
  { e: "📚", r: "12%", t: "32%", d: -3.1, s: 26 }, { e: "💧", l: "6%", t: "56%", d: -4, s: 22 }, { e: "🎯", r: "7%", t: "58%", d: -.6, s: 24 },
  { e: "⏱️", l: "20%", t: "80%", d: -1.8, s: 22 }, { e: "🧘", r: "18%", t: "82%", d: -2.9, s: 26 },
];
const RINGS = [{ r: 62, c: "#FF6B35", d: "0s" }, { r: 50, c: "#35C7FF", d: ".25s" }, { r: 38, c: "#7CFF6B", d: ".5s" }, { r: 26, c: "#FFD23F", d: ".75s" }];
const ICONS = ["🏋️", "🥗", "📚", "✅", "🎯"];

function LoginScreen({ onSignIn, error }) {
  const [pops, setPops] = useState([]);
  const [busy, setBusy] = useState(false);
  const [xp, setXp] = useState(0);
  const pop = (e) => {
    const id = Date.now() + Math.random();
    setPops((p) => [...p, { id, x: e.clientX, y: e.clientY }]); setXp((v) => v + 10);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 900);
  };
  return (
    <div style={{ position: "relative", minHeight: "100vh", background: "#0a0a0a", color: "#f2f2f2", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, system-ui, sans-serif", userSelect: "none" }}>
      <style>{`
        @keyframes fy{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-18px) rotate(8deg)}}
        @keyframes curl{0%,100%{transform:rotate(-26deg)}50%{transform:rotate(26deg)}}
        @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
        @keyframes ring{0%{stroke-dashoffset:var(--len)}60%,100%{stroke-dashoffset:calc(var(--len) * 0.12)}}
        @keyframes rise{0%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-54px)}}
        @keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-9px)}}
        @keyframes sheen{0%{transform:translateX(-120%)}60%,100%{transform:translateX(220%)}}
        .ft-fl{position:absolute;cursor:pointer;animation:fy 6s ease-in-out infinite;transition:transform .15s}
        .ft-fl:active{transform:scale(1.5)}
        .ft-ic{width:44px;height:44px;border-radius:14px;background:#151515;border:1px solid #2a2a2a;display:flex;align-items:center;justify-content:center;font-size:22px;cursor:pointer;animation:hop 2.4s ease-in-out infinite}
        .ft-ic:active{transform:scale(.9)}
        .ft-btn{position:relative;overflow:hidden;width:100%;padding:15px;border-radius:14px;border:none;background:#FF6B35;color:#fff;font-size:16px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .1s}
        .ft-btn:hover{background:#ff7d4d}.ft-btn:active{transform:scale(.97)}
        .ft-btn::after{content:"";position:absolute;top:0;bottom:0;width:40%;background:rgba(255,255,255,.22);transform:skewX(-20deg);animation:sheen 3.2s ease-in-out infinite}
      `}</style>

      {FLOATERS.map((f, i) => (
        <span key={i} className="ft-fl" onClick={pop} style={{ left: f.l, right: f.r, top: f.t, fontSize: f.s, animationDelay: `${f.d}s` }}>{f.e}</span>
      ))}
      {pops.map((p) => <div key={p.id} style={{ position: "fixed", left: p.x - 22, top: p.y - 28, color: "#FF6B35", fontWeight: 700, fontSize: 15, pointerEvents: "none", animation: "rise .9s forwards", zIndex: 10 }}>+10 XP</div>)}

      <div style={{ width: "100%", maxWidth: 360, padding: "0 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, position: "relative", zIndex: 2 }}>
        <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Animated progress rings">
          {RINGS.map((r, i) => { const len = 2 * Math.PI * r.r; return (
            <g key={i} transform="rotate(-90 75 75)">
              <circle cx="75" cy="75" r={r.r} fill="none" stroke="#1c1c1c" strokeWidth="8" />
              <circle cx="75" cy="75" r={r.r} fill="none" stroke={r.c} strokeWidth="8" strokeLinecap="round" strokeDasharray={len} style={{ "--len": len, strokeDashoffset: len, animation: `ring 3.2s ease-in-out ${r.d} infinite alternate` }} />
            </g>); })}
          <g style={{ transformOrigin: "75px 75px", animation: "curl 2.2s ease-in-out infinite" }}>
            <rect x="48" y="64" width="6" height="22" rx="2" fill="#FF6B35" /><rect x="54" y="68" width="5" height="14" rx="2" fill="#FF6B35" />
            <rect x="59" y="73" width="32" height="4" rx="2" fill="#d6d6d6" />
            <rect x="91" y="68" width="5" height="14" rx="2" fill="#FF6B35" /><rect x="96" y="64" width="6" height="22" rx="2" fill="#FF6B35" />
          </g>
        </svg>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 0.5, animation: "pulse 2.6s ease-in-out infinite" }}>Fit <span style={{ color: "#FF6B35" }}>Tracker</span></div>
          <div style={{ fontSize: 12, color: "#FF6B35", height: 16, marginTop: 4, opacity: xp ? 1 : 0, transition: "opacity .3s" }}>{xp} XP</div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {ICONS.map((ic, i) => <div key={i} className="ft-ic" onClick={pop} style={{ animationDelay: `${i * 0.18}s` }}>{ic}</div>)}
        </div>

        <button className="ft-btn" disabled={busy} onClick={() => { setBusy(true); onSignIn(); setTimeout(() => setBusy(false), 4000); }}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" /></svg>
          {busy ? "Opening…" : "Continue with Google"}
        </button>
        {error && <div style={{ color: "#ff6b6b", fontSize: 13, textAlign: "center" }}>{error}</div>}
      </div>
    </div>
  );
}

function AuthGate() {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = signed out
  const [error, setError] = useState("");

  useEffect(() => onAuthChange(setUser), []);

  if (user === undefined) {
    return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#0a0a0a" }}><div style={{ width: 34, height: 34, borderRadius: "50%", border: "3px solid #222", borderTopColor: "#FF6B35", animation: "spin 0.8s linear infinite" }} /><style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style></div>;
  }

  if (!user) {
    return <LoginScreen error={error} onSignIn={() => { setError(""); signInWithGoogle().catch((e) => setError(e.message || "Sign-in failed. Please try again.")); }} />;
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, padding: "8px 16px", fontFamily: "sans-serif", fontSize: 13, color: "#666" }}>
        <span>{user.displayName || user.email}</span>
        <button
          onClick={() => signOutUser()}
          style={{ border: "none", background: "none", color: "#3b82f6", cursor: "pointer", fontSize: 13, padding: 0 }}
        >
          Sign out
        </button>
      </div>
      <App />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthGate />
  </React.StrictMode>
);
