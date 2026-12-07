import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Dumbbell, Droplets, Utensils, BarChart2, Settings, Plus, Trash2, Check, X, Flame, Award,
  TrendingUp, Target, Repeat, StickyNote, Timer, Smile, MoreHorizontal, Play, Pause,
  RotateCcw, ChevronRight, CheckSquare, Square, Minus, Bell, Sparkles, Camera, Watch, Volume2, VolumeX,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { TimeInput, fmt12 } from "./ui";
import MusicPlayer from "./Music";
import TabGuide, { GUIDES } from "./Guide";
import { useVoice } from "./lib/voice";
import { useLocalReminders } from "./lib/localReminders";

const THEMES = {
  forge: { label: "Forge", bg: "#15171C", surface: "#1E2128", surface2: "#262A33", text: "#EDEFF3", muted: "#8A8F9C", accent: "#FF6B35", accent2: "#4CC9F0", accent3: "#FFD23F", accent4: "#B18CFF", border: "#2E323C", radius: "16px", pill: "999px" },
  vibrant: { label: "Vibrant", bg: "#FFF6F0", surface: "#FFFFFF", surface2: "#FFEDE3", text: "#2B1B12", muted: "#9C7B68", accent: "#FF4D6D", accent2: "#FFA630", accent3: "#6C5CE7", accent4: "#2FBF71", border: "#FFE1D0", radius: "16px", pill: "999px" },
  sage: { label: "Sage", bg: "#F2F7F4", surface: "#FFFFFF", surface2: "#E7F0EA", text: "#26362E", muted: "#7C9186", accent: "#5FA98A", accent2: "#7CA8D9", accent3: "#E0A458", accent4: "#C97CA0", border: "#DCEAE1", radius: "16px", pill: "999px" },
  mono: { label: "Mono", bg: "#FFFFFF", surface: "#FAFAFA", surface2: "#F0F0F0", text: "#111111", muted: "#767676", accent: "#111111", accent2: "#555555", accent3: "#999999", accent4: "#333333", border: "#DDDDDD", radius: "2px", pill: "2px" },
  midnight: { label: "Midnight", bg: "#0B1020", surface: "#141B30", surface2: "#1C2540", text: "#EDEFF3", muted: "#8A8F9C", accent: "#5B8CFF", accent2: "#22D3EE", accent3: "#F5C542", accent4: "#C084FC", border: "#243053", radius: "16px", pill: "999px" },
  ocean: { label: "Ocean", bg: "#071A1F", surface: "#0E2A31", surface2: "#14383F", text: "#E6F7F8", muted: "#7FA7AD", accent: "#14B8A6", accent2: "#38BDF8", accent3: "#FBBF24", accent4: "#A78BFA", border: "#1B4750", radius: "16px", pill: "999px" },
  sunset: { label: "Sunset", bg: "#1C1117", surface: "#2A1A22", surface2: "#36212B", text: "#FFF0F0", muted: "#B58E96", accent: "#FF5E6C", accent2: "#FF9A3C", accent3: "#FFD166", accent4: "#C77DFF", border: "#4A2C38", radius: "16px", pill: "999px" },
  forest: { label: "Forest", bg: "#0F1A14", surface: "#172A20", surface2: "#1F3629", text: "#E8F5EC", muted: "#86A894", accent: "#4ADE80", accent2: "#2DD4BF", accent3: "#FACC15", accent4: "#F472B6", border: "#264636", radius: "16px", pill: "999px" },
  neon: { label: "Neon", bg: "#0D0D12", surface: "#16161F", surface2: "#20202C", text: "#F4F4FF", muted: "#8D8DA6", accent: "#00F5A0", accent2: "#00D9F5", accent3: "#FF2E93", accent4: "#FFE600", border: "#2B2B3A", radius: "16px", pill: "999px" },
  rose: { label: "Rose", bg: "#1B1015", surface: "#2A1821", surface2: "#37202B", text: "#FFEFF5", muted: "#B88CA0", accent: "#F472B6", accent2: "#FB7185", accent3: "#FDBA74", accent4: "#C084FC", border: "#4A2A3A", radius: "16px", pill: "999px" },
  violet: { label: "Violet", bg: "#14101F", surface: "#1E1830", surface2: "#292142", text: "#F1EDFF", muted: "#9A8FBF", accent: "#8B5CF6", accent2: "#38BDF8", accent3: "#F472B6", accent4: "#FACC15", border: "#352B55", radius: "16px", pill: "999px" },
  gold: { label: "Gold", bg: "#16130C", surface: "#221E12", surface2: "#2E281A", text: "#FFF7E0", muted: "#B0A27A", accent: "#F5B301", accent2: "#FB923C", accent3: "#FDE047", accent4: "#34D399", border: "#3E3720", radius: "16px", pill: "999px" },
  crimson: { label: "Crimson", bg: "#170C0E", surface: "#241316", surface2: "#311A1F", text: "#FFEDEE", muted: "#B58A8F", accent: "#EF4444", accent2: "#F97316", accent3: "#FACC15", accent4: "#EC4899", border: "#40232A", radius: "16px", pill: "999px" },
  sky: { label: "Sky", bg: "#F0F7FF", surface: "#FFFFFF", surface2: "#E3F0FF", text: "#10243E", muted: "#6482A4", accent: "#2563EB", accent2: "#0EA5E9", accent3: "#F59E0B", accent4: "#8B5CF6", border: "#D5E6FA", radius: "16px", pill: "999px" },
  mint: { label: "Mint", bg: "#F0FBF7", surface: "#FFFFFF", surface2: "#DFF5EC", text: "#0F2F25", muted: "#5F8F7D", accent: "#10B981", accent2: "#06B6D4", accent3: "#F59E0B", accent4: "#EC4899", border: "#CFEDE0", radius: "16px", pill: "999px" },
  lavender: { label: "Lavender", bg: "#F6F3FF", surface: "#FFFFFF", surface2: "#ECE6FF", text: "#241B3D", muted: "#8272AE", accent: "#8B5CF6", accent2: "#EC4899", accent3: "#F59E0B", accent4: "#14B8A6", border: "#E0D7FA", radius: "16px", pill: "999px" },
  peach: { label: "Peach", bg: "#FFF4EC", surface: "#FFFFFF", surface2: "#FFE6D5", text: "#3A2013", muted: "#A87A60", accent: "#FB7A3C", accent2: "#F43F5E", accent3: "#EAB308", accent4: "#8B5CF6", border: "#FBD9C3", radius: "16px", pill: "999px" },
  sand: { label: "Sand", bg: "#FAF6EE", surface: "#FFFFFF", surface2: "#F2EAD9", text: "#3A2E1B", muted: "#9C8A68", accent: "#C27C2C", accent2: "#B45309", accent3: "#65A30D", accent4: "#7C3AED", border: "#E8DCC3", radius: "16px", pill: "999px" },
  candy: { label: "Candy", bg: "#FFF0F6", surface: "#FFFFFF", surface2: "#FFE0EE", text: "#3B1027", muted: "#B0708F", accent: "#EC4899", accent2: "#8B5CF6", accent3: "#06B6D4", accent4: "#F59E0B", border: "#FBCFE3", radius: "16px", pill: "999px" },
};

const DAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GETDAY_TO_KEY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MOODS = [
  { emoji: "😞", label: "Awful" }, { emoji: "😕", label: "Low" }, { emoji: "😐", label: "Okay" },
  { emoji: "🙂", label: "Good" }, { emoji: "😄", label: "Great" },
];
const PRIORITIES = ["Low", "Med", "High"];

const DEFAULT_PLAN = {
  Mon: { name: "Push", exercises: [{ id: "e1", name: "Bench Press", sets: 4, reps: 8 }, { id: "e2", name: "Overhead Press", sets: 3, reps: 10 }, { id: "e3", name: "Tricep Pushdown", sets: 3, reps: 12 }] },
  Tue: { name: "Pull", exercises: [{ id: "e4", name: "Deadlift", sets: 3, reps: 5 }, { id: "e5", name: "Pull-ups", sets: 4, reps: 8 }, { id: "e6", name: "Barbell Row", sets: 3, reps: 10 }] },
  Wed: { name: "Legs", exercises: [{ id: "e7", name: "Squat", sets: 4, reps: 8 }, { id: "e8", name: "Leg Press", sets: 3, reps: 10 }, { id: "e9", name: "Calf Raise", sets: 4, reps: 15 }] },
  Thu: { name: "Rest", exercises: [] },
  Fri: { name: "Push", exercises: [{ id: "e10", name: "Incline Dumbbell Press", sets: 4, reps: 10 }, { id: "e11", name: "Lateral Raise", sets: 3, reps: 12 }] },
  Sat: { name: "Pull", exercises: [{ id: "e12", name: "Lat Pulldown", sets: 4, reps: 10 }, { id: "e13", name: "Bicep Curl", sets: 3, reps: 12 }] },
  Sun: { name: "Rest", exercises: [] },
};
const DEFAULT_HABITS = [{ id: "h1", name: "Read 10 pages" }, { id: "h2", name: "Stretch" }, { id: "h3", name: "No phone before bed" }];

// All tabs except "Today" (always shown, it's the home screen) can be individually
// hidden from Settings > App layout.
const ALL_NAV_ITEMS = [
  { key: "today", icon: Award, label: "Today" }, { key: "ai", icon: Sparkles, label: "AI" }, { key: "health", icon: Watch, label: "Health" }, { key: "train", icon: Dumbbell, label: "Train" },
  { key: "fuel", icon: Utensils, label: "Fuel" }, { key: "habits", icon: Repeat, label: "Habits" },
  { key: "goals", icon: Target, label: "Goals" }, { key: "tasks", icon: CheckSquare, label: "Tasks" },
  { key: "notes", icon: StickyNote, label: "Notes" }, { key: "focus", icon: Timer, label: "Focus" },
  { key: "mood", icon: Smile, label: "Mood" }, { key: "stats", icon: BarChart2, label: "Stats" },
];

function todayStr(offset = 0) { const d = new Date(); d.setDate(d.getDate() - offset); return d.toISOString().slice(0, 10); }
function dayKeyFor(dateStr) { const d = new Date(dateStr + "T00:00:00"); return GETDAY_TO_KEY[d.getDay()]; }
function niceDate(dateStr) { const d = new Date(dateStr + "T00:00:00"); return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }); }

import { loadJSON, saveJSON } from "./lib/storage";
import NotifySettings from "./NotifySettings";
import { AiTab, ScanMeal, ScanExercise, SmartFocus, FoodBrowser, WorkoutAI, HealthTab, TimetableCard, HabitPlanner, TICK_KINDS } from "./AiFeatures";
import { callAI } from "./lib/ai";

// South Indian meal presets, grouped by meal time. calories are an average estimate
// for ONE unit/serving; the picker lets the user scale by quantity (1, 2, 3…).
const SOUTH_INDIAN_MEALS = {
  Breakfast: [
    { name: "Idli", unit: "piece", calories: 39, protein_g: 1, carbs_g: 8, fat_g: 0 },
    { name: "Plain Dosa", unit: "piece", calories: 133, protein_g: 3, carbs_g: 21, fat_g: 4 },
    { name: "Masala Dosa", unit: "piece", calories: 220, protein_g: 5, carbs_g: 28, fat_g: 10 },
    { name: "Medu Vada", unit: "piece", calories: 97, protein_g: 3, carbs_g: 10, fat_g: 5 },
    { name: "Pongal (Ven Pongal)", unit: "bowl", calories: 250, protein_g: 6, carbs_g: 40, fat_g: 8 },
    { name: "Upma", unit: "bowl", calories: 230, protein_g: 5, carbs_g: 35, fat_g: 8 },
    { name: "Uttapam", unit: "piece", calories: 180, protein_g: 4, carbs_g: 26, fat_g: 6 },
    { name: "Appam", unit: "piece", calories: 120, protein_g: 2, carbs_g: 22, fat_g: 2 },
    { name: "Idiyappam", unit: "piece", calories: 100, protein_g: 2, carbs_g: 22, fat_g: 0 },
    { name: "Filter Coffee", unit: "cup", calories: 60, protein_g: 2, carbs_g: 8, fat_g: 2 },
  ],
  Lunch: [
    { name: "Sambar Rice", unit: "plate", calories: 350, protein_g: 9, carbs_g: 65, fat_g: 6 },
    { name: "Rasam Rice", unit: "plate", calories: 300, protein_g: 6, carbs_g: 58, fat_g: 5 },
    { name: "Curd Rice", unit: "bowl", calories: 250, protein_g: 6, carbs_g: 40, fat_g: 6 },
    { name: "Lemon Rice", unit: "plate", calories: 320, protein_g: 5, carbs_g: 55, fat_g: 9 },
    { name: "Tamarind Rice (Puliyodarai)", unit: "plate", calories: 340, protein_g: 5, carbs_g: 58, fat_g: 10 },
    { name: "Veg Meals (rice + sambar + rasam + curry + curd)", unit: "plate", calories: 550, protein_g: 12, carbs_g: 90, fat_g: 14 },
    { name: "Bisi Bele Bath", unit: "plate", calories: 380, protein_g: 9, carbs_g: 60, fat_g: 10 },
    { name: "Chapati", unit: "piece", calories: 104, protein_g: 3, carbs_g: 18, fat_g: 3 },
  ],
  Dinner: [
    { name: "Sambar Rice", unit: "plate", calories: 350, protein_g: 9, carbs_g: 65, fat_g: 6 },
    { name: "Curd Rice", unit: "bowl", calories: 250, protein_g: 6, carbs_g: 40, fat_g: 6 },
    { name: "Plain Dosa", unit: "piece", calories: 133, protein_g: 3, carbs_g: 21, fat_g: 4 },
    { name: "Idli", unit: "piece", calories: 39, protein_g: 1, carbs_g: 8, fat_g: 0 },
    { name: "Chapati + Kootu", unit: "serving", calories: 220, protein_g: 6, carbs_g: 32, fat_g: 6 },
    { name: "Adai", unit: "piece", calories: 150, protein_g: 5, carbs_g: 22, fat_g: 4 },
  ],
  Snack: [
    { name: "Banana Chips", unit: "handful (20g)", calories: 110, protein_g: 1, carbs_g: 13, fat_g: 6 },
    { name: "Murukku", unit: "piece", calories: 60, protein_g: 1, carbs_g: 7, fat_g: 3 },
    { name: "Mixture", unit: "handful (30g)", calories: 160, protein_g: 4, carbs_g: 14, fat_g: 10 },
    { name: "Filter Coffee", unit: "cup", calories: 60, protein_g: 2, carbs_g: 8, fat_g: 2 },
    { name: "Sundal", unit: "bowl", calories: 150, protein_g: 7, carbs_g: 22, fat_g: 3 },
    { name: "Vada", unit: "piece", calories: 97, protein_g: 3, carbs_g: 10, fat_g: 5 },
  ],
};

function Ring({ pct, color, radius, width }) {
  const c = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, pct));
  return <circle cx="0" cy="0" r={radius} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"
    strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - clamped)} transform="rotate(-90)" style={{ transition: "stroke-dashoffset 0.5s ease" }} />;
}
function QuadRings({ workoutPct, waterPct, mealPct, habitPct, theme, size = 172 }) {
  const half = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <g transform={`translate(${half},${half})`}>
        <circle r={half - 8} fill="none" stroke={theme.border} strokeWidth={9} />
        <circle r={half - 24} fill="none" stroke={theme.border} strokeWidth={9} />
        <circle r={half - 40} fill="none" stroke={theme.border} strokeWidth={9} />
        <circle r={half - 56} fill="none" stroke={theme.border} strokeWidth={9} />
        <Ring pct={workoutPct} color={theme.accent} radius={half - 8} width={9} />
        <Ring pct={waterPct} color={theme.accent2} radius={half - 24} width={9} />
        <Ring pct={mealPct} color={theme.accent3} radius={half - 40} width={9} />
        <Ring pct={habitPct} color={theme.accent4 || theme.accent2} radius={half - 56} width={9} />
      </g>
    </svg>
  );
}
function Card({ theme, children, style }) {
  return <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: theme.radius, padding: 16, ...style }}>{children}</div>;
}
function Pill({ active, theme, onClick, children, style }) {
  return <button onClick={onClick} style={{
    padding: "8px 14px", borderRadius: theme.pill, border: `1px solid ${active ? theme.accent : theme.border}`,
    background: active ? theme.accent : "transparent", color: active ? "#fff" : theme.text,
    fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", ...style,
  }}>{children}</button>;
}
function IconBtn({ theme, onClick, children, danger, active }) {
  return <button onClick={onClick} style={{
    display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 8,
    border: `1px solid ${active ? theme.accent : theme.border}`, background: active ? theme.accent : "transparent",
    color: danger ? "#e5484d" : active ? "#fff" : theme.muted, cursor: "pointer",
  }}>{children}</button>;
}
function WarningsBanner({ theme, warnings }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {warnings.map((w, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 10, background: "rgba(229,72,77,0.12)", border: "1px solid rgba(229,72,77,0.35)", color: "#e5484d", fontSize: 12, fontWeight: 600 }}>
          <Flame size={14} /> {w}
        </div>
      ))}
    </div>
  );
}
function ProgressBar({ pct, color, theme }) {
  const clamped = Math.max(0, Math.min(1, pct));
  return <div style={{ width: "100%", height: 8, background: theme.surface2, borderRadius: 999, overflow: "hidden" }}>
    <div style={{ width: `${clamped * 100}%`, height: "100%", background: color, borderRadius: 999, transition: "width 0.4s ease" }} />
  </div>;
}
function SectionTitle({ theme, icon, children, right }) {
  const Icon = icon;
  return <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
    <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>{Icon && <Icon size={16} color={theme.accent} />} {children}</div>
    {right}
  </div>;
}
const inputStyleBase = (theme) => ({ padding: "8px 10px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.bg, color: theme.text, fontSize: 13, width: "100%" });

export default function App() {
  const [themeKey, setThemeKey] = useState("forge");
  const [customAccent, setCustomAccent] = useState("");
  const [waterGoal, setWaterGoal] = useState(3000);
  const [calorieGoal, setCalorieGoal] = useState(2200);
  const [hiddenTabs, setHiddenTabs] = useState([]);
  const [parentEmail, setParentEmail] = useState("");
  const [notifPermission, setNotifPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const [tab, setTab] = useState("today");
  const [loaded, setLoaded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const date = todayStr(0);
  const dayKey = dayKeyFor(date);

  const [workoutLog, setWorkoutLog] = useState({ completed: [] });
  const [meals, setMeals] = useState([]);
  const [water, setWater] = useState(0);
  const [habits, setHabits] = useState(DEFAULT_HABITS);
  const [habitLog, setHabitLog] = useState({ completed: [] });
  const [goals, setGoals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [routineScore, setRoutineScore] = useState({});
  const [timetable, setTimetable] = useState(null);
  const [noteBusy, setNoteBusy] = useState(false);
  const notesRef = useRef([]); const aiCtxRef = useRef(null); const noteRunRef = useRef(false);
  notesRef.current = notes;
  useEffect(() => { (async () => { setRoutineScore((await loadJSON("routine-score", {})) || {}); setTimetable(await loadJSON("timetable", null)); })(); }, []);
  const bumpRoutine = (d, delta) => setRoutineScore(prev => { const n = { ...prev, [d]: Math.max(0, (prev[d] || 0) + delta) }; saveJSON("routine-score", n); return n; });
  const [mood, setMood] = useState(null);
  useLocalReminders({ date, habits, habitLog, tasks, water, waterGoal });
  const [focusLog, setFocusLog] = useState({ sessions: 0, minutes: 0 });

  const [statsRange, setStatsRange] = useState("week");
  const [statsData, setStatsData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const theme = useMemo(() => ({ ...(THEMES[themeKey] || THEMES.forge), ...(customAccent ? { accent: customAccent } : {}) }), [themeKey, customAccent]);

  useEffect(() => {
    (async () => {
      const settings = await loadJSON("settings", null);
      if (settings) {
        setThemeKey(THEMES[settings.theme] ? settings.theme : "forge"); setCustomAccent(settings.customAccent || ""); setWaterGoal(settings.waterGoal || 3000); setCalorieGoal(settings.calorieGoal || 2200);
        setHiddenTabs(Array.isArray(settings.hiddenTabs) ? settings.hiddenTabs : []); setParentEmail(settings.parentEmail || "");
      }
      const [p, wl, m, w, hb, hl, g, tk, nt, md, fl, pr] = await Promise.all([
        loadJSON("workout-plan", DEFAULT_PLAN),
        loadJSON(`workout-log:${date}`, { completed: [] }),
        loadJSON(`meals:${date}`, []),
        loadJSON(`water:${date}`, { ml: 0 }),
        loadJSON("habits", DEFAULT_HABITS),
        loadJSON(`habit-log:${date}`, { completed: [] }),
        loadJSON("goals", []),
        loadJSON("tasks", []),
        loadJSON("notes", []),
        loadJSON(`mood:${date}`, null),
        loadJSON(`focus-log:${date}`, { sessions: 0, minutes: 0 }),
        loadJSON("profile", null),
      ]);
      setPlan(p); setWorkoutLog(wl); setMeals(m); setWater(w.ml || 0);
      setHabits(hb); setHabitLog(hl); setGoals(g); setTasks(tk); setNotes(nt); setMood(md); setFocusLog(fl);
      setProfile(pr);
      if (!pr) setShowProfileModal(true);
      setLoaded(true);
    })();
    // eslint-disable-next-line
  }, []);

  const saveProfile = (next) => { setProfile(next); saveJSON("profile", next); setShowProfileModal(false); };

  const persistSettings = useCallback((next) => saveJSON("settings", { theme: themeKey, customAccent, waterGoal, calorieGoal, hiddenTabs, parentEmail, ...next }), [themeKey, customAccent, waterGoal, calorieGoal, hiddenTabs, parentEmail]);
  const changeTheme = (k) => { setThemeKey(k); persistSettings({ theme: k }); };
  const changeAccent = (v) => { setCustomAccent(v); persistSettings({ customAccent: v }); };
  const changeWaterGoal = (v) => { setWaterGoal(v); persistSettings({ waterGoal: v }); };
  const changeCalorieGoal = (v) => { setCalorieGoal(v); persistSettings({ calorieGoal: v }); };
  const toggleTabVisibility = (key) => {
    const next = hiddenTabs.includes(key) ? hiddenTabs.filter(k => k !== key) : [...hiddenTabs, key];
    setHiddenTabs(next); persistSettings({ hiddenTabs: next });
    if (next.includes(key) && tab === key) setTab("today");
  };
  const changeParentEmail = (v) => { setParentEmail(v); persistSettings({ parentEmail: v }); };

  const enablePushNotifications = async () => {
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === "granted") {
        const { registerForPush } = await import("./lib/firebase");
        await registerForPush();
      }
    } catch (e) {
      console.error("Notification permission failed", e);
    }
  };

  const todaysPlan = plan[dayKey] || { name: "Rest", exercises: [] };
  const totalExercises = todaysPlan.exercises.length;
  const completedCount = workoutLog.completed.filter(id => todaysPlan.exercises.some(e => e.id === id)).length;
  const workoutPct = totalExercises === 0 ? 0 : completedCount / totalExercises;
  const waterPct = waterGoal === 0 ? 0 : water / waterGoal;
  const caloriesToday = meals.reduce((s, m) => s + Number(m.calories || 0), 0);
  const mealPct = calorieGoal === 0 ? 0 : caloriesToday / calorieGoal;
  const habitPct = habits.length === 0 ? 0 : habitLog.completed.length / habits.length;

  const hourNow = new Date().getHours();
  const warnings = useMemo(() => {
    const w = [];
    if (calorieGoal > 0 && caloriesToday > calorieGoal) w.push(`Calorie goal exceeded — ${caloriesToday}/${calorieGoal} kcal today.`);
    if (hourNow >= 18 && water === 0) w.push("No water logged yet today.");
    if (hourNow >= 20 && totalExercises > 0 && workoutPct < 1) w.push(`Workout not completed — ${completedCount}/${totalExercises} exercises done.`);
    if (hourNow >= 21 && habits.length > 0 && habitLog.completed.length < habits.length) w.push(`Habits not fully logged — ${habitLog.completed.length}/${habits.length} done today.`);
    return w;
  }, [calorieGoal, caloriesToday, water, workoutPct, totalExercises, completedCount, habits.length, habitLog.completed.length, hourNow]);

  const toggleExercise = (id) => {
    const has = workoutLog.completed.includes(id);
    const next = { completed: has ? workoutLog.completed.filter(x => x !== id) : [...workoutLog.completed, id] };
    setWorkoutLog(next); saveJSON(`workout-log:${date}`, next);
  };
  const addWater = (amt) => { const next = Math.max(0, water + amt); setWater(next); saveJSON(`water:${date}`, { ml: next }); };
  const resetWater = () => { setWater(0); saveJSON(`water:${date}`, { ml: 0 }); };
  const addMeal = (meal) => { const next = [...meals, { id: `m${Date.now()}`, ...meal }]; setMeals(next); saveJSON(`meals:${date}`, next); };
  const addMeals = (list) => { const stamp = Date.now(); const next = [...meals, ...list.map((m, i) => ({ id: `m${stamp}${i}`, ...m }))]; setMeals(next); saveJSON(`meals:${date}`, next); };
  const deleteMeal = (id) => { const next = meals.filter(m => m.id !== id); setMeals(next); saveJSON(`meals:${date}`, next); };
  const savePlan = (next) => { setPlan(next); saveJSON("workout-plan", next); };

  const toggleHabit = (id) => {
    const has = habitLog.completed.includes(id);
    const next = { completed: has ? habitLog.completed.filter(x => x !== id) : [...habitLog.completed, id] };
    setHabitLog(next); saveJSON(`habit-log:${date}`, next); bumpRoutine(date, has ? -1 : 1);
  };
  const addHabit = (name) => { const next = [...habits, { id: `h${Date.now()}`, name }]; setHabits(next); saveJSON("habits", next); };
  const addHabits = (list) => { const stamp = Date.now(); const next = [...habits, ...list.map((h, i) => ({ id: `h${stamp}${i}`, name: h.name, ...(h.remindAt ? { remindAt: h.remindAt } : {}) }))]; setHabits(next); saveJSON("habits", next); };
  const updateHabit = (id, updates) => { const next = habits.map(h => h.id === id ? { ...h, ...updates } : h); setHabits(next); saveJSON("habits", next); };
  const deleteHabit = (id) => {
    const next = habits.filter(h => h.id !== id); setHabits(next); saveJSON("habits", next);
    const nl = { completed: habitLog.completed.filter(x => x !== id) }; setHabitLog(nl); saveJSON(`habit-log:${date}`, nl);
  };

  const addGoal = (goal) => { const next = [...goals, { id: `g${Date.now()}`, current: 0, startDate: todayStr(), ...goal }]; setGoals(next); saveJSON("goals", next); };
  const updateGoal = (id, updates) => { const next = goals.map(g => g.id === id ? { ...g, ...updates } : g); setGoals(next); saveJSON("goals", next); };
  const deleteGoal = (id) => { const next = goals.filter(g => g.id !== id); setGoals(next); saveJSON("goals", next); };

  const addTask = (text, priority) => { const next = [{ id: `t${Date.now()}`, text, priority, done: false }, ...tasks]; setTasks(next); saveJSON("tasks", next); };
  const toggleTask = (id) => { const next = tasks.map(t => t.id === id ? { ...t, done: !t.done } : t); setTasks(next); saveJSON("tasks", next); };
  const cycleTaskPriority = (id) => { const next = tasks.map(t => { if (t.id !== id) return t; const i = PRIORITIES.indexOf(t.priority); return { ...t, priority: PRIORITIES[(i + 1) % 3] }; }); setTasks(next); saveJSON("tasks", next); };
  const updateTask = (id, updates) => { const next = tasks.map(t => t.id === id ? { ...t, ...updates } : t); setTasks(next); saveJSON("tasks", next); };
  const addTasks = (list) => { const stamp = Date.now(); const added = list.map((it, i) => ({ id: `t${stamp}${i}`, text: it.text, priority: "Med", done: false, ...(it.remindAt ? { remindAt: it.remindAt } : {}) })); const next = [...added, ...tasks]; setTasks(next); saveJSON("tasks", next); };
  const deleteTask = (id) => { const next = tasks.filter(t => t.id !== id); setTasks(next); saveJSON("tasks", next); };

  const addNote = (title, content) => { const next = [{ id: `n${Date.now()}`, title, content, updatedAt: Date.now() }, ...notes]; setNotes(next); saveJSON("notes", next); };
  const updateNote = (id, updates) => { const next = notes.map(n => n.id === id ? { ...n, ...updates, ...(n.auto ? { edited: true } : {}), updatedAt: Date.now() } : n); setNotes(next); saveJSON("notes", next); };
  const deleteNote = (id) => { const next = notes.filter(n => n.id !== id); setNotes(next); saveJSON("notes", next); };

  const saveMood = (emoji, note) => { const next = { emoji, note }; setMood(next); saveJSON(`mood:${date}`, next); };
  const logDistractions = (n = 1) => setFocusLog((prev) => { const next = { ...prev, distractions: (prev.distractions || 0) + n }; saveJSON(`focus-log:${date}`, next); return next; });
  const logFocusSession = (minutes, countSession = true) => setFocusLog((prev) => { const next = { ...prev, sessions: (prev.sessions || 0) + (countSession ? 1 : 0), minutes: Math.round(((prev.minutes || 0) + minutes) * 100) / 100 }; saveJSON(`focus-log:${date}`, next); return next; });

  const loadStats = useCallback(async (range) => {
    const days = range === "week" ? 7 : 30;
    const rows = [];
    for (let i = days - 1; i >= 0; i--) {
      const ds = todayStr(i);
      const dk = dayKeyFor(ds);
      const dayPlan = plan[dk] || { exercises: [] };
      const [w, m, wl, hl, fl] = await Promise.all([
        loadJSON(`water:${ds}`, { ml: 0 }), loadJSON(`meals:${ds}`, []), loadJSON(`workout-log:${ds}`, { completed: [] }),
        loadJSON(`habit-log:${ds}`, { completed: [] }), loadJSON(`focus-log:${ds}`, { sessions: 0, minutes: 0 }),
      ]);
      const totalEx = dayPlan.exercises.length;
      const doneEx = wl.completed.filter(id => dayPlan.exercises.some(e => e.id === id)).length;
      const wPct = totalEx === 0 ? null : doneEx / totalEx;
      const cals = m.reduce((s, mm) => s + Number(mm.calories || 0), 0);
      const habitPct = habits.length === 0 ? 0 : hl.completed.length / habits.length;
      rows.push({
        date: ds, label: new Date(ds + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" }),
        shortLabel: new Date(ds + "T00:00:00").getDate(),
        workoutPct: wPct === null ? 0 : Math.round(wPct * 100), isRest: totalEx === 0,
        waterMl: w.ml || 0, calories: cals, habitPct: Math.round(habitPct * 100), focusMin: fl.minutes || 0,
      });
    }
    return rows;
  }, [plan, habits]);

  useEffect(() => { if (!loaded) return; (async () => setStatsData(await loadStats(statsRange)))(); }, [loaded, statsRange, loadStats]);

  const streak = useMemo(() => {
    if (!statsData) return 0;
    let s = 0;
    for (let i = statsData.length - 1; i >= 0; i--) { const r = statsData[i]; if (r.isRest) continue; if (r.workoutPct >= 100) s++; else break; }
    return s;
  }, [statsData]);

  const [voiceOn, setVoiceOn] = useVoice();
  const [guideSeen, setGuideSeen] = useState(null);
  const [guideTab, setGuideTab] = useState(null);
  useEffect(() => { (async () => setGuideSeen((await loadJSON("guide-seen", {})) || {}))(); }, []);
  useEffect(() => { if (loaded && guideSeen && !guideTab && GUIDES[tab] && !guideSeen[tab]) setGuideTab(tab); }, [tab, loaded, guideSeen, guideTab]);
  const closeGuide = () => { const next = { ...(guideSeen || {}), [guideTab]: true }; setGuideSeen(next); saveJSON("guide-seen", next); setGuideTab(null); };
  const replayGuides = () => { setGuideSeen({}); saveJSON("guide-seen", {}); setShowSettings(false); setGuideTab(null); };
  const [visited, setVisited] = useState({ today: true });
  useEffect(() => { setVisited((v) => (v[tab] ? v : { ...v, [tab]: true })); }, [tab]);
  const [noteTick, setNoteTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setNoteTick((x) => x + 1), 10 * 60000); const vis = () => { if (!document.hidden) setNoteTick((x) => x + 1); }; document.addEventListener("visibilitychange", vis); return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); }; }, []);
  // Auto diary note (all day, updates as your day changes): if you wrote no note today, AI writes one from today's data (you can edit it).
  useEffect(() => {
    if (!loaded || noteRunRef.current) return;
    const snap = aiCtxRef.current && aiCtxRef.current.snapshot; if (!snap) return;
    const dayOf = (n) => n.day || new Date(Number(String(n.id).replace(/^n/, "")) || 0).toISOString().slice(0, 10);
    const todays = notesRef.current.filter(n => dayOf(n) === date);
    if (todays.some(n => !n.auto)) return;
    const auto = todays.find(n => n.auto);
    if (auto && (auto.edited || Date.now() - (auto.updatedAt || 0) < 30 * 60000)) return;
    const sig = JSON.stringify([snap.meals.length, snap.water && snap.water.ml, snap.todaysWorkout && snap.todaysWorkout.done, snap.habits && snap.habits.done, snap.mood, (snap.focusToday && snap.focusToday.minutes) || 0, Math.floor(new Date().getHours() / 2)]);
    if (auto && auto.sig === sig) return;
    const hasData = snap.meals.length || (snap.water && snap.water.ml) || (snap.todaysWorkout && snap.todaysWorkout.done) || (snap.habits && snap.habits.done) || snap.mood;
    if (!hasData) return;
    noteRunRef.current = true; setNoteBusy(true);
    (async () => {
      let res = null; try { res = await callAI("daynote", { snapshot: snap }); } catch (e) {}
      const d = res && res.ok ? res.data : null;
      if (d && d.content) {
        const base = notesRef.current; let next;
        const cur = base.find(n => n.auto && dayOf(n) === date && !n.edited);
        if (cur) next = base.map(n => n.id === cur.id ? { ...n, title: String(d.title || "Today").slice(0, 60), content: String(d.content).slice(0, 2000), updatedAt: Date.now(), sig } : n);
        else next = [{ id: `n${Date.now()}`, title: String(d.title || "Today").slice(0, 60), content: String(d.content).slice(0, 2000), auto: true, day: date, updatedAt: Date.now(), sig }, ...base];
        setNotes(next); saveJSON("notes", next);
      }
      setNoteBusy(false); noteRunRef.current = false;
    })();
  }, [tab, loaded, noteTick, date]); // eslint-disable-line

  if (!loaded) {
    return <div style={{ minHeight: 500, display: "flex", alignItems: "center", justifyContent: "center", background: theme.bg, color: theme.text, fontFamily: "Inter, sans-serif" }}>Loading your tracker…</div>;
  }

  const ageYears = profile?.dob ? Math.floor((Date.now() - new Date(profile.dob).getTime()) / 31557600000) : null;
  const aiCtx = {
    profile, age: Number.isFinite(ageYears) && ageYears > 0 ? ageYears : null,
    snapshot: {
      date, weekday: dayKey, name: profile?.name || null, age: Number.isFinite(ageYears) && ageYears > 0 ? ageYears : null,
      heightCm: profile?.heightCm || null, weightKg: profile?.weightKg || null,
      todaysWorkout: { name: todaysPlan.name, exercises: todaysPlan.exercises.map(e => `${e.name} ${e.sets}x${e.reps}`), done: completedCount, total: totalExercises },
      calories: { eaten: caloriesToday, goal: calorieGoal }, meals: meals.map(m => `${m.type}: ${m.name} (${m.calories} kcal)`),
      water: { ml: water, goalMl: waterGoal }, habits: { done: habitLog.completed.length, total: habits.length, pending: habits.filter(h => !habitLog.completed.includes(h.id)).map(h => h.name) },
      goals: goals.map(g => `${g.title}: ${g.current}/${g.target} ${g.unit || ""}`), openTasks: tasks.filter(t => !t.done).slice(0, 8).map(t => t.text),
      mood: mood?.emoji || null, focusToday: focusLog, localHour: new Date().getHours(),
    },
  };

  // Goal with a target date: the bar fills by itself from ticked habits + timetable items.
  const goalAuto = (g) => {
    if (!g.targetDate) return null;
    const dayMs = 86400000;
    const start = new Date((g.startDate || todayStr()) + "T00:00:00").getTime();
    const end = new Date(g.targetDate + "T00:00:00").getTime();
    const now = new Date(todayStr() + "T00:00:00").getTime();
    const totalDays = Math.max(1, Math.round((end - start) / dayMs) + 1);
    const daysLeft = Math.max(0, Math.round((end - now) / dayMs));
    const tt = timetable && timetable.week ? Object.values(timetable.week).reduce((n, bl) => n + bl.filter(b => TICK_KINDS.includes(b.kind)).length, 0) / 7 : 0;
    const perDay = habits.length + tt;
    const planned = perDay * totalDays;
    let earned = 0;
    Object.entries(routineScore).forEach(([d, c]) => { if (d >= (g.startDate || todayStr()) && d <= g.targetDate) earned += c; });
    const pct = planned > 0 ? Math.min(1, earned / planned) : 0;
    return { pct, daysLeft, over: now > end };
  };
  aiCtxRef.current = aiCtx;
  const NAV_ITEMS = ALL_NAV_ITEMS.filter(item => item.key === "today" || !hiddenTabs.includes(item.key));

  return (
    <div style={{ background: theme.bg, color: theme.text, fontFamily: "Inter, sans-serif", minHeight: 600, maxWidth: 720, margin: "0 auto", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; font-family: inherit; }
        .sg { font-family: 'Space Grotesk', sans-serif; }
        input, select, textarea { font-family: 'Inter', sans-serif; }
        ::-webkit-scrollbar { display: none; }
      `}</style>

      <div style={{ display: "flex", alignItems: "stretch" }}>
        {/* Left sidebar nav */}
        <div style={{ width: 76, flexShrink: 0, background: theme.surface, borderRight: `1px solid ${theme.border}`, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "16px 6px", position: "sticky", top: 0, alignSelf: "flex-start", minHeight: 600, maxHeight: "100vh", overflowY: "auto" }}>
          {NAV_ITEMS.map(item => {
            const Icon = item.icon; const active = tab === item.key;
            return (
              <button key={item.key} onClick={() => setTab(item.key)} style={{
                width: "100%", background: active ? theme.surface2 : "transparent", border: "none", borderRadius: 10,
                display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "7px 2px", cursor: "pointer", flexShrink: 0,
                color: active ? theme.accent : theme.muted,
              }}>
                <Icon size={18} />
                <span style={{ fontSize: 9, fontWeight: 600 }}>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ padding: "20px 18px 12px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 12, color: theme.muted, fontWeight: 600, letterSpacing: 0.5, textTransform: "uppercase" }}>{niceDate(date)}</div>
              <div className="sg" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>{profile?.name ? `Hey ${profile.name.split(" ")[0]} — ` : ""}{todaysPlan.name} Day</div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {streak > 0 && <div style={{ display: "flex", alignItems: "center", gap: 4, background: theme.surface2, padding: "6px 10px", borderRadius: theme.pill, fontSize: 12, fontWeight: 700 }}><Flame size={14} color={theme.accent} /> {streak}</div>}
              <IconBtn theme={theme} onClick={() => setVoiceOn(!voiceOn)}>{voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}</IconBtn>
              <IconBtn theme={theme} onClick={() => setShowSettings(true)}><Settings size={16} /></IconBtn>
            </div>
          </div>

          <div style={{ padding: "0 18px 24px" }}>
            <Pane on={tab === "today"} seen={visited.today}>
              <TodayTab theme={theme} todaysPlan={todaysPlan} workoutLog={workoutLog} toggleExercise={toggleExercise}
                workoutPct={workoutPct} waterPct={waterPct} mealPct={mealPct} habitPct={habitPct}
                habits={habits} habitLog={habitLog} toggleHabit={toggleHabit}
                tasks={tasks} toggleTask={toggleTask}
                mood={mood} saveMood={saveMood}
                goToTab={setTab} warnings={warnings} goals={goals} goalAuto={goalAuto} />
            </Pane>
            <Pane on={tab === "train"} seen={visited.train}><WorkoutsTab theme={theme} plan={plan} savePlan={savePlan} dayKey={dayKey} aiCtx={aiCtx} /></Pane>
            <Pane on={tab === "fuel"} seen={visited.fuel}>
              <FuelTab theme={theme} meals={meals} addMeal={addMeal} addMeals={addMeals} deleteMeal={deleteMeal} caloriesToday={caloriesToday} calorieGoal={calorieGoal}
                water={water} waterGoal={waterGoal} addWater={addWater} resetWater={resetWater} />
            </Pane>
            <Pane on={tab === "stats"} seen={visited.stats}><StatsTab theme={theme} statsRange={statsRange} setStatsRange={setStatsRange} statsData={statsData} streak={streak} calorieGoal={calorieGoal} waterGoal={waterGoal} warnings={warnings} /></Pane>
            <Pane on={tab === "habits"} seen={visited.habits}><HabitsTab theme={theme} habits={habits} habitLog={habitLog} toggleHabit={toggleHabit} addHabit={addHabit} addHabits={addHabits} updateHabit={updateHabit} deleteHabit={deleteHabit} aiCtx={aiCtx} plan={plan} bumpRoutine={bumpRoutine} setTimetable={setTimetable} /></Pane>
            <Pane on={tab === "goals"} seen={visited.goals}><GoalsTab theme={theme} goals={goals} addGoal={addGoal} updateGoal={updateGoal} deleteGoal={deleteGoal} goalAuto={goalAuto} /></Pane>
            <Pane on={tab === "tasks"} seen={visited.tasks}><TasksTab theme={theme} tasks={tasks} addTask={addTask} toggleTask={toggleTask} cycleTaskPriority={cycleTaskPriority} updateTask={updateTask} deleteTask={deleteTask} /></Pane>
            <Pane on={tab === "notes"} seen={visited.notes}><NotesTab theme={theme} notes={notes} addNote={addNote} updateNote={updateNote} deleteNote={deleteNote} noteBusy={noteBusy} /></Pane>
            <Pane on={tab === "focus"} seen={visited.focus}><FocusTab theme={theme} focusLog={focusLog} logFocusSession={logFocusSession} logDistractions={logDistractions} /></Pane>
            <Pane on={tab === "mood"} seen={visited.mood}><MoodTab theme={theme} mood={mood} saveMood={saveMood} /></Pane>
            <Pane on={tab === "ai"} seen={visited.ai}><AiTab theme={theme} ctx={aiCtx} /></Pane>
            <Pane on={tab === "health"} seen={visited.health}><HealthTab theme={theme} /></Pane>
          </div>
        </div>
      </div>

      <MusicPlayer theme={theme} />
      {guideTab && <TabGuide theme={theme} tabKey={guideTab} onClose={closeGuide} />}

      {showSettings && (
        <SettingsPanel voiceOn={voiceOn} setVoiceOn={setVoiceOn} onReplayGuides={replayGuides} theme={theme} themeKey={themeKey} changeTheme={changeTheme} customAccent={customAccent} changeAccent={changeAccent} waterGoal={waterGoal} changeWaterGoal={changeWaterGoal}
          calorieGoal={calorieGoal} changeCalorieGoal={changeCalorieGoal} profile={profile} onEditProfile={() => setShowProfileModal(true)}
          hiddenTabs={hiddenTabs} toggleTabVisibility={toggleTabVisibility}
          parentEmail={parentEmail} changeParentEmail={changeParentEmail}
          notifPermission={notifPermission} enablePushNotifications={enablePushNotifications}
          onClose={() => setShowSettings(false)} />
      )}

      {showProfileModal && (
        <ProfileModal theme={theme} profile={profile} onSave={saveProfile} onSkip={() => setShowProfileModal(false)} />
      )}
    </div>
  );
}

/* ---------- PROFILE ---------- */
function ProfileModal({ theme, profile, onSave, onSkip }) {
  const [name, setName] = useState(profile?.name || "");
  const [dob, setDob] = useState(profile?.dob || "");
  const [height, setHeight] = useState(profile?.heightCm || "");
  const [weight, setWeight] = useState(profile?.weightKg || "");
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 30, padding: 16 }}>
      <div style={{ background: theme.surface, borderRadius: theme.radius, padding: 22, border: `1px solid ${theme.border}`, maxWidth: 360, width: "100%" }}>
        <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 4 }}>Set up your profile</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.muted, marginBottom: 4 }}>Name</div>
            <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.muted, marginBottom: 4 }}>Date of birth</div>
            <input style={inputStyle} type="date" value={dob} onChange={e => setDob(e.target.value)} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: theme.muted, marginBottom: 4 }}>Height (cm)</div>
              <input style={inputStyle} type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder="175" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: theme.muted, marginBottom: 4 }}>Weight (kg)</div>
              <input style={inputStyle} type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder="70" />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          <button onClick={onSkip} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13, cursor: "pointer" }}>Skip</button>
          <button disabled={!name} onClick={() => onSave({ name, dob, heightCm: Number(height) || null, weightKg: Number(weight) || null })} style={{ flex: 1, padding: "10px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 13, cursor: name ? "pointer" : "not-allowed", opacity: name ? 1 : 0.5 }}>Save profile</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- TODAY ---------- */
const MOTIVATION = [
  "Small steps every day beat big plans someday.", "You don't have to be perfect, just keep showing up.", "Discipline is doing it even when you don't feel like it.",
  "Your future self is watching. Make them proud.", "One more rep. One more page. One more try.", "Progress is quiet. Keep going anyway.",
  "Tired is temporary. Quitting is permanent.", "Be stronger than your excuses.", "Today's effort is tomorrow's result.",
  "Start now. Momentum will catch up.", "Focus on the next hour, not the whole mountain.", "Champions train when no one is watching.",
  "Drink water. Stand tall. Get it done.", "You are one good decision away from a better day.", "Consistency turns ordinary into extraordinary.",
  "Hard work beats talent when talent sleeps.", "Don't stop when you're tired. Stop when you're done.", "Every tick on your list is a win.",
  "Your only competition is who you were yesterday.", "Energy flows where focus goes.", "Do it tired. Do it scared. Just do it.",
  "Strong body, sharp mind, steady habits.", "Fall seven times, stand up eight.", "The best time to start was yesterday. The next best is now.",
  "Make this hour count.", "Sweat now, shine later.", "Dreams need daily work.", "Fuel your body, protect your focus.",
  "You've survived every hard day so far.", "Be proud of how far you've come.", "Win the morning, win the day.", "Rest is part of the plan. Recharge, then rise.",
  "Goals don't reach themselves. Move.", "Make it a little better than yesterday.", "Nobody remembers the excuses, only the results.", "Keep going. You're closer than you think.",
  "Breathe. Reset. Go again.", "Your habits are building your future.", "Be the energy you want to see.", "Finish what you started today.",
  "Slow progress is still progress.", "Show up for yourself.", "Strength grows at the edge of comfort.", "A calm mind studies better.",
  "One tick at a time.", "Believe it, then build it.", "Wake up with purpose, sleep with pride.", "You've got this. Now prove it.",
];
const motivationNow = (d = new Date()) => {
  const day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  return MOTIVATION[(day * 5 + d.getHours() * 7) % MOTIVATION.length];
};
function MotivationLine({ theme }) {
  const [line, setLine] = useState(motivationNow());
  useEffect(() => { const t = setInterval(() => setLine(motivationNow()), 60000); return () => clearInterval(t); }, []);
  return (
    <div style={{ textAlign: "center", fontSize: 17, fontWeight: 700, lineHeight: 1.35, padding: "4px 10px", color: theme.accent3 || theme.accent }}>{line}</div>
  );
}

function TodayTab({ theme, todaysPlan, workoutLog, toggleExercise, workoutPct, waterPct, mealPct, habitPct, habits, habitLog, toggleHabit, tasks, toggleTask, mood, saveMood, goToTab, warnings, goals, goalAuto }) {
  const openTasks = tasks.filter(t => !t.done).slice(0, 4);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <div style={{ display: "flex", justifyContent: "center", padding: "8px 0" }}><QuadRings workoutPct={workoutPct} waterPct={waterPct} mealPct={mealPct} habitPct={habitPct} theme={theme} /></div>
      <div style={{ display: "flex", justifyContent: "center", gap: 14, fontSize: 11, color: theme.muted, marginTop: -8, flexWrap: "wrap" }}>
        <span><span style={{ color: theme.accent }}>●</span> Workout</span><span><span style={{ color: theme.accent2 }}>●</span> Water</span><span><span style={{ color: theme.accent3 }}>●</span> Meals</span><span><span style={{ color: theme.accent4 || theme.accent2 }}>●</span> Habits</span>
      </div>

      <style>{`@keyframes ftShift{0%{background-position:0% 50%}100%{background-position:300% 50%}} .ft-goal{background-size:300% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:ftShift 7s linear infinite}`}</style>
      <MotivationLine theme={theme} />

      <WarningsBanner theme={theme} warnings={warnings} />

      {goals.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
          {goals.slice(0, 4).map(g => {
            const au = goalAuto(g);
            const pct = au ? au.pct : (g.target ? Math.min(1, g.current / g.target) : 0);
            return (
              <div key={g.id} onClick={() => goToTab("goals")} style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: theme.radius, padding: "18px 16px 14px", cursor: "pointer" }}>
                <div className="ft-goal" style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15, wordBreak: "break-word", letterSpacing: -0.5, backgroundImage: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2}, ${theme.accent3}, ${theme.accent4 || theme.accent}, ${theme.accent})` }}>{g.title}</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: theme.muted, margin: "6px 0 12px" }}>
                  {au ? (au.over ? "Date passed" : au.daysLeft === 0 ? "Today!" : `${au.daysLeft} day${au.daysLeft === 1 ? "" : "s"} left`) : `${g.current}/${g.target} ${g.unit || ""}`}
                </div>
                <ProgressBar pct={pct} color={theme.accent} theme={theme} />
                <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6, textAlign: "right" }}>{Math.round(pct * 100)}%</div>
              </div>
            );
          })}
        </div>
      )}

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Smile}>Mood check-in</SectionTitle>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {MOODS.map(m => (
            <button key={m.emoji} onClick={() => saveMood(m.emoji, mood?.note || "")} style={{
              fontSize: 24, background: mood?.emoji === m.emoji ? theme.surface2 : "transparent",
              border: mood?.emoji === m.emoji ? `1.5px solid ${theme.accent}` : "1.5px solid transparent",
              borderRadius: 12, padding: "4px 8px", cursor: "pointer",
            }}>{m.emoji}</button>
          ))}
        </div>
      </Card>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Dumbbell} right={<span style={{ fontSize: 12, color: theme.muted }}>{workoutLog.completed.filter(id => todaysPlan.exercises.some(e => e.id === id)).length}/{todaysPlan.exercises.length}</span>}>{todaysPlan.name}</SectionTitle>
        {todaysPlan.exercises.length === 0 ? <div style={{ fontSize: 13, color: theme.muted }}>Rest day — recover up. 💪</div> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {todaysPlan.exercises.map(ex => {
              const done = workoutLog.completed.includes(ex.id);
              return <div key={ex.id} onClick={() => toggleExercise(ex.id)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", padding: "8px 10px", borderRadius: 10, background: done ? theme.surface2 : "transparent" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${done ? theme.accent : theme.border}`, background: done ? theme.accent : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <Check size={13} color="#fff" />}</div>
                  <span style={{ fontSize: 14, textDecoration: done ? "line-through" : "none", color: done ? theme.muted : theme.text }}>{ex.name}</span>
                </div>
                <span style={{ fontSize: 12, color: theme.muted }}>{ex.sets}×{ex.reps}</span>
              </div>;
            })}
          </div>
        )}
      </Card>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Repeat} right={<span style={{ fontSize: 12, color: theme.muted }}>{habitLog.completed.length}/{habits.length}</span>}>Habits</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {habits.map(h => {
            const done = habitLog.completed.includes(h.id);
            return <div key={h.id} onClick={() => toggleHabit(h.id)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "6px 4px" }}>
              <div style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${done ? theme.accent : theme.border}`, background: done ? theme.accent : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <Check size={12} color="#fff" />}</div>
              <span style={{ fontSize: 13, textDecoration: done ? "line-through" : "none", color: done ? theme.muted : theme.text }}>{h.name}</span>
            </div>;
          })}
        </div>
      </Card>

      {openTasks.length > 0 && (
        <Card theme={theme}>
          <SectionTitle theme={theme} icon={CheckSquare} right={<button onClick={() => goToTab("tasks")} style={{ background: "none", border: "none", color: theme.accent, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>View all</button>}>Tasks</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {openTasks.map(t => (
              <div key={t.id} onClick={() => toggleTask(t.id)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "6px 4px" }}>
                <Square size={16} color={theme.muted} />
                <span style={{ fontSize: 13 }}>{t.text}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={() => goToTab("focus")} style={{ flex: 1, ...navCardStyle(theme) }}><Timer size={16} color={theme.accent} /> Focus</button>
        <button onClick={() => goToTab("notes")} style={{ flex: 1, ...navCardStyle(theme) }}><StickyNote size={16} color={theme.accent} /> Notes</button>
        <button onClick={() => goToTab("goals")} style={{ flex: 1, ...navCardStyle(theme) }}><Target size={16} color={theme.accent} /> Goals</button>
      </div>
    </div>
  );
}
function navCardStyle(theme) {
  return { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "12px 6px", borderRadius: theme.radius, background: theme.surface, border: `1px solid ${theme.border}`, color: theme.text, fontSize: 12, fontWeight: 600, cursor: "pointer" };
}

/* ---------- TRAIN ---------- */
function WorkoutsTab({ theme, plan, savePlan, dayKey, aiCtx }) {
  const [selDay, setSelDay] = useState(dayKey);
  const dayPlan = plan[selDay] || { name: "", exercises: [] };
  const [name, setName] = useState(dayPlan.name);
  useEffect(() => { setName((plan[selDay] || { name: "" }).name); }, [selDay, plan]);
  const updateDay = (updates) => savePlan({ ...plan, [selDay]: { ...plan[selDay], ...updates } });
  const addExercise = () => updateDay({ exercises: [...(plan[selDay]?.exercises || []), { id: `e${Date.now()}`, name: "New Exercise", sets: 3, reps: 10 }] });
  const updateExercise = (id, field, value) => updateDay({ exercises: (plan[selDay]?.exercises || []).map(e => e.id === id ? { ...e, [field]: value } : e) });
  const removeExercise = (id) => updateDay({ exercises: (plan[selDay]?.exercises || []).filter(e => e.id !== id) });
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>{DAY_KEYS.map(d => <Pill key={d} theme={theme} active={selDay === d} onClick={() => setSelDay(d)}>{d}</Pill>)}</div>
      <Card theme={theme}>
        <input style={{ ...inputStyle, width: "100%", fontWeight: 700, fontSize: 16, marginBottom: 12 }} value={name} onChange={e => setName(e.target.value)} onBlur={() => updateDay({ name })} placeholder="Plan name e.g. Push, Pull, Legs, Rest" />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {dayPlan.exercises.map(ex => (
            <div key={ex.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input style={{ ...inputStyle, flex: 1 }} value={ex.name} onChange={e => updateExercise(ex.id, "name", e.target.value)} />
              <input style={{ ...inputStyle, width: 44 }} type="number" value={ex.sets} onChange={e => updateExercise(ex.id, "sets", Number(e.target.value))} />
              <span style={{ color: theme.muted, fontSize: 12 }}>×</span>
              <input style={{ ...inputStyle, width: 44 }} type="number" value={ex.reps} onChange={e => updateExercise(ex.id, "reps", Number(e.target.value))} />
              <IconBtn theme={theme} danger onClick={() => removeExercise(ex.id)}><Trash2 size={12} /></IconBtn>
            </div>
          ))}
        </div>
        <button onClick={addExercise} style={dashedBtn(theme)}><Plus size={14} /> Add exercise</button>
      </Card>
      <ScanExercise theme={theme} dayName={selDay} onAdd={(ex) => updateDay({ exercises: [...(plan[selDay]?.exercises || []), { id: `e${Date.now()}`, ...ex }] })} />
      <WorkoutAI theme={theme} ctx={aiCtx} plan={plan} savePlan={savePlan} />
    </div>
  );
}
function dashedBtn(theme) { return { marginTop: 12, width: "100%", padding: "9px", borderRadius: 10, border: `1px dashed ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }; }

/* ---------- FUEL (meals + water + AI) ---------- */
function FuelTab({ theme, meals, addMeal, addMeals, deleteMeal, caloriesToday, calorieGoal, water, waterGoal, addWater, resetWater }) {
  const [mealMode, setMealMode] = useState(null); // null | "presets" | "manual" | "scan" | "browse"
  const [custom, setCustom] = useState("");
  const glasses = Math.round(waterGoal / 250);
  const filled = Math.round(water / 250);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <div style={{ display: "flex", gap: 10 }}>
        <Card theme={theme} style={{ flex: 1, textAlign: "center" }}>
          <Utensils size={16} color={theme.accent3} style={{ marginBottom: 4 }} />
          <div className="sg" style={{ fontSize: 18, fontWeight: 700 }}>{caloriesToday}<span style={{ fontSize: 11, color: theme.muted, fontWeight: 500 }}> /{calorieGoal}</span></div>
          <div style={{ marginTop: 6 }}><ProgressBar pct={calorieGoal ? caloriesToday / calorieGoal : 0} color={theme.accent3} theme={theme} /></div>
        </Card>
        <Card theme={theme} style={{ flex: 1, textAlign: "center" }}>
          <Droplets size={16} color={theme.accent2} style={{ marginBottom: 4 }} />
          <div className="sg" style={{ fontSize: 18, fontWeight: 700 }}>{water}<span style={{ fontSize: 11, color: theme.muted, fontWeight: 500 }}> /{waterGoal}</span></div>
          <div style={{ marginTop: 6 }}><ProgressBar pct={waterGoal ? water / waterGoal : 0} color={theme.accent2} theme={theme} /></div>
        </Card>
      </div>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Droplets}>Water</SectionTitle>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>{Array.from({ length: glasses }).map((_, i) => <Droplets key={i} size={18} color={i < filled ? theme.accent2 : theme.border} fill={i < filled ? theme.accent2 : "none"} />)}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{[100, 250, 500, 1000].map(amt => <Pill key={amt} theme={theme} onClick={() => addWater(amt)}>+{amt}ml</Pill>)}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input type="number" placeholder="Custom ml" value={custom} onChange={e => setCustom(e.target.value)} style={inputStyleBase(theme)} />
          <button onClick={() => { if (custom) { addWater(Number(custom)); setCustom(""); } }} style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: theme.accent2, color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>Add</button>
        </div>
        <button onClick={resetWater} style={{ marginTop: 8, background: "none", border: "none", color: theme.muted, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>Reset today</button>
      </Card>

      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Utensils}>Meals</SectionTitle>

        <button onClick={() => setMealMode(mealMode === "scan" ? null : "scan")} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px", marginBottom: 10, borderRadius: 10, border: `1px solid ${mealMode === "scan" ? theme.accent : theme.border}`, background: mealMode === "scan" ? theme.accent : "transparent", color: mealMode === "scan" ? "#fff" : theme.text, fontSize: 12, fontWeight: 600, cursor: "pointer" }}><Camera size={14} /> Scan meal with AI camera</button>
        <button onClick={() => setMealMode(mealMode === "browse" ? null : "browse")} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px", marginBottom: 10, borderRadius: 10, border: `1px solid ${mealMode === "browse" ? theme.accent : theme.border}`, background: mealMode === "browse" ? theme.accent : "transparent", color: mealMode === "browse" ? "#fff" : theme.text, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>All cuisines menu + AI search</button>
        {mealMode === "browse" && <FoodBrowser theme={theme} onAdd={(m) => addMeal(m)} />}
        {mealMode === "scan" && <ScanMeal theme={theme} onAdd={(list) => { addMeals(list); setMealMode(null); }} />}

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: mealMode ? 14 : 0 }}>
          {meals.map(m => (
            <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, padding: "4px 0" }}>
              <div>
                <div>{m.name} <span style={{ color: theme.muted, fontSize: 11 }}>({m.type})</span></div>
                {(m.protein_g || m.carbs_g || m.fat_g) ? <div style={{ fontSize: 10, color: theme.muted }}>P{m.protein_g || 0} · C{m.carbs_g || 0} · F{m.fat_g || 0}</div> : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: theme.muted }}>{m.calories} kcal</span>
                <IconBtn theme={theme} danger onClick={() => deleteMeal(m.id)}><Trash2 size={12} /></IconBtn>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function PresetMealPicker({ theme, onAdd }) {
  const [type, setType] = useState("Breakfast");
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState(1);
  const inputStyle = inputStyleBase(theme);
  const items = SOUTH_INDIAN_MEALS[type] || [];

  useEffect(() => { setSelected(null); setQty(1); }, [type]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 4 }}>
      <select style={inputStyle} value={type} onChange={e => setType(e.target.value)}>{["Breakfast", "Lunch", "Dinner", "Snack"].map(t => <option key={t}>{t}</option>)}</select>

      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
        {items.map(item => {
          const active = selected?.name === item.name;
          return (
            <div key={item.name} onClick={() => setSelected(item)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: 10, cursor: "pointer", background: active ? theme.surface2 : "transparent", border: `1px solid ${active ? theme.accent : theme.border}` }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.name}</div>
                <div style={{ fontSize: 11, color: theme.muted }}>~{item.calories} kcal / {item.unit}</div>
              </div>
              {active && <Check size={16} color={theme.accent} />}
            </div>
          );
        })}
      </div>

      {selected && (
        <div style={{ background: theme.surface2, borderRadius: 10, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 12, color: theme.muted }}>Quantity ({selected.unit}s)</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <IconBtn theme={theme} onClick={() => setQty(q => Math.max(1, q - 1))}><Minus size={12} /></IconBtn>
              <span style={{ fontWeight: 700, fontSize: 14, minWidth: 16, textAlign: "center" }}>{qty}</span>
              <IconBtn theme={theme} onClick={() => setQty(q => q + 1)}><Plus size={12} /></IconBtn>
            </div>
          </div>
          <div style={{ fontSize: 12, color: theme.muted }}>≈ {selected.calories * qty} kcal · P{selected.protein_g * qty} · C{selected.carbs_g * qty} · F{selected.fat_g * qty}</div>
          <button onClick={() => { onAdd({ name: `${selected.name} ×${qty}`, type, calories: selected.calories * qty, protein_g: selected.protein_g * qty, carbs_g: selected.carbs_g * qty, fat_g: selected.fat_g * qty }); setSelected(null); setQty(1); }} style={{ padding: "8px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Add to log</button>
        </div>
      )}
    </div>
  );
}

function QuickAddMeal({ theme, onAdd, alwaysOpen }) {
  const [open, setOpen] = useState(!!alwaysOpen);
  const [name, setName] = useState(""); const [type, setType] = useState("Breakfast"); const [calories, setCalories] = useState("");
  const inputStyle = inputStyleBase(theme);
  if (!open) return <button onClick={() => setOpen(true)} style={dashedBtn(theme)}><Plus size={14} /> Add meal manually</button>;
  return (
    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
      <input style={inputStyle} placeholder="Meal name" value={name} onChange={e => setName(e.target.value)} />
      <div style={{ display: "flex", gap: 8 }}>
        <select style={inputStyle} value={type} onChange={e => setType(e.target.value)}>{["Breakfast", "Lunch", "Dinner", "Snack"].map(t => <option key={t}>{t}</option>)}</select>
        <input style={inputStyle} type="number" placeholder="kcal" value={calories} onChange={e => setCalories(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button disabled={!name} onClick={() => { onAdd({ name, type, calories: Number(calories) || 0 }); setName(""); setCalories(""); if (!alwaysOpen) setOpen(false); }} style={{ flex: 1, padding: "9px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: name ? "pointer" : "not-allowed", opacity: name ? 1 : 0.5 }}>Add</button>
        {!alwaysOpen && <button onClick={() => setOpen(false)} style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13, cursor: "pointer" }}>Cancel</button>}
      </div>
    </div>
  );
}

function ReminderControl({ theme, value, onChange }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <TimeInput theme={theme} value={value || ""} onChange={onChange} autoFocus />
        <IconBtn theme={theme} onClick={() => setEditing(false)}><Check size={12} /></IconBtn>
      </div>
    );
  }
  if (value) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span onClick={() => setEditing(true)} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11, fontWeight: 700, color: theme.accent, background: theme.surface2, padding: "3px 8px", borderRadius: 999, cursor: "pointer" }}><Bell size={11} /> {fmt12(value)}</span>
        <IconBtn theme={theme} danger onClick={() => onChange(null)}><X size={12} /></IconBtn>
      </div>
    );
  }
  return (
    <button onClick={() => setEditing(true)} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11, color: theme.muted, background: "transparent", border: `1px dashed ${theme.border}`, borderRadius: 999, padding: "3px 8px", cursor: "pointer" }}>
      <Bell size={11} /> Remind me
    </button>
  );
}

/* ---------- HABITS ---------- */
function HabitsTab({ theme, habits, habitLog, toggleHabit, addHabit, addHabits, updateHabit, deleteHabit, aiCtx, plan, bumpRoutine, setTimetable }) {
  const [name, setName] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Repeat} right={<span style={{ fontSize: 12, color: theme.muted }}>{habitLog.completed.length}/{habits.length} today</span>}>Daily habits</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {habits.map(h => {
            const done = habitLog.completed.includes(h.id);
            return <div key={h.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 4px", flexWrap: "wrap", gap: 6 }}>
              <div onClick={() => toggleHabit(h.id)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                <div style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${done ? theme.accent : theme.border}`, background: done ? theme.accent : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <Check size={13} color="#fff" />}</div>
                <span style={{ fontSize: 14, textDecoration: done ? "line-through" : "none", color: done ? theme.muted : theme.text }}>{h.name}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ReminderControl theme={theme} value={h.remindAt} onChange={(v) => updateHabit(h.id, { remindAt: v })} />
                <IconBtn theme={theme} danger onClick={() => deleteHabit(h.id)}><Trash2 size={12} /></IconBtn>
              </div>
            </div>;
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input style={inputStyleBase(theme)} placeholder="New habit e.g. Drink water first thing" value={name} onChange={e => setName(e.target.value)} />
          <button disabled={!name} onClick={() => { addHabit(name); setName(""); }} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: name ? "pointer" : "not-allowed", opacity: name ? 1 : 0.5 }}>Add</button>
        </div>
      </Card>
      <HabitPlanner theme={theme} ctx={aiCtx} habits={habits} addHabits={addHabits} />
      <TimetableCard theme={theme} ctx={aiCtx} plan={plan} onTick={bumpRoutine} onSaved={setTimetable} />
    </div>
  );
}

/* ---------- GOALS ---------- */
function GoalsTab({ theme, goals, addGoal, updateGoal, deleteGoal, goalAuto }) {
  const [title, setTitle] = useState(""); const [target, setTarget] = useState(""); const [unit, setUnit] = useState(""); const [targetDate, setTargetDate] = useState("");
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      {goals.map(g => {
        const au = goalAuto(g);
        const pct = au ? au.pct : (g.target ? Math.min(1, g.current / g.target) : 0);
        const done = au ? au.pct >= 1 : (g.current >= g.target && g.target > 0);
        return (
          <Card key={g.id} theme={theme}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>{done && <Check size={14} color={theme.accent} />} {g.title}</div>
                <div style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>{au ? `${au.over ? "Date passed" : `${au.daysLeft} day${au.daysLeft === 1 ? "" : "s"} left`} · ${Math.round(au.pct * 100)}%` : `${g.current} / ${g.target} ${g.unit}`}</div>
              </div>
              <IconBtn theme={theme} danger onClick={() => deleteGoal(g.id)}><Trash2 size={12} /></IconBtn>
            </div>
            <div style={{ marginTop: 10 }}><ProgressBar pct={pct} color={done ? theme.accent : (theme.accent4 || theme.accent)} theme={theme} /></div>
            {!au && <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
              <button onClick={() => updateGoal(g.id, { current: Math.max(0, g.current - 1) })} style={stepBtn(theme)}>-1</button>
              <input type="number" style={{ ...inputStyle, textAlign: "center" }} value={g.current} onChange={e => updateGoal(g.id, { current: Number(e.target.value) })} />
              <button onClick={() => updateGoal(g.id, { current: g.current + 1 })} style={stepBtn(theme)}>+1</button>
            </div>}
          </Card>
        );
      })}
      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Target}>New goal</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input style={inputStyle} placeholder="Goal e.g. 500/500 Board Exam" value={title} onChange={e => setTitle(e.target.value)} />
          <div>
            <div style={{ fontSize: 11, color: theme.muted, marginBottom: 4 }}>Target date (bar fills by itself from your habits and timetable)</div>
            <input style={inputStyle} type="date" min={todayStr()} value={targetDate} onChange={e => setTargetDate(e.target.value)} />
          </div>
          {!targetDate && (
            <div style={{ display: "flex", gap: 8 }}>
              <input style={inputStyle} type="number" placeholder="Target" value={target} onChange={e => setTarget(e.target.value)} />
              <input style={inputStyle} placeholder="Unit e.g. km" value={unit} onChange={e => setUnit(e.target.value)} />
            </div>
          )}
          <button disabled={!title || !(targetDate || target)} onClick={() => { addGoal(targetDate ? { title, targetDate, target: 0, unit: "" } : { title, target: Number(target), unit }); setTitle(""); setTarget(""); setUnit(""); setTargetDate(""); }} style={{ padding: "9px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: title && (targetDate || target) ? "pointer" : "not-allowed", opacity: title && (targetDate || target) ? 1 : 0.5 }}>Add goal</button>
        </div>
      </Card>
    </div>
  );
}
function stepBtn(theme) { return { width: 36, height: 36, borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontWeight: 700, cursor: "pointer" }; }

/* ---------- TASKS ---------- */
function TasksTab({ theme, tasks, addTask, toggleTask, cycleTaskPriority, updateTask, deleteTask }) {
  const [text, setText] = useState("");
  const sorted = [...tasks].sort((a, b) => a.done - b.done);
  const prColor = (p, theme) => p === "High" ? "#e5484d" : p === "Med" ? theme.accent3 : theme.muted;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <Card theme={theme}>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={inputStyleBase(theme)} placeholder="Add a task…" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && text) { addTask(text, "Med"); setText(""); } }} />
          <button disabled={!text} onClick={() => { addTask(text, "Med"); setText(""); }} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: text ? "pointer" : "not-allowed", opacity: text ? 1 : 0.5 }}><Plus size={14} /></button>
        </div>
      </Card>
      <Card theme={theme}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {sorted.map(t => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 4px", borderBottom: `1px solid ${theme.border}`, flexWrap: "wrap", gap: 6 }}>
              <div onClick={() => toggleTask(t.id)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", flex: 1 }}>
                {t.done ? <CheckSquare size={17} color={theme.accent} /> : <Square size={17} color={theme.muted} />}
                <span style={{ fontSize: 14, textDecoration: t.done ? "line-through" : "none", color: t.done ? theme.muted : theme.text }}>{t.text}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ReminderControl theme={theme} value={t.remindAt} onChange={(v) => updateTask(t.id, { remindAt: v })} />
                <button onClick={() => cycleTaskPriority(t.id)} style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 999, border: `1px solid ${prColor(t.priority, theme)}`, color: prColor(t.priority, theme), background: "transparent", cursor: "pointer" }}>{t.priority}</button>
                <IconBtn theme={theme} danger onClick={() => deleteTask(t.id)}><Trash2 size={12} /></IconBtn>
              </div>
            </div>
          ))}
          {sorted.length === 0 && <div style={{ fontSize: 13, color: theme.muted, textAlign: "center", padding: "10px 0" }}>No tasks yet — add one above.</div>}
        </div>
      </Card>
    </div>
  );
}

/* ---------- NOTES ---------- */
function NotesTab({ theme, notes, addNote, updateNote, deleteNote, noteBusy }) {
  const [adding, setAdding] = useState(false); const [title, setTitle] = useState(""); const [content, setContent] = useState("");
  const [openId, setOpenId] = useState(null);
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      {adding ? (
        <Card theme={theme}>
          <input style={{ ...inputStyle, fontWeight: 700, marginBottom: 8 }} placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} />
          <textarea style={{ ...inputStyle, minHeight: 90, resize: "vertical" }} placeholder="Write something…" value={content} onChange={e => setContent(e.target.value)} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button disabled={!title} onClick={() => { addNote(title, content); setTitle(""); setContent(""); setAdding(false); }} style={{ flex: 1, padding: "9px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: title ? "pointer" : "not-allowed", opacity: title ? 1 : 0.5 }}>Save</button>
            <button onClick={() => setAdding(false)} style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.muted, fontSize: 13, cursor: "pointer" }}>Cancel</button>
          </div>
        </Card>
      ) : (
        <button onClick={() => setAdding(true)} style={dashedBtn(theme)}><Plus size={14} /> New note</button>
      )}
      {noteBusy && <div style={{ fontSize: 13, color: theme.accent, textAlign: "center" }}>✨ Writing today's note…</div>}
      {notes.map(n => {
        const open = openId === n.id;
        return (
          <Card key={n.id} theme={theme}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", cursor: "pointer" }} onClick={() => setOpenId(open ? null : n.id)}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{n.auto ? "✨ " : ""}{n.title}</div>
              <IconBtn theme={theme} danger onClick={(e) => { e.stopPropagation(); deleteNote(n.id); }}><Trash2 size={12} /></IconBtn>
            </div>
            {open ? (
              <textarea style={{ ...inputStyle, minHeight: 80, marginTop: 8, resize: "vertical" }} value={n.content} onChange={e => updateNote(n.id, { content: e.target.value })} />
            ) : (
              <div style={{ fontSize: 13, color: theme.muted, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.content}</div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ---------- FOCUS TIMER ---------- */
// Tabs stay mounted after you first open them, so anything in progress (AI building, camera, timers) keeps running when you switch tabs.
function Pane({ on, seen, children }) {
  if (!seen && !on) return null;
  return <div style={{ display: on ? "block" : "none" }}>{children}</div>;
}

function FocusTab({ theme, focusLog, logFocusSession, logDistractions }) {
  const [duration, setDuration] = useState(25);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const durRef = useRef(duration); durRef.current = duration;
  const remRef = useRef(remaining); remRef.current = remaining;
  const loggedRef = useRef(0);   // seconds of this run already saved
  const endRef = useRef(0);      // when the timer should hit zero
  const logRef = useRef(logFocusSession); logRef.current = logFocusSession;

  // Save the time you actually focused, even if you stop early.
  const flush = (session) => {
    const elapsed = durRef.current * 60 - remRef.current;
    const extra = elapsed - loggedRef.current;
    if (extra > 0 || session) { logRef.current(Math.max(0, extra) / 60, !!session); loggedRef.current = elapsed; }
  };
  useEffect(() => {
    if (!running) return;
    endRef.current = Date.now() + remRef.current * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      remRef.current = left; setRemaining(left);
      if (left <= 0) { clearInterval(t); setRunning(false); flush(true); loggedRef.current = 0; return; }
      if (durRef.current * 60 - left - loggedRef.current >= 60) flush(false);
    }, 500);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line
  useEffect(() => {
    const onHide = () => { if (document.hidden) flush(false); };
    document.addEventListener("visibilitychange", onHide); window.addEventListener("pagehide", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onHide); };
  }, []); // eslint-disable-line
  const pauseToggle = () => { if (running) { flush(false); setRunning(false); return; } if (remRef.current <= 0) { remRef.current = durRef.current * 60; setRemaining(remRef.current); loggedRef.current = 0; } setRunning(true); };
  const resetTimer = () => { flush(false); loggedRef.current = 0; setRunning(false); setRemaining(durRef.current * 60); remRef.current = durRef.current * 60; };

  const setPreset = (m) => { if (running) return; flush(false); loggedRef.current = 0; setDuration(m); durRef.current = m; setRemaining(m * 60); remRef.current = m * 60; };
  const mins = Math.floor(remaining / 60); const secs = remaining % 60;
  const pct = 1 - remaining / (duration * 60);
  const size = 220; const half = size / 2; const r = half - 14; const c = 2 * Math.PI * r;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4, alignItems: "center" }}>
      <Card theme={theme} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ position: "relative", width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <g transform={`translate(${half},${half})`}>
              <circle r={r} fill="none" stroke={theme.border} strokeWidth={12} />
              <circle r={r} fill="none" stroke={theme.accent} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - pct)} transform="rotate(-90)" style={{ transition: "stroke-dashoffset 1s linear" }} />
            </g>
          </svg>
          <div className="sg" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 700 }}>{String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}</div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          {[15, 25, 45].map(m => <Pill key={m} theme={theme} active={duration === m} onClick={() => setPreset(m)}>{m} min</Pill>)}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button onClick={pauseToggle} style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 20px", borderRadius: theme.pill, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, cursor: "pointer" }}>{running ? <><Pause size={15} /> Pause</> : <><Play size={15} /> Start</>}</button>
          <button onClick={resetTimer} style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 16px", borderRadius: theme.pill, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontWeight: 600, cursor: "pointer" }}><RotateCcw size={15} /></button>
        </div>
      </Card>
      <Card theme={theme} style={{ width: "100%", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "space-around" }}>
          <div><div className="sg" style={{ fontSize: 20, fontWeight: 700 }}>{focusLog.sessions}</div><div style={{ fontSize: 11, color: theme.muted }}>Sessions today</div></div>
          <div><div className="sg" style={{ fontSize: 20, fontWeight: 700 }}>{Math.round(focusLog.minutes || 0)}</div><div style={{ fontSize: 11, color: theme.muted }}>Minutes today</div></div>
        </div>
      </Card>
      <SmartFocus theme={theme} distractionsToday={focusLog.distractions || 0} onDistraction={logDistractions} />
    </div>
  );
}

/* ---------- MOOD ---------- */
function MoodTab({ theme, mood, saveMood }) {
  const [note, setNote] = useState(mood?.note || "");
  const [selected, setSelected] = useState(mood?.emoji || null);
  const inputStyle = inputStyleBase(theme);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <Card theme={theme}>
        <SectionTitle theme={theme} icon={Smile}>How are you feeling today?</SectionTitle>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
          {MOODS.map(m => (
            <button key={m.emoji} onClick={() => setSelected(m.emoji)} style={{ fontSize: 28, background: selected === m.emoji ? theme.surface2 : "transparent", border: selected === m.emoji ? `1.5px solid ${theme.accent}` : "1.5px solid transparent", borderRadius: 12, padding: "6px 10px", cursor: "pointer" }}>{m.emoji}</button>
          ))}
        </div>
        <textarea style={{ ...inputStyle, minHeight: 70, resize: "vertical" }} placeholder="Add a short note (optional)" value={note} onChange={e => setNote(e.target.value)} />
        <button disabled={!selected} onClick={() => saveMood(selected, note)} style={{ marginTop: 8, width: "100%", padding: "9px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: selected ? "pointer" : "not-allowed", opacity: selected ? 1 : 0.5 }}>Save today's mood</button>
      </Card>
    </div>
  );
}

/* ---------- STATS ---------- */
function StatsTab({ theme, statsRange, setStatsRange, statsData, streak, calorieGoal, waterGoal, warnings }) {
  if (!statsData) return <div style={{ padding: 20, textAlign: "center", color: theme.muted }}>Loading stats…</div>;
  const avgWater = Math.round(statsData.reduce((s, d) => s + d.waterMl, 0) / statsData.length) || 0;
  const avgCal = Math.round(statsData.reduce((s, d) => s + d.calories, 0) / statsData.length) || 0;
  const workoutsDone = statsData.filter(d => !d.isRest && d.workoutPct >= 100).length;
  const totalFocus = statsData.reduce((s, d) => s + d.focusMin, 0);
  const xKey = statsRange === "week" ? "label" : "shortLabel";
  const interval = statsRange === "week" ? 0 : 4;
  const chartAxisProps = { tick: { fontSize: 10, fill: theme.muted }, axisLine: false, tickLine: false };

  const charts = [
    { title: "Workout completion %", key: "workoutPct", color: theme.accent, extra: null, domain: [0, 100] },
    { title: "Water (ml)", key: "waterMl", color: theme.accent2, extra: `avg ${avgWater} / goal ${waterGoal}`, domain: undefined },
    { title: "Calories", key: "calories", color: theme.accent3, extra: `avg ${avgCal} / goal ${calorieGoal}`, domain: undefined },
    { title: "Habit completion %", key: "habitPct", color: theme.accent4 || theme.accent2, extra: null, domain: [0, 100] },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
      <WarningsBanner theme={theme} warnings={warnings} />
      <div style={{ display: "flex", gap: 6 }}>
        <Pill theme={theme} active={statsRange === "week"} onClick={() => setStatsRange("week")} style={{ flex: 1, textAlign: "center" }}>Weekly</Pill>
        <Pill theme={theme} active={statsRange === "month"} onClick={() => setStatsRange("month")} style={{ flex: 1, textAlign: "center" }}>Monthly</Pill>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <Card theme={theme} style={{ flex: 1, textAlign: "center" }}><Flame size={16} color={theme.accent} style={{ marginBottom: 4 }} /><div className="sg" style={{ fontSize: 20, fontWeight: 700 }}>{streak}</div><div style={{ fontSize: 11, color: theme.muted }}>Day streak</div></Card>
        <Card theme={theme} style={{ flex: 1, textAlign: "center" }}><TrendingUp size={16} color={theme.accent2} style={{ marginBottom: 4 }} /><div className="sg" style={{ fontSize: 20, fontWeight: 700 }}>{workoutsDone}</div><div style={{ fontSize: 11, color: theme.muted }}>Workouts</div></Card>
        <Card theme={theme} style={{ flex: 1, textAlign: "center" }}><Timer size={16} color={theme.accent4 || theme.accent} style={{ marginBottom: 4 }} /><div className="sg" style={{ fontSize: 20, fontWeight: 700 }}>{totalFocus}</div><div style={{ fontSize: 11, color: theme.muted }}>Focus min</div></Card>
      </div>

      {charts.map(chart => (
        <Card key={chart.key} theme={theme}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{chart.title}</div>
            {chart.extra && <div style={{ fontSize: 11, color: theme.muted }}>{chart.extra}</div>}
          </div>
          <div style={{ height: 120 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statsData} margin={{ top: 4, right: 0, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.border} vertical={false} />
                <XAxis dataKey={xKey} {...chartAxisProps} interval={interval} />
                <YAxis {...chartAxisProps} domain={chart.domain} />
                <Tooltip contentStyle={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey={chart.key} fill={chart.color} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      ))}

      {statsRange === "month" && (
        <Card theme={theme}>
          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>30-day workout overview</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4 }}>
            {statsData.map((d, i) => {
              const intensity = d.isRest ? 0 : d.workoutPct / 100;
              return <div key={i} title={`${d.date}: ${d.isRest ? "Rest" : d.workoutPct + "%"}`} style={{ aspectRatio: "1", borderRadius: 4, background: d.isRest ? theme.surface2 : theme.accent, opacity: d.isRest ? 0.35 : Math.max(0.25, intensity) }} />;
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------- SETTINGS ---------- */
function SettingsPanel({ voiceOn, setVoiceOn, onReplayGuides, theme, themeKey, changeTheme, customAccent, changeAccent, waterGoal, changeWaterGoal, calorieGoal, changeCalorieGoal, hiddenTabs, toggleTabVisibility, parentEmail, changeParentEmail, notifPermission, enablePushNotifications, onClose }) {
  const inputStyle = inputStyleBase(theme);
  const [emailDraft, setEmailDraft] = useState(parentEmail || "");
  const [savedMsg, setSavedMsg] = useState("");
  return (
    <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "flex-end", zIndex: 20 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: theme.surface, width: "100%", maxHeight: "88vh", overflowY: "auto", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, border: `1px solid ${theme.border}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Settings</div>
          <IconBtn theme={theme} onClick={onClose}><X size={16} /></IconBtn>
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, textTransform: "uppercase", marginBottom: 8 }}>Color palette</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 }}>
          {Object.entries(THEMES).map(([key, t]) => (
            <button key={key} onClick={() => changeTheme(key)} style={{ borderRadius: 12, border: `2px solid ${themeKey === key ? theme.accent : theme.border}`, padding: 4, background: t.bg, cursor: "pointer" }}>
              <div style={{ display: "flex", gap: 3, justifyContent: "center", marginBottom: 5, background: t.surface, borderRadius: 8, padding: "6px 0" }}>
                <div style={{ width: 11, height: 11, borderRadius: "50%", background: t.accent }} />
                <div style={{ width: 11, height: 11, borderRadius: "50%", background: t.accent2 }} />
                <div style={{ width: 11, height: 11, borderRadius: "50%", background: t.accent3 }} />
              </div>
              <div style={{ fontSize: 10, color: t.text, fontWeight: 700 }}>{t.label}</div>
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted }}>Your own colour</div>
          <input type="color" value={customAccent || theme.accent} onChange={e => changeAccent(e.target.value)} style={{ width: 44, height: 32, border: "none", background: "none", padding: 0, cursor: "pointer" }} />
          {customAccent ? <button onClick={() => changeAccent("")} style={{ background: "none", border: `1px solid ${theme.border}`, color: theme.muted, borderRadius: 8, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>Reset</button> : null}
        </div>
        <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
          <div style={{ flex: 1 }}><div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, marginBottom: 6 }}>Daily water goal (ml)</div><input style={inputStyle} type="number" value={waterGoal} onChange={e => changeWaterGoal(Number(e.target.value))} /></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, marginBottom: 6 }}>Daily calorie goal</div><input style={inputStyle} type="number" value={calorieGoal} onChange={e => changeCalorieGoal(Number(e.target.value))} /></div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 0 10px" }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>AI voice (talks back in chat, and after you speak)</div>
          <ToggleSwitch theme={theme} on={voiceOn} onClick={() => setVoiceOn(!voiceOn)} />
        </div>
        <button onClick={onReplayGuides} style={{ width: "100%", background: "transparent", border: `1px solid ${theme.border}`, color: theme.text, borderRadius: 10, padding: "9px", fontSize: 13, fontWeight: 600, cursor: "pointer", marginBottom: 18 }}>Show tab guides again</button>
        <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, textTransform: "uppercase", marginBottom: 8 }}>App layout</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 18 }}>
          {ALL_NAV_ITEMS.filter(item => item.key !== "today").map(item => {
            const Icon = item.icon;
            const visible = !hiddenTabs.includes(item.key);
            return (
              <div key={item.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}><Icon size={15} color={theme.muted} /> {item.label}</div>
                <ToggleSwitch theme={theme} on={visible} onClick={() => toggleTabVisibility(item.key)} />
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, textTransform: "uppercase", marginBottom: 8 }}>Parental control</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          <input style={inputStyle} type="email" placeholder="parent@example.com" value={emailDraft} onChange={e => setEmailDraft(e.target.value)} />
          <button onClick={() => { changeParentEmail(emailDraft); setSavedMsg("Saved ✓"); setTimeout(() => setSavedMsg(""), 1500); }} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>{savedMsg || "Save"}</button>
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}><Bell size={13} /> Reminders</div>
        {notifPermission === "granted" ? (
          <div style={{ fontSize: 13, color: theme.accent, fontWeight: 600, marginBottom: 8 }}><Check size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />Push notifications enabled</div>
        ) : notifPermission === "denied" ? (
          <div style={{ fontSize: 12, color: "#e5484d", marginBottom: 8 }}>Notifications are blocked in your browser settings. Enable them for this site to receive reminders.</div>
        ) : (
          <button onClick={enablePushNotifications} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer", marginBottom: 8 }}>Enable push notifications</button>
        )}
        {notifPermission === "granted" && <NotifySettings theme={theme} />}
      </div>
    </div>
  );
}
function ToggleSwitch({ theme, on, onClick }) {
  return (
    <button onClick={onClick} style={{ width: 42, height: 24, borderRadius: 999, border: "none", background: on ? theme.accent : theme.border, position: "relative", cursor: "pointer", flexShrink: 0 }}>
      <div style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left 0.15s ease" }} />
    </button>
  );
}
