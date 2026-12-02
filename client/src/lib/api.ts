const TOKEN_STORAGE_KEY = "ai_hub_admin_token";
const USER_STORAGE_KEY = "ai_hub_sso_user";

export interface SsoUser {
  email?: string;
  username?: string;
  name?: string;
  globalRole?: string;
}

export function getAdminToken(): string {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

export function setAdminToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
}

export function getStoredUser(): SsoUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: SsoUser | null): void {
  if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_STORAGE_KEY);
}

export function clearAdminToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["x-admin-token"] = token;
  }
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const msg = data?.error?.message || data?.error || data?.message || `HTTP ${res.status}`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  key: string;
  project: string;
  allowedModels?: string[];
  rateLimitRpm?: number;
  maxMonthlyTokens?: number;
  maxMonthlyCostUsd?: number;
  enforceProvider?: string;
  allowedIps?: string[];
  expiresAt?: string;
  isActive: boolean;
  totalRequests: number;
  totalTokens: number;
  totalCostUsd: number;
  currentMonthTokens?: number;
  currentMonthCostUsd?: number;
  createdAt: string;
  lastUsedAt?: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  isEnabled: boolean;
  isAvailable?: boolean;
  apiKey?: string;
  baseUrl?: string;
  models: string[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  project: string;
  modelRequested: string;
  modelUsed: string;
  providerUsed: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
  durationMs: number;
  status: string;
  errorMessage?: string;
}

export interface GatewayStatsResponse {
  stats: {
    totalRequests: number;
    totalTokens: number;
    totalCostUsd: number;
    activeKeys: number;
    avgLatencyMs: number;
    providerDistribution: Record<string, number>;
  };
  settings: {
    defaultModel: string;
    fallbackModel: string;
    adminToken: string;
    systemPrompt?: string;
    enableGuardrails?: boolean;
    enablePiiRedaction?: boolean;
    webhookUrl?: string;
    customAliases?: Record<string, string>;
  };
}

export const api = {
  authhubConfig: () => request<{ authhubUrl: string; clientId: string; clientSlug: string }>("/api/auth/authhub/config"),
  authhubCallback: (code: string, redirectUri: string) =>
    request<{ success: boolean; token: string; user: SsoUser }>("/api/auth/authhub/callback", {
      method: "POST",
      body: JSON.stringify({ code, redirectUri }),
    }),
  health: () => request<{ status: string; timestamp: string; stats: any }>("/health"),
  healthProviders: () => request<{ status: string; providers: Record<string, any> }>("/health/providers"),
  stats: () => request<GatewayStatsResponse>("/api/stats"),
  systemHealth: () => request<any>("/api/system/health"),
  cacheStats: () => request<{ success: boolean; hits: number; misses: number; size: number; hitRate?: string }>("/api/cache/stats"),
  clearCache: () => request<{ success: boolean }>("/api/cache/clear", { method: "POST" }),

  // Keys
  listKeys: () => request<ApiKeyItem[]>("/api/keys"),
  createKey: (body: any) => request<ApiKeyItem>("/api/keys", { method: "POST", body: JSON.stringify(body) }),
  toggleKey: (id: string, isActive: boolean) =>
    request<ApiKeyItem>(`/api/keys/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetKeyQuota: (id: string) => request<any>(`/api/keys/${id}/reset`, { method: "POST" }),
  deleteKey: (id: string) => request<any>(`/api/keys/${id}`, { method: "DELETE" }),

  // Providers
  listProviders: () => request<Record<string, ProviderConfig>>("/api/providers"),
  updateProvider: (id: string, body: any) =>
    request<any>(`/api/providers/${id}`, { method: "POST", body: JSON.stringify(body) }),
  testProvider: (id: string) => request<any>(`/api/providers/${id}/test`, { method: "POST" }),
  benchmarkProviders: () => request<any>("/api/providers/benchmark", { method: "POST" }),
  syncOllama: (baseUrl?: string) =>
    request<any>("/api/providers/ollama/sync", { method: "POST", body: JSON.stringify({ baseUrl }) }),

  // Playground & Presets
  playground: (body: { model: string; prompt: string; systemPrompt?: string; temperature?: number }) =>
    request<{
      text: string;
      modelUsed: string;
      providerUsed: string;
      durationMs: number;
      costUsd: number;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      isFallback?: boolean;
    }>("/api/playground", { method: "POST", body: JSON.stringify(body) }),
  listPresets: () => request<Array<{ id: string; name: string; systemPrompt: string; model?: string }>>("/api/prompt-presets"),
  createPreset: (body: { name: string; systemPrompt: string; model?: string }) =>
    request<any>("/api/prompt-presets", { method: "POST", body: JSON.stringify(body) }),
  deletePreset: (id: string) => request<any>(`/api/prompt-presets/${id}`, { method: "DELETE" }),

  // Aliases & Settings & Backup
  getAliases: () => request<{ builtinAliases: Record<string, string>; customAliases: Record<string, string> }>("/api/aliases"),
  saveAlias: (alias: string, targetModel: string) =>
    request<any>("/api/aliases", { method: "POST", body: JSON.stringify({ alias, targetModel }) }),
  deleteAlias: (alias: string) => request<any>(`/api/aliases/${encodeURIComponent(alias)}`, { method: "DELETE" }),
  updateSettings: (body: any) => request<any>("/api/settings", { method: "POST", body: JSON.stringify(body) }),
  backup: () => request<any>("/api/backup"),
  restore: (data: any) => request<any>("/api/restore", { method: "POST", body: JSON.stringify(data) }),

  // Logs
  listLogs: (limit = 100) => request<LogEntry[]>(`/api/logs?limit=${limit}`),
  clearLogs: () => request<any>("/api/logs", { method: "DELETE" }),

  // Agents
  listAgentProjects: () => request<any>("/api/agents/projects"),
  agentChat: (body: { project: string; message: string; sessionId?: string }) =>
    request<any>("/api/agents/chat", { method: "POST", body: JSON.stringify(body) }),
  listMemory: () => request<any>("/api/agents/memory"),
  addMemory: (body: { project: string; key: string; value: string }) =>
    request<any>("/api/agents/memory", { method: "POST", body: JSON.stringify(body) }),
  deleteMemory: (id: string) => request<any>(`/api/agents/memory/${id}`, { method: "DELETE" }),
  listCronJobs: () => request<any>("/api/agents/cron/jobs"),
  triggerCronJob: (jobId: string) => request<any>(`/api/agents/cron/trigger/${jobId}`, { method: "POST" }),
  agentAnalytics: () => request<any>("/api/agents/analytics"),
};
