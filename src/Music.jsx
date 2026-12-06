import React, { useState, useRef, useEffect } from "react";
import { Music, Pause, Play, SkipForward, X } from "lucide-react";
import { silentAudio } from "./lib/bgfocus";

// Relaxing, instrumental-free "humming" pads and nature sounds, generated live in the browser.
// No lyrics, no instruments, no recordings, no downloads. Each track is different (random each time),
// and when one ends the next different track starts automatically (never a loop of the same one).

const SCALES = {
  calm: [0, 2, 4, 7, 9],        // major pentatonic
  soft: [0, 3, 5, 7, 10],       // minor pentatonic
  dawn: [0, 2, 4, 6, 7, 9, 11], // lydian
  deep: [0, 2, 3, 5, 7, 9, 10], // dorian
};
export const TRACKS = [
  { name: "Morning Hum", root: 50, scale: "calm", nature: "none", len: 200 },
  { name: "Rain & Hum", root: 47, scale: "soft", nature: "rain", len: 220 },
  { name: "Ocean Calm", root: 45, scale: "dawn", nature: "ocean", len: 220 },
  { name: "Quiet Wind", root: 52, scale: "deep", nature: "wind", len: 200 },
  { name: "Still Water", root: 48, scale: "calm", nature: "ocean", len: 240 },
  { name: "Night Hum", root: 43, scale: "soft", nature: "none", len: 220 },
  { name: "Rain Only", root: 0, scale: "calm", nature: "rain", len: 240, natureOnly: true },
  { name: "Ocean Only", root: 0, scale: "calm", nature: "ocean", len: 240, natureOnly: true },
  { name: "Forest Wind", root: 0, scale: "calm", nature: "wind", len: 240, natureOnly: true },
];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function makeNoise(ctx, secs = 3) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function makeReverb(ctx, secs = 2) {
  const len = Math.floor(ctx.sampleRate * secs); const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
  const cv = ctx.createConvolver(); cv.buffer = buf; return cv;
}

// Light audio graph (about 30 live nodes, not hundreds) and chords are scheduled a few seconds ahead,
// so playback stays smooth on phones. Exported for tests.
export function buildTrack(ctx, out, track, onEnd) {
  const t0 = ctx.currentTime + 0.1; const end = t0 + track.len;
  const live = new Set(); let dead = false; let finished = false;
  const keep = (n) => { live.add(n); if (n.onended !== undefined) n.onended = () => { live.delete(n); try { n.disconnect(); } catch (e) {} }; return n; };
  const bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, t0); bus.gain.linearRampToValueAtTime(1, t0 + 4);
  bus.gain.setValueAtTime(1, end - 6); bus.gain.linearRampToValueAtTime(0.0001, end);
  bus.connect(out);
  let chordIn = null;

  if (!track.natureOnly) {
    const dry = ctx.createGain(); dry.gain.value = 0.7; dry.connect(bus);
    const rev = makeReverb(ctx); const wet = ctx.createGain(); wet.gain.value = 0.8; rev.connect(wet); wet.connect(bus);
    // shared vowel-like "mmm / ooo" formant filters (one set for the whole track)
    chordIn = ctx.createGain(); const sum = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400;
    [[350, 5, 1], [800, 6, 0.45], [2400, 8, 0.1]].forEach(([ff, q, fg]) => {
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = ff; bp.Q.value = q;
      const g = ctx.createGain(); g.gain.value = fg; chordIn.connect(bp); bp.connect(g); g.connect(sum);
    });
    sum.connect(lp); lp.connect(dry); lp.connect(rev);
  }
  const sc = SCALES[track.scale]; let deg = Math.floor(Math.random() * sc.length);
  const noteMidi = (d, oct) => track.root + 12 * (oct + Math.floor(d / sc.length)) + sc[((d % sc.length) + sc.length) % sc.length];
  let nextChord = t0 + 0.5;
  const scheduleChord = (t) => {
    deg = (deg + [-2, -1, 1, 2, 3, -3][Math.floor(Math.random() * 6)] + sc.length * 4) % (sc.length * 2);
    const dur = 11; const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t); cg.gain.linearRampToValueAtTime(0.5, t + 3.5); cg.gain.setValueAtTime(0.5, t + dur - 4); cg.gain.linearRampToValueAtTime(0.0001, t + dur);
    cg.connect(chordIn);
    const lfo = ctx.createOscillator(); const lg = ctx.createGain(); lfo.frequency.value = 4.6 + Math.random() * 1.2; lg.gain.value = 7; lfo.connect(lg);
    [[deg, 0], [deg + 2, 0], [deg + 4, 0]].forEach(([d, oct], vi) => {
      const f = mtof(noteMidi(d, oct) + 12); const vg = ctx.createGain(); vg.gain.value = vi === 2 ? 0.5 : 0.8; vg.connect(cg);
      [-6, 6].forEach((det) => {
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; lg.connect(o.detune);
        o.connect(vg); o.start(t); o.stop(t + dur + 0.1); keep(o);
      });
    });
    lfo.start(t); lfo.stop(t + dur + 0.1); keep(lfo);
  };
  let noise = null;
  if (track.nature !== "none") {
    noise = ctx.createBufferSource(); noise.buffer = makeNoise(ctx); noise.loop = true;
    const f1 = ctx.createBiquadFilter(); const ng = ctx.createGain(); let lfo = null;
    if (track.nature === "rain") { f1.type = "bandpass"; f1.frequency.value = 3200; f1.Q.value = 0.5; ng.gain.value = track.natureOnly ? 0.35 : 0.16; }
    else if (track.nature === "ocean") { f1.type = "lowpass"; f1.frequency.value = 700; ng.gain.value = track.natureOnly ? 0.5 : 0.2; lfo = [0.09, track.natureOnly ? 0.22 : 0.12]; }
    else { f1.type = "bandpass"; f1.frequency.value = 450; f1.Q.value = 0.7; ng.gain.value = track.natureOnly ? 0.5 : 0.12; lfo = [0.06, track.natureOnly ? 0.3 : 0.08]; }
    if (lfo) { const l = ctx.createOscillator(); const lg = ctx.createGain(); l.frequency.value = lfo[0]; lg.gain.value = lfo[1]; l.connect(lg); lg.connect(ng.gain); l.start(t0); l.stop(end + 1); keep(l); }
    noise.connect(f1); f1.connect(ng); ng.connect(bus); noise.start(t0); noise.stop(end + 0.5); keep(noise);
  }
  const cleanup = () => { clearInterval(timer); live.forEach((n) => { try { n.stop && n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }); live.clear(); try { bus.disconnect(); } catch (e) {} };
  const tick = () => {
    if (dead) return;
    if (chordIn) while (nextChord < ctx.currentTime + 14 && nextChord < end - 5) { scheduleChord(nextChord); nextChord += 8; }
    if (ctx.currentTime >= end && !finished) { finished = true; cleanup(); onEnd && onEnd(); }
  };
  const timer = setInterval(tick, 1000); tick();
  return {
    dead: false,
    stop() {
      this.dead = true; dead = true; clearInterval(timer);
      try { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), ctx.currentTime); bus.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.8); } catch (e) {}
      setTimeout(cleanup, 1000);
    },
  };
}

export default function MusicPlayer({ theme }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const [vol, setVol] = useState(() => { try { const v = Number(localStorage.getItem("ft-music-vol")); return v > 0 ? v : 0.6; } catch (e) { return 0.6; } });
  const R = useRef({ ctx: null, master: null, track: null, audio: null, idx: 0, playing: false });

  const ensureCtx = async () => {
    const r = R.current;
    if (!r.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      let ctx; try { ctx = new C({ latencyHint: "playback" }); } catch (e) { ctx = new C(); }
      const master = ctx.createGain(); master.gain.value = vol; const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      try { const a = silentAudio(); a.play().catch(() => {}); r.audio = a; } catch (e) { /* keep-alive not available */ }
      r.ctx = ctx; r.master = master;
    }
    if (r.ctx.state === "suspended") await r.ctx.resume();
    try { r.audio && r.audio.paused && r.audio.play().catch(() => {}); } catch (e) {}
    return r;
  };
  const startTrack = async (i) => {
    const r = await ensureCtx();
    if (r.track) r.track.stop();
    r.idx = i; setIdx(i); r.playing = true; setPlaying(true);
    const tr = buildTrack(r.ctx, r.master, TRACKS[i], () => { if (!tr.dead && R.current.playing) next(); });
    r.track = tr;
    try { if ("mediaSession" in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS[i].name, artist: "Fit Tracker" }); navigator.mediaSession.setActionHandler("nexttrack", () => next()); navigator.mediaSession.setActionHandler("pause", () => stop()); navigator.mediaSession.setActionHandler("play", () => startTrack(R.current.idx)); } } catch (e) {}
  };
  const next = () => { let n; do { n = Math.floor(Math.random() * TRACKS.length); } while (n === R.current.idx && TRACKS.length > 1); startTrack(n); };
  const stop = () => { const r = R.current; r.playing = false; setPlaying(false); if (r.track) { r.track.stop(); r.track = null; } };
  useEffect(() => { const r = R.current; if (r.master) r.master.gain.value = vol; try { localStorage.setItem("ft-music-vol", String(vol)); } catch (e) {} }, [vol]);
  useEffect(() => () => { const r = R.current; r.playing = false; if (r.track) r.track.stop(); try { r.audio && r.audio.pause(); r.ctx && r.ctx.close(); } catch (e) {} }, []);

  const btn = { background: theme.surface2, border: `1px solid ${theme.border}`, color: theme.text, borderRadius: 999, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
  return (
    <div style={{ position: "fixed", left: 14, bottom: 14, zIndex: 15 }}>
      {open && (
        <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 12, width: 250, marginBottom: 8, boxShadow: "0 8px 30px rgba(0,0,0,0.35)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{playing ? TRACKS[idx].name : "Relax music"}</div>
            <button onClick={() => setOpen(false)} style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}><X size={14} /></button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
            <button style={{ ...btn, background: theme.accent, color: "#fff", border: "none" }} onClick={() => (playing ? stop() : startTrack(R.current.idx))}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
            <button style={btn} onClick={next}><SkipForward size={16} /></button>
            <input type="range" min="0.05" max="1" step="0.05" value={vol} onChange={(e) => setVol(Number(e.target.value))} style={{ flex: 1, accentColor: theme.accent }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, maxHeight: 150, overflowY: "auto" }}>
            {TRACKS.map((t, i) => (
              <button key={t.name} onClick={() => startTrack(i)} style={{ textAlign: "left", background: playing && idx === i ? theme.surface2 : "transparent", border: "none", color: playing && idx === i ? theme.accent : theme.text, fontSize: 12, fontWeight: 600, padding: "6px 8px", borderRadius: 8, cursor: "pointer" }}>{t.name}</button>
            ))}
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} style={{ ...btn, width: 46, height: 46, background: playing ? theme.accent : theme.surface, color: playing ? "#fff" : theme.accent, boxShadow: "0 4px 16px rgba(0,0,0,0.35)" }} aria-label="Relax music"><Music size={20} /></button>
    </div>
  );
}
