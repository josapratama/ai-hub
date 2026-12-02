import { useEffect, useState } from "react";
import { BookmarkPlus, Check, Copy, Play, Sparkles, Trash2 } from "lucide-react";
import { api } from "@/lib/api";

interface PlaygroundTabProps {
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function PlaygroundTab({ onNotify }: PlaygroundTabProps) {
  const [model, setModel] = useState("auto");
  const [systemPrompt, setSystemPrompt] = useState("You are a helpful, concise AI assistant.");
  const [prompt, setPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [meta, setMeta] = useState<{
    modelUsed?: string;
    providerUsed?: string;
    durationMs?: number;
    costUsd?: number;
    tokens?: number;
  } | null>(null);
  const [presets, setPresets] = useState<Array<{ id: string; name: string; systemPrompt: string; model?: string }>>([]);
  const [modelsList, setModelsList] = useState<string[]>(["auto", "gemini-2.5-flash", "gemini-2.5-pro", "gpt-4o-mini", "gpt-4o"]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.listPresets().then(setPresets).catch(() => {});
    api
      .listProviders()
      .then((provs) => {
        const collected = new Set<string>(["auto"]);
        Object.values(provs).forEach((p) => (p.models || []).forEach((m) => collected.add(m)));
        setModelsList(Array.from(collected));
      })
      .catch(() => {});
  }, []);

  const handleRun = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim()) return;
    setRunning(true);
    setOutput("");
    setMeta(null);
    try {
      const res = await api.playground({
        model,
        prompt: prompt.trim(),
        systemPrompt: systemPrompt.trim() || undefined,
        temperature,
      });
      setOutput(res.text || "(empty response)");
      setMeta({
        modelUsed: res.modelUsed,
        providerUsed: res.providerUsed,
        durationMs: res.durationMs,
        costUsd: res.costUsd,
        tokens: res.usage?.total_tokens,
      });
    } catch (err: any) {
      onNotify(err.message || "Gagal menjalankan prompt", "error");
    } finally {
      setRunning(false);
    }
  };

  const handleSavePreset = async () => {
    const name = window.prompt("Nama preset prompt:");
    if (!name?.trim()) return;
    try {
      const created = await api.createPreset({ name: name.trim(), systemPrompt, model });
      setPresets((prev) => [...prev, created]);
      onNotify("Preset disimpan", "success");
    } catch (err: any) {
      onNotify(err.message || "Gagal menyimpan preset", "error");
    }
  };

  const handleDeletePreset = async (id: string) => {
    try {
      await api.deletePreset(id);
      setPresets((prev) => prev.filter((p) => p.id !== id));
    } catch {
      // ignore
    }
  };

  const copyOutput = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Input Pane */}
      <form
        onSubmit={handleRun}
        className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 space-y-4 flex flex-col"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">AI Prompt Playground</h2>
          </div>
          <button
            type="button"
            onClick={handleSavePreset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Simpan Preset
          </button>
        </div>

        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSystemPrompt(p.systemPrompt);
                    if (p.model) setModel(p.model);
                  }}
                  className="text-indigo-300 hover:text-indigo-200 font-medium"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePreset(p.id)}
                  className="text-zinc-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Model</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
            >
              {modelsList.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Temperature: <span className="font-mono text-zinc-200">{temperature}</span>
            </label>
            <input
              type="range"
              min="0"
              max="1.5"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-indigo-500 mt-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1">System Prompt</label>
          <textarea
            rows={2}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex-1 flex flex-col">
          <label className="block text-xs text-zinc-400 mb-1">User Prompt</label>
          <textarea
            rows={6}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleRun();
            }}
            placeholder="Tulis prompt uji coba di sini... (Ctrl+Enter untuk kirim)"
            className="w-full flex-1 px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={running || !prompt.trim()}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50"
        >
          <Play className="w-4 h-4" />
          {running ? "Memproses..." : "Jalankan Prompt"}
        </button>
      </form>

      {/* Output Pane */}
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-3 flex-1 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Response Output</h3>
            {output && (
              <button
                onClick={copyOutput}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Disalin" : "Salin"}
              </button>
            )}
          </div>

          <div className="flex-1 min-h-[260px] max-h-[460px] overflow-y-auto rounded-xl bg-zinc-950 border border-zinc-800 p-4 text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed">
            {running ? (
              <span className="text-zinc-500 animate-pulse">Menunggu respons dari model...</span>
            ) : output ? (
              output
            ) : (
              <span className="text-zinc-500">Hasil respons AI akan tampil di sini.</span>
            )}
          </div>
        </div>

        {meta && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-800/80 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
              {meta.providerUsed} / {meta.modelUsed}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-zinc-950 text-zinc-300 border border-zinc-800 font-mono">
              {meta.durationMs} ms
            </span>
            {meta.tokens !== undefined && (
              <span className="px-2.5 py-1 rounded-lg bg-zinc-950 text-zinc-300 border border-zinc-800 font-mono">
                {meta.tokens} tokens
              </span>
            )}
            {meta.costUsd !== undefined && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono">
                ${meta.costUsd.toFixed(5)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
