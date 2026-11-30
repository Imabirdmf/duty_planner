import {
  AlertCircle,
  BarChart2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Info,
  Link,
  LogIn,
  LogOut,
  Play,
  RotateCcw,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import api from "./api/api.js";
import { DaysOffPicker } from "./DaysOffPicker";
import { ScheduleDatePicker } from "./ScheduleDatePicker";
import { useAuth } from "./useAuth.js";

const MONTH_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6",
  "#EF4444", "#06B6D4", "#F97316", "#84CC16",
  "#EC4899", "#6366F1", "#14B8A6", "#A855F7",
];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const toMonthLabel = (m) => MONTH_NAMES[(Number(m) - 1) % 12] ?? String(m);
const JIRA_SYNC_TIMEOUT_MS = 120000;
// Every result banner (error, warning, success) is shown for the same time.
const BANNER_TIMEOUT_MS = 8000;

// Calls clear() BANNER_TIMEOUT_MS after `value` becomes truthy; a new value
// restarts the timer, so an old timer never hides a newer message early.
// `clear` must be stable (a state setter wrapped in useCallback).
function useAutoDismiss(value, clear) {
  useEffect(() => {
    if (!value) return;
    const timer = setTimeout(clear, BANNER_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [value, clear]);
}

// ── Login Page ────────────────────────────────────────────────────────────────
const LoginPage = ({ onLogin, onGoogleLogin, modal = false }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.non_field_errors?.[0] ||
        data?.detail ||
        "Invalid email or password"
      );
    } finally {
      setIsLoading(false);
    }
  };
  const handleGoogleLogin = async () => {
    try {
      const res = await api.post("/auth/google/");
      const popup = window.open(res.data.url, "google-auth", "width=500,height=600");
      
      const backendUrl = import.meta.env.VITE_API_URL ?? "";

      const handleMessage = async (event) => {
        // if (event.origin !== backendUrl) return;
        if (event.data === "google-auth-success") {
          window.removeEventListener("message", handleMessage);
          popup.close();
          await onGoogleLogin();
        } else if (event.data === "google-auth-error:domain-not-allowed") {
          window.removeEventListener("message", handleMessage);
          setError("Only users from the allowed domain can sign in with Google.");
        }
      };
      window.addEventListener("message", handleMessage);
    } catch {
      setError("Failed to start Google login");
    }
  };

  return (
    <div className={modal ? "w-full max-w-sm" : "min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4"}>
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-slate-800">
            Duty<span className="text-blue-600">Planner</span>
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">Sign in to manage the schedule</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-8">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={14} className="flex-shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-black transition-all disabled:opacity-40 shadow-xl shadow-slate-200 mt-2"
            >
              {isLoading ? (
                "Signing in…"
              ) : (
                <>
                  <LogIn size={14} /> Sign In
                </>
              )}
            </button>
            <div className="relative my-2">
              <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-100" />
            </div>
            <div className="relative flex justify-center">
              <span className="px-3 text-[11px] text-slate-500 font-bold uppercase">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-slate-50 transition-all cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Sign in with Google
          </button>
          </form>
        </div>
    </div>
  );
};

const RegisterPage = ({ token, onSuccess }) => {
  const [email, setEmail] = useState("");
  const [password1, setPassword1] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password1 !== password2) {
      setError("Passwords do not match");
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      await api.post("/auth/registration/", { email, password1, password2, token });
      await onSuccess();
    } catch (err) {
      const data = err.response?.data;
      const knownError =
        data?.token?.[0] ||
        data?.email?.[0] ||
        data?.password1?.[0] ||
        data?.password2?.[0] ||
        data?.non_field_errors?.[0] ||
        data?.detail;

      const fallbackError =
        typeof data === "object" && data !== null
          ? Object.values(data).flat().find((v) => typeof v === "string")
          : null;

      setError(knownError || fallbackError || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-slate-800">
            Duty<span className="text-blue-600">Planner</span>
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">Create your account</p>
        </div>
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-8">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={14} className="flex-shrink-0" />
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
              <input
                type="password"
                value={password1}
                onChange={(e) => setPassword1(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1.5">Repeat Password</label>
              <input
                type="password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-black transition-all disabled:opacity-40 shadow-xl shadow-slate-200 mt-2"
            >
              {isLoading ? "Creating account…" : (<><UserPlus size={14} /> Create Account</>)}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

// Month counter uses the same color the Analytics tab gives that month, so the
// two tabs read the same; the yearly total is neutral.
const monthColor = (yearMonth, analyticsMonths) => {
  const [year, month] = yearMonth.split("-").map(Number);
  const idx = year === new Date().getFullYear() ? analyticsMonths.indexOf(month) : -1;
  return MONTH_COLORS[(idx >= 0 ? idx : month - 1) % MONTH_COLORS.length];
};

const DutyCountBadges = ({ counts, month, analyticsMonths }) => {
  if (!counts) return null;
  const monthLabel = new Date(`${month}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  // min-w-8 fits two digits, tabular-nums gives every digit the same width, so
  // badges with 0-99 are all the same size and stay aligned across rows.
  const badge = "min-w-8 h-6 px-1.5 rounded-lg flex items-center justify-center text-[11px] font-black tabular-nums flex-shrink-0";
  return (
    <div className="flex items-center gap-1">
      {counts.month !== null && (
        <span
          className={`${badge} text-white`}
          style={{ backgroundColor: monthColor(month, analyticsMonths) }}
          title={`Duties in ${monthLabel}`}
        >
          {counts.month}
        </span>
      )}
      {/* Same look as the count chips in the Analytics hover popover */}
      <span className={`${badge} bg-slate-100 text-slate-900`} title={`Duties in ${new Date().getFullYear()}`}>
        {counts.year}
      </span>
    </div>
  );
};

// Response: { data: [{ user: id, duties: [{ month: int, duty_count: int }] }] }
const DutyAnalyticsTab = ({ rows, months, loading, error, users }) => {
  const [hoveredRow, setHoveredRow] = useState(null);
  const [popoverPos, setPopoverPos] = useState({ x: 0, y: 0 });
  const [visible, setVisible] = useState(false);
  const posRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef(null);
  const popoverRef = useRef(null);
  const hoveredRowData = rows.find(r => r.userId === hoveredRow) ?? null;

  const handleMouseMove = useCallback((e, userId) => {
    // Обновляем позицию через rAF — плавно, без лишних ре-рендеров
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const x = e.clientX;
      const y = e.clientY;
      const popoverW = popoverRef.current?.offsetWidth ?? 256;
      const popoverH = popoverRef.current?.offsetHeight ?? 300;
      const margin = 12;
      const cursorOffset = 16;
      
    // По горизонтали: сначала пробуем справа, если не влезает — слева
    const fitsRight = x + cursorOffset + popoverW + margin < window.innerWidth;
    const finalX = fitsRight
      ? x + cursorOffset
      : x - cursorOffset - popoverW;

    // По вертикали: центрируем по курсору, но прижимаем к краям
    const idealY = y - popoverH / 2;
    const finalY = Math.max(
      margin,
      Math.min(idealY, window.innerHeight - popoverH - margin)
    );

      setPopoverPos({ x: finalX, y: finalY });
      if (userId !== hoveredRow) setHoveredRow(userId);
      setVisible(true);
    });
  }, [hoveredRow]);

  const handleMouseLeave = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setVisible(false);
    setHoveredRow(null);
  }, []);

  if (loading)
    return (
      <div className="overflow-visible px-2 pb-2">
        <table className="w-full text-left border-separate border-spacing-y-0">
          <thead>
            <tr className="text-[11px] uppercase font-black text-slate-500">
              <th className="px-6 py-3 w-0 whitespace-nowrap">Employee</th>
              <th className="px-3 py-3 w-full">Duties</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: users.length || 5 }).map((_, idx) => (
              <tr key={`skeleton-${idx}`} className="group">
                <td className="px-6 py-3 bg-slate-50/30 rounded-l-2xl transition-colors">
                  <div className="space-y-2">
                    <div className="h-4 bg-slate-200 rounded-lg w-24 animate-pulse" />
                    <div className="h-3 bg-slate-100 rounded-lg w-32 animate-pulse" />
                  </div>
                </td>
                <td className="px-6 py-3 bg-slate-50/30 rounded-r-2xl transition-colors">
                  <div className="flex flex-wrap gap-0.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="w-3 h-7 rounded-lg bg-slate-200 animate-pulse flex-shrink-0"
                      />
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
  );
  if (error) return (
    <div className="py-20 text-center text-red-500 font-bold text-[11px] uppercase">{error}</div>
  );
  if (!rows.length) return (
    <div className="py-20 text-center text-slate-500 font-bold text-sm">No data</div>
  );

  return (
    <div className="overflow-visible px-2 pb-2 relative">
      {months.length > 0 && !loading && (
        <div className="absolute top-0 right-16 bg-white">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-slate-600">
            {months.map(month => (
              <div key={month} className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: MONTH_COLORS[months.indexOf(month) % MONTH_COLORS.length] }}
                />
                {toMonthLabel(month)}
              </div>
            ))}
          </div>
        </div>
      )}

      <table className="w-full text-left border-separate border-spacing-y-0">
        <thead>
          <tr className="text-[11px] uppercase font-black text-slate-500">
            <th className="px-6 py-3 w-0 whitespace-nowrap">Employee</th>
            <th className="px-3 py-3 w-full">Duties</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr
              key={row.userId}
              className="group"
              onMouseLeave={handleMouseLeave}
            >
              <td className="px-6 py-3 whitespace-nowrap bg-slate-50/30 group-hover:bg-slate-50 rounded-l-2xl transition-colors align-middle">
                <div className="font-bold text-slate-800 text-sm truncate">{row.name}</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">{row.email}</div>
              </td>
              <td className="px-3 py-3 bg-slate-50/30 group-hover:bg-slate-50 rounded-r-2xl transition-colors align-middle"
                onMouseMove={(e) => handleMouseMove(e, row.userId)}
              >
                <div className="flex flex-wrap gap-0.5">
                  {months.map(month => {
                    const duty = row.duties.find(d => d.month === month);
                    const count = duty?.duty_count ?? 0;
                    return Array.from({ length: count }).map((_, i) => {
                      const dutyId = `${row.userId}-${month}-${i}`;
                      return (
                        <div
                          key={dutyId}
                          style={{ backgroundColor: MONTH_COLORS[months.indexOf(month) % MONTH_COLORS.length] }}
                          className="w-3 h-7 rounded-lg flex-shrink-0"
                        />
                      );
                    });
                  })}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ✅ Popover - pointer-events: none */}
      <div
        ref={popoverRef}
        style={{
          position: 'fixed',
          left: `${popoverPos.x}px`,
          top: `${popoverPos.y}px`,
          pointerEvents: 'none',
          opacity: visible && hoveredRowData ? 1 : 0,
          transition: 'left 60ms ease-out, top 60ms ease-out, opacity 120ms ease',
          willChange: 'left, top',
        }}
        className="z-[1000] bg-white border border-slate-100 shadow-2xl rounded-3xl p-4 w-64"
      >
      {hoveredRowData && (
        <>
          <div className="font-black text-slate-800 mb-3 pb-3 border-b border-slate-100 text-xs uppercase tracking-wider">
            {hoveredRowData.name}
          </div>
          <div className="space-y-2 mb-3">
            {hoveredRowData.duties.map(d => (
              <div key={d.month} className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: MONTH_COLORS[months.indexOf(d.month) % MONTH_COLORS.length] }}
                />
                <span className="text-[11px] font-bold text-slate-500 uppercase flex-1">
                  {toMonthLabel(d.month)}
                </span>
                <span className="text-slate-900 bg-slate-50 px-2.5 py-1 rounded-lg text-[11px] font-black">
                  {d.duty_count}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-black uppercase tracking-wider">Total</span>
            <span className="text-slate-900 bg-slate-50 px-2.5 py-1 rounded-lg text-[11px] font-black">
              {hoveredRowData.duties.reduce((sum, d) => sum + d.duty_count, 0)}
            </span>
          </div>
        </>
      )}
    </div>
  </div>
  );
}

const App = () => {
  const params = new URLSearchParams(window.location.search);
  const inviteToken = params.get("token");
  const [inviteUrl, setInviteUrl] = useState(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const { user, isAuthenticated, isLoading, login, logout, checkAuth, sessionExpired, clearSessionExpired } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  // currentMonth — стейт, задаёт какой месяц показывать в расписании
  const [currentMonth, setCurrentMonth] = useState(new Date().toISOString().slice(0, 7));
  const [vacationMonth, setVacationMonth] = useState(new Date().toISOString().slice(0, 7));
  const [staffTab, setStaffTab] = useState("staff"); // "staff" | "analytics"

  const [shiftSize, setShiftSize] = useState(2);
  const [users, setUsers] = useState([]);
  const [vacations, setVacations] = useState([]);
  const [selectedDutyDays, setSelectedDutyDays] = useState([]);
  const [timetable, setTimetable] = useState({});
  const [isDistributing, setIsDistributing] = useState(false);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [highlightedDates, setHighlightedDates] = useState(new Set());
  const [jiraSyncMessage, setJiraSyncMessage] = useState(null);
  const [isSyncingJira, setIsSyncingJira] = useState(false);

  const [activeEditPopover, setActiveEditPopover] = useState(null);
  const [activeAddUserPopover, setActiveAddUserPopover] = useState(null);
  const [analyticsRefresh, setAnalyticsRefresh] = useState(0);
  const [analyticsRows, setAnalyticsRows] = useState([]);
  const [analyticsMonths, setAnalyticsMonths] = useState([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState(null);

  const [selectedDuties, setSelectedDuties] = useState(new Set()); // Set<duty_id>
  const [deletedCount, setDeletedCount] = useState(null);

  const editRef = useRef(null);
  const inviteRef = useRef(null);
  const addUserRef = useRef(null);

  const currentMonthLabel = new Date(`${currentMonth}-01`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const getContentHeight = () => {
  // Примерно: 60px на заголовок + 60px на каждого пользователя
    return Math.max(400, 80 + users.length * 65);
  };

  // --- Helpers ---
  const getMonthRange = (monthStr) => {
    const [year, month] = monthStr.split("-").map(Number);
    const startDate = `${monthStr}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${monthStr}-${lastDay.toString().padStart(2, "0")}`;
    return { startDate, endDate };
  };

  const shiftMonth = (current, offset) => {
    const [year, month] = current.split("-").map(Number);
    const d = new Date(year, month - 1 + offset, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  // --- API ---
  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.get("/users/");
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Failed to load users");
    }
  }, []);

  const fetchVacations = useCallback(async () => {
    const { startDate, endDate } = getMonthRange(vacationMonth);
    try {
      const res = await api.get("/days-off/", {
        params: { start_date: startDate, end_date: endDate },
      });
      setVacations(res.data);
      } catch {
      setError("Failed to load vacations");
      }
    }, [vacationMonth]);

  // Добавить fetchStats как useCallback:
  const fetchAnalytics = useCallback(async (retryCount = 0) => {
    if (users.length === 0) return;
    try {
      const now = new Date();
      const startDate = `${now.getFullYear()}-01-01`;
      const endDate = `${now.getFullYear()}-12-31`;
      const res = await api.get("/users/stats/", {
        params: { start_date: startDate, end_date: endDate },
      });
      const raw = res.data;
      const monthSet = new Set();
      raw.forEach(row => row.duties.forEach(d => monthSet.add(d.month)));
      setAnalyticsMonths(Array.from(monthSet).sort((a, b) => a - b));
      setAnalyticsRows(raw.map(row => {
        const user = users.find(u => u.id === row.user);
        return {
          userId: row.user,
          name: user ? (user.full_name || user.name) : `#${row.user}`,
          email: user?.email ?? "",
          duties: row.duties,
        };
      }));
      setAnalyticsLoading(false);
    } catch {
    if (retryCount < 2) {
      setTimeout(() => fetchAnalytics(retryCount + 1), Math.pow(2, retryCount) * 1000);
    } else {
      setAnalyticsError("Error loading");
      setAnalyticsLoading(false);
    }
  }
}, [users]);

  // Counters for the Staff and Days Off tab, derived from the Analytics data
  // (/users/stats/ for the current year): duties in the displayed month and in
  // the whole year. A month from another year has no data, so it's hidden.
  const [countsYear, countsMonth] = vacationMonth.split("-").map(Number);
  const countsForUser = (userId) => {
    if (analyticsLoading || analyticsError) return null;
    const duties = analyticsRows.find((r) => r.userId === userId)?.duties ?? [];
    return {
      month:
        countsYear === new Date().getFullYear()
          ? duties.find((d) => d.month === countsMonth)?.duty_count ?? 0
          : null,
      year: duties.reduce((sum, d) => sum + d.duty_count, 0),
    };
  };

  const hasBanner = sessionExpired || error || warnings.length > 0 || jiraSyncMessage || deletedCount !== null;
  const clearError = useCallback(() => setError(null), []);
  const clearWarnings = useCallback(() => {
    setWarnings([]);
    setHighlightedDates(new Set()); // warning days are highlighted for as long as the banner shows
  }, []);
  const clearJiraSyncMessage = useCallback(() => setJiraSyncMessage(null), []);
  const clearDeletedCount = useCallback(() => setDeletedCount(null), []);
  useAutoDismiss(error, clearError);
  useAutoDismiss(sessionExpired, clearSessionExpired);
  useAutoDismiss(warnings.length > 0 ? warnings : null, clearWarnings);
  useAutoDismiss(jiraSyncMessage, clearJiraSyncMessage);
  useAutoDismiss(deletedCount !== null ? String(deletedCount) : null, clearDeletedCount); // "0" is still truthy

  const fetchTimetable = useCallback(async () => {
    const { startDate, endDate } = getMonthRange(currentMonth);
    try {
      const res = await api.get("/duties/list_assignments/", {
        params: { start_date: startDate, end_date: endDate },
      });
      const items = res.data?.data || res.data;
      if (Array.isArray(items)) {
        const mapped = items.reduce((acc, item) => {
          acc[item.date] = {
            dutyId: item.id,  // ← id дежурства (дня)
            users: item.users.map((u) => ({
              id: u.id,
              name: u.full_name || u.name,
              jiraKey: u.jira_issue_key, // null until the duty is synced to Jira
              jiraUrl: u.jira_issue_url,
            })),
            isSynced: item.is_synced,  // Jira matches this day; nothing to send
            };
          return acc;
        }, {});
        setTimetable(mapped);
      }
    } catch {
      setTimetable({});
    }
  }, [currentMonth]);

  useEffect(() => { fetchUsers(); }, []);
  useEffect(() => {
    if (users.length > 0 && shiftSize > users.length) setShiftSize(users.length);
  }, [users, shiftSize]);
  useEffect(() => { fetchVacations();}, [vacationMonth]);
  useEffect(() => { fetchAnalytics();
  }, [users, analyticsRefresh]);
  useEffect(() => { fetchTimetable();}, [currentMonth]);

  // Когда меняются selectedDutyDays — синхронизируем currentMonth
  // Only reacts to selection changes, so the month switcher can still be used
  // to look at other months while dates are selected.
  useEffect(() => {
    if (selectedDutyDays.length > 0) {
      const month = selectedDutyDays[0].slice(0, 7);
      setCurrentMonth((cur) => (cur === month ? cur : month));
    }
  }, [selectedDutyDays]);

  const handleAssignmentChange = async (date, oldId, newId) => {
    const { startDate, endDate } = getMonthRange(currentMonth);
    setActiveEditPopover(null);
    setActiveAddUserPopover(null);
    try {
      await api.post(
        "/duties/assign/",
        { user_id_prev: oldId, user_id_new: newId, date },
        { params: { start_date: startDate, end_date: endDate } }
      );
      await fetchTimetable();
      setAnalyticsRefresh((prev) => prev + 1);
    } catch (err) {
      if (err.response?.status === 400) {
        const data = err.response.data;
        setError(
          typeof data === "string"
            ? data
            : data.detail || data.error || data.message || "Failed to update assignment"
        );
      } else {
        setError("Failed to update assignment");
      }
    }
  };

  const handleDeleteVacation = async (id) => {
    try {
      await api.delete(`/days-off/${id}/`);
      await fetchVacations();
    } catch {
      setError("Failed to delete");
    }
  };

  const handleDutyClick = (dutyId) => {
    setSelectedDuties(prev => {
      const next = new Set(prev);
      next.has(dutyId) ? next.delete(dutyId) : next.add(dutyId);
      return next;
    });
  };

  const handleSelectAll = () => {
    const allIds = Object.values(timetable)
      .map(v => v.dutyId)
      .filter(Boolean);
    setSelectedDuties(new Set(allIds));
  };

  const handleDeselectAll = () => {
  setSelectedDuties(new Set());
  };

  const handleBulkDelete = async () => {
    try {
      const res = await api.post("/duties/bulk_delete/", {
        duty_ids: Array.from(selectedDuties),
      });
      setDeletedCount(res.data.deleted_duty_count);
      setSelectedDuties(new Set());
      await fetchTimetable();
      setAnalyticsRefresh((prev) => prev + 1);
    } catch {
      setError("Failed to delete duties");
    }
  };

  // Only days changed since the last sync go to Jira (all of them, or the
  // selected ones when there is a selection).
  const unsyncedDutyIds = Object.values(timetable)
    .filter((entry) => entry.dutyId && !entry.isSynced)
    .map((entry) => entry.dutyId)
    .filter((id) => selectedDuties.size === 0 || selectedDuties.has(id));

  const handleSyncJira = async () => {
    if (isSyncingJira || unsyncedDutyIds.length === 0) return;
    setIsSyncingJira(true);
    setError(null);
    setJiraSyncMessage(null);
    try {
      // Syncing many duties takes longer than the default 5s API timeout.
      const { data } = await api.post(
        "/jira/sync/",
        { duty_ids: unsyncedDutyIds },
        { timeout: JIRA_SYNC_TIMEOUT_MS },
      );
      if (data?.message) {
        setJiraSyncMessage(data.message);
      }
      const failed = data?.failed || [];
      if (failed.length > 0) {
        const details = failed
          .map((f) => `${f.date} ${f.user}: ${f.message}`)
          .join("; ");
        setError(`Failed to sync ${failed.length} with Jira: ${details}`);
      }
    } catch (err) {
      if (err.code === "ECONNABORTED") {
        setError("Jira sync is taking too long. Check Jira before retrying.");
      } else {
        setError(err.response?.data?.error || "Not synced");
      }
    } finally {
      setIsSyncingJira(false);
      // Refresh is_synced flags so the button reflects what is left to sync.
      await fetchTimetable();
    }
  };

  const handleInvite = async () => {
    if (inviteUrl) { setInviteUrl(null); return; }
    try {
      const res = await api.post("/auth/invite/");
      setInviteUrl(res.data.url);
    } catch {
      setError("Failed to generate invite link");
    }
  };

  const handleGenerate = async () => {
    setIsDistributing(true);
    setError(null);
    setWarnings([]);
    setHighlightedDates(new Set());
    setSelectedDutyDays([]);
    const generatedMonth = selectedDutyDays[0]?.slice(0, 7) ?? currentMonth;
    try {
      const res = await api.post("/duties/generate/", {
        month: currentMonth,
        people_per_day: Number.parseInt(shiftSize, 10),
        dates: selectedDutyDays,
      });
      // Show the generated month even if another one was being viewed;
      // switching month refetches the timetable on its own.
      if (generatedMonth !== currentMonth) setCurrentMonth(generatedMonth);
      else await fetchTimetable();
      setAnalyticsRefresh(prev => prev + 1);
      const errors = res.data?.errors || {};
      const warningMessages = [];
      const datesToHighlight = new Set();
      Object.entries(errors).forEach(([date, messages]) => {
        if (messages?.length) {
          messages.forEach((msg) => warningMessages.push(msg));
          datesToHighlight.add(date);
        }
      });
      if (warningMessages.length > 0) {
        setWarnings(warningMessages);
        setHighlightedDates(datesToHighlight);
      }
    } catch (err) {
      if (err.response?.status === 400) {
        const data = err.response.data;
        let msg = "Generation failed";
        if (typeof data === "string") msg = data;
        else if (data.detail) msg = data.detail;
        else if (data.error) msg = data.error;
        else if (data.message) msg = data.message;
        else {
          const first = Object.values(data).find((v) => v);
          if (first) msg = Array.isArray(first) ? first[0] : first;
        }
        setError(msg);
      } else {
        setError("Generation failed");
      }
    } finally {
      setIsDistributing(false);
    }
  };

  useEffect(() => {
        const clickOut = (e) => {
          if (editRef.current && !editRef.current.contains(e.target)) setActiveEditPopover(null);
          if (inviteRef.current && !inviteRef.current.contains(e.target)) {
              setInviteUrl(null);
            }
          if (addUserRef.current && !addUserRef.current.contains(e.target))
            setActiveAddUserPopover(null);
        };
        document.addEventListener("mousedown", clickOut);
        return () => document.removeEventListener("mousedown", clickOut);
      }, []);

  const displayDates = Array.from(
    new Set([...Object.keys(timetable), ...selectedDutyDays.filter((d) => d.startsWith(currentMonth))]),
  ).sort(
    (a, b) => new Date(a) - new Date(b)
  );


    // ── Auth states ──────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-slate-500 font-bold text-sm animate-pulse">Loading…</div>
      </div>
    );
  }

  if (inviteToken) {
    return <RegisterPage token={inviteToken} onSuccess={async () => {
      await checkAuth();
      window.location.href = "/";
    }} />;
}
  // ── Main UI ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Result banners: one sticky stack, so they stay at the top of the
            viewport while scrolling and never cover each other. The blurred
            backdrop keeps page content from showing through between them;
            -m-2/p-2 adds it without shifting the layout. */}
        {hasBanner && (
          <div className="sticky top-0 z-[300] space-y-2 -m-2 p-2 rounded-3xl bg-slate-50/70 backdrop-blur-md">
          {/* Error banner. An expired session wins over the generic error of the
              action that ran into it ("Failed to delete", ...). */}
          {(sessionExpired || error) && (
            <div className="bg-red-50 border-b-2 border-red-200 text-red-700 p-4 rounded-2xl shadow-lg flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <AlertCircle size={20} className="flex-shrink-0" />
                <span className="font-bold text-sm">
                  {sessionExpired ? "Your session has expired. Please sign in again." : error}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearSessionExpired();
                  setError(null);
                }}
                className="p-1.5 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Warnings banner */}
          {warnings.length > 0 && (
            <div>
              <div className="bg-yellow-50 border-2 border-yellow-200 text-yellow-800 p-4 rounded-2xl shadow-lg">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <Info size={20} className="flex-shrink-0" />
                      <span className="font-bold text-sm">Generation warnings:</span>
                    </div>
                    <div className="space-y-1 ml-8">
                      {warnings.map((w, idx) => (
                        <div key={idx} className="text-sm">
                          • {w}
                        </div>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => setWarnings([])}
                    className="p-1.5 hover:bg-yellow-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </div>  
          )}
          {jiraSyncMessage && (
            <div className="bg-green-50 border-2 border-green-200 text-green-800 p-4 rounded-2xl shadow-lg flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Check size={20} className="flex-shrink-0" />
                <span className="font-bold text-sm">{jiraSyncMessage}</span>
              </div>
              <button onClick={() => setJiraSyncMessage(null)} className="p-1.5 hover:bg-green-100 rounded-lg transition-colors cursor-pointer">
                <X size={16} />
              </button>
            </div>
          )}
        
          {deletedCount !== null && (
            <div className="bg-emerald-50 border-b-2 border-emerald-200 text-emerald-700 p-4 rounded-2xl shadow-lg flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Info size={20} className="flex-shrink-0" />
                <span className="font-bold text-sm">Deleted duty days: {deletedCount}</span>
              </div>
              <button onClick={() => setDeletedCount(null)} className="p-1.5 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer">
                <X size={16} />
              </button>
            </div>
          )}
          </div>
        )}
        
        {/* Header */}
        <header className="flex justify-between items-center bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h1 className="text-2xl font-black text-slate-800">
            Duty<span className="text-blue-600">Planner</span>
          </h1>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                {user && <span className="text-[11px] font-bold text-slate-500 hidden sm:block">{user.email}</span>}
                <div className="relative" ref={inviteRef}>
                  <button
                    onClick={handleInvite}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border ${
                      inviteUrl
                        ? "text-blue-600 bg-blue-50 border-blue-200"
                        : "text-slate-500 hover:text-blue-600 hover:bg-blue-50 border-slate-100"
                    }`}
                  >
                    <Link size={13} /> Invite
                  </button>
                  {inviteUrl && (
                    <div className="absolute right-0 top-full mt-2 z-[200] bg-white border border-slate-200 shadow-2xl rounded-2xl p-4 w-80" onMouseDown={(e) => e.stopPropagation()}>
                      <div className="text-[11px] font-black text-slate-500 uppercase mb-2">Invite Link (valid 1 hour)</div>
                      <div className="flex items-center gap-2">
                        <input
                          readOnly
                          value={inviteUrl}
                          className="flex-1 text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-600 font-mono truncate"
                        />
                        <button
                          onClick={() => { navigator.clipboard.writeText(inviteUrl); setInviteCopied(true); setTimeout(() => setInviteCopied(false), 2000); }}
                          className="flex items-center gap-1 px-2 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-black cursor-pointer hover:bg-black transition-all flex-shrink-0"
                        >
                          <Copy size={11} /> {inviteCopied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <button onClick={logout} className="flex items-center gap-1.5 px-3 py-2 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border border-slate-100">
                  <LogOut size={13} /> Sign Out
                </button>
              </>
            ) : (
              <button onClick={() => setShowLogin(true)} className="flex items-center gap-1.5 px-3 py-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border border-slate-100">
                <LogIn size={13} /> Sign In
              </button>
            )}
          </div>
        </header>

        {/* ① Staff block — full width */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-visible">
          <div className="p-5 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">

              {/* Left: title + tabs */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 font-bold text-slate-700">
                <Users size={18} className="text-blue-600" /> Staff and Days Off
              </div>
              {/* Tabs */}
              <div className="flex items-center bg-slate-50 rounded-xl border border-slate-100 p-0.5 gap-0.5">
                <button
                  onClick={() => setStaffTab("staff")}
                  className={[
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer",
                    staffTab === "staff"
                      ? "bg-white text-blue-600 shadow-sm"
                      : "text-slate-500 hover:text-slate-600",
                  ].join(" ")}
                >
                  <Users size={12} /> Days Off
                </button>
                <button
                  onClick={() => setStaffTab("analytics")}
                  className={[
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer",
                    staffTab === "analytics"
                      ? "bg-white text-blue-600 shadow-sm"
                      : "text-slate-500 hover:text-slate-600",
                  ].join(" ")}
                >
                  <Users size={12} /> Analytics
                </button>
              </div>
            </div>

            {/* Right: month navigator — always reserve space */}
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-100 w-fit" style={{ visibility: staffTab !== "staff" ? "hidden" : "visible" }}>
              <button
                onClick={() => setVacationMonth((m) => shiftMonth(m, -1))}
                className="p-1.5 hover:bg-white rounded-lg text-slate-500 hover:text-blue-600 transition-all cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="w-[140px] text-center text-[11px] font-black uppercase text-slate-600 tracking-tight">
                {new Date(`${vacationMonth}-01`).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </div>
              <button
                onClick={() => setVacationMonth((m) => shiftMonth(m, 1))}
                className="p-1.5 hover:bg-white rounded-lg text-slate-500 hover:text-blue-600 transition-all cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Tab content */}
          <div style={{ minHeight: `${getContentHeight()}px` }}>
            {staffTab === "analytics" ? (
              <DutyAnalyticsTab rows={analyticsRows} months={analyticsMonths} loading={analyticsLoading} error={analyticsError} users={users}/>
            ) : (
            <div className="overflow-visible px-2 pb-2">
            <table className="w-full text-left border-separate border-spacing-y-0">
              <thead>
                <tr className="text-[11px] uppercase font-black text-slate-500">
                  <th className="px-6 py-3 w-0 whitespace-nowrap">Employee</th>
                  <th className="px-3 py-3 w-full">Days Off for Period</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="group">
                    <td className="px-6 py-3 whitespace-nowrap whitespace-nowrap bg-slate-50/30 group-hover:bg-slate-50 rounded-l-2xl transition-colors">
                      {/* Badges sit on the name line, pinned to the right edge */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-bold text-slate-800 text-sm truncate">
                          {u.full_name || u.name}
                        </div>
                        <DutyCountBadges
                          counts={countsForUser(u.id)}
                          month={vacationMonth}
                          analyticsMonths={analyticsMonths}
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{u.email}</div>
                    </td>
                    {/* Top-aligned: the first row of chips sits on the name line,
                        level with the counter badges (both rows are h-6 tall) */}
                    <td className="px-3 py-3 align-top bg-slate-50/30 group-hover:bg-slate-50 rounded-r-2xl transition-colors overflow-visible">
                      <div className="flex flex-wrap gap-1.5 items-center min-h-6">
                        {vacations
                          .filter((v) => v.user === u.id)
                          .map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-600 shadow-sm"
                            >
                              {new Date(v.date).getDate()}{" "}
                              {new Date(v.date).toLocaleDateString("en-US", { month: "short" })}
                              {isAuthenticated && (
                                <button
                                  onClick={() => handleDeleteVacation(v.id)}
                                  className="text-slate-500 hover:text-red-500 cursor-pointer"
                                >
                                  <X size={10} />
                                </button>
                              )}
                            </div>
                          ))}
                        {isAuthenticated && (  
                          <DaysOffPicker
                            userId={u.id}
                            onSuccess={fetchVacations}
                            api={api}
                            onError={setError}
                            existingDates={vacations
                              .filter((v) => v.user === u.id)
                              .map((v) => v.date)}
                            vacationMonth={vacationMonth}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            )}
          </div>  
        </div>
        {/* ② Schedule — full width */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 overflow-visible">
          {/* Block title + month switcher (for everyone, like the Staff card) */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2 font-bold text-slate-700">
              <ClipboardList size={18} className="text-blue-600" />
              <span>
                Schedule
                <span className="text-blue-600 ml-1">for {currentMonthLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-100 w-fit">
                <button
                  aria-label="Previous month"
                  onClick={() => setCurrentMonth(m => {
                    const [year, month] = m.split("-").map(Number);
                    const d = new Date(year, month - 2, 1);
                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                  })}
                  className="p-1.5 hover:bg-white rounded-lg text-slate-500 hover:text-blue-600 transition-all cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <div className="w-[140px] text-center text-[11px] font-black uppercase text-slate-600 tracking-tight">
                  {currentMonthLabel}
                </div>
                <button
                  aria-label="Next month"
                  onClick={() => setCurrentMonth(m => {
                    const [year, month] = m.split("-").map(Number);
                    const d = new Date(year, month, 1);
                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                  })}
                  className="p-1.5 hover:bg-white rounded-lg text-slate-500 hover:text-blue-600 transition-all cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
          </div>


          {/* Controls row - only for authenticated users*/}
          {isAuthenticated && (
            <div className="mt-10 mb-0">
              <h2 className="text-sm font-bold text-slate-700 uppercase text-xs tracking-widest border-b border-slate-50 pb-4 mb-4">
                Generation Parameters
              </h2>
              <div className="flex flex-wrap items-end justify-start gap-6 mb-0.5 pb-5 border-b border-slate-50">
                <div className="flex flex-col items-center gap-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase">Period</label>
                  <ScheduleDatePicker
                    selectedDates={selectedDutyDays}
                    onChange={setSelectedDutyDays}
                    currentMonth={currentMonth}
                    api={api}
                  />
                </div>

              {/* People per shift */}
              <div className="flex flex-col items-center gap-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase">People / Shift</label>
                  <div className="flex items-center bg-slate-50 border border-slate-100 rounded-2xl px-1 h-[38px]">
                    <button onClick={() => setShiftSize(Math.max(1, shiftSize - 1))} className="p-2 text-slate-500 hover:text-blue-600 font-black cursor-pointer">−</button>
                    <input type="number" value={shiftSize} readOnly className="w-10 bg-transparent border-0 text-center text-xs font-black text-slate-700 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                    <button onClick={() => setShiftSize(Math.min(users.length || 99, shiftSize + 1))} className="p-2 text-slate-500 hover:text-blue-600 font-black cursor-pointer">+</button>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase opacity-0 select-none">_</label>
                  <button
                    onClick={handleGenerate}
                    disabled={isDistributing || selectedDutyDays.length === 0}
                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-black transition-all disabled:opacity-30 shadow-xl shadow-slate-200 cursor-pointer h-[38px]"
                  >
                    {isDistributing ? "Generating…" : (<><Play size={13} /> Generate Schedule</>)}
                  </button>
                </div>
                              {/* Jira Sync button */}
              <div className="flex flex-col items-center gap-1">
                <label className="text-[11px] font-black text-slate-500 uppercase opacity-0 select-none">_</label>
                <button
                  onClick={handleSyncJira}
                  disabled={unsyncedDutyIds.length === 0 || isSyncingJira}
                  title={unsyncedDutyIds.length === 0 ? "Nothing to sync: Jira is up to date" : undefined}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-blue-700 transition-all disabled:opacity-30 shadow-xl shadow-blue-100 cursor-pointer h-[38px]"
                >
                  {isSyncingJira ? "Syncing…" : "Sync Jira"}
                </button>
              </div>
              </div>
            </div>
          )}

          {/* Schedule grid */}
          {displayDates.length === 0 ? (
            <div className="py-16 text-center text-slate-500 font-bold text-sm">
              {`No duties in ${currentMonthLabel}`}
            </div>
          ) : (
            <div className="relative">
              {/* Кнопки появляются при наличии выделения */}
              {isAuthenticated && (
                <div className={`flex items-center justify-end gap-2 my-4 h-[32px] transition-opacity duration-150 ${selectedDuties.size > 0 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                  <span className="text-[11px] font-black text-slate-500 uppercase">
                    {selectedDuties.size} selected
                  </span>
                  <button
                    onClick={selectedDuties.size === Object.values(timetable).filter(v => v.dutyId).length ? handleDeselectAll : handleSelectAll}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all cursor-pointer"
                  >
                    {selectedDuties.size === Object.values(timetable).filter(v => v.dutyId).length ? "Deselect All" : "Select All"}
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-black text-[11px] uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {displayDates.map((date) => {
                  const assigned = timetable[date]?.users || [];
                  const dutyId = timetable[date]?.dutyId;
                  const isHighlighted = highlightedDates.has(date);
                  const isSelected = dutyId && selectedDuties.has(dutyId);
                  return (
                      <div
                      key={date}
                      onClick={() => isAuthenticated && dutyId && handleDutyClick(dutyId)}
                      className={`group p-4 bg-white rounded-2xl shadow-sm transition-all relative overflow-visible ${isAuthenticated ? "cursor-pointer" : "cursor-default"} ${
                        isHighlighted
                          ? "border-red-500 ring-2 ring-red-200 animate-pulse"
                          : isSelected
                          ? "border-blue-400 ring-2 ring-blue-100 bg-blue-50/40"
                          : "border-transparent hover:border-slate-200 hover:shadow-md"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-4">
                       {/* Чекбокс слева — занимает место дня недели */}
                        <div className="flex items-center gap-2">
                          {isAuthenticated && (
                            <div
                              className={`w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center transition-all
                                ${isSelected
                                  ? "bg-blue-500 border-blue-500"
                                  : "bg-white border-slate-200 opacity-0 group-hover:opacity-100"
                                }`}
                              onClick={(e) => { e.stopPropagation(); dutyId && handleDutyClick(dutyId); }}
                            >
                              {isSelected && (
                                <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                                  <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              )}
                            </div>
                          )}
                          <span className="text-[11px] font-black text-blue-600 uppercase">
                            {new Date(date).toLocaleDateString("en-US", { weekday: "short" })}
                          </span>
                        </div>
                        {/* Правая часть — дата и кнопки без изменений */}
                        <div className="flex items-center gap-2">
                          {isHighlighted && <AlertCircle size={14} className="text-red-500" />}
                          {/* Not in Jira yet, or a person changed since the last sync */}
                          {isAuthenticated && timetable[date]?.users?.length > 0 && !timetable[date]?.isSynced && (
                            <span
                              title="Not synced with Jira"
                              aria-label="Not synced with Jira"
                              className="w-2 h-2 rounded-full bg-amber-600 flex-shrink-0"
                            />
                          )}
                          <span className="text-xs font-black text-slate-700">
                            {new Date(date).getDate()}{" "}
                            {new Date(date).toLocaleDateString("en-US", { month: "short" })}
                          </span>
                          {isAuthenticated && (
                            <div
                              className="relative"
                              ref={activeAddUserPopover === date ? addUserRef : null}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setActiveAddUserPopover(activeAddUserPopover === date ? null : date)
                                }
                                className={`p-1.5 rounded-lg cursor-pointer ${activeAddUserPopover === date ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}
                              >
                                <UserPlus size={14} />
                              </button>
                              {activeAddUserPopover === date && (
                                <div className="absolute top-full right-0 mt-2 w-56 bg-white border border-slate-200 shadow-2xl rounded-2xl z-[100] py-2">
                                  {users
                                    .filter((usr) => !assigned.some((au) => au.id === usr.id))
                                    .map((usr) => (
                                      <button
                                        key={usr.id}
                                        onClick={() => handleAssignmentChange(date, null, usr.id)}
                                        className="w-full text-left px-4 py-2 text-[11px] hover:bg-blue-50 font-bold text-slate-700 transition-colors cursor-pointer"
                                      >
                                        {usr.full_name || usr.name}
                                      </button>
                                    ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                        {assigned.map((u) => (
                          <div
                            key={u.id}
                            className="group relative flex items-center justify-between bg-slate-50 p-2.5 rounded-xl text-[11px] font-bold text-slate-600"
                          >
                            <span className="min-w-0 pr-2 flex flex-col">
                              <span className="truncate">{u.name}</span>
                              {u.jiraKey &&
                                (u.jiraUrl ? (
                                  <a
                                    href={u.jiraUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()} // don't select the card
                                    title="Open in Jira"
                                    className="w-fit text-[11px] font-bold text-blue-600 hover:underline"
                                  >
                                    {u.jiraKey}
                                  </a>
                                ) : (
                                  <span className="text-[11px] font-bold text-slate-500">{u.jiraKey}</span>
                                ))}
                            </span>
                            {isAuthenticated && (
                              <div className="flex gap-1">
                                <button
                                  onClick={() =>
                                    setActiveEditPopover(
                                      activeEditPopover === `${date}-${u.id}` ? null : `${date}-${u.id}`
                                    )
                                  }
                                  className="p-1 hover:bg-blue-100 rounded-md text-blue-400 cursor-pointer"
                                >
                                  <RotateCcw size={12} />
                                </button>
                                <button
                                  onClick={() => handleAssignmentChange(date, u.id, null)}
                                  className="p-1 hover:bg-red-100 rounded-md text-red-400 cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            )}
                            {isAuthenticated && activeEditPopover === `${date}-${u.id}` && (
                              <div
                                ref={editRef}
                                className="absolute bottom-full left-0 w-full mb-1 bg-white border border-slate-200 shadow-2xl rounded-xl z-[100] py-1 max-h-48 overflow-y-auto"
                              >
                                {users
                                  .filter((usr) => !assigned.some((au) => au.id === usr.id))
                                  .map((usr) => (
                                    <button
                                      key={usr.id}
                                      onClick={() => handleAssignmentChange(date, u.id, usr.id)}
                                      className="w-full text-left px-3 py-2 text-[11px] hover:bg-blue-100 font-bold cursor-pointer"
                                    >
                                      {usr.full_name || usr.name}
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                        ))}
                        {assigned.length === 0 && (
                          <div className="py-2 text-center text-[11px] text-slate-500 font-bold italic">
                            No assignment
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      {showLogin && !isAuthenticated && (
        <div className="fixed inset-0 bg-black/40 z-[500] flex items-center justify-center p-4" onClick={() => setShowLogin(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <LoginPage
              modal
              onLogin={async (email, password) => {
                await login(email, password);
                setError(null); // drop errors left over from the expired session
                setShowLogin(false);
              }}
              onGoogleLogin={async () => {
                await checkAuth();
                setError(null);
                setShowLogin(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default App;