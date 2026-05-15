/**
 * ContentCraft AI — Full Frontend React App
 * 
 * This is a self-contained React component that:
 * - Connects to your Express backend at http://localhost:5000
 * - Handles Auth (JWT login/register)
 * - Generates Blog Posts, YouTube Scripts, Instagram Captions
 * - Shows history, supports copy, dark mode, token tracking
 * 
 * To use standalone (no backend), it falls back to the Anthropic API directly.
 * Just drop this into a React project or use as a Claude artifact.
 */

import { useState, useCallback } from "react";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:5000/api";
const USE_DIRECT_AI = false; // Set false to use Express backend instead

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const CONTENT_TYPES = [
  { id: "blog",      icon: "✍️",  label: "Blog Post",         desc: "Long-form SEO articles" },
  { id: "youtube",   icon: "🎬",  label: "YouTube Script",    desc: "Engaging video scripts" },
  { id: "instagram", icon: "📸",  label: "Instagram Caption", desc: "Social media captions" },
];

const TONES = [
  { id: "professional",  label: "Professional", emoji: "👔" },
  { id: "casual",        label: "Casual",       emoji: "😊" },
  { id: "storytelling",  label: "Storytelling", emoji: "📖" },
  { id: "persuasive",    label: "Persuasive",   emoji: "🎯" },
  { id: "humorous",      label: "Humorous",     emoji: "😄" },
];

const LENGTHS = [
  { id: "short",  label: "Short",  desc: "Quick & punchy",  tokens: "~400" },
  { id: "medium", label: "Medium", desc: "Balanced depth",  tokens: "~700" },
  { id: "long",   label: "Long",   desc: "In-depth piece",  tokens: "~1200" },
];

// ─── PROMPT TEMPLATES ─────────────────────────────────────────────────────────
const buildPrompt = (type, topic, tone, length) => {
  const wordCounts = { short: "300-500 words", medium: "600-900 words", long: "1000-1500 words" };
  const prompts = {
    blog: `You are an expert content writer and SEO specialist. Write a high-quality blog post about "${topic}" in a ${tone} tone.
Length: ${wordCounts[length]}.
- Start with a compelling H1 headline
- Hook readers in the first paragraph  
- Use subheadings (##) to organize sections
- Include actionable insights and real examples
- End with a strong CTA
- Make it SEO-friendly with natural keywords
- Use markdown formatting throughout`,

    youtube: `You are a professional YouTube script writer. Create a complete script about "${topic}" in a ${tone} tone.
Length: ${length === "short" ? "2-3 min (300-450 words)" : length === "medium" ? "5-7 min (750-1050 words)" : "10-12 min (1500-1800 words)"}.
- HOOK: Grab attention in the first 15 seconds
- INTRO: Brief intro + what viewers will learn
- MAIN CONTENT: Structured sections with [timestamp] cues
- Include [B-ROLL], [ON-SCREEN TEXT], and [PAUSE] cues
- OUTRO: Like/subscribe CTA
Format professionally with clear section labels`,

    instagram: `You are an Instagram content expert. Create a ${tone} caption about "${topic}".
Length: ${length === "short" ? "50-100 words" : length === "medium" ? "150-200 words" : "250-300 words"}.
- First line must hook before the "more" fold
- Use emojis naturally throughout
- 3 short paragraphs with line breaks
- End with a question or CTA to boost engagement
- 20-25 strategic hashtags at the bottom (mix of popular, niche, branded)`,
  };
  return prompts[type];
};

// ─── API HELPERS ──────────────────────────────────────────────────────────────
const apiFetch = async (path, opts = {}, token = null) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
};

const generateWithAnthropic = async (type, topic, tone, length) => {
  const prompt = buildPrompt(type, topic, tone, length);
  const maxTokens = { short: 600, medium: 1200, long: 2000 }[length];

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "AI generation failed");
  const text = data.content?.map(b => b.text || "").join("") || "";
  const tokens = (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0);
  return { result: text, tokensUsed: tokens };
};

// ─── STORAGE HELPERS (localStorage for demo persistence) ──────────────────────
const storage = {
  get: (k, def = null) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

// ─── MARKDOWN RENDERER (simple) ───────────────────────────────────────────────
const renderMarkdown = (text) => {
  if (!text) return "";
  return text
    .replace(/^### (.+)$/gm, '<h3 style="font-size:1rem;font-weight:700;margin:1em 0 0.3em;color:var(--accent)">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="font-size:1.15rem;font-weight:700;margin:1.2em 0 0.4em;color:var(--text)">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="font-size:1.4rem;font-weight:800;margin:0 0 0.6em;color:var(--text)">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:var(--surface2);padding:2px 6px;border-radius:4px;font-family:monospace;font-size:0.85em">$1</code>')
    .replace(/^\- (.+)$/gm, '<li style="margin:0.2em 0;padding-left:0.5em">$1</li>')
    .replace(/(<li.*<\/li>\n?)+/g, '<ul style="margin:0.5em 0;padding-left:1.2em;list-style:disc">$&</ul>')
    .replace(/\n\n/g, '</p><p style="margin:0.6em 0">')
    .replace(/\n/g, '<br/>')
    .replace(/^/, '<p style="margin:0">')
    .replace(/$/, '</p>');
};

// ─── COMPONENTS ───────────────────────────────────────────────────────────────

// Spinner
const Spinner = ({ size = 20, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ animation: "spin 0.8s linear infinite" }}>
    <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="3" strokeOpacity="0.25" />
    <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

// Toast
const Toast = ({ toasts }) => (
  <div style={{ position: "fixed", top: 20, right: 20, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8 }}>
    {toasts.map(t => (
      <div key={t.id} style={{
        padding: "10px 16px", borderRadius: 10, fontSize: 14, fontWeight: 500,
        background: t.type === "error" ? "#ef4444" : t.type === "success" ? "#22c55e" : "#3b82f6",
        color: "#fff", boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
        animation: "slideIn 0.3s ease", maxWidth: 320
      }}>
        {t.message}
      </div>
    ))}
  </div>
);

// ─── AUTH SCREEN ──────────────────────────────────────────────────────────────
const AuthScreen = ({ onAuth, dark }) => {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setError("");
    if (!form.email || !form.password) { setError("Please fill in all fields"); return; }
    if (mode === "register" && !form.name) { setError("Name is required"); return; }

    setLoading(true);
    try {
      // Try backend first, fall back to local demo auth
      let user, token;
      try {
        const data = await apiFetch(`/auth/${mode}`, {
          method: "POST",
          body: JSON.stringify(form),
        });
        user = data.user;
        token = data.token;
      } catch {
        // Demo mode: create local user
        if (mode === "register") {
          const users = storage.get("cc_users", {});
          if (users[form.email]) throw new Error("Email already registered");
          users[form.email] = { id: Date.now().toString(), name: form.name, email: form.email, password: form.password, plan: "free" };
          storage.set("cc_users", users);
          user = { ...users[form.email] };
          delete user.password;
        } else {
          const users = storage.get("cc_users", {});
          const found = users[form.email];
          if (!found || found.password !== form.password) throw new Error("Invalid credentials");
          user = { ...found };
          delete user.password;
        }
        token = btoa(JSON.stringify({ userId: user.id, exp: Date.now() + 7 * 86400000 }));
      }
      onAuth(user, token);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const S = {
    wrap: {
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: dark ? "#0a0a0f" : "#f0f0f8",
      fontFamily: "'DM Sans', system-ui, sans-serif",
    },
    card: {
      width: "100%", maxWidth: 420, padding: "48px 40px",
      background: dark ? "#13131f" : "#fff",
      borderRadius: 20, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.07), 0 25px 60px rgba(0,0,0,0.5)" : "0 20px 60px rgba(0,0,0,0.12)",
    },
    logo: { fontSize: 28, fontWeight: 800, color: dark ? "#fff" : "#0f0f1a", marginBottom: 4, letterSpacing: "-0.5px" },
    subtitle: { fontSize: 14, color: dark ? "#6b7280" : "#9ca3af", marginBottom: 36 },
    tabs: { display: "flex", gap: 4, marginBottom: 28, background: dark ? "#1e1e2e" : "#f3f4f6", padding: 4, borderRadius: 10 },
    tab: (active) => ({
      flex: 1, padding: "8px 0", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14,
      background: active ? (dark ? "#fff" : "#0f0f1a") : "transparent",
      color: active ? (dark ? "#0f0f1a" : "#fff") : (dark ? "#6b7280" : "#9ca3af"),
      transition: "all 0.2s",
    }),
    label: { display: "block", fontSize: 13, fontWeight: 600, color: dark ? "#9ca3af" : "#6b7280", marginBottom: 6, letterSpacing: "0.03em" },
    input: {
      width: "100%", padding: "11px 14px", borderRadius: 10, fontSize: 14,
      border: `1.5px solid ${dark ? "rgba(255,255,255,0.1)" : "#e5e7eb"}`,
      background: dark ? "#1e1e2e" : "#f9fafb",
      color: dark ? "#fff" : "#0f0f1a",
      outline: "none", marginBottom: 14, boxSizing: "border-box", transition: "border 0.2s",
    },
    btn: {
      width: "100%", padding: "13px 0", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer",
      background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
      fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
      opacity: loading ? 0.8 : 1, transition: "opacity 0.2s, transform 0.1s",
    },
    error: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "10px 14px", borderRadius: 8, fontSize: 13, marginBottom: 14 },
    demo: { textAlign: "center", marginTop: 20, fontSize: 12, color: dark ? "#4b5563" : "#9ca3af" },
  };

  return (
    <div style={S.wrap}>
      <div style={S.card}>
        <div style={S.logo}>✦ ContentCraft</div>
        <div style={S.subtitle}>AI-powered content generation platform</div>

        <div style={S.tabs}>
          <button style={S.tab(mode === "login")} onClick={() => setMode("login")}>Sign In</button>
          <button style={S.tab(mode === "register")} onClick={() => setMode("register")}>Sign Up</button>
        </div>

        {error && <div style={S.error}>⚠ {error}</div>}

        {mode === "register" && (
          <div>
            <label style={S.label}>FULL NAME</label>
            <input style={S.input} placeholder="Jane Smith" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
        )}

        <label style={S.label}>EMAIL ADDRESS</label>
        <input style={S.input} type="email" placeholder="you@example.com" value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          onKeyDown={e => e.key === "Enter" && handleSubmit()} />

        <label style={S.label}>PASSWORD</label>
        <input style={S.input} type="password" placeholder="••••••••" value={form.password}
          onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
          onKeyDown={e => e.key === "Enter" && handleSubmit()} />

        <button style={S.btn} onClick={handleSubmit} disabled={loading}>
          {loading ? <Spinner size={18} /> : null}
          {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
        </button>

        <div style={S.demo}>
          Demo: try any email + password combo to register
        </div>
      </div>
    </div>
  );
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [dark, setDark] = useState(() => storage.get("cc_dark", true));
  const [user, setUser] = useState(() => storage.get("cc_user", null));
  const [token, setToken] = useState(() => storage.get("cc_token", null));
  const [activeType, setActiveType] = useState("blog");
  const [activePage, setActivePage] = useState("generate");
  const [toasts, setToasts] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Generator state
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState("professional");
  const [length, setLength] = useState("medium");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState("");
  const [tokensUsed, setTokensUsed] = useState(0);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState("edit"); // "edit" | "preview"

  // History
  const [history, setHistory] = useState(() => storage.get("cc_history", []));
  const [historyFilter, setHistoryFilter] = useState("all");

  const totalTokens = history.reduce((s, i) => s + (i.tokensUsed || 0), 0);

  const toast = useCallback((message, type = "info") => {
    const id = Date.now();
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);

  const handleAuth = (u, t) => {
    setUser(u);
    setToken(t);
    storage.set("cc_user", u);
    storage.set("cc_token", t);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    storage.del("cc_user");
    storage.del("cc_token");
  };

  const handleGenerate  = async () => {
    const cleanTopic = topic.trim();

    if (!cleanTopic) {
      toast("Please enter a topic", "error");
      return;
    }

    setGenerating(true);
    setResult("");
    setTokensUsed(0);

    try {
      let data;

      if (USE_DIRECT_AI) {
        data = await generateWithAnthropic(activeType, cleanTopic, tone, length);
      } else {
        const response = await fetch(`${API_BASE}/content/generate-stream`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: activeType,
            topic: cleanTopic,
            tone,
            length,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text().catch(() => "");
          throw new Error(errorText || "Streaming failed");
        }

        if (!response.body) {
          throw new Error("Streaming is not supported in this browser");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let finalText = "";

        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          finalText += chunk;
          setResult(finalText);
        }

        data = {
          result: finalText,
          tokensUsed: 0,
        };
      }

      setResult(data.result);
      setTokensUsed(data.tokensUsed || 0);

      const entry = {
        id: Date.now().toString(),
        type: activeType,
        topic: cleanTopic,
        tone,
        length,
        result: data.result,
        tokensUsed: data.tokensUsed || 0,
        createdAt: new Date().toISOString(),
      };

      const newHistory = [entry, ...history].slice(0, 100);

      setHistory(newHistory);
      storage.set("cc_history", newHistory);
      toast("Content generated!", "success");
    } catch (e) {
      toast(e.message || "Generation failed", "error");
    } finally {
      setGenerating(false);
    }
  };

const handleDownloadMarkdown = () => {
  if (!result) {
    toast("Nothing to download", "error");
    return;
  }

  const blob = new Blob([result], {
    type: "text/markdown;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "contentcraft-output.md";
  document.body.appendChild(a);
  a.click();

  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  toast("Markdown downloaded!", "success");
};

const handleCopy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    toast("Copied to clipboard!", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const deleteHistory = (id) => {
    const next = history.filter(h => h.id !== id);
    setHistory(next);
    storage.set("cc_history", next);
    toast("Deleted", "info");
  };

  const loadFromHistory = (item) => {
    setActiveType(item.type);
    setTopic(item.topic);
    setTone(item.tone);
    setLength(item.length);
    setResult(item.result);
    setTokensUsed(item.tokensUsed || 0);
    setActivePage("generate");
    toast("Loaded from history", "info");
  };

  if (!user) return <AuthScreen onAuth={handleAuth} dark={dark} />;

  const filteredHistory = history.filter(h => historyFilter === "all" || h.type === historyFilter);
  const currentType = CONTENT_TYPES.find(t => t.id === activeType);
  const estimatedTokens = LENGTHS.find(l => l.id === length)?.tokens || "~700";

  // ─── STYLES ───────────────────────────────────────────────────────────────
  const c = {
    bg: dark ? "#0a0a0f" : "#f5f5fa",
    surface: dark ? "#13131f" : "#ffffff",
    surface2: dark ? "#1a1a2a" : "#f3f4f6",
    surface3: dark ? "#1f1f30" : "#e9eaf2",
    border: dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)",
    text: dark ? "#f0f0ff" : "#0f0f1a",
    text2: dark ? "#8b8ba7" : "#6b7280",
    accent: "#6366f1",
    accentHover: "#4f46e5",
    green: "#22c55e",
    orange: "#f59e0b",
  };

  const S = {
    app: {
      display: "flex", height: "100vh", overflow: "hidden",
      background: c.bg, color: c.text,
      fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
    },
    sidebar: {
      width: sidebarOpen ? 240 : 64,
      minWidth: sidebarOpen ? 240 : 64,
      background: c.surface,
      borderRight: `1px solid ${c.border}`,
      display: "flex", flexDirection: "column",
      transition: "width 0.25s ease, min-width 0.25s ease",
      overflow: "hidden",
    },
    sidebarTop: {
      padding: sidebarOpen ? "24px 20px 16px" : "24px 12px 16px",
      borderBottom: `1px solid ${c.border}`,
      display: "flex", alignItems: "center", justifyContent: "space-between",
    },
    logo: {
      fontSize: 18, fontWeight: 800, color: c.text,
      whiteSpace: "nowrap", overflow: "hidden",
      opacity: sidebarOpen ? 1 : 0, transition: "opacity 0.2s",
    },
    toggleBtn: {
      background: "none", border: "none", cursor: "pointer", color: c.text2,
      padding: 6, borderRadius: 8, fontSize: 18, lineHeight: 1,
    },
    nav: { flex: 1, padding: "12px 8px", overflow: "auto" },
    navSection: { marginBottom: 8, paddingBottom: 8, borderBottom: `1px solid ${c.border}` },
    navLabel: {
      fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: c.text2,
      padding: "8px 12px 4px",
      display: sidebarOpen ? "block" : "none",
    },
    navItem: (active) => ({
      display: "flex", alignItems: "center", gap: 10, padding: sidebarOpen ? "10px 12px" : "10px",
      borderRadius: 10, cursor: "pointer", marginBottom: 2,
      background: active ? `${c.accent}20` : "transparent",
      color: active ? c.accent : c.text2,
      fontWeight: active ? 600 : 400, fontSize: 14,
      transition: "all 0.15s", justifyContent: sidebarOpen ? "flex-start" : "center",
      border: active ? `1px solid ${c.accent}30` : "1px solid transparent",
      whiteSpace: "nowrap", overflow: "hidden",
    }),
    navIcon: { fontSize: 18, flexShrink: 0 },
    navText: { opacity: sidebarOpen ? 1 : 0, transition: "opacity 0.2s", overflow: "hidden" },
    sidebarBottom: {
      padding: sidebarOpen ? "16px 12px" : "16px 8px",
      borderTop: `1px solid ${c.border}`,
    },
    userChip: {
      display: "flex", alignItems: "center", gap: 10,
      padding: "10px 10px", borderRadius: 10,
      background: c.surface2, cursor: "default",
    },
    avatar: {
      width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
      background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: "#fff", fontWeight: 700, fontSize: 13,
    },
    main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
    topbar: {
      height: 60, borderBottom: `1px solid ${c.border}`,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 24px", background: c.surface, gap: 16, flexShrink: 0,
    },
    topbarTitle: { fontSize: 18, fontWeight: 700, color: c.text },
    topbarActions: { display: "flex", alignItems: "center", gap: 8 },
    iconBtn: {
      background: c.surface2, border: `1px solid ${c.border}`,
      borderRadius: 8, padding: "6px 10px", cursor: "pointer", color: c.text2,
      fontSize: 14, display: "flex", alignItems: "center", gap: 6, fontWeight: 500,
    },
    content: { flex: 1, overflow: "auto", padding: 24 },
    grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, maxWidth: 1100, margin: "0 auto" },
    card: {
      background: c.surface, borderRadius: 16, padding: 20,
      border: `1px solid ${c.border}`, boxShadow: dark ? "0 4px 24px rgba(0,0,0,0.3)" : "0 2px 12px rgba(0,0,0,0.06)",
    },
    cardTitle: { fontSize: 15, fontWeight: 700, color: c.text, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 },
    label: { display: "block", fontSize: 12, fontWeight: 600, color: c.text2, marginBottom: 8, letterSpacing: "0.04em" },
    input: {
      width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
      border: `1.5px solid ${c.border}`,
      background: c.surface2, color: c.text,
      outline: "none", boxSizing: "border-box", transition: "border 0.2s",
    },
    pills: { display: "flex", flexWrap: "wrap", gap: 6 },
    pill: (active) => ({
      padding: "7px 14px", borderRadius: 20, cursor: "pointer", fontSize: 13, fontWeight: 500,
      border: `1.5px solid ${active ? c.accent : c.border}`,
      background: active ? `${c.accent}15` : "transparent",
      color: active ? c.accent : c.text2,
      transition: "all 0.15s",
    }),
    generateBtn: {
      width: "100%", padding: "14px 0", borderRadius: 12, border: "none",
      background: generating ? c.surface2 : "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
      color: generating ? c.text2 : "#fff",
      fontWeight: 700, fontSize: 15, cursor: generating ? "not-allowed" : "pointer",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
      transition: "all 0.2s", marginTop: 4,
      boxShadow: generating ? "none" : "0 4px 20px rgba(99,102,241,0.35)",
    },
    resultCard: {
      background: c.surface, borderRadius: 16, padding: 20,
      border: `1px solid ${c.border}`,
      display: "flex", flexDirection: "column", gap: 12,
    },
    resultHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 },
    resultActions: { display: "flex", gap: 8 },
    actionBtn: (variant) => ({
      padding: "6px 12px", borderRadius: 8, border: `1px solid ${c.border}`,
      background: variant === "primary" ? c.accent : c.surface2,
      color: variant === "primary" ? "#fff" : c.text2,
      cursor: "pointer", fontSize: 13, fontWeight: 600,
      display: "flex", alignItems: "center", gap: 6,
    }),
    textarea: {
      width: "100%", minHeight: 320, padding: "14px", borderRadius: 10, fontSize: 14,
      border: `1.5px solid ${c.border}`, background: c.surface2, color: c.text,
      outline: "none", resize: "vertical", boxSizing: "border-box", lineHeight: 1.6,
      fontFamily: "inherit",
    },
    preview: {
      minHeight: 320, padding: 14, borderRadius: 10, fontSize: 14, lineHeight: 1.7,
      border: `1.5px solid ${c.border}`, background: c.surface2,
      overflow: "auto", color: c.text,
    },
    tokenBadge: {
      display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px",
      background: `${c.accent}15`, color: c.accent, borderRadius: 6, fontSize: 12, fontWeight: 600,
    },
    // History styles
    historyWrap: { maxWidth: 900, margin: "0 auto" },
    historyFilters: { display: "flex", gap: 6, marginBottom: 20 },
    historyItem: {
      background: c.surface, borderRadius: 12, padding: 16, marginBottom: 10,
      border: `1px solid ${c.border}`, cursor: "pointer",
      transition: "border-color 0.15s, transform 0.1s",
    },
    historyMeta: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 },
    badge: (type) => {
      const colors = { blog: "#6366f1", youtube: "#ef4444", instagram: "#ec4899" };
      return {
        padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
        background: `${colors[type] || c.accent}20`, color: colors[type] || c.accent,
        textTransform: "uppercase", letterSpacing: "0.05em",
      };
    },
    // Stats
    statsGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 },
    statCard: {
      background: c.surface, borderRadius: 12, padding: "16px 20px",
      border: `1px solid ${c.border}`, textAlign: "center",
    },
    statNum: { fontSize: 28, fontWeight: 800, color: c.accent, lineHeight: 1.2 },
    statLabel: { fontSize: 12, color: c.text2, marginTop: 4 },
  };

  const navItems = [
    { id: "generate", page: "generate", icon: "✦", label: "Generate", section: "tools" },
    { id: "blog", page: "generate", type: "blog", icon: "✍️", label: "Blog Post", section: "tools" },
    { id: "youtube", page: "generate", type: "youtube", icon: "🎬", label: "YouTube Script", section: "tools" },
    { id: "instagram", page: "generate", type: "instagram", icon: "📸", label: "Instagram", section: "tools" },
    { id: "history", page: "history", icon: "📋", label: "History", section: "other" },
  ];

  const typeCount = (type) => history.filter(h => h.type === type).length;

  return (
    <div style={S.app}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${dark ? "#333" : "#ddd"}; border-radius: 3px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
        .hover-lift:hover { transform: translateY(-1px); }
        .nav-item:hover { background: ${c.surface2} !important; color: ${c.text} !important; }
        .history-item:hover { border-color: ${c.accent}60 !important; }
        textarea:focus, input:focus { border-color: ${c.accent} !important; }
        button:active { transform: scale(0.98); }
      `}</style>

      <Toast toasts={toasts} />

      {/* SIDEBAR */}
      <div style={S.sidebar}>
        <div style={S.sidebarTop}>
          <div style={S.logo}>✦ ContentCraft</div>
          <button style={S.toggleBtn} onClick={() => setSidebarOpen(o => !o)}>
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        <nav style={S.nav}>
          <div style={S.navLabel}>TOOLS</div>
          {/* Content type buttons */}
          {CONTENT_TYPES.map(type => (
            <div
              key={type.id}
              className="nav-item"
              style={S.navItem(activePage === "generate" && activeType === type.id)}
              onClick={() => { setActiveType(type.id); setActivePage("generate"); }}
            >
              <span style={S.navIcon}>{type.icon}</span>
              <span style={S.navText}>{type.label}</span>
            </div>
          ))}

          <div style={{ height: 12 }} />
          <div style={S.navLabel}>WORKSPACE</div>
          <div
            className="nav-item"
            style={S.navItem(activePage === "history")}
            onClick={() => setActivePage("history")}
          >
            <span style={S.navIcon}>📋</span>
            <span style={S.navText}>History ({history.length})</span>
          </div>
        </nav>

        <div style={S.sidebarBottom}>
          <div style={S.userChip}>
            <div style={S.avatar}>{user.name?.[0]?.toUpperCase() || "U"}</div>
            {sidebarOpen && (
              <div style={{ overflow: "hidden", flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: c.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {user.name || user.email}
                </div>
                <div style={{ fontSize: 11, color: c.text2 }}>Free plan</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MAIN */}
      <div style={S.main}>
        {/* TOPBAR */}
        <div style={S.topbar}>
          <div style={S.topbarTitle}>
            {activePage === "history" ? "📋 Content History" : `${currentType?.icon} ${currentType?.label} Generator`}
          </div>
          <div style={S.topbarActions}>
            {tokensUsed > 0 && activePage === "generate" && (
              <div style={S.tokenBadge}>⚡ {tokensUsed.toLocaleString()} tokens</div>
            )}
            <button style={S.iconBtn} onClick={() => { setDark(d => !d); storage.set("cc_dark", !dark); }}>
              {dark ? "☀️" : "🌙"} {dark ? "Light" : "Dark"}
            </button>
            <button style={{ ...S.iconBtn, color: "#ef4444" }} onClick={handleLogout}>
              ↩ Logout
            </button>
          </div>
        </div>

        {/* PAGE CONTENT */}
        <div style={S.content}>

          {/* ── GENERATE PAGE ─────────────────────────────── */}
          {activePage === "generate" && (
            <div style={S.grid}>
              {/* Left column: inputs */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Type selector */}
                <div style={S.card}>
                  <div style={S.cardTitle}>🎯 Content Type</div>
                  <div style={S.pills}>
                    {CONTENT_TYPES.map(t => (
                      <button key={t.id} className="hover-lift" style={S.pill(activeType === t.id)} onClick={() => setActiveType(t.id)}>
                        {t.icon} {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Topic */}
                <div style={S.card}>
                  <div style={S.cardTitle}>💡 Topic</div>
                  <label style={S.label}>WHAT DO YOU WANT TO WRITE ABOUT?</label>
                  <input
                    style={S.input}
                    placeholder={activeType === "blog" ? "e.g. The future of remote work in 2025" : activeType === "youtube" ? "e.g. 10 productivity hacks that changed my life" : "e.g. Morning routine for entrepreneurs"}
                    value={topic}
                    onChange={e => setTopic(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleGenerate()}
                  />
                </div>

                {/* Tone */}
                <div style={S.card}>
                  <div style={S.cardTitle}>🎭 Tone</div>
                  <div style={S.pills}>
                    {TONES.map(t => (
                      <button key={t.id} style={S.pill(tone === t.id)} onClick={() => setTone(t.id)}>
                        {t.emoji} {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Length */}
                <div style={S.card}>
                  <div style={S.cardTitle}>📏 Length</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {LENGTHS.map(l => (
                      <button
                        key={l.id} style={{ ...S.pill(length === l.id), flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "12px 8px", borderRadius: 12 }}
                        onClick={() => setLength(l.id)}
                      >
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{l.label}</span>
                        <span style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>{l.desc}</span>
                        <span style={{ fontSize: 11, color: c.accent, marginTop: 3 }}>≈ {l.tokens} tokens</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate */}
                <button style={S.generateBtn} onClick={handleGenerate} disabled={generating}>
                  {generating ? (
                    <>
                      <Spinner size={18} color="#fff" />
                      <span style={{ animation: "pulse 1.5s infinite" }}>Generating your content…</span>
                    </>
                  ) : (
                    <>✦ Generate {currentType?.label}</>
                  )}
                </button>
              </div>

              {/* Right column: result */}
              <div style={S.resultCard}>
                <div style={S.resultHeader}>
                  <div style={S.cardTitle}>
                    {result ? "✅ Generated Content" : "⏳ Result"}
                  </div>
                  {result && (
                    <div style={S.resultActions}>
                      <button style={S.actionBtn()} onClick={() => setViewMode(v => v === "edit" ? "preview" : "edit")}>
                        {viewMode === "edit" ? "👁 Preview" : "✏️ Edit"}
                      </button>
                      <button style={S.actionBtn("primary")} onClick={handleCopy}>
                        {copied ? "✅ Copied!" : "📋 Copy"}
                      </button>
                      <button style={S.actionBtn()} onClick={handleDownloadMarkdown}>
                        ⬇️ Markdown
                      </button>
                    </div>
                  )}
                </div>

                {!result && !generating && (
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: c.text2, padding: "60px 20px" }}>
                    <div style={{ fontSize: 48 }}>{currentType?.icon}</div>
                    <div style={{ fontSize: 16, fontWeight: 600, color: c.text }}>Ready to generate</div>
                    <div style={{ fontSize: 13, textAlign: "center", maxWidth: 240, lineHeight: 1.5 }}>
                      Fill in the fields on the left and hit Generate to create your {currentType?.label.toLowerCase()}
                    </div>
                    <div style={{ fontSize: 12, color: c.text2, marginTop: 4 }}>
                      Est. {estimatedTokens} tokens for {length} content
                    </div>
                  </div>
                )}

                {generating && (
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "60px 20px" }}>
                    <Spinner size={40} color={c.accent} />
                    <div style={{ fontSize: 15, fontWeight: 600, color: c.text }}>Crafting your content…</div>
                    <div style={{ fontSize: 13, color: c.text2 }}>This usually takes 5-15 seconds</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      {["Analyzing topic", "Structuring content", "Polishing copy"].map((s, i) => (
                        <div key={i} style={{ padding: "4px 10px", borderRadius: 20, background: c.surface2, fontSize: 11, color: c.text2, animation: `pulse ${1 + i * 0.3}s infinite` }}>
                          {s}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result && !generating && (
                  <>
                    {viewMode === "edit" ? (
                      <textarea
                        style={S.textarea}
                        value={result}
                        onChange={e => setResult(e.target.value)}
                        spellCheck={false}
                      />
                    ) : (
                      <div
                        style={S.preview}
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }}
                      />
                    )}
                    {tokensUsed > 0 && (
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <div style={S.tokenBadge}>⚡ {tokensUsed.toLocaleString()} tokens used</div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── HISTORY PAGE ──────────────────────────────── */}
          {activePage === "history" && (
            <div style={S.historyWrap}>
              {/* Stats */}
              <div style={S.statsGrid}>
                <div style={S.statCard}>
                  <div style={S.statNum}>{history.length}</div>
                  <div style={S.statLabel}>Total pieces generated</div>
                </div>
                <div style={S.statCard}>
                  <div style={S.statNum}>{totalTokens.toLocaleString()}</div>
                  <div style={S.statLabel}>Total tokens used</div>
                </div>
                <div style={S.statCard}>
                  <div style={S.statNum}>{CONTENT_TYPES.filter(t => typeCount(t.id) > 0).length}</div>
                  <div style={S.statLabel}>Content types used</div>
                </div>
              </div>

              {/* Filters */}
              <div style={S.historyFilters}>
                {[{ id: "all", label: "All" }, ...CONTENT_TYPES].map(f => (
                  <button key={f.id} style={S.pill(historyFilter === f.id)} onClick={() => setHistoryFilter(f.id)}>
                    {f.icon ? `${f.icon} ` : ""}{f.label}
                    {f.id !== "all" && ` (${typeCount(f.id)})`}
                  </button>
                ))}
              </div>

              {filteredHistory.length === 0 && (
                <div style={{ textAlign: "center", padding: "60px 20px", color: c.text2 }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: c.text }}>No history yet</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>Generate some content to see it here</div>
                </div>
              )}

              {filteredHistory.map(item => (
                <div
                  key={item.id}
                  className="history-item"
                  style={S.historyItem}
                >
                  <div style={S.historyMeta}>
                    <span style={S.badge(item.type)}>
                      {CONTENT_TYPES.find(t => t.id === item.type)?.icon} {item.type}
                    </span>
                    <span style={{ fontSize: 12, color: c.text2 }}>
                      {new Date(item.createdAt).toLocaleDateString()} · {item.tone} · {item.length}
                    </span>
                    {item.tokensUsed > 0 && (
                      <span style={{ fontSize: 11, color: c.accent, marginLeft: "auto" }}>
                        ⚡ {item.tokensUsed} tokens
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: c.text, marginBottom: 6 }}>
                    {item.topic}
                  </div>
                  <div style={{ fontSize: 13, color: c.text2, lineHeight: 1.5, marginBottom: 12,
                    display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {item.result?.replace(/[#*`]/g, "").slice(0, 160)}…
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={S.actionBtn("primary")} onClick={() => loadFromHistory(item)}>
                      ✏️ Load & Edit
                    </button>
                    <button style={S.actionBtn()} onClick={() => { navigator.clipboard.writeText(item.result); toast("Copied!", "success"); }}>
                      📋 Copy
                    </button>
                    <button style={{ ...S.actionBtn(), color: "#ef4444", marginLeft: "auto" }} onClick={() => deleteHistory(item.id)}>
                      🗑 Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
