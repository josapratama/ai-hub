import { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Bot,
  Cpu,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ScrollText,
  Sparkles,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  clearAdminToken,
  getAdminToken,
  getStoredUser,
  setAdminToken,
  setStoredUser,
  type GatewayStatsResponse,
  type SsoUser,
} from "@/lib/api";
import { I18nProvider, useI18n, type LangCode } from "@/lib/i18n";
import { OverviewTab } from "@/components/OverviewTab";
import { KeysTab } from "@/components/KeysTab";
import { ProvidersTab } from "@/components/ProvidersTab";
import { PlaygroundTab } from "@/components/PlaygroundTab";
import { AgentsTab } from "@/components/AgentsTab";
import { LogsTab } from "@/components/LogsTab";
import { DocsSettingsTab } from "@/components/DocsSettingsTab";

type TabId = "overview" | "keys" | "providers" | "playground" | "agents" | "logs" | "docs";

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: any }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "keys", label: "API Keys", icon: KeyRound },
  { id: "providers", label: "Providers", icon: Cpu },
  { id: "playground", label: "Playground", icon: Sparkles },
  { id: "agents", label: "Omni-Agents", icon: Bot },
  { id: "logs", label: "Live Logs", icon: ScrollText },
  { id: "docs", label: "Docs & Settings", icon: BookOpen },
];

function DashboardShell() {
  const { lang, setLang } = useI18n();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authed, setAuthed] = useState<boolean>(Boolean(getAdminToken()));
  const [ssoUser, setSsoUser] = useState<SsoUser | null>(() => getStoredUser());
  const [tokenInput, setTokenInput] = useState("");
  const [showTokenLogin, setShowTokenLogin] = useState(false);
  const [authError, setAuthError] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [statsData, setStatsData] = useState<GatewayStatsResponse | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const notify = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStats = async () => {
    if (!getAdminToken()) {
      setAuthed(false);
      return;
    }
    try {
      const data = await api.stats();
      setStatsData(data);
      setAuthed(true);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
      }
    }
  };

  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    if (url.pathname === "/auth/callback" && code) {
      setCheckingAuth(true);
      const redirectUri = `${window.location.origin}/auth/callback`;
      api
        .authhubCallback(code, redirectUri)
        .then((res) => {
          setAdminToken(res.token);
          setStoredUser(res.user);
          setSsoUser(res.user);
          window.history.replaceState({}, "", "/");
          return api.stats();
        })
        .then((data) => {
          setStatsData(data);
          setAuthed(true);
          notify("Berhasil masuk via AuthHub SSO", "success");
        })
        .catch((err: any) => {
          clearAdminToken();
          setAuthed(false);
          setAuthError(err.message || "Autentikasi AuthHub SSO gagal");
          window.history.replaceState({}, "", "/");
        })
        .finally(() => setCheckingAuth(false));
      return;
    }
    loadStats();
  }, []);

  const handleAuthHubLogin = async () => {
    setCheckingAuth(true);
    setAuthError("");
    try {
      const cfg = await api.authhubConfig();
      const redirectUri = `${window.location.origin}/auth/callback`;
      const authorizeUrl = `${cfg.authhubUrl}/oauth/authorize?client_id=${encodeURIComponent(
        cfg.clientId
      )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&state=aihub_sso`;
      window.location.href = authorizeUrl;
    } catch (err: any) {
      setAuthError(err.message || "Gagal menghubungi konfigurasi AuthHub");
      setCheckingAuth(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setCheckingAuth(true);
    setAuthError("");
    setAdminToken(tokenInput.trim());
    try {
      const data = await api.stats();
      setStatsData(data);
      setAuthed(true);
      setTokenInput("");
      notify("Berhasil masuk ke AI Hub", "success");
    } catch (err: any) {
      clearAdminToken();
      setAuthed(false);
      setAuthError(err.message || "Admin token tidak valid");
    } finally {
      setCheckingAuth(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setSsoUser(null);
    setAuthed(false);
    setStatsData(null);
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-zinc-950 to-zinc-950">
        <div className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">AI Hub Gateway</h1>
              <p className="text-xs text-zinc-400">Unified Multi-Provider LLM Router & Agents</p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleAuthHubLogin}
              disabled={checkingAuth}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50"
            >
              {checkingAuth ? "Memverifikasi SSO..." : "Masuk dengan AuthHub SSO"}
            </button>

            <button
              type="button"
              onClick={() => setShowTokenLogin((v) => !v)}
              className="w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-1 transition-colors"
            >
              {showTokenLogin ? "Sembunyikan login token manual" : "Atau gunakan Master Admin Token"}
            </button>
          </div>

          {showTokenLogin && (
            <form onSubmit={handleLogin} className="space-y-3 pt-2 border-t border-zinc-800">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Master Admin Token
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="aih_admin_..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={checkingAuth}
                className="w-full py-2.5 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 transition-all disabled:opacity-50"
              >
                {checkingAuth ? "Memverifikasi..." : "Masuk dengan Token"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-zinc-800/80 bg-zinc-950/90 shrink-0">
        <SidebarContent
          activeTab={activeTab}
          onSelect={(t) => setActiveTab(t)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-zinc-950 border-r border-zinc-800 flex flex-col z-10">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent
              activeTab={activeTab}
              onSelect={(t) => {
                setActiveTab(t);
                setMobileMenuOpen(false);
              }}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white truncate">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {ssoUser?.name && (
              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-900 text-zinc-300 border border-zinc-800">
                {ssoUser.name}
              </span>
            )}
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Activity className="w-3 h-3 animate-pulse" />
              Gateway Online
            </span>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-200 focus:outline-none"
            >
              <option value="id">🇮🇩 ID</option>
              <option value="en">🇺🇸 EN</option>
              <option value="ja">🇯🇵 JA</option>
            </select>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === "overview" && (
            <OverviewTab statsData={statsData} onRefresh={loadStats} onNotify={notify} />
          )}
          {activeTab === "keys" && <KeysTab onNotify={notify} />}
          {activeTab === "providers" && <ProvidersTab onNotify={notify} />}
          {activeTab === "playground" && <PlaygroundTab onNotify={notify} />}
          {activeTab === "agents" && <AgentsTab onNotify={notify} />}
          {activeTab === "logs" && <LogsTab onNotify={notify} />}
          {activeTab === "docs" && (
            <DocsSettingsTab statsData={statsData} onRefresh={loadStats} onNotify={notify} />
          )}
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-md transition-all ${
            toast.type === "error"
              ? "bg-rose-950/90 border-rose-500/40 text-rose-200"
              : "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function SidebarContent({
  activeTab,
  onSelect,
  onLogout,
}: {
  activeTab: TabId;
  onSelect: (t: TabId) => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center gap-3 px-2 py-3 mb-4">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white tracking-tight truncate">AI Hub</div>
          <div className="text-[11px] text-zinc-500 truncate">Unified AI Gateway</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                active
                  ? "bg-indigo-600/15 text-indigo-300 border border-indigo-500/25 shadow-xs"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-indigo-400" : "text-zinc-500"}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <button
        onClick={onLogout}
        className="mt-4 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
      >
        <LogOut className="w-4 h-4" />
        Keluar
      </button>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <DashboardShell />
    </I18nProvider>
  );
}
