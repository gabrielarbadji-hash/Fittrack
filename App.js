import { useState, useRef, useEffect, useCallback } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

// ── Palette ────────────────────────────────────────────────────────────────
const T = {
  bg: "#0f0f13", card: "#17171f", border: "#22222e", accent: "#6c63ff",
  accentLight: "#8b84ff", accentFade: "rgba(108,99,255,0.12)",
  text: "#f2f2f7", sub: "#8e8ea0", green: "#30d158", red: "#ff453a",
  orange: "#ff9f0a", blue: "#0a84ff", purple: "#bf5af2",
};

// ── localStorage helpers ───────────────────────────────────────────────────
function save(key, value) {
  try { localStorage.setItem("ft_" + key, JSON.stringify(value)); } catch (e) {}
}
function load(key, fallback) {
  try {
    const v = localStorage.getItem("ft_" + key);
    return v !== null ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}

// ── Workout generator ──────────────────────────────────────────────────────
function generateWorkout(goal, minutes, dayOfWeek) {
  if (dayOfWeek === 6) return {
    name: "Rest & Recover",
    exercises: ["Light walk 15min", "Full body stretch", "Foam rolling", "Hydrate well"],
    duration: 15,
  };
  const bank = {
    "Lose Weight": {
      15: ["Jumping jacks 3×45s", "Burpees 3×8", "High knees 3×30s", "Mountain climbers 3×20", "Jump squats 2×10"],
      30: ["HIIT circuit 20s on/10s off ×8", "Burpees 4×10", "Jump rope 3×2min", "Mountain climbers 4×25", "Box jumps 3×10", "Plank 3×40s"],
      45: ["Warm-up jog 5min", "HIIT rounds 4×(burpees+jump squats+high knees)", "KB swings 4×15", "Battle ropes 3×30s", "Core circuit 3×", "Cool-down stretch 5min"],
      60: ["Warm-up 8min", "Sprint intervals 6×30s", "Goblet squats 4×15", "Push-ups 4×15", "Dumbbell rows 4×12", "Jump lunges 3×12", "Plank variations 3×", "Cool-down 10min"],
    },
    "Build Muscle": {
      15: ["Push-ups 4×12", "Bodyweight squats 4×15", "Tricep dips 3×12", "Pike push-ups 3×10"],
      30: ["Bench press 4×8", "Squat 4×8", "Overhead press 3×10", "Barbell row 4×8", "Dips 3×10"],
      45: ["Squat 5×5", "Bench press 5×5", "Deadlift 3×5", "Pull-ups 4×8", "Overhead press 3×10", "Barbell curls 3×12"],
      60: ["Squat 5×5", "Bench press 5×5", "Deadlift 4×5", "Pull-ups 4×8", "Overhead press 4×8", "Barbell row 4×8", "Dips 3×10", "Cable curls 3×12"],
    },
    "Improve Endurance": {
      15: ["Run 10min easy pace", "Dynamic stretches 5min"],
      30: ["Run 25min easy pace", "Strides 4×20s", "Stretch 5min"],
      45: ["Warm-up 5min", "Run 30min (tempo last 10min)", "Cool-down jog 5min", "Stretch 5min"],
      60: ["Warm-up 5min", "Run 45min with fartlek intervals", "Cool-down walk 5min", "Full stretch 5min"],
    },
    "General Wellness": {
      15: ["Yoga flow 10min", "Breathing exercises 5min"],
      30: ["Yoga flow 20min", "Core work 5min", "Meditation 5min"],
      45: ["Full body mobility 15min", "Bodyweight circuit 20min", "Meditation 10min"],
      60: ["Yoga flow 20min", "Strength circuit 25min", "Walk 10min", "Meditation 5min"],
    },
  };
  const names = {
    "Lose Weight":       ["HIIT Blast","Fat Burn Circuit","Cardio Shred","Metabolic Burn","Power Intervals","Cardio Strength","Rest Day"],
    "Build Muscle":      ["Upper Power","Lower Power","Push Day","Pull Day","Leg Day","Full Body","Rest Day"],
    "Improve Endurance": ["Easy Run","Tempo Run","Long Run","Intervals","Recovery Jog","Cross Train","Rest Day"],
    "General Wellness":  ["Morning Flow","Strength Flow","Active Recovery","Mindful Move","Mobility Day","Full Body","Rest Day"],
  };
  const slots = [15, 30, 45, 60];
  const snap = slots.reduce((p, c) => Math.abs(c - minutes) < Math.abs(p - minutes) ? c : p);
  return {
    name: names[goal]?.[dayOfWeek] || "Workout",
    exercises: bank[goal]?.[snap] || bank["Lose Weight"][30],
    duration: snap,
  };
}

function buildChallenge(goal, minutes) {
  return Array.from({ length: 30 }, (_, i) => {
    const week = Math.floor(i / 7);
    const dayOfWeek = i % 7;
    const progressMin = Math.min(minutes + week * 5, minutes + 15);
    const w = generateWorkout(goal, progressMin, dayOfWeek);
    return { day: i + 1, week: week + 1, ...w, completed: false, skipped: false };
  });
}

function getMeals(goal, weight) {
  const w = parseFloat(weight) || 75;
  const base = goal === "Lose Weight" ? Math.round(w * 24 * 0.8)
             : goal === "Build Muscle" ? Math.round(w * 24 * 1.1)
             : Math.round(w * 24);
  return {
    calories: base,
    protein: goal === "Build Muscle" ? Math.round(w * 2) : Math.round(w * 1.6),
    meals: [
      { t: "Breakfast", cal: Math.round(base * 0.25), foods: goal === "Lose Weight" ? ["Oats + berries + chia", "2 eggs", "Green tea"] : ["Eggs + avocado toast", "Protein shake", "Coffee"] },
      { t: "Lunch",     cal: Math.round(base * 0.30), foods: goal === "Lose Weight" ? ["Grilled chicken + quinoa", "Roasted veg"] : ["Rice + salmon", "Broccoli + olive oil"] },
      { t: "Snack",     cal: Math.round(base * 0.10), foods: goal === "Lose Weight" ? ["Apple + almond butter"] : ["Greek yogurt + banana"] },
      { t: "Dinner",    cal: Math.round(base * 0.35), foods: goal === "Lose Weight" ? ["Salmon + sweet potato", "Spinach salad"] : ["Chicken breast + rice", "Mixed veg"] },
    ],
  };
}

// ── Onboarding questions ──────────────────────────────────────────────────
const QUESTIONS = [
  { id: "goal", q: "What's your main goal?", opts: [
    { v: "Lose Weight",       label: "Lose Weight",      icon: "🔥", desc: "Burn fat, feel lighter" },
    { v: "Build Muscle",      label: "Build Muscle",     icon: "💪", desc: "Gain strength & size" },
    { v: "Improve Endurance", label: "Endurance",        icon: "🏃", desc: "Run further, last longer" },
    { v: "General Wellness",  label: "Wellness",         icon: "🧘", desc: "Balance & feel good" },
  ]},
  { id: "time", q: "How long can you work out daily?", opts: [
    { v: 15, label: "15 min", icon: "⚡", desc: "Quick & intense" },
    { v: 30, label: "30 min", icon: "🎯", desc: "Efficient sessions" },
    { v: 45, label: "45 min", icon: "💥", desc: "Full workouts" },
    { v: 60, label: "60 min", icon: "🏆", desc: "Maximum results" },
  ]},
  { id: "level", q: "Your fitness level?", opts: [
    { v: "beginner",     label: "Beginner",     icon: "🌱", desc: "Just getting started" },
    { v: "intermediate", label: "Intermediate", icon: "⚡", desc: "Work out occasionally" },
    { v: "advanced",     label: "Advanced",     icon: "🔥", desc: "Train regularly" },
  ]},
  { id: "weight", q: "Your current weight (kg)?", type: "number", placeholder: "e.g. 80" },
  { id: "name",   q: "What should we call you?",  type: "text",   placeholder: "Your name" },
];

// ── UI helpers ────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  html,body,#root{background:#0f0f13;height:100%}
  body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}
  ::-webkit-scrollbar{width:3px}
  ::-webkit-scrollbar-thumb{background:#22222e;border-radius:99px}
  input{outline:none;font-family:'Inter',sans-serif}
  input:focus{border-color:#6c63ff!important}
  .abtn{background:#6c63ff;color:#fff;border:none;border-radius:12px;padding:12px 22px;font-family:'Inter',sans-serif;font-weight:600;font-size:14px;cursor:pointer;transition:all .2s}
  .abtn:hover{background:#8b84ff;transform:translateY(-1px)}
  .abtn:disabled{opacity:.4;cursor:default;transform:none}
  .abtn:active{transform:scale(.97)}
  .sbtn{background:#17171f;color:#f2f2f7;border:1px solid #22222e;border-radius:12px;padding:11px 18px;font-family:'Inter',sans-serif;font-weight:500;font-size:13px;cursor:pointer;transition:all .2s}
  .sbtn:hover{border-color:#6c63ff;color:#6c63ff}
  .sbtn:active{transform:scale(.97)}
  .nb{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px 8px;background:none;border:none;cursor:pointer;font-family:'Inter',sans-serif;font-size:9px;letter-spacing:.03em;color:#8e8ea0;transition:color .2s;-webkit-tap-highlight-color:transparent}
  .nb.on{color:#6c63ff}
  .nb .dot{width:4px;height:4px;border-radius:99px;background:#6c63ff;opacity:0;transition:opacity .2s}
  .nb.on .dot{opacity:1}
  @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
  .fu{animation:fadeUp .3s ease forwards}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
  @keyframes pop{0%{transform:scale(1)}50%{transform:scale(1.08)}100%{transform:scale(1)}}
`;

function Card({ children, style, accent }) {
  return (
    <div style={{ background: T.card, border: `1px solid ${accent ? T.accent + "55" : T.border}`, borderRadius: 16, padding: 16, ...style }}>
      {children}
    </div>
  );
}
function Label({ children, color, style }) {
  return (
    <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: color || T.sub, marginBottom: 10, ...style }}>
      {children}
    </div>
  );
}
function Ring({ pct, color, size = 64, sw = 6 }) {
  const r = (size - sw * 2) / 2, circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={T.border} strokeWidth={sw} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={sw}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(pct, 1))} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset .8s ease" }} />
    </svg>
  );
}
function ProgressBar({ pct, color, height = 7 }) {
  return (
    <div style={{ height, background: T.border, borderRadius: 99, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.min(pct * 100, 100)}%`, background: color, borderRadius: 99, transition: "width .8s" }} />
    </div>
  );
}
function StatBox({ label, value, unit, color, sub }) {
  return (
    <div style={{ background: T.bg, border: `1px solid ${T.border}`, borderRadius: 14, padding: "14px 12px" }}>
      <div style={{ fontSize: 10, color: T.sub, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || T.text, lineHeight: 1 }}>
        {value}<span style={{ fontSize: 11, fontWeight: 400, color: T.sub, marginLeft: 3 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 10, color: T.sub, marginTop: 5 }}>{sub}</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function App() {
  // ── screen state ─────────────────────────────────────────────────────────
  const [screen, setScreen]       = useState(() => load("screen", "onboard"));
  const [tab, setTab]             = useState("Today");

  // ── onboarding ───────────────────────────────────────────────────────────
  const [qIdx, setQIdx]           = useState(0);
  const [answers, setAnswers]     = useState({});
  const [inputVal, setInputVal]   = useState("");

  // ── profile & challenge (persisted) ──────────────────────────────────────
  const [profile, setProfile]     = useState(() => load("profile", {}));
  const [challenge, setChallenge] = useState(() => load("challenge", []));
  const [challengeDay, setChallengeDay] = useState(() => load("challengeDay", 0));

  // ── daily tracking (persisted, resets each calendar day) ─────────────────
  const today = new Date().toDateString();
  const [dailyDate, setDailyDate] = useState(() => load("dailyDate", today));
  const [water, setWater]         = useState(() => {
    const saved = load("dailyDate", today);
    return saved === today ? load("water", 0) : 0;
  });

  // ── progress logs (persisted) ─────────────────────────────────────────────
  const [weights, setWeights]     = useState(() => load("weights", []));
  const [sleepLog, setSleepLog]   = useState(() => load("sleepLog", []));
  const [sleepHrs, setSleepHrs]   = useState("7");
  const [newWt, setNewWt]         = useState("");

  // ── AI coach ──────────────────────────────────────────────────────────────
  const [msgs, setMsgs]           = useState(() => load("msgs", []));
  const [aiInput, setAiInput]     = useState("");
  const [aiLoad, setAiLoad]       = useState(false);
  const chatEnd                   = useRef(null);

  // ── persist everything on change ─────────────────────────────────────────
  useEffect(() => { save("screen", screen); }, [screen]);
  useEffect(() => { save("profile", profile); }, [profile]);
  useEffect(() => { save("challenge", challenge); }, [challenge]);
  useEffect(() => { save("challengeDay", challengeDay); }, [challengeDay]);
  useEffect(() => { save("water", water); save("dailyDate", today); }, [water, today]);
  useEffect(() => { save("weights", weights); }, [weights]);
  useEffect(() => { save("sleepLog", sleepLog); }, [sleepLog]);
  useEffect(() => { save("msgs", msgs); }, [msgs]);

  // reset water each new day
  useEffect(() => {
    if (dailyDate !== today) { setWater(0); setDailyDate(today); }
  }, [today, dailyDate]);

  // ── derived ───────────────────────────────────────────────────────────────
  const todayWorkout   = challenge[challengeDay];
  const completedDays  = challenge.filter(d => d.completed).length;
  const streakDays     = (() => {
    let s = 0;
    for (let i = challengeDay; i >= 0; i--) { if (challenge[i]?.completed) s++; else break; }
    return s;
  })();
  const meals          = profile.weight ? getMeals(profile.goal, profile.weight) : null;
  const calGoal        = meals?.calories || 1800;
  const proGoal        = meals?.protein  || 140;
  const WATER_GOAL     = 2500;

  // ── onboarding handler ────────────────────────────────────────────────────
  function answerQ(val) {
    const newAnswers = { ...answers, [QUESTIONS[qIdx].id]: val };
    setAnswers(newAnswers);
    setInputVal("");
    if (qIdx < QUESTIONS.length - 1) {
      setQIdx(q => q + 1);
    } else {
      const p = newAnswers;
      setProfile(p);
      const ch = buildChallenge(p.goal || "Lose Weight", p.time || 30);
      setChallenge(ch);
      setChallengeDay(0);
      setMsgs([{ role: "assistant", text: `Hey ${p.name || "there"}! 👋 I'm your coach for the next 30 days. You're doing ${p.time}min/day to ${p.goal}. Let's make every day count! Ask me anything.` }]);
      setScreen("app");
    }
  }

  function markDay(idx, status) {
    setChallenge(prev => prev.map((d, i) => i === idx ? { ...d, completed: status === "done", skipped: status === "skip" } : d));
    if (status === "done" && idx === challengeDay && challengeDay < 29) {
      setChallengeDay(c => c + 1);
    }
  }

  // ── AI handler ────────────────────────────────────────────────────────────
  async function sendAI() {
    if (!aiInput.trim() || aiLoad) return;
    const txt = aiInput.trim();
    const newMsgs = [...msgs, { role: "user", text: txt }];
    setMsgs(newMsgs);
    setAiInput("");
    setAiLoad(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `You are a concise, motivating personal fitness coach.
User: ${profile.name || "User"}, goal: ${profile.goal}, ${profile.time}min/day, level: ${profile.level}, weight: ${profile.weight}kg.
Challenge: Day ${challengeDay + 1}/30, ${completedDays} completed, ${streakDays}-day streak.
Water today: ${water}ml/${WATER_GOAL}ml. Calorie goal: ${calGoal}kcal, protein: ${proGoal}g.
Be concise (max 120 words), practical, and encouraging.`,
          messages: newMsgs.map(m => ({ role: m.role, content: m.text })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.map(b => b.text || "").join("") || "Try again!";
      setMsgs(p => [...p, { role: "assistant", text: reply }]);
    } catch {
      setMsgs(p => [...p, { role: "assistant", text: "Connection issue — try again." }]);
    }
    setAiLoad(false);
    setTimeout(() => chatEnd.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ONBOARDING SCREEN
  // ══════════════════════════════════════════════════════════════════════════
  if (screen === "onboard") {
    const q = QUESTIONS[qIdx];
    const pct = (qIdx / QUESTIONS.length) * 100;
    return (
      <div style={{ fontFamily: "'Inter',sans-serif", background: T.bg, minHeight: "100vh", color: T.text, maxWidth: 420, margin: "0 auto", paddingBottom: 40 }}>
        <style>{CSS}</style>
        <div style={{ height: 3, background: T.border }}>
          <div style={{ height: "100%", width: `${pct}%`, background: T.accent, transition: "width .4s" }} />
        </div>
        <div style={{ padding: "32px 24px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 44 }}>
            <div style={{ width: 34, height: 34, borderRadius: 11, background: T.accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>⚡</div>
            <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: ".01em" }}>FitTrack</span>
          </div>
          <div key={qIdx} className="fu">
            <div style={{ fontSize: 11, color: T.accent, fontWeight: 600, letterSpacing: ".08em", marginBottom: 10 }}>STEP {qIdx + 1} OF {QUESTIONS.length}</div>
            <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, marginBottom: 28 }}>{q.q}</div>
            {q.opts ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {q.opts.map(opt => (
                  <button key={opt.v} onClick={() => answerQ(opt.v)}
                    style={{ background: T.card, border: `1.5px solid ${T.border}`, borderRadius: 14, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 14, transition: "all .15s", textAlign: "left", fontFamily: "'Inter',sans-serif" }}>
                    <div style={{ fontSize: 24, width: 40, height: 40, borderRadius: 12, background: T.accentFade, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{opt.icon}</div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{opt.label}</div>
                      <div style={{ fontSize: 12, color: T.sub, marginTop: 2 }}>{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <input type={q.type} placeholder={q.placeholder} value={inputVal}
                  onChange={e => setInputVal(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && inputVal.trim() && answerQ(inputVal.trim())}
                  autoFocus
                  style={{ background: T.card, border: `1.5px solid ${T.border}`, borderRadius: 14, padding: "16px", color: T.text, fontSize: 18, width: "100%", fontWeight: 500 }} />
                <button className="abtn" style={{ width: "100%", fontSize: 15 }} onClick={() => inputVal.trim() && answerQ(inputVal.trim())}>
                  {qIdx === QUESTIONS.length - 1 ? "Start my 30-Day Challenge 🚀" : "Continue →"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MAIN APP
  // ══════════════════════════════════════════════════════════════════════════
  const TABS = ["Today", "Challenge", "Coach", "Progress"];
  const ICONS = { Today: "◈", Challenge: "🏆", Coach: "✦", Progress: "▲" };

  return (
    <div style={{ fontFamily: "'Inter',sans-serif", background: T.bg, minHeight: "100vh", color: T.text, maxWidth: 420, margin: "0 auto" }}>
      <style>{CSS}</style>

      {/* ── Header ── */}
      <div style={{ padding: "20px 20px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 10, color: T.sub, fontWeight: 600, letterSpacing: ".08em" }}>WELCOME BACK</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{profile.name || "Athlete"} 👋</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {streakDays > 0 && (
            <div style={{ background: "rgba(255,159,10,.12)", border: "1px solid rgba(255,159,10,.25)", borderRadius: 20, padding: "5px 11px", fontSize: 11, color: T.orange, fontWeight: 600 }}>
              🔥 {streakDays}d
            </div>
          )}
          <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 20, padding: "5px 12px", fontSize: 11, color: T.sub }}>
            Day {challengeDay + 1}/30
          </div>
        </div>
      </div>

      <div style={{ padding: "16px 20px 88px", display: "flex", flexDirection: "column", gap: 14 }}>

        {/* ════ TODAY ════ */}
        {tab === "Today" && (<>
          {/* Workout card */}
          {todayWorkout && (
            <Card accent style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                <div style={{ flex: 1, paddingRight: 12 }}>
                  <div style={{ fontSize: 10, color: T.accentLight, fontWeight: 600, letterSpacing: ".08em", marginBottom: 5 }}>TODAY · {profile.time}MIN</div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>{todayWorkout.name}</div>
                </div>
                <div style={{ background: todayWorkout.completed ? T.green + "22" : T.accentFade, border: `1px solid ${todayWorkout.completed ? T.green + "55" : T.accent + "55"}`, borderRadius: 12, padding: "8px 14px", textAlign: "center", flexShrink: 0 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: todayWorkout.completed ? T.green : T.accent }}>{todayWorkout.duration}m</div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7, marginBottom: 16 }}>
                {todayWorkout.exercises.map((ex, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: T.sub, lineHeight: 1.4 }}>
                    <div style={{ width: 5, height: 5, borderRadius: "50%", background: T.accent, flexShrink: 0, marginTop: 5 }} />
                    {ex}
                  </div>
                ))}
              </div>
              {!todayWorkout.completed ? (
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="abtn" style={{ flex: 1 }} onClick={() => markDay(challengeDay, "done")}>✓ Done!</button>
                  <button className="sbtn" style={{ fontSize: 12 }} onClick={() => markDay(challengeDay, "skip")}>Skip</button>
                </div>
              ) : (
                <div style={{ background: T.green + "15", border: `1px solid ${T.green}33`, borderRadius: 12, padding: "11px 14px", color: T.green, fontSize: 13, fontWeight: 600, textAlign: "center" }}>
                  ✓ Completed — Great work!
                </div>
              )}
            </Card>
          )}

          {/* Rings */}
          <Card>
            <Label>Daily Goals</Label>
            <div style={{ display: "flex", justifyContent: "space-around" }}>
              {[
                { l: "Calories", v: Math.round(calGoal * 0.48), g: calGoal, u: "kcal", c: T.accent },
                { l: "Protein",  v: Math.round(proGoal * 0.45), g: proGoal, u: "g",    c: T.green },
                { l: "Water",    v: +(water / 1000).toFixed(1), g: WATER_GOAL / 1000, u: "L", c: T.blue },
              ].map(n => (
                <div key={n.l} style={{ textAlign: "center" }}>
                  <div style={{ position: "relative", display: "inline-block" }}>
                    <Ring pct={n.v / n.g} color={n.c} size={62} sw={6} />
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: n.c }}>
                      {Math.round(n.v / n.g * 100)}%
                    </div>
                  </div>
                  <div style={{ fontSize: 10, color: T.sub, marginTop: 4 }}>{n.l}</div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{n.v}{n.u}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Water tracker */}
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <Label style={{ margin: 0 }}>💧 Water</Label>
              <span style={{ fontSize: 13, fontWeight: 600, color: T.blue }}>{water}ml <span style={{ color: T.sub, fontWeight: 400 }}>/ {WATER_GOAL}ml</span></span>
            </div>
            <ProgressBar pct={water / WATER_GOAL} color={T.blue} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginTop: 12 }}>
              {[150, 250, 350, 500].map(ml => (
                <button key={ml} onClick={() => setWater(w => Math.min(w + ml, 5000))}
                  style={{ background: T.bg, border: `1px solid ${T.border}`, borderRadius: 10, padding: "9px 4px", cursor: "pointer", fontSize: 11, fontWeight: 500, color: T.blue, fontFamily: "'Inter',sans-serif", transition: "all .15s" }}>
                  +{ml}ml
                </button>
              ))}
            </div>
          </Card>

          {/* Meals */}
          {meals && (
            <Card>
              <Label>Today's Meals</Label>
              {meals.meals.map((m, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: i < meals.meals.length - 1 ? `1px solid ${T.border}` : "none" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{m.t}</div>
                    <div style={{ fontSize: 11, color: T.sub, marginTop: 3, lineHeight: 1.4 }}>{m.foods.join(" · ")}</div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: T.accent, marginLeft: 12, flexShrink: 0 }}>{m.cal} kcal</div>
                </div>
              ))}
              <div style={{ marginTop: 12, background: T.accentFade, borderRadius: 10, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: T.sub }}>Daily target</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: T.accentLight }}>{meals.calories} kcal · {meals.protein}g protein</span>
              </div>
            </Card>
          )}

          {/* Sleep log */}
          <Card>
            <Label>🌙 Sleep</Label>
            <div style={{ display: "flex", gap: 8 }}>
              <input type="number" placeholder="Hours last night" value={sleepHrs} onChange={e => setSleepHrs(e.target.value)}
                style={{ flex: 1, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 10, padding: "11px 14px", color: T.text, fontSize: 14 }} />
              <button className="abtn" style={{ padding: "11px 18px", fontSize: 13 }} onClick={() => {
                if (!sleepHrs) return;
                const d = new Date(), lbl = `${d.toLocaleString("default", { month: "short" })} ${d.getDate()}`;
                setSleepLog(p => [...p, { date: lbl, hours: parseFloat(sleepHrs) }]);
                setSleepHrs("");
              }}>Log</button>
            </div>
            {sleepLog.length > 0 && (
              <div style={{ marginTop: 10, fontSize: 12, color: T.sub }}>
                Last night: <span style={{ color: T.purple, fontWeight: 600 }}>{sleepLog[sleepLog.length - 1].hours}h</span> on {sleepLog[sleepLog.length - 1].date}
              </div>
            )}
          </Card>
        </>)}

        {/* ════ CHALLENGE ════ */}
        {tab === "Challenge" && (<>
          <Card accent style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 10, color: T.accentLight, fontWeight: 600, letterSpacing: ".08em" }}>30-DAY CHALLENGE</div>
                <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{profile.goal}</div>
                <div style={{ fontSize: 12, color: T.sub, marginTop: 3 }}>{profile.time}min/day · {profile.level}</div>
              </div>
              <div style={{ position: "relative", display: "inline-block" }}>
                <Ring pct={completedDays / 30} color={T.accent} size={74} sw={7} />
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: T.accent, lineHeight: 1 }}>{completedDays}</div>
                  <div style={{ fontSize: 9, color: T.sub }}>/ 30</div>
                </div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[
                { l: "Done", v: completedDays, c: T.green },
                { l: "Streak 🔥", v: `${streakDays}d`, c: T.orange },
                { l: "Left", v: 30 - completedDays, c: T.accent },
              ].map(s => (
                <div key={s.l} style={{ background: T.bg, borderRadius: 12, padding: "10px 8px", textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: s.c }}>{s.v}</div>
                  <div style={{ fontSize: 10, color: T.sub, marginTop: 3 }}>{s.l}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* 30-day grid */}
          <Card>
            <Label>Day Calendar</Label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
              {challenge.map((d, i) => {
                const isCur = i === challengeDay;
                const isPast = i < challengeDay;
                return (
                  <div key={i} onClick={() => setChallengeDay(i)}
                    style={{ background: d.completed ? T.green + "20" : d.skipped ? T.border + "44" : isCur ? T.accentFade : T.bg, border: `1.5px solid ${d.completed ? T.green + "66" : isCur ? T.accent : T.border}`, borderRadius: 10, padding: "8px 4px", textAlign: "center", cursor: "pointer", transition: "all .15s" }}>
                    <div style={{ fontSize: 11, fontWeight: isCur ? 700 : 500, color: d.completed ? T.green : isCur ? T.accent : T.sub }}>{d.day}</div>
                    <div style={{ fontSize: 13, marginTop: 1 }}>{d.completed ? "✓" : d.skipped ? "–" : isCur ? "▶" : "·"}</div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Selected day */}
          {challenge[challengeDay] && (
            <Card>
              <Label>Day {challengeDay + 1} · Week {challenge[challengeDay].week}</Label>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{challenge[challengeDay].name}</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                <span style={{ background: T.accentFade, border: `1px solid ${T.accent}33`, borderRadius: 8, padding: "3px 10px", fontSize: 11, color: T.accentLight }}>{challenge[challengeDay].duration}min</span>
                <span style={{ background: T.accentFade, border: `1px solid ${T.accent}33`, borderRadius: 8, padding: "3px 10px", fontSize: 11, color: T.accentLight }}>Week {challenge[challengeDay].week}</span>
              </div>
              {challenge[challengeDay].exercises.map((ex, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 9, padding: "8px 0", borderBottom: i < challenge[challengeDay].exercises.length - 1 ? `1px solid ${T.border}` : "none", fontSize: 13, color: T.sub, lineHeight: 1.4 }}>
                  <div style={{ width: 5, height: 5, borderRadius: "50%", background: T.accent, flexShrink: 0, marginTop: 5 }} />
                  {ex}
                </div>
              ))}
              {!challenge[challengeDay].completed && (
                <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                  <button className="abtn" style={{ flex: 1 }} onClick={() => markDay(challengeDay, "done")}>✓ Mark Done</button>
                  <button className="sbtn" onClick={() => markDay(challengeDay, "skip")}>Skip</button>
                </div>
              )}
              {challenge[challengeDay].completed && (
                <div style={{ marginTop: 12, background: T.green + "15", borderRadius: 10, padding: "10px 14px", color: T.green, fontSize: 13, fontWeight: 600 }}>✓ Completed!</div>
              )}
            </Card>
          )}
        </>)}

        {/* ════ COACH ════ */}
        {tab === "Coach" && (<>
          <Card>
            <Label>AI Personal Coach</Label>
            <div style={{ height: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingRight: 4 }}>
              {msgs.length === 0 && (
                <div style={{ margin: "auto", textAlign: "center", color: T.sub, fontSize: 13 }}>
                  <div style={{ fontSize: 32, marginBottom: 10 }}>✦</div>
                  Ask your coach anything!
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className="fu" style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                  <div style={{
                    padding: "10px 14px",
                    borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: m.role === "user" ? T.accent : T.bg,
                    color: m.role === "user" ? "#fff" : T.text,
                    border: m.role === "assistant" ? `1px solid ${T.border}` : "none",
                    fontSize: 13, lineHeight: 1.6, maxWidth: "88%", whiteSpace: "pre-wrap",
                  }}>{m.text}</div>
                </div>
              ))}
              {aiLoad && (
                <div style={{ display: "flex" }}>
                  <div style={{ padding: "10px 16px", borderRadius: "16px 16px 16px 4px", background: T.bg, border: `1px solid ${T.border}`, fontSize: 16, color: T.sub, animation: "pulse 1s infinite" }}>●  ●  ●</div>
                </div>
              )}
              <div ref={chatEnd} />
            </div>
          </Card>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {["Today's workout tips", "What should I eat?", "I'm feeling tired", "Analyse my progress", "Adjust my plan"].map(q => (
              <button key={q} onClick={() => setAiInput(q)}
                style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 20, padding: "6px 13px", color: T.sub, fontSize: 11, cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all .15s" }}>
                {q}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input value={aiInput} onChange={e => setAiInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendAI()}
              placeholder="Ask your coach…"
              style={{ flex: 1, background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: "12px 15px", color: T.text, fontSize: 13 }} />
            <button className="abtn" onClick={sendAI} disabled={aiLoad} style={{ padding: "12px 20px", fontSize: 18 }}>↑</button>
          </div>
        </>)}

        {/* ════ PROGRESS ════ */}
        {tab === "Progress" && (<>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <StatBox label="Days Done" value={completedDays} unit="/ 30" color={T.accent} />
            <StatBox label="🔥 Streak" value={streakDays} unit="days" color={T.orange} />
            <StatBox label="Time Invested" value={challenge.filter(d => d.completed).reduce((s, d) => s + d.duration, 0)} unit="min" color={T.green} />
            <StatBox label="Days Left" value={30 - completedDays} unit="days" color={T.blue} />
          </div>

          {/* Weight chart */}
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Label style={{ margin: 0 }}>Weight</Label>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="number" placeholder="kg" value={newWt} onChange={e => setNewWt(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && newWt) { const d = new Date(), lbl = `${d.toLocaleString("default", { month: "short" })} ${d.getDate()}`; setWeights(p => [...p, { date: lbl, kg: parseFloat(newWt) }]); setNewWt(""); } }}
                  style={{ width: 72, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 8, padding: "6px 10px", color: T.text, fontSize: 13 }} />
                <button className="sbtn" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => {
                  if (!newWt) return;
                  const d = new Date(), lbl = `${d.toLocaleString("default", { month: "short" })} ${d.getDate()}`;
                  setWeights(p => [...p, { date: lbl, kg: parseFloat(newWt) }]);
                  setNewWt("");
                }}>Log</button>
              </div>
            </div>
            {weights.length > 1 ? (
              <ResponsiveContainer width="100%" height={140}>
                <AreaChart data={weights}>
                  <defs>
                    <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={T.accent} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={T.accent} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: T.sub, fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis domain={["auto", "auto"]} tick={{ fill: T.sub, fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [`${v} kg`]} />
                  <Area type="monotone" dataKey="kg" stroke={T.accent} strokeWidth={2.5} fill="url(#wg)" dot={{ fill: T.accent, r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: 80, display: "flex", alignItems: "center", justifyContent: "center", color: T.sub, fontSize: 12 }}>
                Log 2+ weights to see your trend
              </div>
            )}
          </Card>

          {/* Sleep chart */}
          {sleepLog.length > 0 && (
            <Card>
              <Label>Sleep</Label>
              <ResponsiveContainer width="100%" height={110}>
                <BarChart data={sleepLog.slice(-14)}>
                  <XAxis dataKey="date" tick={{ fill: T.sub, fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 10]} tick={{ fill: T.sub, fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [`${v}h`, "Sleep"]} />
                  <Bar dataKey="hours" fill={T.purple} radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Settings */}
          <Card>
            <Label>Your Profile</Label>
            {[
              ["Goal", profile.goal],
              ["Daily workout", `${profile.time} min`],
              ["Level", profile.level],
              ["Weight", `${profile.weight} kg`],
              ["Calorie target", `${calGoal} kcal/day`],
            ].map(([l, v]) => (
              <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
                <span style={{ color: T.sub }}>{l}</span>
                <span style={{ fontWeight: 600 }}>{v}</span>
              </div>
            ))}
            <button className="sbtn" style={{ marginTop: 14, width: "100%", fontSize: 13, color: T.red, borderColor: T.red + "55" }}
              onClick={() => { if (window.confirm("Reset your challenge? This will clear all progress.")) { localStorage.clear(); window.location.reload(); } }}>
              🔄 Reset & Start Over
            </button>
          </Card>
        </>)}

      </div>

      {/* Bottom nav */}
      <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 420, background: T.card, borderTop: `1px solid ${T.border}`, display: "flex", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {TABS.map(t => (
          <button key={t} className={`nb${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>
            <span style={{ fontSize: 16 }}>{ICONS[t]}</span>
            <span>{t}</span>
            <div className="dot" />
          </button>
        ))}
      </div>
    </div>
  );
}
