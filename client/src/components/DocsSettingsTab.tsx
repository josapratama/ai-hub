import { useEffect, useState } from "react";
import { BookOpen, Check, Copy, Download, Save, Shield, Upload } from "lucide-react";
import { api, type GatewayStatsResponse } from "@/lib/api";

interface DocsSettingsTabProps {
  statsData: GatewayStatsResponse | null;
  onRefresh: () => void;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function DocsSettingsTab({ statsData, onRefresh, onNotify }: DocsSettingsTabProps) {
  const [defaultModel, setDefaultModel] = useState("gemini-2.5-flash");
  const [fallbackModel, setFallbackModel] = useState("gpt-4o-mini");
  const [enableGuardrails, setEnableGuardrails] = useState(false);
  const [enablePiiRedaction, setEnablePiiRedaction] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  useEffect(() => {
    if (statsData?.settings) {
      setDefaultModel(statsData.settings.defaultModel || "gemini-2.5-flash");
      setFallbackModel(statsData.settings.fallbackModel || "gpt-4o-mini");
      setEnableGuardrails(Boolean(statsData.settings.enableGuardrails));
      setEnablePiiRedaction(Boolean(statsData.settings.enablePiiRedaction));
      setWebhookUrl(statsData.settings.webhookUrl || "");
    }
  }, [statsData]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://ai-hub.josapratama.com";
  const curlSnippet = `curl -X POST ${origin}/v1/chat/completions \\
  -H "Authorization: Bearer aih_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "auto",
    "messages": [{"role": "user", "content": "Hello AI Hub!"}]
  }'`;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings({
        defaultModel,
        fallbackModel,
        enableGuardrails,
        enablePiiRedaction,
        webhookUrl,
      });
      onNotify("Pengaturan gateway berhasil disimpan", "success");
      onRefresh();
    } catch (err: any) {
      onNotify(err.message || "Gagal menyimpan pengaturan", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    try {
      const data = await api.backup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ai-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify("Backup JSON diunduh", "success");
    } catch (err: any) {
      onNotify(err.message || "Gagal membuat backup", "error");
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const txt = await file.text();
      await api.restore(JSON.parse(txt));
      onNotify("Konfigurasi berhasil di-restore", "success");
      onRefresh();
    } catch (err: any) {
      onNotify(err.message || "Gagal restore backup", "error");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* API Docs & Quickstart */}
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">API Quickstart (OpenAI-Compatible)</h2>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <span className="text-zinc-400">Base URL</span>
            <code className="font-mono text-indigo-300">{origin}/v1</code>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <span className="text-zinc-400">MCP Endpoint</span>
            <code className="font-mono text-emerald-300">{origin}/mcp</code>
          </div>
        </div>

        <div className="relative">
          <button
            onClick={() => {
              navigator.clipboard.writeText(curlSnippet);
              setCopiedCurl(true);
              setTimeout(() => setCopiedCurl(false), 1500);
            }}
            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
            title="Salin cURL"
          >
            {copiedCurl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <pre className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 text-[11px] font-mono text-zinc-200 overflow-x-auto leading-relaxed">
            {curlSnippet}
          </pre>
        </div>

        <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center gap-2">
          <button
            onClick={handleBackup}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            <Download className="w-3.5 h-3.5" />
            Download Backup JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Restore JSON
            <input type="file" accept="application/json" onChange={handleRestore} className="hidden" />
          </label>
        </div>
      </div>

      {/* Gateway Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Pengaturan Gateway & Keamanan</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Default Model</label>
            <input
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Fallback Model</label>
            <input
              value={fallbackModel}
              onChange={(e) => setFallbackModel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1">Alert Webhook URL (Opsional)</label>
          <input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://discord.com/api/webhooks/..."
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={enableGuardrails}
              onChange={(e) => setEnableGuardrails(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-950"
            />
            Aktifkan Safety Guardrails (Deteksi prompt injection)
          </label>
          <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={enablePiiRedaction}
              onChange={(e) => setEnablePiiRedaction(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-950"
            />
            Aktifkan PII Redaction otomatis pada log
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </form>
    </div>
  );
}
