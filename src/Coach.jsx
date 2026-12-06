import React, { useState, useRef, useEffect } from "react";
import { Eye, Play, Square as StopIcon, FastForward } from "lucide-react";
import { Card, SectionTitle, PrimaryBtn, GhostBtn, Pill, ErrorText, Label, inputStyleBase, InfoButton } from "./ui";
import AiSays from "./AiSays";
import { loadJSON, saveJSON } from "./lib/storage";
import { loadPose, createAnalyzer, EXERCISES, EXERCISE_KEYS, guessExercise, CONNECTIONS } from "./lib/pose";
import { speakAI } from "./lib/voice";
import { requestWake } from "./lib/bgfocus";

// Live workout coach: on-device pose tracking counts reps and sets and measures joint angles (kinematics).
// If the pose model can't load (offline / blocked), it falls back to the older AI photo coach.

function summarize(logs, def, setsDone, target) {
  if (!logs.length) return null;
  const avg = (k) => Math.round(logs.reduce((s, r) => s + (r[k] || 0), 0) / logs.length);
  const issues = {}; logs.forEach((r) => r.cues.forEach((c) => { issues[c] = (issues[c] || 0) + 1; }));
  const top = Object.entries(issues).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${c} (${n}x)`);
  let fatigue = null;
  if (logs.length >= 6) {
    const f3 = logs.slice(0, 3).reduce((s, r) => s + r.peakVel, 0) / 3, l3 = logs.slice(-3).reduce((s, r) => s + r.peakVel, 0) / 3;
    if (f3 > 0) fatigue = Math.round(((f3 - l3) / f3) * 100);
  }
  const down = logs.reduce((s, r) => s + r.down, 0) / logs.length, up = logs.reduce((s, r) => s + r.up, 0) / logs.length;
  return { reps: logs.length, score: avg("score"), depth: avg("min"), rom: avg("rom"), speed: avg("peakVel"), down: +down.toFixed(1), up: +up.toFixed(1), top, fatigue, setsDone, target };
}

export default function PoseCoach({ theme, defaultExercise, Fallback, Consent }) {
  const [ex, setEx] = useState(guessExercise(defaultExercise));
  const [sets, setSets] = useState(3);
  const [target, setTarget] = useState(10);
  const [restSec, setRestSec] = useState(45);
  const [facing, setFacing] = useState("user");
  const [voice, setVoice] = useState(true);
  const [phase, setPhase] = useState("setup"); // setup | loading | live | rest | done
  const [err, setErr] = useState("");
  const [failed, setFailed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [hud, setHud] = useState({ reps: 0, set: 1, angle: null, vel: 0, cue: "", seen: true, hold: 0 });
  const [logs, setLogs] = useState([]);
  const [restLeft, setRestLeft] = useState(0);
  const [summary, setSummary] = useState(null);
  const videoRef = useRef(null); const canvasRef = useRef(null);
  const R = useRef({ running: false, resting: false, raf: 0, stream: null, lm: null, an: null, set: 1, reps: 0, last: 0, lastSeen: 0, lastHud: 0, lastCueAt: 0, logs: [], restT: null, wake: null }).current;
  R.voice = voice; R.ex = ex; R.target = target; R.sets = sets; R.restSec = restSec;
  const def = EXERCISES[ex];
  const inputStyle = inputStyleBase(theme);

  useEffect(() => { (async () => { const c = await loadJSON("ai-camera-consent", null); if (c && c.ok) setConsent(true); })(); }, []);
  const say = (t) => { if (R.voice) speakAI(t, { force: true, max: 160 }); };

  const stopAll = () => {
    R.running = false; cancelAnimationFrame(R.raf); clearInterval(R.restT);
    if (R.stream) R.stream.getTracks().forEach((t) => t.stop()); R.stream = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    try { R.wake && R.wake.release(); } catch (e) {} R.wake = null;
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  };
  useEffect(() => () => stopAll(), []); // eslint-disable-line

  const draw = (lm) => {
    const c = canvasRef.current, v = videoRef.current; if (!c || !v) return;
    if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    g.lineWidth = Math.max(3, c.width / 120); g.strokeStyle = "rgba(255,255,255,0.75)";
    CONNECTIONS.forEach(([a, b]) => { const p = lm[a], q = lm[b]; if (!p || !q || (p.visibility || 1) < 0.5 || (q.visibility || 1) < 0.5) return; g.beginPath(); g.moveTo(p.x * c.width, p.y * c.height); g.lineTo(q.x * c.width, q.y * c.height); g.stroke(); });
    g.fillStyle = theme.accent;
    [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((i) => { const p = lm[i]; if (!p || (p.visibility || 1) < 0.5) return; g.beginPath(); g.arc(p.x * c.width, p.y * c.height, Math.max(4, c.width / 90), 0, 7); g.fill(); });
  };

  const finish = () => {
    const s = summarize(R.logs, EXERCISES[R.ex], R.set, R.target);
    stopAll(); setPhase("done"); setSummary(s);
    if (s) {
      saveJSON(`coach-log:${new Date().toISOString().slice(0, 10)}`, { ex: R.ex, ...s, at: Date.now() });
    }
  };
  const beginRest = () => {
    R.resting = true; setPhase("rest"); setRestLeft(R.restSec);
    say(`Set ${R.set} done. Rest ${R.restSec} seconds.`);
    let left = R.restSec; clearInterval(R.restT);
    R.restT = setInterval(() => { left -= 1; setRestLeft(left); if (left <= 0) nextSet(); }, 1000);
  };
  const nextSet = () => {
    clearInterval(R.restT); R.set += 1; R.reps = 0; R.an.reset(); R.resting = false;
    setHud((h) => ({ ...h, reps: 0, set: R.set, cue: "" })); setPhase("live"); say(`Set ${R.set}. Go.`);
  };
  const setComplete = () => { if (R.set >= R.sets) { say("All sets done. Great work."); finish(); } else beginRest(); };

  const loop = () => {
    if (!R.running) return;
    R.raf = requestAnimationFrame(loop);
    const v = videoRef.current; const now = performance.now();
    if (!v || v.readyState < 2 || now - R.last < 60) return; R.last = now;
    if (R.resting) { draw(null); return; }
    let res; try { res = R.lm.detectForVideo(v, now); } catch (e) { return; }
    const lm = res && res.landmarks && res.landmarks[0];
    draw(lm);
    const ar = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 0.75;
    const out = R.an.update(lm, ar, now);
    if (!out.ok) {
      if (now - R.lastSeen > 2500 && now - R.lastHud > 400) { R.lastHud = now; setHud((h) => ({ ...h, seen: false, cue: "I can't see you. Step back so your whole body is in view." })); if (now - R.lastCueAt > 8000) { R.lastCueAt = now; say("I can't see you. Step back."); } }
      return;
    }
    R.lastSeen = now;
    let cue = out.live.cue || "";
    for (const e of out.events) {
      if (e.type === "rep") {
        R.reps += 1; R.logs.push({ set: R.set, ...e.rep }); setLogs([...R.logs]);
        cue = e.rep.cues[0] || "Good rep";
        say(`${R.reps}${e.rep.cues[0] ? ". " + e.rep.cues[0] : ""}`);
        if (R.reps >= R.target) { setHud((h) => ({ ...h, reps: R.reps })); setComplete(); return; }
      } else if (e.type === "partial") { cue = e.message; if (now - R.lastCueAt > 3000) { R.lastCueAt = now; say(e.message); } }
    }
    if (def.hold && out.live.holdSec >= R.target) { setComplete(); return; }
    if (out.live.cue && now - R.lastCueAt > 5000) { R.lastCueAt = now; say(out.live.cue); }
    if (now - R.lastHud > 120 || out.events.length) { R.lastHud = now; setHud({ reps: R.reps, set: R.set, angle: out.live.angle, vel: out.live.vel, cue: cue || (out.live.armed ? "" : "Get into the start position"), seen: true, hold: out.live.holdSec || 0, phase: out.live.phase }); }
  };

  const start = async () => {
    setErr(""); setSummary(null); setLogs([]); R.logs = []; R.set = 1; R.reps = 0; R.resting = false;
    setHud({ reps: 0, set: 1, angle: null, vel: 0, cue: "", seen: true, hold: 0 });
    setPhase("loading");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      R.stream = stream; const v = videoRef.current; v.srcObject = stream; await v.play().catch(() => {});
    } catch (e) {
      setPhase("setup"); setErr(e && e.name === "NotAllowedError" ? "Camera permission is blocked. Allow camera access for this site in your browser settings." : "Couldn't open the camera on this device."); return;
    }
    try { R.lm = await loadPose(); } catch (e) { stopAll(); setFailed(true); return; }
    R.an = createAnalyzer(R.ex); R.running = true; R.lastSeen = performance.now();
    requestWake().then((w) => { R.wake = w; });
    setPhase("live"); say(`Starting ${EXERCISES[R.ex].label}. Get into position.`);
    R.raf = requestAnimationFrame(loop);
  };

  if (failed) {
    return (
      <>
        <div style={{ fontSize: 12, color: theme.muted, marginBottom: 6 }}>The motion tracker couldn't load (it needs internet). Using the AI photo coach instead.</div>
        <Fallback theme={theme} defaultExercise={defaultExercise} />
      </>
    );
  }

  const running = phase === "live" || phase === "rest";
  const pct = hud.angle != null ? Math.max(0, Math.min(1, hud.angle / 180)) : 0;
  const goodZone = def.hold ? null : [def.bottom / 180, def.top / 180];
  const last = logs[logs.length - 1];
  return (
    <Card theme={theme}>
      <SectionTitle theme={theme} icon={Eye} right={<InfoButton theme={theme} title="Camera tips" steps={["Put your phone about 2 metres away, at hip height.", `Best angle for ${def.label}: ${def.side}.`, "Keep your whole body inside the picture with good light."]} />}>Live workout coach</SectionTitle>
      {askConsent && Consent && <Consent theme={theme} onClose={() => setAskConsent(false)} onAllow={() => { setConsent(true); saveJSON("ai-camera-consent", { ok: true, at: Date.now() }); setAskConsent(false); start(); }} />}

      {!running && phase !== "loading" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 8 }}>
          <Label theme={theme}>Exercise</Label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {EXERCISE_KEYS.map((k) => <Pill key={k} theme={theme} active={ex === k} onClick={() => setEx(k)} style={{ padding: "5px 11px", fontSize: 12 }}>{EXERCISES[k].label}</Pill>)}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}><Label theme={theme}>Sets</Label><select style={inputStyle} value={sets} onChange={(e) => setSets(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
            <div style={{ flex: 1 }}><Label theme={theme}>{def.hold ? "Seconds" : "Reps"}</Label><select style={inputStyle} value={target} onChange={(e) => setTarget(Number(e.target.value))}>{(def.hold ? [20, 30, 45, 60, 90] : [5, 6, 8, 10, 12, 15, 20, 25]).map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
            <div style={{ flex: 1 }}><Label theme={theme}>Rest</Label><select style={inputStyle} value={restSec} onChange={(e) => setRestSec(Number(e.target.value))}>{[20, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n}s</option>)}</select></div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select style={{ ...inputStyle, width: 120 }} value={facing} onChange={(e) => setFacing(e.target.value)}><option value="user">Front cam</option><option value="environment">Back cam</option></select>
            <label style={{ fontSize: 12, color: theme.muted, display: "flex", alignItems: "center", gap: 4 }}><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Voice</label>
          </div>
          <PrimaryBtn theme={theme} onClick={() => (consent ? start() : setAskConsent(true))} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Play size={14} /> Start coaching</PrimaryBtn>
        </div>
      )}
      {phase === "loading" && <div style={{ fontSize: 13, color: theme.muted, padding: "10px 0" }}>Opening camera and loading the motion tracker…</div>}

      <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", background: "#000", display: running || phase === "loading" ? "block" : "none" }}>
        <div style={{ transform: facing === "user" ? "scaleX(-1)" : "none", position: "relative" }}>
          <video ref={videoRef} playsInline muted style={{ width: "100%", display: "block" }} />
          <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        </div>
        {running && (
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, display: "flex", justifyContent: "space-between", padding: "8px 10px", background: "linear-gradient(rgba(0,0,0,0.65), transparent)", color: "#fff" }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{def.label} · Set {hud.set}/{sets}</div>
            <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{def.hold ? `${Math.round(hud.hold)}s` : hud.reps}<span style={{ fontSize: 12, opacity: 0.8 }}> / {target}{def.hold ? "s" : ""}</span></div>
          </div>
        )}
        {phase === "rest" && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.7)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Rest</div><div style={{ fontSize: 44, fontWeight: 900 }}>{restLeft}</div>
            <button onClick={nextSet} style={{ display: "flex", gap: 6, alignItems: "center", background: theme.accent, color: "#fff", border: "none", borderRadius: 999, padding: "8px 16px", fontWeight: 700, cursor: "pointer" }}><FastForward size={14} /> Skip rest</button>
          </div>
        )}
        {phase === "live" && hud.cue && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "8px 10px", background: "rgba(0,0,0,0.65)", color: hud.seen ? "#fff" : "#ffb020", fontSize: 14, fontWeight: 700 }}>{hud.cue}</div>}
      </div>
      <ErrorText>{err}</ErrorText>

      {running && (
        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          {!def.hold && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: theme.muted }}><span>{def.feature === "abd" ? "Arm" : "Joint"} angle</span><span style={{ color: theme.text, fontWeight: 700 }}>{hud.angle != null ? `${Math.round(def.invert ? 180 - hud.angle : hud.angle)}°` : "--"} · {Math.round(Math.abs(hud.vel || 0))}°/s</span></div>
              <div style={{ position: "relative", height: 10, borderRadius: 6, background: theme.surface2, marginTop: 4 }}>
                {goodZone && <div style={{ position: "absolute", left: `${goodZone[0] * 100}%`, width: `${(goodZone[1] - goodZone[0]) * 100}%`, top: 0, bottom: 0, background: `${theme.accent3}33`, borderRadius: 6 }} />}
                <div style={{ position: "absolute", left: `calc(${pct * 100}% - 6px)`, top: -2, width: 12, height: 14, borderRadius: 6, background: theme.accent }} />
              </div>
            </div>
          )}
          {last && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, textAlign: "center" }}>
              {[["Depth", `${last.min}°`], ["Range", `${last.rom}°`], ["Down/Up", `${last.down}/${last.up}s`], ["Score", last.score]].map(([k, v]) => (
                <div key={k} style={{ background: theme.surface2, borderRadius: 8, padding: "6px 2px" }}><div style={{ fontSize: 10, color: theme.muted }}>{k}</div><div style={{ fontSize: 13, fontWeight: 800 }}>{v}</div></div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <PrimaryBtn theme={theme} onClick={finish} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><StopIcon size={14} /> Finish</PrimaryBtn>
            <label style={{ fontSize: 12, color: theme.muted, display: "flex", alignItems: "center", gap: 4 }}><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Voice</label>
          </div>
        </div>
      )}

      {phase === "done" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
          {summary ? (
            <>
              <AiSays theme={theme} text={`${def.label}: you did ${summary.reps} ${def.hold ? "holds" : "reps"} across ${summary.setsDone} set${summary.setsDone > 1 ? "s" : ""}. Average form score is ${summary.score} out of 100, average depth ${summary.depth} degrees, with ${summary.down} seconds down and ${summary.up} seconds up.${summary.top.length ? " Work on: " + summary.top.map((t) => t.replace(/ \(\d+x\)/, "")).join(", ") + "." : " Your form looked clean."}${summary.fatigue != null && summary.fatigue > 15 ? ` Your speed dropped ${summary.fatigue} percent by the end, so you were getting tired.` : ""}`} />
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", fontSize: 11, borderCollapse: "collapse", textAlign: "center" }}>
                  <thead><tr style={{ color: theme.muted }}>{["Set", "Rep", "Depth°", "Range°", "Down s", "Up s", "Peak °/s", "Score"].map((h) => <th key={h} style={{ padding: "3px 4px", fontWeight: 600 }}>{h}</th>)}</tr></thead>
                  <tbody>{logs.map((r, i) => <tr key={i} style={{ borderTop: `1px solid ${theme.border}` }}>{[r.set, i + 1, r.min, r.rom, r.down, r.up, r.peakVel, r.score].map((v, k) => <td key={k} style={{ padding: "3px 4px" }}>{v}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </>
          ) : <div style={{ fontSize: 13, color: theme.muted }}>No full reps were counted. Check the camera tips and try again.</div>}
          <GhostBtn theme={theme} onClick={() => { setPhase("setup"); setSummary(null); }}>Done</GhostBtn>
        </div>
      )}
    </Card>
  );
}
