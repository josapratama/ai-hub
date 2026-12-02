import { useEffect, useState } from "react";
import { CheckCircle2, Cpu, Gauge, RefreshCw, Settings2, X, Zap } from "lucide-react";
import { api, type ProviderConfig } from "@/lib/api";

interface ProvidersTabProps {
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function ProvidersTab({ onNotify }: ProvidersTabProps) {
  const [providers, setProviders] = useState<Record<string, ProviderConfig>>({});
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; msg: string; ms?: number }>>({});
  const [benchmarking, setBenchmarking] = useState(false);
  const [editing, setEditing] = useState<{ id: string; cfg: ProviderConfig } | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editBaseUrl, setEditBaseUrl] = useState("");
  const [editEnabled, setEditEnabled] = useState(true);

  const loadProviders = async () => {
    setLoading(true);
    try {
      const data = await api.listProviders();
      setProviders(data);
    } catch (e: any) {
      onNotify(e.message || "Gagal memuat providers", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProviders();
  }, []);

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const res = await api.testProvider(id);
      setTestResults((prev) => ({
        ...prev,
        [id]: {
          ok: Boolean(res.success),
          msg: res.message || (res.success ? "Terhubung" : "Gagal"),
          ms: res.latencyMs,
        },
      }));
      onNotify(res.success ? `Provider ${id} OK (${res.latencyMs ?? 0}ms)` : `Provider ${id} gagal`, res.success ? "success" : "error");
    } catch (e: any) {
      setTestResults((prev) => ({ ...prev, [id]: { ok: false, msg: e.message } }));
      onNotify(e.message || `Test ${id} gagal`, "error");
    } finally {
      setTestingId(null);
    }
  };

  const handleBenchmark = async () => {
    setBenchmarking(true);
    try {
      const res = await api.benchmarkProviders();
      const map: Record<string, { ok: boolean; msg: string; ms?: number }> = {};
      for (const b of res.benchmark || []) {
        map[b.provider] = {
          ok: b.status === "ok",
          msg: b.status === "ok" ? `OK (${b.latencyMs}ms)` : b.error || b.status,
          ms: b.latencyMs,
        };
      }
      setTestResults(map);
      onNotify("Benchmark semua provider selesai", "success");
    } catch (e: any) {
      onNotify(e.message || "Benchmark gagal", "error");
    } finally {
      setBenchmarking(false);
    }
  };

  const handleSyncOllama = async () => {
    try {
      const res = await api.syncOllama();
      onNotify(`Ollama synced (${res.count ?? 0} models)`, "success");
      loadProviders();
    } catch (e: any) {
      onNotify(e.message || "Gagal sync Ollama", "error");
    }
  };

  const openEdit = (id: string, cfg: ProviderConfig) => {
    setEditing({ id, cfg });
    setEditKey("");
    setEditBaseUrl(cfg.baseUrl || "");
    setEditEnabled(cfg.isEnabled);
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await api.updateProvider(editing.id, {
        isEnabled: editEnabled,
        ...(editKey.trim() ? { apiKey: editKey.trim() } : {}),
        ...(editBaseUrl.trim() ? { baseUrl: editBaseUrl.trim() } : {}),
      });
      onNotify(`Provider ${editing.cfg.name} diperbarui`, "success");
      setEditing(null);
      loadProviders();
    } catch (e: any) {
      onNotify(e.message || "Gagal memperbarui provider", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">AI Providers & Routing</h2>
          <p className="text-xs text-zinc-400">Kelola API key provider upstream, uji konektivitas, dan benchmark latensi</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncOllama}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Ollama
          </button>
          <button
            onClick={handleBenchmark}
            disabled={benchmarking}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50"
          >
            <Gauge className="w-3.5 h-3.5" />
            {benchmarking ? "Benchmarking..." : "Benchmark All"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
          Memuat providers...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.entries(providers).map(([id, cfg]) => {
            const tr = testResults[id];
            return (
              <div
                key={id}
                className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 flex flex-col justify-between gap-4 hover:border-zinc-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                        <Cpu className="w-4 h-4 text-indigo-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{cfg.name}</h3>
                        <p className="text-[11px] font-mono text-zinc-400">{id}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        cfg.isEnabled
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                          : "bg-zinc-800 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {cfg.isEnabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>

                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>
                      API Key:{" "}
                      <span className="font-mono text-zinc-200">{cfg.apiKey ? cfg.apiKey : "Not set"}</span>
                    </div>
                    {cfg.baseUrl && (
                      <div className="truncate">
                        Base URL: <span className="font-mono text-zinc-300">{cfg.baseUrl}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(cfg.models || []).slice(0, 5).map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300"
                      >
                        {m}
                      </span>
                    ))}
                    {(cfg.models || []).length > 5 && (
                      <span className="px-2 py-0.5 text-[11px] text-zinc-500">
                        +{cfg.models.length - 5} more
                      </span>
                    )}
                  </div>

                  {tr && (
                    <div
                      className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border ${
                        tr.ok
                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                          : "bg-rose-500/10 text-rose-300 border-rose-500/25"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tr.msg}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-zinc-800/80">
                  <button
                    onClick={() => openEdit(id, cfg)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    Configure
                  </button>
                  <button
                    onClick={() => handleTest(id)}
                    disabled={testingId === id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition-colors disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {testingId === id ? "Testing..." : "Test"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Konfigurasi {editing.cfg.name}</h3>
              <button onClick={() => setEditing(null)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProvider} className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editEnabled}
                  onChange={(e) => setEditEnabled(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950"
                />
                Aktifkan provider ini
              </label>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  API Key Baru (kosongkan jika tidak ingin mengubah)
                </label>
                <input
                  type="password"
                  value={editKey}
                  onChange={(e) => setEditKey(e.target.value)}
                  placeholder="sk-... / AIza..."
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Base URL (opsional)</label>
                <input
                  value={editBaseUrl}
                  onChange={(e) => setEditBaseUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
