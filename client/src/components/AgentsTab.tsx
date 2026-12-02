import { useEffect, useState } from "react";
import { Bot, Clock, Play, Plus, Send, Trash2, Brain } from "lucide-react";
import { api } from "@/lib/api";

interface AgentsTabProps {
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function AgentsTab({ onNotify }: AgentsTabProps) {
  const [projects, setProjects] = useState<Array<{ id: string; name: string; description?: string }>>([]);
  const [selectedProject, setSelectedProject] = useState("general");
  const [chatMsg, setChatMsg] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: "user" | "agent"; text: string }>>([]);
  const [sending, setSending] = useState(false);

  const [cronJobs, setCronJobs] = useState<any[]>([]);
  const [memories, setMemories] = useState<any[]>([]);
  const [memKey, setMemKey] = useState("");
  const [memVal, setMemVal] = useState("");

  const loadAll = async () => {
    try {
      const [pRes, cRes, mRes] = await Promise.allSettled([
        api.listAgentProjects(),
        api.listCronJobs(),
        api.listMemory(),
      ]);
      if (pRes.status === "fulfilled") {
        const list = Array.isArray(pRes.value) ? pRes.value : pRes.value?.projects || [];
        setProjects(list);
        if (list.length > 0 && !list.some((x: any) => x.id === selectedProject)) {
          setSelectedProject(list[0].id);
        }
      }
      if (cRes.status === "fulfilled") {
        setCronJobs(Array.isArray(cRes.value) ? cRes.value : cRes.value?.jobs || []);
      }
      if (mRes.status === "fulfilled") {
        setMemories(Array.isArray(mRes.value) ? mRes.value : mRes.value?.memories || mRes.value?.items || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMsg.trim()) return;
    const msg = chatMsg.trim();
    setChatMsg("");
    setChatHistory((prev) => [...prev, { role: "user", text: msg }]);
    setSending(true);
    try {
      const res = await api.agentChat({ project: selectedProject, message: msg });
      const reply = res?.reply || res?.response || res?.message || JSON.stringify(res);
      setChatHistory((prev) => [...prev, { role: "agent", text: reply }]);
    } catch (err: any) {
      onNotify(err.message || "Agent chat gagal", "error");
    } finally {
      setSending(false);
    }
  };

  const handleTriggerCron = async (jobId: string) => {
    try {
      await api.triggerCronJob(jobId);
      onNotify(`Cron job '${jobId}' dijalankan`, "success");
      loadAll();
    } catch (err: any) {
      onNotify(err.message || "Gagal menjalankan cron job", "error");
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memKey.trim() || !memVal.trim()) return;
    try {
      await api.addMemory({ project: selectedProject, key: memKey.trim(), value: memVal.trim() });
      setMemKey("");
      setMemVal("");
      onNotify("Memory agent disimpan", "success");
      loadAll();
    } catch (err: any) {
      onNotify(err.message || "Gagal menyimpan memory", "error");
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await api.deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Agent Chat Tester */}
      <div className="lg:col-span-2 rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 flex flex-col justify-between gap-4 min-h-[460px]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">Omni-Agent Console</h2>
          </div>
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
          >
            {projects.length === 0 ? (
              <option value="general">general</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || p.id}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 max-h-[340px] pr-1">
          {chatHistory.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500 py-12">
              Kirim pesan untuk menguji Autonomous Agent & Tool Calling.
            </div>
          ) : (
            chatHistory.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-zinc-950 border border-zinc-800 text-zinc-200"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-2 border-t border-zinc-800">
          <input
            value={chatMsg}
            onChange={(e) => setChatMsg(e.target.value)}
            placeholder="Tanyakan sesuatu ke agent..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !chatMsg.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? "..." : "Kirim"}
          </button>
        </form>
      </div>

      {/* Right Column: Cron Jobs & Memory */}
      <div className="space-y-5">
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Cron Patrol Jobs</h3>
          </div>
          {cronJobs.length === 0 ? (
            <p className="text-xs text-zinc-500">Tidak ada cron job aktif.</p>
          ) : (
            <div className="space-y-2">
              {cronJobs.map((job: any) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-200 truncate">{job.name || job.id}</div>
                    <div className="text-[11px] font-mono text-zinc-500">{job.schedule || job.interval || "auto"}</div>
                  </div>
                  <button
                    onClick={() => handleTriggerCron(job.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 shrink-0"
                  >
                    <Play className="w-3 h-3" />
                    Run
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Agent Memory</h3>
          </div>
          <form onSubmit={handleAddMemory} className="space-y-2">
            <input
              value={memKey}
              onChange={(e) => setMemKey(e.target.value)}
              placeholder="Key (cth: store_hours)"
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <div className="flex gap-2">
              <input
                value={memVal}
                onChange={(e) => setMemVal(e.target.value)}
                placeholder="Value..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
            {memories.length === 0 ? (
              <p className="text-xs text-zinc-500">Memory masih kosong.</p>
            ) : (
              memories.map((m: any) => (
                <div
                  key={m.id || m.key}
                  className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-mono text-emerald-300">{m.key}:</span>{" "}
                    <span className="text-zinc-300">{m.value}</span>
                  </div>
                  {m.id && (
                    <button
                      onClick={() => handleDeleteMemory(m.id)}
                      className="text-zinc-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
