import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, Power, RotateCcw, Trash2, X } from "lucide-react";
import { api, type ApiKeyItem } from "@/lib/api";

interface KeysTabProps {
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function KeysTab({ onNotify }: KeysTabProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [project, setProject] = useState("");
  const [rateLimitRpm, setRateLimitRpm] = useState("120");
  const [maxMonthlyTokens, setMaxMonthlyTokens] = useState("");
  const [enforceProvider, setEnforceProvider] = useState("");
  const [allowedModels, setAllowedModels] = useState("*");

  const loadKeys = async () => {
    setLoading(true);
    try {
      const data = await api.listKeys();
      setKeys(data);
    } catch (e: any) {
      onNotify(e.message || "Gagal memuat API keys", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKeys();
  }, []);

  const handleCopy = (id: string, keyVal: string) => {
    navigator.clipboard.writeText(keyVal);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
    onNotify("API Key disalin ke clipboard", "success");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !project.trim()) return;
    try {
      await api.createKey({
        name: name.trim(),
        project: project.trim().toLowerCase(),
        rateLimitRpm: Number(rateLimitRpm) || 120,
        maxMonthlyTokens: maxMonthlyTokens ? Number(maxMonthlyTokens) : undefined,
        enforceProvider: enforceProvider || undefined,
        allowedModels: allowedModels
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setShowCreate(false);
      setName("");
      setProject("");
      setMaxMonthlyTokens("");
      setEnforceProvider("");
      setAllowedModels("*");
      onNotify("API Key baru berhasil dibuat", "success");
      loadKeys();
    } catch (err: any) {
      onNotify(err.message || "Gagal membuat API Key", "error");
    }
  };

  const handleToggle = async (k: ApiKeyItem) => {
    try {
      await api.toggleKey(k.id, !k.isActive);
      onNotify(`API Key '${k.name}' ${!k.isActive ? "diaktifkan" : "dinonaktifkan"}`, "success");
      loadKeys();
    } catch (err: any) {
      onNotify(err.message || "Gagal mengubah status key", "error");
    }
  };

  const handleReset = async (k: ApiKeyItem) => {
    try {
      await api.resetKeyQuota(k.id);
      onNotify(`Kuota bulanan '${k.name}' di-reset ke 0`, "success");
      loadKeys();
    } catch (err: any) {
      onNotify(err.message || "Gagal reset kuota", "error");
    }
  };

  const handleDelete = async (k: ApiKeyItem) => {
    if (!confirm(`Hapus API Key "${k.name}" (${k.project})?`)) return;
    try {
      await api.deleteKey(k.id);
      onNotify(`API Key '${k.name}' dihapus`, "success");
      loadKeys();
    } catch (err: any) {
      onNotify(err.message || "Gagal menghapus key", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Manajemen API Keys</h2>
          <p className="text-xs text-zinc-400">
            Kelola akses proyek (ResumeCraft AI, Nexus Chat, dll.), rate limit, dan kuota bulanan
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          Buat API Key
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
          Memuat API keys...
        </div>
      ) : keys.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
          Belum ada API key. Klik "Buat API Key" untuk memulai.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {keys.map((k) => (
            <div
              key={k.id}
              className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-zinc-700 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 shrink-0">
                      <KeyRound className="w-4 h-4 text-indigo-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{k.name}</h3>
                      <span className="inline-block text-[11px] font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-md mt-0.5">
                        {k.project}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
                      k.isActive
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                        : "bg-zinc-800 text-zinc-400 border-zinc-700"
                    }`}
                  >
                    {k.isActive ? "Active" : "Paused"}
                  </span>
                </div>

                {/* Key value + copy */}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
                  <code className="text-xs font-mono text-zinc-300 truncate">{k.key}</code>
                  <button
                    onClick={() => handleCopy(k.id, k.key)}
                    className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors shrink-0"
                    title="Copy API Key"
                  >
                    {copiedId === k.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-2">
                    <div className="text-[10px] text-zinc-500">Requests</div>
                    <div className="text-xs font-mono font-semibold text-zinc-200">
                      {(k.totalRequests ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-2">
                    <div className="text-[10px] text-zinc-500">Tokens</div>
                    <div className="text-xs font-mono font-semibold text-zinc-200">
                      {(k.totalTokens ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-2">
                    <div className="text-[10px] text-zinc-500">RPM Limit</div>
                    <div className="text-xs font-mono font-semibold text-zinc-200">
                      {k.rateLimitRpm || 120}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
                <div className="text-[11px] text-zinc-500 truncate">
                  Models: <span className="font-mono text-zinc-300">{(k.allowedModels || ["*"]).join(", ")}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggle(k)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
                  >
                    <Power className="w-3 h-3" />
                    {k.isActive ? "Pause" : "Enable"}
                  </button>
                  <button
                    onClick={() => handleReset(k)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
                    title="Reset kuota bulanan"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                  <button
                    onClick={() => handleDelete(k)}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                    title="Hapus Key"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Key Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Buat API Key Baru</h3>
              <button onClick={() => setShowCreate(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nama Key *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="cth: ResumeCraft Production"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Project Slug *</label>
                  <input
                    required
                    value={project}
                    onChange={(e) => setProject(e.target.value)}
                    placeholder="resumecraft"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Rate Limit (RPM)</label>
                  <input
                    type="number"
                    value={rateLimitRpm}
                    onChange={(e) => setRateLimitRpm(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Max Tokens/Bulan</label>
                  <input
                    type="number"
                    value={maxMonthlyTokens}
                    onChange={(e) => setMaxMonthlyTokens(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Force Provider</label>
                  <select
                    value={enforceProvider}
                    onChange={(e) => setEnforceProvider(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Auto Router</option>
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="ollama">Ollama</option>
                    <option value="groq">Groq</option>
                    <option value="deepseek">DeepSeek</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Allowed Models (pisahkan koma)</label>
                <input
                  value={allowedModels}
                  onChange={(e) => setAllowedModels(e.target.value)}
                  placeholder="* atau gemini-*, gpt-4o-mini"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Simpan Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
