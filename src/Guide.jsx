import React, { useState } from "react";

// First-time guide for each tab (game-style tutorial pop-up). Shown once per tab; can be replayed from Settings.
export const GUIDES = {
  today: { emoji: "🏠", title: "Welcome to Fit Tracker", steps: [
    ["🎯", "Your day in rings", "The four rings fill up as you train, drink water, eat and finish habits."],
    ["🏆", "Goal board", "Your goals sit here with days left. Progress fills by itself from ticked habits and timetable items."],
    ["💬", "Hourly boost", "A new motivation line shows every hour. Tap the speaker at the top to turn AI voice on or off."],
  ] },
  ai: { emoji: "🤖", title: "AI tab", steps: [
    ["💬", "AI coach", "Ask anything about your day, food or energy. It answers in chat and can read the answer aloud."],
    ["📚", "Study doubts", "Type or snap a photo of a question and get it explained step by step."],
  ] },
  health: { emoji: "⌚", title: "Health tab", steps: [
    ["👣", "Steps, heart rate, sleep", "Type them in, or upload a screenshot from your watch app and AI reads the numbers."],
    ["❤️", "Live heart rate", "Connect a Bluetooth heart-rate band to see live beats."],
  ] },
  train: { emoji: "🏋️", title: "Train tab", steps: [
    ["📅", "Your plan", "Add exercises per day with sets and reps, and tick them as you finish."],
    ["🧠", "AI week planner", "Answer a few tap questions and AI builds a week. Edit anything, then add all, ticked, or one day."],
    ["🎥", "Live coach", "Pick an exercise, place your phone so your whole body is visible. It counts reps and sets and checks your angles."],
  ] },
  fuel: { emoji: "🍽️", title: "Fuel tab", steps: [
    ["📷", "Scan your meal", "Take a photo and AI estimates calories and protein. Fix anything before you add it."],
    ["🌍", "All cuisines menu", "Browse food from every cuisine or search with AI."],
    ["💧", "Water", "Tap to add a glass. Reminders come on your phone."],
  ] },
  habits: { emoji: "🔁", title: "Habits tab", steps: [
    ["✅", "Daily habits", "Tick them each day. Add a reminder time to any habit."],
    ["✨", "AI habits & timetable", "Answer the tap questions, get a plan, edit it, then save."],
  ] },
  goals: { emoji: "🎯", title: "Goals tab", steps: [
    ["🏁", "Set a goal", "Name it, pick a target date, and watch the days-left count down."],
  ] },
  tasks: { emoji: "📝", title: "Tasks tab", steps: [
    ["⏰", "To-dos with reminders", "Add tasks, set priority, and get a reminder at the time you pick."],
  ] },
  stats: { emoji: "📊", title: "Stats tab", steps: [
    ["📈", "Your progress", "See streaks, workouts, water and calories over a week or month."],
  ] },
  notes: { emoji: "📓", title: "Notes tab", steps: [
    ["🤖", "Auto diary", "If you write nothing, AI writes today's note from your data all day long. You can edit it."],
  ] },
  focus: { emoji: "⏱️", title: "Focus tab", steps: [
    ["🍅", "Timer", "Pick a time and start. Even if you stop early, the minutes you did are saved."],
    ["👀", "Smart focus", "The camera notices phone use or leaving. If you leave the app a loud buzzer rings until you are back."],
  ] },
  mood: { emoji: "😊", title: "Mood tab", steps: [
    ["🙂", "Check in", "Pick how you feel and add a note. It helps your coach understand your day."],
  ] },
};

export default function TabGuide({ theme, tabKey, onClose }) {
  const g = GUIDES[tabKey];
  const [i, setI] = useState(0);
  if (!g) return null;
  const [emoji, title, text] = g.steps[i];
  const last = i === g.steps.length - 1;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.62)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 20 }}>
      <div style={{ background: theme.surface, border: `2px solid ${theme.accent}`, borderRadius: 20, padding: 20, width: "100%", maxWidth: 340, textAlign: "center", boxShadow: `0 0 40px ${theme.accent}55` }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: theme.accent, textTransform: "uppercase" }}>{g.emoji} {g.title}</div>
        <div style={{ fontSize: 54, margin: "14px 0 6px", animation: "ftBob 1.6s ease-in-out infinite" }}>{emoji}</div>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>{title}</div>
        <div style={{ fontSize: 14, lineHeight: 1.5, color: theme.muted, minHeight: 64 }}>{text}</div>
        <div style={{ display: "flex", justifyContent: "center", gap: 6, margin: "10px 0 14px" }}>
          {g.steps.map((_, k) => <span key={k} style={{ width: k === i ? 18 : 7, height: 7, borderRadius: 4, background: k === i ? theme.accent : theme.border, transition: "all .2s" }} />)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, background: "transparent", border: `1px solid ${theme.border}`, color: theme.muted, borderRadius: 12, padding: "10px", fontWeight: 700, cursor: "pointer" }}>Skip</button>
          <button onClick={() => (last ? onClose() : setI(i + 1))} style={{ flex: 2, background: theme.accent, border: "none", color: "#fff", borderRadius: 12, padding: "10px", fontWeight: 800, cursor: "pointer" }}>{last ? "Got it!" : "Next"}</button>
        </div>
        <style>{`@keyframes ftBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}`}</style>
      </div>
    </div>
  );
}
