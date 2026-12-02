import { useEffect, useState } from "react";
import { Download, Radio, RefreshCw, Search, Trash2 } from "lucide-react";
import { api, getAdminToken, type LogEntry } from "@/lib/api";

interface LogsTabProps {
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function LogsTab({ onNotify }: LogsTabProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "error">("all");
  const [liveMode, setLiveMode] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await api.listLogs(150);
      setLogs(data);
    } catch (e: any) {
      onNotify(e.message || "Gagal memuat logs", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  useEffect(() => {
    if (!liveMode) return;
    const token = encodeURIComponent(getAdminToken());
    const es = new EventSource(`/api/logs/stream?token=${token}`);
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed && parsed.id) {
          setLogs((prev) => [parsed, ...prev.filter((x) => x.id !== parsed.id)].slice(0, 200));
        }
      } catch {
        // ignore heartbeat
      }
    };
    return () => es.close();
  }, [liveMode]);

  const handleClear = async () => {
    if (!confirm("Hapus semua log transaksi?")) return;
    try {
      await api.clearLogs();
      setLogs([]);
      onNotify("Semua log dibersihkan", "success");
    } catch (e: any) {
      onNotify(e.message || "Gagal menghapus log", "error");
    }
  };

  const handleExportCsv = () => {
    const token = encodeURIComponent(getAdminToken());
    window.open(`/api/logs/export?token=${token}`, "_blank");
  };

  const filtered = logs.filter((l) => {
    if (statusFilter === "success" && l.status !== "success") return false;
    if (statusFilter === "error" && l.status === "success") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (l.project || "").toLowerCase().includes(q) ||
        (l.modelUsed || "").toLowerCase().includes(q) ||
        (l.providerUsed || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari project, model, provider..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="success">Success</option>
            <option value="error">Error</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setLiveMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
              liveMode
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${liveMode ? "animate-pulse" : ""}`} />
            {liveMode ? "Live SSE: ON" : "Live SSE"}
          </button>
          <button
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Desktop table + Mobile cards */}
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-zinc-400">Memuat logs...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">Tidak ada log yang cocok.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="py-3 px-4 font-medium">Waktu</th>
                  <th className="py-3 px-4 font-medium">Project</th>
                  <th className="py-3 px-4 font-medium">Provider / Model</th>
                  <th className="py-3 px-4 font-medium text-right">Tokens</th>
                  <th className="py-3 px-4 font-medium text-right">Latency</th>
                  <th className="py-3 px-4 font-medium text-right">Cost</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                      {new Date(l.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 font-mono text-[11px]">
                        {l.project}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-200">
                      <span className="text-zinc-400">{l.providerUsed}/</span>
                      {l.modelUsed}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-zinc-300">
                      {(l.totalTokens ?? 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-zinc-300">
                      {l.durationMs ?? 0} ms
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-300">
                      ${(l.costUsd ?? 0).toFixed(5)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          l.status === "success"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-rose-500/10 text-rose-400"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
