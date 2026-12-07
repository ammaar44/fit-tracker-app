// On-device pose tracking (MediaPipe) + rep counting + simple kinematics. Free, no AI quota, runs in the browser.
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let loading = null;
export function loadPose() {
  if (!loading) {
    loading = (async () => {
      const mod = await import(/* @vite-ignore */ `${CDN}/vision_bundle.mjs`);
      const fileset = await mod.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
      const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      try { return await make("GPU"); } catch (e) { return await make("CPU"); }
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

export const CONNECTIONS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

// ---------- geometry ----------
const DEG = 180 / Math.PI;
function ang(a, b, c, ar) {
  const v1x = (a.x - b.x) * ar, v1y = a.y - b.y, v2x = (c.x - b.x) * ar, v2y = c.y - b.y;
  const m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (!m) return null;
  return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / m))) * DEG;
}
const vis = (p) => (p && p.visibility != null ? p.visibility : 1);
const IDX = { L: { s: 11, e: 13, w: 15, h: 23, k: 25, a: 27 }, R: { s: 12, e: 14, w: 16, h: 24, k: 26, a: 28 } };

export function features(lm, ar = 0.75) {
  const out = { L: {}, R: {}, vL: {}, vR: {} };
  for (const side of ["L", "R"]) {
    const o = IDX[side]; const P = (k) => lm[o[k]]; const V = (...ks) => Math.min(...ks.map((k) => vis(P(k))));
    const set = (name, val, v) => { out[side][name] = val; out["v" + side][name] = val == null ? 0 : v; };
    set("elbow", ang(P("s"), P("e"), P("w"), ar), V("s", "e", "w"));
    set("knee", ang(P("h"), P("k"), P("a"), ar), V("h", "k", "a"));
    set("hip", ang(P("s"), P("h"), P("k"), ar), V("s", "h", "k"));
    set("abd", ang(P("h"), P("s"), P("w"), ar), V("h", "s", "w"));
    set("line", ang(P("s"), P("h"), P("a"), ar), V("s", "h", "a"));
    const dx = Math.abs(P("s").x - P("h").x) * ar, dy = Math.abs(P("h").y - P("s").y) + 1e-6;
    set("lean", Math.atan2(dx, dy) * DEG, V("s", "h"));
    // hip height relative to the shoulder-ankle line (positive = hips sagging below the line)
    const mid = (P("s").y + P("a").y) / 2; set("sag", P("h").y - mid, V("s", "h", "a"));
  }
  return out;
}
function pick(f, name, reduce) {
  const L = f.L[name], R = f.R[name]; const vL = f.vL[name], vR = f.vR[name];
  const okL = vL > 0.5, okR = vR > 0.5;
  if (okL && okR && Math.abs(vL - vR) < 0.35) return { v: reduce === "min" ? Math.min(L, R) : (L + R) / 2, asym: Math.abs(L - R) };
  if (okL && (!okR || vL >= vR)) return { v: L, asym: 0 };
  if (okR) return { v: R, asym: 0 };
  return null;
}

// ---------- exercises ----------
// signal: high = extended / start position. A rep = leave the top zone, reach the bottom zone, come back to the top.
export const EXERCISES = {
  squat: { label: "Squat", feature: "knee", top: 160, bottom: 105, side: "Side view", judge: (r) => [
    r.min > 112 && "Go deeper, thighs to parallel", r.maxLean > 52 && "Keep your chest up", r.maxAsym > 22 && "Keep both legs even"] },
  pushup: { label: "Push-up", feature: "elbow", top: 150, bottom: 98, side: "Side view", judge: (r) => [
    r.min > 108 && "Lower your chest more", r.minLine < 155 && "Keep your body in one straight line"] },
  curl: { label: "Bicep curl", feature: "elbow", top: 145, bottom: 62, side: "Front or side", judge: (r) => [
    r.min > 72 && "Curl all the way up", r.startV < 150 && "Straighten your arm fully at the bottom", r.maxLean > 18 && "Don't swing your body"] },
  press: { label: "Shoulder press", feature: "elbow", top: 150, bottom: 100, side: "Front view", judge: (r) => [
    r.min > 108 && "Lower to shoulder height", r.startV < 150 && "Lock out fully overhead", r.maxAsym > 25 && "Press both arms evenly"] },
  lunge: { label: "Lunge", feature: "knee", reduce: "min", top: 160, bottom: 108, side: "Side view", judge: (r) => [
    r.min > 112 && "Drop a little lower", r.maxLean > 35 && "Stay tall through your torso"] },
  deadlift: { label: "Deadlift / hip hinge", feature: "hip", top: 165, bottom: 125, side: "Side view", judge: (r) => [
    r.min > 135 && "Hinge deeper at the hips", r.minKnee < 120 && "Too much knee bend, push your hips back"] },
  pullup: { label: "Pull-up", feature: "elbow", top: 150, bottom: 88, side: "Front view", judge: (r) => [
    r.min > 95 && "Pull your chin above the bar", r.startV < 150 && "Hang fully straight each rep"] },
  situp: { label: "Sit-up", feature: "hip", top: 135, bottom: 85, side: "Side view", judge: (r) => [
    r.min > 95 && "Come up higher"] },
  jack: { label: "Jumping jack", feature: "abd", invert: true, top: 130, bottom: 55, side: "Front view", judge: (r) => [
    r.min > 65 && "Raise your arms higher"] },
  lateral: { label: "Lateral raise", feature: "abd", invert: true, top: 150, bottom: 102, side: "Front view", judge: (r) => [
    r.min > 108 && "Raise to shoulder height", r.maxLean > 15 && "Don't swing your body"] },
  plank: { label: "Plank (hold)", feature: "line", hold: true, top: 160, bottom: 0, side: "Side view", judge: () => [] },
};
export const EXERCISE_KEYS = Object.keys(EXERCISES);
export function guessExercise(name) {
  const n = String(name || "").toLowerCase();
  const map = [[/squat/, "squat"], [/push[- ]?up|press[- ]?up/, "pushup"], [/curl/, "curl"], [/shoulder|overhead|military|arnold/, "press"], [/lunge|split squat/, "lunge"], [/deadlift|rdl|hinge|good morning/, "deadlift"], [/pull[- ]?up|chin[- ]?up/, "pullup"], [/sit[- ]?up|crunch/, "situp"], [/jack/, "jack"], [/lateral|side raise/, "lateral"], [/plank/, "plank"]];
  for (const [re, k] of map) if (re.test(n)) return k;
  return "squat";
}

// ---------- analyzer ----------
export function createAnalyzer(key) {
  const def = EXERCISES[key] || EXERCISES.squat;
  const st = { sm: null, hist: [], phase: "top", armed: false, topMax: 0, rep: null, reps: 0, holdMs: 0, lastT: null, partials: 0 };
  const reset = () => Object.assign(st, { sm: null, hist: [], phase: "top", armed: false, topMax: 0, rep: null, lastT: null });
  return {
    def, state: st, reset,
    update(lm, ar, t) {
      if (!lm) return { ok: false };
      const f = features(lm, ar);
      const pv = pick(f, def.feature, def.reduce);
      if (!pv) return { ok: false };
      const raw = def.invert ? 180 - pv.v : pv.v;
      st.sm = st.sm == null ? raw : st.sm + 0.45 * (raw - st.sm);
      st.hist.push({ t, v: st.sm }); while (st.hist.length > 2 && t - st.hist[0].t > 400) st.hist.shift();
      const vel = st.hist.length > 1 ? ((st.sm - st.hist[0].v) / Math.max(1, t - st.hist[0].t)) * 1000 : 0;
      const lean = pick(f, "lean"); const knee = pick(f, "knee"); const line = pick(f, "line");
      const events = [];
      const live = { angle: st.sm, vel, phase: st.phase, armed: st.armed, lean: lean ? lean.v : null, asym: pv.asym };

      if (def.hold) {
        const sag = pick(f, "sag"); const good = st.sm >= def.top;
        if (st.lastT != null && good) st.holdMs += Math.min(500, t - st.lastT);
        st.lastT = t; live.holdSec = st.holdMs / 1000; live.good = good;
        if (!good) live.cue = sag && sag.v > 0.03 ? "Hips are sagging, tighten your core" : "Hips are too high, lower them";
        return { ok: true, f, live, events };
      }

      if (st.phase === "top") {
        if (st.sm >= def.top - 6) { st.armed = true; st.topMax = Math.max(st.topMax, st.sm); }
        if (st.armed && st.sm < def.top - 12) {
          st.phase = "going";
          st.rep = { startT: t, startV: st.topMax || st.sm, min: st.sm, minT: t, peakVel: 0, maxLean: lean ? lean.v : 0, minLine: line ? line.v : 180, maxAsym: pv.asym, minKnee: knee ? knee.v : 180 };
          st.armed = false;
        }
      } else {
        const r = st.rep;
        if (st.sm < r.min) { r.min = st.sm; r.minT = t; }
        r.peakVel = Math.max(r.peakVel, Math.abs(vel));
        if (lean) r.maxLean = Math.max(r.maxLean, lean.v);
        if (line) r.minLine = Math.min(r.minLine, line.v);
        if (knee) r.minKnee = Math.min(r.minKnee, knee.v);
        r.maxAsym = Math.max(r.maxAsym, pv.asym);
        if (st.sm >= def.top - 6) {
          st.phase = "top"; st.armed = true; st.topMax = st.sm;
          if (r.min <= def.bottom) {
            const down = (r.minT - r.startT) / 1000, up = (t - r.minT) / 1000;
            const cues = def.judge({ ...r }).filter(Boolean);
            if (down < 0.6) cues.push("Slow down, control the lowering");
            let score = 100 - cues.length * 14 - Math.max(0, r.min - def.bottom) * 0.8;
            score = Math.max(20, Math.min(100, Math.round(score)));
            st.reps += 1;
            events.push({ type: "rep", n: st.reps, rep: { min: Math.round(r.min), rom: Math.round(r.startV - r.min), down: +down.toFixed(2), up: +up.toFixed(2), peakVel: Math.round(r.peakVel), lean: Math.round(r.maxLean), asym: Math.round(r.maxAsym), score, cues } });
          } else if (r.startV - r.min > 25) {
            st.partials += 1; events.push({ type: "partial", message: def.judge({ ...r }).filter(Boolean)[0] || "Go through the full range" });
          }
          st.rep = null;
        } else if (t - st.rep.startT > 12000) { st.phase = "top"; st.rep = null; st.armed = false; }
      }
      live.phase = st.phase;
      return { ok: true, f, live, events };
    },
  };
}

// =====================================================================
//  AUTO mode: detects ANY exercise by itself. It finds the joint that is moving the most, counts reps
//  from that movement (thresholds adapt to your own range), and names the movement.
// =====================================================================
const WINDOW_MS = 6000;
const SIGS = [
  { key: "knee", thr: 28 }, { key: "hip", thr: 28 }, { key: "elbow", thr: 28 }, { key: "abd", thr: 28 },
  { key: "lean", thr: 22 }, { key: "hipY", thr: 24 }, { key: "wristY", thr: 24 },
];
const LABEL_KEY = { "Squat": "squat", "Lunge": "lunge", "Push-up": "pushup", "Bicep curl": "curl", "Shoulder press": "press", "Pull-up": "pullup", "Deadlift / hip hinge": "deadlift", "Sit-up / crunch": "situp", "Jumping jack": "jack", "Lateral raise": "lateral" };

const avgY = (lm, a, b) => { const p = lm[a], q = lm[b]; const ok = (x) => x && (x.visibility == null || x.visibility > 0.5); if (ok(p) && ok(q)) return (p.y + q.y) / 2; if (ok(p)) return p.y; if (ok(q)) return q.y; return null; };

export function createAutoAnalyzer() {
  const S = { sm: {}, win: {}, asym: {}, dom: null, home: null, side: null, awayT: 0, rep: null, reps: 0, label: "", pendLabel: "", pendN: 0, engaged: false, lastEval: 0, holdMs: 0, lastT: null, ctxWin: [], reps_rom: [] };
  const reset = () => { S.sm = {}; S.win = {}; S.asym = {}; S.dom = null; S.home = null; S.side = null; S.rep = null; S.engaged = false; S.ctxWin = []; };

  function readSignals(f, lm, ar) {
    const out = {};
    for (const k of ["knee", "hip", "elbow", "abd", "lean"]) { const p = pick(f, k); if (p) { out[k] = p.v; S.asym[k] = p.asym; } }
    const hy = avgY(lm, 23, 24); if (hy != null) out.hipY = hy * 200;
    const sy = avgY(lm, 11, 12), wy = avgY(lm, 15, 16); if (sy != null && wy != null) out.wristY = (wy - sy) * 200;
    return out;
  }
  const range = (arr) => { let lo = Infinity, hi = -Infinity; for (const s of arr) { if (s.v < lo) lo = s.v; if (s.v > hi) hi = s.v; } return { lo, hi, r: hi - lo }; };

  function classify(f, lm, ar, dom, t) {
    const win = S.ctxWin; if (win.length < 10) return null;
    const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
    const horiz = med(win.map((w) => w.lean)) > 55;
    const wr = win.map((w) => w.wristAbove).filter((x) => x != null);
    const wMin = wr.length ? Math.min(...wr) : 0, wMax = wr.length ? Math.max(...wr) : 0;
    const sp = win.map((w) => w.spread).filter((x) => x != null); const spR = sp.length ? Math.max(...sp) - Math.min(...sp) : 0;
    const asym = S.asym[dom] || 0;
    const rg = (k) => (S.win[k] ? range(S.win[k]).r : 0);
    switch (dom) {
      case "knee": if (rg("elbow") > 35 && horiz) return "Burpee"; return asym > 22 ? "Lunge" : "Squat";
      case "hip": if (horiz) return asym > 25 ? "Mountain climber" : "Sit-up / crunch"; return "Deadlift / hip hinge";
      case "elbow": if (horiz) return "Push-up"; if (wMin > 0.06) return "Pull-up"; if (wMax > 0.12) return "Shoulder press"; return (win[win.length - 1].lean > 25 ? "Row" : "Bicep curl");
      case "abd": return spR > 0.06 ? "Jumping jack" : "Lateral raise";
      case "lean": return "Side bend / crunch";
      case "hipY": return "Jump / burpee";
      case "wristY": return "Arm raise / press";
      default: return null;
    }
  }

  return {
    state: S, reset,
    update(lm, ar, t) {
      if (!lm) return { ok: false };
      const f = features(lm, ar);
      const raw = readSignals(f, lm, ar);
      const events = [];
      // smooth + window every available signal
      for (const sg of SIGS) {
        const v = raw[sg.key]; if (v == null) continue;
        S.sm[sg.key] = S.sm[sg.key] == null ? v : S.sm[sg.key] + 0.4 * (v - S.sm[sg.key]);
        const w = S.win[sg.key] || (S.win[sg.key] = []); w.push({ t, v: S.sm[sg.key] }); while (w.length && t - w[0].t > WINDOW_MS) w.shift();
      }
      const lean = pick(f, "lean"); const sy = avgY(lm, 11, 12), wy = avgY(lm, 15, 16);
      S.ctxWin.push({ t, lean: lean ? lean.v : 0, wristAbove: sy != null && wy != null ? sy - wy : null, spread: lm[27] && lm[28] ? Math.abs(lm[27].x - lm[28].x) * ar : null });
      while (S.ctxWin.length && t - S.ctxWin[0].t > WINDOW_MS) S.ctxWin.shift();

      // plank-style hold: lying horizontal, straight and still
      const lineV = pick(f, "line");
      // find the most active signal
      let best = null, bestRatio = 0;
      for (const sg of SIGS) {
        const w = S.win[sg.key]; if (!w || w.length < 8) continue;
        const ratio = (range(w).r / sg.thr) * (sg.key === "hipY" || sg.key === "wristY" ? 0.75 : 1); if (ratio > bestRatio) { bestRatio = ratio; best = sg; }
      }
      const cur = S.dom ? SIGS.find((s) => s.key === S.dom) : null;
      const curRatio = cur && S.win[cur.key] && S.win[cur.key].length > 8 ? range(S.win[cur.key]).r / cur.thr : 0;
      const midRep = !!S.rep;
      if (best && bestRatio >= 1) {
        if (!S.dom || (!midRep && best.key !== S.dom && bestRatio > curRatio * 1.4 && curRatio < 1.6)) {
          S.dom = best.key; S.home = null; S.side = null; S.rep = null; S.engaged = false;
        }
      } else if (S.dom && curRatio < 0.6 && !midRep) { S.dom = null; S.home = null; S.side = null; S.engaged = false; }

      const live = { angle: null, vel: 0, phase: "top", armed: false, label: S.label, active: !!S.dom, engaged: S.engaged, asym: 0 };
      if (!S.dom) {
        // holding still while horizontal and straight = a hold (plank)
        const horizNow = lean && lean.v > 55 && lineV && lineV.v >= 160;
        if (S.lastT != null && horizNow) S.holdMs += Math.min(500, t - S.lastT);
        S.lastT = t; live.holdSec = S.holdMs / 1000; if (horizNow && S.holdMs > 3000) live.label = "Plank (hold)";
        return { ok: true, f, live, events };
      }
      S.lastT = t;
      const w = S.win[S.dom]; const sm = S.sm[S.dom]; const { lo, hi, r } = range(w);
      const mid = lo + r / 2, band = r * 0.18;
      const prev = w.length > 1 ? w[Math.max(0, w.length - 4)] : null;
      live.vel = prev ? ((sm - prev.v) / Math.max(1, t - prev.t)) * 1000 : 0;
      live.angle = sm; live.asym = S.asym[S.dom] || 0;
      if (!S.engaged && r >= SIGS.find((s) => s.key === S.dom).thr) { S.engaged = true; S.home = w[0].v > mid ? "high" : "low"; S.side = S.home; }
      const sideNow = sm > mid + band ? "high" : sm < mid - band ? "low" : S.side;

      // label (re-check twice a second, needs 3 agreeing checks)
      if (t - S.lastEval > 500) {
        S.lastEval = t; const lb = classify(f, lm, ar, S.dom, t);
        if (lb) { if (lb === S.pendLabel) S.pendN += 1; else { S.pendLabel = lb; S.pendN = 1; } if (S.pendN >= 3 && lb !== S.label) { S.label = lb; events.push({ type: "label", label: lb }); } }
      }
      live.label = S.label;

      if (S.engaged && sideNow) {
        if (S.side !== sideNow) {
          if (sideNow !== S.home && !S.rep) {
            S.rep = { startT: t, samples: w.filter((x) => t - x.t < 1800).map((x) => ({ t: x.t, v: x.v })), peakVel: 0, maxAsym: 0, maxLean: lean ? lean.v : 0, minKnee: 180, minLine: 180 };
          } else if (sideNow === S.home && S.rep) {
            const rp = S.rep; S.rep = null;
            const vals = rp.samples.map((x) => x.v); const hi_ = S.home === "high";
            const homeV = hi_ ? Math.max(...vals) : Math.min(...vals);
            const farV = hi_ ? Math.min(...vals) : Math.max(...vals);
            const farT = (rp.samples.find((x) => x.v === farV) || { t }).t;
            const dur = (t - rp.startT) / 1000;
            const rom = Math.abs(homeV - farV);
            if (dur >= 0.5 && rom >= SIGS.find((s) => s.key === S.dom).thr * 0.8) {
              const key = LABEL_KEY[S.label]; const def = key ? EXERCISES[key] : null; const useDef = def && def.feature === S.dom;
              let depth = farV; if (useDef && def.invert) depth = 180 - farV;
              const down = (farT - rp.startT) / 1000, up = (t - farT) / 1000;
              const cues = [];
              if (useDef) cues.push(...def.judge({ min: depth, startV: def.invert ? 180 - homeV : homeV, maxLean: rp.maxLean, minLine: rp.minLine, minKnee: rp.minKnee, maxAsym: rp.maxAsym }).filter(Boolean));
              if (down < 0.5) cues.push("Slow down, control the movement");
              const med = S.reps_rom.length >= 2 ? [...S.reps_rom].sort((a, b) => a - b)[Math.floor(S.reps_rom.length / 2)] : null;
              if (med && rom < med * 0.7) cues.push("Use your full range");
              if (rp.maxAsym > 28) cues.push("Keep both sides even");
              S.reps_rom.push(rom); if (S.reps_rom.length > 8) S.reps_rom.shift();
              let score = Math.max(20, Math.min(100, 100 - cues.length * 14));
              S.reps += 1;
              events.push({ type: "rep", n: S.reps, rep: { min: Math.round(depth), rom: Math.round(rom), down: +down.toFixed(2), up: +up.toFixed(2), peakVel: Math.round(rp.peakVel), lean: Math.round(rp.maxLean), asym: Math.round(rp.maxAsym), score, cues } });
            }
          }
          S.side = sideNow;
        }
      }
      if (S.rep) {
        const rp = S.rep; rp.samples.push({ t, v: sm }); rp.peakVel = Math.max(rp.peakVel, Math.abs(live.vel));
        if (lean) rp.maxLean = Math.max(rp.maxLean, lean.v); const kn = pick(f, "knee"); if (kn) rp.minKnee = Math.min(rp.minKnee, kn.v); if (lineV) rp.minLine = Math.min(rp.minLine, lineV.v);
        rp.maxAsym = Math.max(rp.maxAsym, live.asym || 0);
        if (t - rp.startT > 12000) S.rep = null;
      }
      live.phase = S.rep ? "going" : "top"; live.armed = S.engaged;
      return { ok: true, f, live, events };
    },
  };
}
