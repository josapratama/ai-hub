import { useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  Database,
  DollarSign,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from "lucide-react";
import { api, type GatewayStatsResponse } from "@/lib/api";

interface OverviewTabProps {
  statsData: GatewayStatsResponse | null;
  onRefresh: () => void;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function OverviewTab({ statsData, onRefresh, onNotify }: OverviewTabProps) {
  const [cacheStats, setCacheStats] = useState<any>(null);
  const [aliases, setAliases] = useState<{ builtinAliases: Record<string, string>; customAliases: Record<string, string> }>({
    builtinAliases: {},
    customAliases: {},
  });
  const [newAlias, setNewAlias] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [clearingCache, setClearingCache] = useState(false);

  const loadExtras = async () => {
    try {
      const [c, a] = await Promise.all([api.cacheStats(), api.getAliases()]);
      setCacheStats(c);
      setAliases(a);
    } catch {
      // ignore if unauthorized
    }
  };

  useEffect(() => {
    loadExtras();
  }, [statsData]);

  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      await api.clearCache();
      onNotify("Semantic cache berhasil dibersihkan", "success");
      loadExtras();
    } catch (e: any) {
      onNotify(e.message || "Gagal membersihkan cache", "error");
    } finally {
      setClearingCache(false);
    }
  };

  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlias.trim() || !newTarget.trim()) return;
    try {
      await api.saveAlias(newAlias.trim(), newTarget.trim());
      setNewAlias("");
      setNewTarget("");
      onNotify("Model alias berhasil disimpan", "success");
      loadExtras();
    } catch (err: any) {
      onNotify(err.message || "Gagal menyimpan alias", "error");
    }
  };

  const handleDeleteAlias = async (alias: string) => {
    try {
      await api.deleteAlias(alias);
      onNotify(`Alias '${alias}' dihapus`, "success");
      loadExtras();
    } catch (err: any) {
      onNotify(err.message || "Gagal menghapus alias", "error");
    }
  };

  const s = statsData?.stats;
  const distEntries = Object.entries(s?.providerDistribution || {}).filter(([, count]) => count > 0);
  const maxDist = Math.max(1, ...distEntries.map(([, c]) => c));

  return (
    <div className="space-y-6">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          icon={<Activity className="w-5 h-5 text-indigo-400" />}
          label="Total Requests"
          value={(s?.totalRequests ?? 0).toLocaleString()}
          sub={`Avg latency: ${s?.avgLatencyMs ?? 0} ms`}
          accent="indigo"
        />
        <KpiCard
          icon={<Zap className="w-5 h-5 text-emerald-400" />}
          label="Total Tokens"
          value={(s?.totalTokens ?? 0).toLocaleString()}
          sub={`Default: ${statsData?.settings?.defaultModel || "auto"}`}
          accent="emerald"
        />
        <KpiCard
          icon={<DollarSign className="w-5 h-5 text-amber-400" />}
          label="Estimated Cost"
          value={`$${(s?.totalCostUsd ?? 0).toFixed(4)}`}
          sub={`Fallback: ${statsData?.settings?.fallbackModel || "-"}`}
          accent="amber"
        />
        <KpiCard
          icon={<KeyRound className="w-5 h-5 text-sky-400" />}
          label="Active API Keys"
          value={String(s?.activeKeys ?? 0)}
          sub={cacheStats ? `Cache entries: ${cacheStats.size ?? 0}` : "Gateway active"}
          accent="sky"
        />
      </div>

      {/* Middle Section: Provider Distribution + Cache */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 backdrop-blur p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Distribusi Request per Provider</h3>
              <p className="text-xs text-zinc-400">Berdasarkan 100 transaksi terakhir</p>
            </div>
            <button
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {distEntries.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              Belum ada log transaksi yang tercatat.
            </div>
          ) : (
            <div className="space-y-3">
              {distEntries.map(([provider, count]) => (
                <div key={provider} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-zinc-200">{provider}</span>
                    <span className="font-mono text-zinc-400">{count} req</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-500"
                      style={{ width: `${Math.round((count / maxDist) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 backdrop-blur p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Database className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Response Cache</h3>
            </div>
            <p className="text-xs text-zinc-400 mb-4">
              Menghemat token & latensi untuk prompt identik yang berulang.
            </p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[11px] text-zinc-500">Cache Hits</div>
                <div className="text-lg font-bold text-emerald-400 font-mono">{cacheStats?.hits ?? 0}</div>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[11px] text-zinc-500">Cache Misses</div>
                <div className="text-lg font-bold text-zinc-200 font-mono">{cacheStats?.misses ?? 0}</div>
              </div>
            </div>
          </div>
          <button
            onClick={handleClearCache}
            disabled={clearingCache}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {clearingCache ? "Membersihkan..." : "Clear Response Cache"}
          </button>
        </div>
      </div>

      {/* Model Aliases */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 backdrop-blur p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">Model Aliases & Smart Routing</h3>
              <p className="text-xs text-zinc-400">Petakan nama model virtual (misal `fast`, `smart`) ke model provider asli</p>
            </div>
          </div>
          <form onSubmit={handleAddAlias} className="flex flex-wrap items-center gap-2">
            <input
              value={newAlias}
              onChange={(e) => setNewAlias(e.target.value)}
              placeholder="Alias (cth: coding-fast)"
              className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
            <input
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Target (cth: gemini-2.5-flash)"
              className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {Object.entries(aliases.builtinAliases || {}).map(([alias, target]) => (
            <div
              key={alias}
              className="flex items-center justify-between rounded-xl bg-zinc-950/70 border border-zinc-800/80 px-3 py-2 text-xs"
            >
              <div className="truncate">
                <span className="font-mono font-semibold text-indigo-300">{alias}</span>
                <span className="text-zinc-500 mx-1.5">→</span>
                <span className="font-mono text-zinc-300">{target}</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 shrink-0">built-in</span>
            </div>
          ))}
          {Object.entries(aliases.customAliases || {}).map(([alias, target]) => (
            <div
              key={alias}
              className="flex items-center justify-between rounded-xl bg-indigo-950/30 border border-indigo-500/30 px-3 py-2 text-xs"
            >
              <div className="truncate">
                <span className="font-mono font-semibold text-indigo-200">{alias}</span>
                <span className="text-zinc-500 mx-1.5">→</span>
                <span className="font-mono text-zinc-200">{target}</span>
              </div>
              <button
                onClick={() => handleDeleteAlias(alias)}
                className="text-zinc-400 hover:text-rose-400 transition-colors shrink-0 ml-2"
                title="Hapus alias"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accent: "indigo" | "emerald" | "amber" | "sky";
}) {
  const ring = {
    indigo: "from-indigo-500/15 to-transparent border-indigo-500/20",
    emerald: "from-emerald-500/15 to-transparent border-emerald-500/20",
    amber: "from-amber-500/15 to-transparent border-amber-500/20",
    sky: "from-sky-500/15 to-transparent border-sky-500/20",
  }[accent];

  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${ring} bg-zinc-900/70 p-4 sm:p-5`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-zinc-400">{label}</span>
        <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800">{icon}</div>
      </div>
      <div className="text-2xl font-bold tracking-tight text-white font-mono">{value}</div>
      <div className="text-xs text-zinc-400 mt-1 truncate">{sub}</div>
    </div>
  );
}
