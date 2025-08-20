import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Williams Praise Chisom — Personal Site (Frontend Only)
 * Stack: React + TailwindCSS + Framer Motion
 * Features:
 *  - Registration & Login (JWT-ready). Falls back to localStorage when backend is not available yet
 *  - After auth: dashboard page with your photo & bio
 *  - Booking form that saves to API or localStorage
 *
 * To hook up a backend later, set BASE_URL to your API and ensure the following endpoints exist:
 *  - POST   /api/auth/register  { name, email, password } -> { token, user: { id, name, email } }
 *  - POST   /api/auth/login     { email, password }       -> { token, user: { id, name, email } }
 *  - GET    /api/profile        Authorization: Bearer <token> -> { name, title, location, avatarUrl, bio }
 *  - POST   /api/bookings       Authorization: Bearer <token> -> { ok: true, bookingId }
 */

// ======= CONFIG =======
const BASE_URL = ""; // e.g. "https://your-domain.com". Empty string means same-origin; if no backend, app falls back to localStorage.
const APP_NAME = "Williams • Cybersecurity";

// ======= UTIL =======
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

// ======= FAKE STORAGE (when API is not ready) =======
const isBackendConfigured = !!BASE_URL; // treat empty as false
const LOCAL_KEY = {
  token: "williams.token",
  user: "williams.user",
  bookings: "williams.bookings",
  profile: "williams.profile",
};

const LocalDB = {
  get token() {
    return localStorage.getItem(LOCAL_KEY.token);
  },
  set token(v) {
    if (!v) return localStorage.removeItem(LOCAL_KEY.token);
    localStorage.setItem(LOCAL_KEY.token, v);
  },
  get user() {
    const raw = localStorage.getItem(LOCAL_KEY.user);
    return raw ? JSON.parse(raw) : null;
  },
  set user(v) {
    if (!v) return localStorage.removeItem(LOCAL_KEY.user);
    localStorage.setItem(LOCAL_KEY.user, JSON.stringify(v));
  },
  get bookings() {
    const raw = localStorage.getItem(LOCAL_KEY.bookings);
    return raw ? JSON.parse(raw) : [];
  },
  set bookings(v) {
    localStorage.setItem(LOCAL_KEY.bookings, JSON.stringify(v || []));
  },
  get profile() {
    const raw = localStorage.getItem(LOCAL_KEY.profile);
    if (raw) return JSON.parse(raw);
    // default profile seeded for Williams
    return {
      name: "Williams Praise Chisom",
      title: "Cybersecurity Expert",
      location: "Port Harcourt, Nigeria",
      avatarUrl:
        "https://api.dicebear.com/7.x/initials/svg?seed=Williams%20Praise%20Chisom&radius=50",
      bio:
        "I secure businesses by assessing vulnerabilities, deploying defensive controls, and training teams. I specialize in penetration testing, cloud security, incident response, and security awareness programs.",
      skills: [
        "Penetration Testing",
        "Network Security",
        "Cloud Security (AWS/Azure)",
        "SIEM & Incident Response",
        "Threat Modeling",
        "Security Awareness Training",
      ],
    };
  },
  set profile(v) {
    localStorage.setItem(LOCAL_KEY.profile, JSON.stringify(v));
  },
};

// ======= API CLIENT =======
async function apiFetch(path, { method = "GET", body, token } = {}) {
  if (!isBackendConfigured) throw new Error("NO_BACKEND");
  const res = await fetch(`${BASE_URL}${path}` || path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json();
}

const API = {
  async register(payload) {
    try {
      const data = await apiFetch("/api/auth/register", {
        method: "POST",
        body: payload,
      });
      return data;
    } catch (e) {
      if (e.message === "NO_BACKEND") {
        // Simulate registration
        await sleep(500);
        const fake = {
          token: Math.random().toString(36).slice(2),
          user: { id: crypto.randomUUID(), name: payload.name, email: payload.email },
        };
        LocalDB.token = fake.token;
        LocalDB.user = fake.user;
        // Seed profile with the default
        LocalDB.profile = LocalDB.profile;
        return fake;
      }
      throw e;
    }
  },
  async login(payload) {
    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: payload,
      });
      return data;
    } catch (e) {
      if (e.message === "NO_BACKEND") {
        await sleep(400);
        // Accept any email/password in local mode
        const existing = LocalDB.user || {
          id: crypto.randomUUID(),
          name: "Williams Praise Chisom",
          email: payload.email,
        };
        const fake = { token: Math.random().toString(36).slice(2), user: existing };
        LocalDB.token = fake.token;
        LocalDB.user = existing;
        // Ensure profile seeded
        LocalDB.profile = LocalDB.profile;
        return fake;
      }
      throw e;
    }
  },
  async getProfile(token) {
    try {
      const data = await apiFetch("/api/profile", { token });
      return data;
    } catch (e) {
      if (e.message === "NO_BACKEND") {
        await sleep(300);
        return LocalDB.profile;
      }
      throw e;
    }
  },
  async saveBooking(token, booking) {
    try {
      const data = await apiFetch("/api/bookings", {
        method: "POST",
        token,
        body: booking,
      });
      return data;
    } catch (e) {
      if (e.message === "NO_BACKEND") {
        await sleep(400);
        const all = LocalDB.bookings;
        const newBooking = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...booking };
        all.unshift(newBooking);
        LocalDB.bookings = all;
        return { ok: true, bookingId: newBooking.id };
      }
      throw e;
    }
  },
};

// ======= UI PRIMITIVES =======
function Card({ className = "", children }) {
  return (
    <div className={cx("bg-white/80 backdrop-blur border border-gray-200 rounded-2xl shadow-sm", className)}>
      {children}
    </div>
  );
}

function Input({ label, type = "text", value, onChange, placeholder, required, ...rest }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 inline-block text-gray-700">{label}</span>
      <input
        className="w-full rounded-xl border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/70"
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        required={required}
        {...rest}
      />
    </label>
  );
}

function Textarea({ label, value, onChange, placeholder, required, rows = 5, ...rest }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 inline-block text-gray-700">{label}</span>
      <textarea
        className="w-full rounded-xl border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/70"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        required={required}
        rows={rows}
        {...rest}
      />
    </label>
  );
}

function Button({ children, className = "", loading, ...rest }) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium shadow-sm",
        "bg-black text-white hover:bg-black/90 active:scale-[.99] disabled:opacity-60",
        className
      )}
      disabled={loading}
      {...rest}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <Spinner /> Processing...
        </span>
      ) : (
        children
      )}
    </button>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
    </svg>
  );
}

function Badge({ children }) {
  return <span className="px-3 py-1 rounded-full bg-gray-100 border text-xs">{children}</span>;
}

function SectionTitle({ title, subtitle }) {
  return (
    <div className="mb-4">
      <h3 className="text-xl font-semibold">{title}</h3>
      {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}

// ======= AUTH VIEWS =======
function AuthPage({ onAuthed }) {
  const [tab, setTab] = useState("login");

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      <header className="max-w-5xl mx-auto px-4 pt-8 pb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{APP_NAME}</h1>
          <div className="text-xs text-gray-500">Frontend demo — backend optional</div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-6">
            <button
              className={cx(
                "px-4 py-2 rounded-xl text-sm",
                tab === "login" ? "bg-black text-white" : "bg-gray-100"
              )}
              onClick={() => setTab("login")}
            >
              Login
            </button>
            <button
              className={cx(
                "px-4 py-2 rounded-xl text-sm",
                tab === "register" ? "bg-black text-white" : "bg-gray-100"
              )}
              onClick={() => setTab("register")}
            >
              Register
            </button>
          </div>

          <AnimatePresence mode="wait">
            {tab === "login" ? (
              <motion.div key="login" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <LoginForm onAuthed={onAuthed} />
              </motion.div>
            ) : (
              <motion.div key="register" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <RegisterForm onAuthed={onAuthed} />
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

        <p className="text-center text-xs text-gray-500 mt-4">
          Tip: In local mode you can use any email/password to log in.
        </p>
      </main>
    </div>
  );
}

function LoginForm({ onAuthed }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await API.login({ email, password });
      LocalDB.token = data.token;
      LocalDB.user = data.user;
      onAuthed?.();
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Email" type="email" value={email} onChange={setEmail} required placeholder="you@example.com" />
      <Input label="Password" type="password" value={password} onChange={setPassword} required placeholder="••••••••" />
      {error && <div className="text-sm text-red-600">{error}</div>}
      <Button loading={loading} className="w-full" type="submit">Login</Button>
    </form>
  );
}

function RegisterForm({ onAuthed }) {
  const [name, setName] = useState("Williams Praise Chisom");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await API.register({ name, email, password });
      LocalDB.token = data.token;
      LocalDB.user = data.user;
      onAuthed?.();
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Full Name" value={name} onChange={setName} required />
      <Input label="Email" type="email" value={email} onChange={setEmail} required placeholder="you@example.com" />
      <Input label="Password" type="password" value={password} onChange={setPassword} required placeholder="Create a strong password" />
      {error && <div className="text-sm text-red-600">{error}</div>}
      <Button loading={loading} className="w-full" type="submit">Create Account</Button>
    </form>
  );
}

// ======= DASHBOARD =======
function Dashboard({ onLogout }) {
  const token = LocalDB.token;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const p = await API.getProfile(token);
        setProfile(p);
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="text-gray-600 flex items-center gap-2"><Spinner /> Loading your portal…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      <TopNav onLogout={onLogout} />

      <main className="max-w-6xl mx-auto px-4 pb-12">
        <Hero profile={profile} />

        <div className="grid md:grid-cols-3 gap-6 mt-8">
          <Card className="p-6 md:col-span-2">
            <SectionTitle title="About Me" subtitle="Who I am & what I do" />
            <p className="text-sm text-gray-700 leading-6">
              {profile.bio}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {profile.skills?.map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <SectionTitle title="Quick Facts" />
            <ul className="text-sm text-gray-700 space-y-2">
              <li><strong>Name:</strong> {profile.name}</li>
              <li><strong>Title:</strong> {profile.title}</li>
              <li><strong>Location:</strong> {profile.location}</li>
              <li><strong>Availability:</strong> Open to engagements</li>
            </ul>
          </Card>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-6">
          <Card className="p-6 md:col-span-2">
            <SectionTitle title="Book Me" subtitle="Tell me about your project" />
            <BookingForm />
          </Card>

          <Card className="p-6">
            <SectionTitle title="Recent Bookings" subtitle="Saved locally until backend is connected" />
            <RecentBookings />
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function TopNav({ onLogout }) {
  const user = LocalDB.user;
  return (
    <header className="sticky top-0 z-10 bg-white/70 backdrop-blur border-b">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-black text-white grid place-items-center font-semibold">W</div>
          <span className="font-semibold">{APP_NAME}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{user?.name || "Guest"}</span>
          <Button onClick={() => { LocalDB.token = null; onLogout?.(); }} className="bg-gray-900">Logout</Button>
        </div>
      </div>
    </header>
  );
}

function Hero({ profile }) {
  return (
    <section className="max-w-6xl mx-auto px-4 pt-10">
      <div className="grid md:grid-cols-[auto,1fr] gap-6 items-center">
        <motion.img
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          src={profile.avatarUrl}
          alt={profile.name}
          className="size-28 md:size-36 rounded-2xl object-cover border"
        />
        <div>
          <h2 className="text-2xl md:text-3xl font-semibold">{profile.name}</h2>
          <p className="text-gray-600 mt-1">{profile.title} • {profile.location}</p>
          <div className="mt-4">
            <div className="inline-flex items-center gap-2 rounded-2xl border px-3 py-1 text-sm">
              <span className="inline-block size-2 rounded-full bg-emerald-500" />
              Available for consulting & training
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BookingForm() {
  const token = LocalDB.token;
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    projectType: "Penetration Testing",
    budget: "",
    date: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setNotice("");

    try {
      const payload = { ...form };
      if (!payload.name || !payload.email || !payload.message) {
        setNotice("Please fill in name, email, and message.");
        return;
      }
      const res = await API.saveBooking(token, payload);
      setNotice(res.ok ? "Booking submitted successfully!" : "Could not submit booking.");
      if (res.ok) setForm({ name: "", email: "", company: "", projectType: "Penetration Testing", budget: "", date: "", message: "" });
    } catch (err) {
      setNotice(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4">
      <Input label="Your Name" value={form.name} onChange={(v) => update("name", v)} required />
      <Input label="Email" type="email" value={form.email} onChange={(v) => update("email", v)} required />
      <Input label="Company / Org (optional)" value={form.company} onChange={(v) => update("company", v)} />

      <label className="block text-sm">
        <span className="mb-1.5 inline-block text-gray-700">Project Type</span>
        <select
          className="w-full rounded-xl border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/70"
          value={form.projectType}
          onChange={(e) => update("projectType", e.target.value)}
        >
          <option>Penetration Testing</option>
          <option>Vulnerability Assessment</option>
          <option>Cloud Security Review</option>
          <option>Incident Response</option>
          <option>Security Awareness Training</option>
        </select>
      </label>

      <Input label="Estimated Budget (USD/NGN)" value={form.budget} onChange={(v) => update("budget", v)} />
      <Input label="Preferred Date" type="date" value={form.date} onChange={(v) => update("date", v)} />

      <div className="md:col-span-2">
        <Textarea label="Project Details" value={form.message} onChange={(v) => update("message", v)} required rows={6} placeholder="Tell me about your goals, scope, timeline, and constraints." />
      </div>

      {notice && (
        <div className="md:col-span-2 text-sm p-3 rounded-xl border bg-gray-50">{notice}</div>
      )}

      <div className="md:col-span-2">
        <Button loading={loading} type="submit">Submit Booking</Button>
      </div>
    </form>
  );
}

function RecentBookings() {
  const items = LocalDB.bookings;
  if (!items.length) return <p className="text-sm text-gray-500">No bookings yet. Submit the form to see them here.</p>;
  return (
    <ul className="space-y-3 max-h-80 overflow-auto pr-1">
      {items.map((b) => (
        <li key={b.id} className="p-3 rounded-xl border">
          <div className="flex items-center justify-between">
            <div className="font-medium text-sm">{b.name} • <span className="text-gray-500">{b.projectType}</span></div>
            <div className="text-xs text-gray-500">{new Date(b.createdAt).toLocaleString()}</div>
          </div>
          <div className="text-xs text-gray-600 mt-1">{b.email}{b.company ? ` • ${b.company}` : ""}</div>
          {b.message && <p className="text-sm mt-2 line-clamp-3">{b.message}</p>}
        </li>
      ))}
    </ul>
  );
}

function Footer() {
  return (
    <footer className="border-t mt-10">
      <div className="max-w-6xl mx-auto px-4 py-6 text-xs text-gray-500 flex items-center justify-between">
        <div>
          © {new Date().getFullYear()} Williams Praise Chisom. All rights reserved.
        </div>
        <div className="flex gap-3">
          <a className="hover:underline" href="#">LinkedIn</a>
          <a className="hover:underline" href="#">Twitter/X</a>
          <a className="hover:underline" href="#">GitHub</a>
        </div>
      </div>
    </footer>
  );
}

// ======= APP ROOT =======
export default function App() {
  const [authed, setAuthed] = useState(!!LocalDB.token);

  useEffect(() => {
    const onStorage = () => setAuthed(!!localStorage.getItem(LOCAL_KEY.token));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="min-h-screen font-sans">
      {authed ? <Dashboard onLogout={() => setAuthed(false)} /> : <AuthPage onAuthed={() => setAuthed(true)} />}
    </div>
  );
}

// ======= TAILWIND BASE (for preview-only environments) =======
// If your environment doesn't auto-include Tailwind base/styles, you can inject minimal styles here.
const style = document.createElement("style");
style.innerHTML = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body, #root { height: 100%; }
  body { margin: 0; font-family: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, Noto Sans, 'Apple Color Emoji', 'Segoe UI Emoji'; background: #fff; }
`;
document.head.appendChild(style);
