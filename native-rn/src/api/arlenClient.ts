import { AppState, NativeModules, Platform } from 'react-native';
import type { ProviderId } from '../components/providerLogos';
import type { ServerProviderId } from '../components/serverProviderLogos';

export interface OrbServerRecord {
  id: string;
  providerId: ServerProviderId | 'other';
  providerName: string;
  label?: string;
  host: string;
  port: number;
  username: string;
  connection?: 'ssh' | 'mosh';
  moshPort?: number | null;
  verified: boolean;
  active: boolean;
  osInfo: string;
  hasApiKey: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrbCoderRecord {
  serverId: string;
  coderId: ProviderId;
  name: string;
  status: 'installed' | 'failed';
  active: boolean;
  output: string;
  error: string | null;
  installedAt: string | null;
  updatedAt?: string;
}

export interface OrbDiffLine {
  type: 'context' | 'add' | 'del';
  lineNumber?: number;
  content: string;
}

export interface OrbTraceStep {
  id: string;
  stepIndex: number;
  kind:
    | 'thinking'
    | 'compacting'
    | 'tool'
    | 'search'
    | 'edit'
    | 'skill'
    | 'subagent'
    | 'checkpoint';
  state: 'ACTIVE' | 'DONE' | 'ERROR';
  toolName?: string | null;
  parameters?: Record<string, unknown> | null;
  output?: string | null;
  error?: string | null;
  content?: string | null;
  label?: string | null;
  attribution?: string | null;
  badge?: string | null;
  durationSeconds?: number | null;
  fileName?: string | null;
  additions?: number | null;
  deletions?: number | null;
  diff?: OrbDiffLine[] | null;
  skillName?: string | null;
  subagentName?: string | null;
  subagentDetail?: string | null;
  subagentColor?: string | null;
  subagents?: Array<{
    type_name?: string;
    role?: string;
    conversation_id?: string;
  }> | null;
}

export interface OrbUsageStats {
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
}

export interface OrbMessageMeta {
  conversationId?: string | null;
  cwd?: string | null;
  permissionMode?: string | null;
  durationSeconds?: number | null;
  numTurns?: number | null;
  usage?: OrbUsageStats | null;
  steps?: OrbTraceStep[];
  error?: string | null;
}

export interface OrbRunInit {
  conversationId?: string | null;
  cwd?: string | null;
  permissionMode?: string | null;
  model?: string | null;
  toolsCount?: number;
}

export interface OrbRunSnapshot {
  runId: string;
  sessionId: string;
  serverId: string;
  coderId: ProviderId;
  coderName: string;
  status: 'running' | 'done' | 'error' | 'cancelled';
  seq: number;
  startedAt?: number;
  init: OrbRunInit;
  steps: OrbTraceStep[];
  content: string;
  usage: OrbUsageStats | null;
  durationSeconds: number | null;
  numTurns: number | null;
  error: string | null;
}

export interface OrbSessionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  createdAt?: string;
  meta?: OrbMessageMeta;
}

export interface OrbSessionRecord {
  id: string;
  serverId: string;
  coderId: ProviderId;
  coderName: string;
  coderConversationId?: string | null;
  title: string;
  status: string;
  activeRunId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  messages: OrbSessionMessage[];
}

export interface OrbBackendState {
  servers: OrbServerRecord[];
  activeServer: OrbServerRecord | null;
  coders: OrbCoderRecord[];
  activeCoder: OrbCoderRecord | null;
  sessions: OrbSessionRecord[];
}

export interface CoderInstallJob {
  jobId: string;
  serverId: string;
  coderId: ProviderId;
  coderName: string;
  status: 'installing' | 'installed' | 'failed';
  progress: number;
  step: string;
  logs: string[];
  error: string | null;
  state: OrbBackendState | null;
}

export interface HealthResponse {
  ok: boolean;
  mongo: boolean;
  mongoError: string | null;
  nvidia: boolean;
  model: string;
}

/**
 * Permanent workspace HTTPS origin for port 3001. Expo tunnel URLs rotate on
 * every Metro restart, whereas this address remains stable across restarts.
 */
const STABLE_API_URL = 'https://arlen.sycord.com';

let lastWorkingOrigin: string | null = null;

function normalizeOriginFromUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
      ? trimmed
      : `${/\.(expo\.app|exp\.direct|instabox\.tech)(?:$|[/:])/i.test(trimmed) ? 'https://' : 'http://'}${trimmed}`;
    const cleaned = withScheme
      .replace(/^exp:\/\//i, () =>
        withScheme.includes('.expo.app') || withScheme.includes('.exp.direct')
          ? 'https://'
          : 'http://'
      )
      .replace(/^exps:\/\//i, 'https://');
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      if (parsed.origin && parsed.origin !== 'null') {
        return parsed.origin;
      }
      const fallback = cleaned.match(/^(https?:\/\/[^/?#]+)/i);
      return fallback ? fallback[1] : null;
    }
  } catch {
    // Ignore malformed URL.
  }
  return null;
}

interface SourceCodeConstantsShape {
  scriptURL?: string;
  getConstants?: () => { scriptURL?: string } | undefined;
}

interface ExpoConstantsShape {
  linkingUri?: string;
  experienceUrl?: string;
  debuggerHost?: string;
  expoConfig?: { hostUri?: string };
  manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
  getConstants?: () => ExpoConstantsShape | undefined;
}

function readRuntimeBundleOrigins(): string[] {
  const candidates: Array<string | null> = [];
  const mods = NativeModules as {
    SourceCode?: SourceCodeConstantsShape;
    ExponentConstants?: ExpoConstantsShape;
  };

  candidates.push(normalizeOriginFromUrl(mods?.SourceCode?.getConstants?.()?.scriptURL));
  candidates.push(normalizeOriginFromUrl(mods?.SourceCode?.scriptURL));

  try {
    // React Native 0.88 Bridgeless / New Architecture reads constants via TurboModuleRegistry.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as {
      TurboModuleRegistry?: { get?: (name: string) => SourceCodeConstantsShape | null | undefined };
    };
    const sc = rn?.TurboModuleRegistry?.get?.('SourceCode');
    candidates.push(normalizeOriginFromUrl(sc?.getConstants?.()?.scriptURL ?? sc?.scriptURL));
  } catch {
    // Safe fallback when TurboModuleRegistry is unavailable.
  }

  const globalExpoConst = (
    globalThis as {
      expo?: { modules?: { ExponentConstants?: ExpoConstantsShape } };
    }
  )?.expo?.modules?.ExponentConstants;

  for (const source of [
    mods?.ExponentConstants?.getConstants?.(),
    mods?.ExponentConstants,
    globalExpoConst?.getConstants?.(),
    globalExpoConst,
  ]) {
    if (!source) continue;
    candidates.push(normalizeOriginFromUrl(source.linkingUri));
    candidates.push(normalizeOriginFromUrl(source.experienceUrl));
    candidates.push(normalizeOriginFromUrl(source.manifest2?.extra?.expoClient?.hostUri));
    candidates.push(normalizeOriginFromUrl(source.expoConfig?.hostUri));
    candidates.push(normalizeOriginFromUrl(source.debuggerHost));
  }

  return [...new Set(candidates.filter((o): o is string => Boolean(o)))];
}

/** API origins to try in order: proven/bundle origin first, then permanent workspace HTTPS origin. */
export function getApiBaseUrls(): string[] {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return [...new Set([window.location.origin, STABLE_API_URL])];
  }
  const origins = [
    lastWorkingOrigin,
    ...readRuntimeBundleOrigins(),
    STABLE_API_URL,
    'http://127.0.0.1:3001',
  ];
  return [...new Set(origins.filter((o): o is string => Boolean(o)))];
}

export function getApiBaseUrl(): string {
  return getApiBaseUrls()[0] ?? STABLE_API_URL;
}

async function apiRequestWithOrigin<T>(
  path: string,
  init?: RequestInit,
  preferredBaseUrl?: string
): Promise<{ data: T; baseUrl: string }> {
  const defaultOrigins = getApiBaseUrls();
  const origins = preferredBaseUrl
    ? [preferredBaseUrl, ...defaultOrigins.filter((o) => o !== preferredBaseUrl)]
    : defaultOrigins;
  const isPost = (init?.method ?? 'GET').toUpperCase() === 'POST';
  let sawHttpResponse = false;
  let lastStatus: number | undefined;

  for (let i = 0; i < origins.length; i += 1) {
    const baseUrl = origins[i].replace(/\/+$/, '');
    const isLast = i === origins.length - 1;
    const timeoutMs = isLast ? 180000 : isPost ? 35000 : 15000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    let text: string;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
      });
      sawHttpResponse = true;
      lastStatus = res.status;
      if (!isLast && (res.status >= 500 || res.status === 404)) continue;
      text = await res.text();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (!isLast) continue;
        throw new Error('Request timed out. Please try again.');
      }
      continue;
    } finally {
      clearTimeout(timer);
    }
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      if (!isLast) continue;
      throw new Error(`Unexpected response (HTTP ${res.status}).`);
    }
    lastWorkingOrigin = baseUrl;
    if (!res.ok || json.ok === false) {
      throw new Error(
        typeof json.error === 'string' && json.error
          ? json.error
          : `Request failed (HTTP ${res.status}).`
      );
    }
    return { data: json as T, baseUrl };
  }
  if (sawHttpResponse) {
    throw new Error(`Server error (HTTP ${lastStatus}). Please try again.`);
  }
  throw new Error('Could not reach the server. Check your connection and try again.');
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await apiRequestWithOrigin<T>(path, init);
  return data;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/arlen/health', { method: 'GET' });
}

export async function sendArlenChat(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  systemPrompt?: string
): Promise<{ reply: string; model: string }> {
  return apiRequest<{ ok: true; reply: string; model: string }>('/api/arlen/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, systemPrompt }),
  });
}

export async function fetchOrbState(): Promise<OrbBackendState> {
  return apiRequest<OrbBackendState & { ok: true }>('/api/arlen/orb/state', { method: 'GET' });
}

export async function verifyAndAddServer(payload: {
  providerId: ServerProviderId | 'other';
  host: string;
  port?: number;
  username: string;
  password: string;
  apiKey?: string;
  connection?: 'ssh' | 'mosh';
  moshCommand?: string;
  moshPort?: number;
}): Promise<{ server: OrbServerRecord; state: OrbBackendState }> {
  return apiRequest<{ ok: true; server: OrbServerRecord; state: OrbBackendState }>(
    '/api/arlen/orb/servers/verify',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function activateServer(serverId: string): Promise<OrbBackendState> {
  const res = await apiRequest<{ ok: true; state: OrbBackendState }>(
    `/api/arlen/orb/servers/${encodeURIComponent(serverId)}/activate`,
    { method: 'POST', body: '{}' }
  );
  return res.state;
}

export async function deleteServer(serverId: string): Promise<OrbBackendState> {
  const res = await apiRequest<{ ok: true; state: OrbBackendState }>(
    `/api/arlen/orb/servers/${encodeURIComponent(serverId)}`,
    { method: 'DELETE' }
  );
  return res.state;
}

export async function startCoderInstall(
  serverId: string,
  coderId: ProviderId
): Promise<{ jobId: string; status: string; progress: number; step: string }> {
  return apiRequest<{
    ok: true;
    jobId: string;
    status: string;
    progress: number;
    step: string;
  }>('/api/arlen/orb/coders/install', {
    method: 'POST',
    body: JSON.stringify({ serverId, coderId }),
  });
}

export async function pollCoderInstall(jobId: string): Promise<CoderInstallJob> {
  const res = await apiRequest<{ ok: true; job: CoderInstallJob }>(
    `/api/arlen/orb/coders/install/${encodeURIComponent(jobId)}`,
    { method: 'GET' }
  );
  return res.job;
}

export async function selectActiveCoder(
  serverId: string,
  coderId: ProviderId
): Promise<OrbBackendState> {
  const res = await apiRequest<{ ok: true; state: OrbBackendState }>(
    '/api/arlen/orb/coders/select',
    {
      method: 'POST',
      body: JSON.stringify({ serverId, coderId }),
    }
  );
  return res.state;
}

export interface CoderLimitWindow {
  key: '5h' | '7d';
  label: string;
  usedPercent: number | null;
  resetsAt: string | null;
}

export interface CoderAccount {
  coderId: ProviderId;
  name: string;
  signedIn: boolean;
  user: string | null;
  plan: string | null;
  windows: CoderLimitWindow[];
  note: string | null;
}

export interface CoderSettings {
  coderId: ProviderId;
  file: string;
  exists: boolean;
  model: string | null;
  permissionMode: string | null;
  approvalPolicy: string | null;
  sandboxMode: string | null;
  toolPermission: string | null;
  artifactReviewPolicy: string | null;
}

export async function fetchCoderAccounts(serverId: string): Promise<CoderAccount[]> {
  const res = await apiRequest<{ ok: true; serverId: string; accounts: CoderAccount[] }>(
    `/api/arlen/orb/coders/status?serverId=${encodeURIComponent(serverId)}`,
    { method: 'GET' }
  );
  return res.accounts;
}

export async function fetchCoderSettings(
  serverId: string,
  coderId: ProviderId
): Promise<CoderSettings> {
  const res = await apiRequest<{ ok: true; settings: CoderSettings }>(
    `/api/arlen/orb/coders/settings?serverId=${encodeURIComponent(serverId)}&coderId=${encodeURIComponent(coderId)}`,
    { method: 'GET' }
  );
  return res.settings;
}

export async function saveCoderSettings(
  serverId: string,
  coderId: ProviderId,
  payload: {
    model?: string;
    permissionMode?: string;
    sandboxMode?: string;
    artifactReviewPolicy?: string;
  }
): Promise<CoderSettings> {
  const res = await apiRequest<{ ok: true; settings: CoderSettings }>(
    '/api/arlen/orb/coders/settings',
    {
      method: 'POST',
      body: JSON.stringify({ serverId, coderId, ...payload }),
    }
  );
  return res.settings;
}

export async function runTerminal(
  serverId: string,
  command?: string
): Promise<{ mode: 'tmux' | 'exec'; output: string }> {
  const res = await apiRequest<{ ok: true; mode: 'tmux' | 'exec'; output: string }>(
    '/api/arlen/orb/terminal',
    {
      method: 'POST',
      body: JSON.stringify({ serverId, command: command ?? '' }),
    }
  );
  return { mode: res.mode, output: res.output };
}

export async function sendOrbCoderMessage(payload: {
  serverId: string;
  coderId: ProviderId;
  sessionId?: string;
  message: string;
}): Promise<{ session: OrbSessionRecord; state: OrbBackendState }> {
  return apiRequest<{ ok: true; session: OrbSessionRecord; state: OrbBackendState }>(
    '/api/arlen/orb/sessions/message',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function startOrbCoderRun(payload: {
  serverId: string;
  coderId: ProviderId;
  sessionId?: string;
  message: string;
}): Promise<{
  runId: string;
  sessionId: string;
  run: OrbRunSnapshot;
  session: OrbSessionRecord;
  baseUrl: string;
}> {
  const { data, baseUrl } = await apiRequestWithOrigin<{
    ok: true;
    runId: string;
    sessionId: string;
    run: OrbRunSnapshot;
    session: OrbSessionRecord;
  }>('/api/arlen/orb/sessions/run', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    runId: data.runId,
    sessionId: data.sessionId,
    run: data.run,
    session: data.session,
    baseUrl,
  };
}

export async function pollOrbCoderRun(
  runId: string,
  baseUrl?: string
): Promise<{
  run: OrbRunSnapshot;
  session: OrbSessionRecord | null;
  state: OrbBackendState | null;
}> {
  const { data } = await apiRequestWithOrigin<{
    ok: true;
    run: OrbRunSnapshot;
    session: OrbSessionRecord | null;
    state: OrbBackendState | null;
  }>(`/api/arlen/orb/sessions/run/${encodeURIComponent(runId)}`, { method: 'GET' }, baseUrl);
  return { run: data.run, session: data.session, state: data.state };
}

export async function stopOrbCoderRun(
  runId: string,
  baseUrl?: string
): Promise<{
  run: OrbRunSnapshot;
  session: OrbSessionRecord | null;
  state: OrbBackendState | null;
}> {
  const { data } = await apiRequestWithOrigin<{
    ok: true;
    run: OrbRunSnapshot;
    session: OrbSessionRecord | null;
    state: OrbBackendState | null;
  }>(
    `/api/arlen/orb/sessions/run/${encodeURIComponent(runId)}/stop`,
    { method: 'POST', body: '{}' },
    baseUrl
  );
  return { run: data.run, session: data.session, state: data.state };
}

export interface SseFrame {
  event: string;
  id?: string;
  data: string;
}

export function parseSseChunks(
  buffer: string,
  onFrame: (frame: SseFrame) => void
): string {
  let rest = buffer;
  while (true) {
    const match = /\r?\n\r?\n/.exec(rest);
    if (!match) break;
    const block = rest.slice(0, match.index);
    rest = rest.slice(match.index + match[0].length);
    if (!block.trim()) continue;
    let eventName = 'message';
    let frameId: string | undefined;
    const dataLines: string[] = [];
    for (const rawLine of block.split(/\r?\n/)) {
      if (!rawLine || rawLine.startsWith(':')) continue;
      const colonIdx = rawLine.indexOf(':');
      const field = colonIdx >= 0 ? rawLine.slice(0, colonIdx) : rawLine;
      const rawVal = colonIdx >= 0 ? rawLine.slice(colonIdx + 1) : '';
      const value = rawVal.startsWith(' ') ? rawVal.slice(1) : rawVal;
      if (field === 'event') eventName = value || 'message';
      else if (field === 'id') frameId = value;
      else if (field === 'data') dataLines.push(value);
    }
    if (dataLines.length > 0) {
      onFrame({ event: eventName, id: frameId, data: dataLines.join('\n') });
    }
  }
  return rest;
}

function cloneRunSnapshot(run: OrbRunSnapshot): OrbRunSnapshot {
  return {
    ...run,
    init: { ...run.init },
    steps: run.steps.map((s) => ({
      ...s,
      diff: Array.isArray(s.diff) ? s.diff.map((d) => ({ ...d })) : s.diff ?? null,
    })),
    usage: run.usage ? { ...run.usage } : null,
  };
}

export function streamOrbCoderRun(
  payload: {
    serverId: string;
    coderId: ProviderId;
    sessionId?: string;
    message: string;
  },
  callbacks: {
    onStarted?: (session: OrbSessionRecord, run: OrbRunSnapshot) => void;
    onUpdate?: (run: OrbRunSnapshot) => void;
    onDone?: (
      run: OrbRunSnapshot,
      session: OrbSessionRecord | null,
      state: OrbBackendState | null
    ) => void;
    onError?: (
      errorMessage: string,
      run?: OrbRunSnapshot | null,
      session?: OrbSessionRecord | null,
      state?: OrbBackendState | null
    ) => void;
  }
): { stop: () => Promise<void> } {
  const RETRY_DELAYS = [600, 1200, 2500, 5000, 8000, 12000];
  let closed = false;
  let activeRunId: string | null = null;
  let activeBaseUrl: string | undefined;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let esRef: { close?: () => void } | null = null;
  let xhrRef: XMLHttpRequest | null = null;
  let lastSeq = -1;
  let retryCount = 0;
  let currentRun: OrbRunSnapshot | null = null;

  const cancelFlush = () => {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  };

  let cleanupTimers = () => {
    cancelFlush();
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (esRef?.close) {
      try {
        esRef.close();
      } catch {}
      esRef = null;
    }
    if (xhrRef) {
      try {
        xhrRef.abort();
      } catch {}
      xhrRef = null;
    }
  };

  const emitImmediateUpdate = () => {
    cancelFlush();
    if (!closed && currentRun) {
      callbacks.onUpdate?.(cloneRunSnapshot(currentRun));
    }
  };

  const scheduleFlush = () => {
    if (closed || flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      if (!closed && currentRun) {
        callbacks.onUpdate?.(cloneRunSnapshot(currentRun));
      }
    }, 32);
  };

  const finishFromSnapshot = (
    run: OrbRunSnapshot,
    session: OrbSessionRecord | null,
    state: OrbBackendState | null
  ) => {
    if (closed) return;
    closed = true;
    cleanupTimers();
    if (run.status === 'error') {
      callbacks.onError?.(
        run.error || `${run.coderName} failed to respond.`,
        run,
        session,
        state
      );
    } else {
      callbacks.onDone?.(run, session, state);
    }
  };

  const applyFrame = (eventName: string, rawData: string) => {
    if (closed || !rawData) return;
    let parsed: {
      seq?: number;
      run?: OrbRunSnapshot;
      session?: OrbSessionRecord | null;
      state?: OrbBackendState | null;
      step?: OrbTraceStep;
      stepId?: string;
      delta?: string;
      init?: OrbRunInit;
      usage?: OrbUsageStats | null;
      durationSeconds?: number | null;
      numTurns?: number | null;
      error?: string | null;
    };
    try {
      parsed = JSON.parse(rawData) as typeof parsed;
    } catch {
      return;
    }

    retryCount = 0;
    const frameSeq = typeof parsed.seq === 'number' ? parsed.seq : undefined;
    if (typeof frameSeq === 'number') {
      if (frameSeq <= lastSeq && eventName !== 'done') {
        return;
      }
      if (frameSeq > lastSeq) {
        lastSeq = frameSeq;
      }
    }

    if (eventName === 'done') {
      cancelFlush();
      const finalRun = parsed.run ? cloneRunSnapshot(parsed.run) : currentRun;
      if (finalRun) {
        currentRun = finalRun;
        finishFromSnapshot(finalRun, parsed.session ?? null, parsed.state ?? null);
      }
      return;
    }

    if (eventName === 'snapshot' || (eventName === 'message' && parsed.run)) {
      if (!parsed.run) return;
      currentRun = cloneRunSnapshot(parsed.run);
      if (typeof currentRun.seq === 'number' && currentRun.seq > lastSeq) {
        lastSeq = currentRun.seq;
      }
      emitImmediateUpdate();
      if (currentRun.status !== 'running') {
        finishFromSnapshot(currentRun, parsed.session ?? null, parsed.state ?? null);
      }
      return;
    }

    if (!currentRun) return;

    if (eventName === 'step' && parsed.step) {
      const incoming = parsed.step;
      const nextSteps = [...currentRun.steps];
      const idx = nextSteps.findIndex((s) => s.id === incoming.id);
      if (idx >= 0) {
        const prev = nextSteps[idx];
        nextSteps[idx] = {
          ...prev,
          ...incoming,
          content: incoming.content !== undefined ? incoming.content : prev.content,
        };
      } else {
        nextSteps.push({ ...incoming });
      }
      currentRun = {
        ...currentRun,
        seq: lastSeq,
        steps: nextSteps,
      };
      emitImmediateUpdate();
      return;
    }

    if (eventName === 'thinking_delta') {
      const stepId = typeof parsed.stepId === 'string' ? parsed.stepId : '';
      const delta = typeof parsed.delta === 'string' ? parsed.delta : '';
      if (!stepId || !delta) return;
      const idx = currentRun.steps.findIndex((s) => s.id === stepId);
      if (idx >= 0) {
        const nextSteps = [...currentRun.steps];
        const prev = nextSteps[idx];
        nextSteps[idx] = {
          ...prev,
          content: `${prev.content || ''}${delta}`,
        };
        currentRun = {
          ...currentRun,
          seq: lastSeq,
          steps: nextSteps,
        };
        scheduleFlush();
      }
      return;
    }

    if (eventName === 'text_delta') {
      const delta = typeof parsed.delta === 'string' ? parsed.delta : '';
      if (!delta) return;
      currentRun = {
        ...currentRun,
        seq: lastSeq,
        content: `${currentRun.content}${delta}`,
      };
      scheduleFlush();
      return;
    }

    if (eventName === 'meta') {
      currentRun = {
        ...currentRun,
        seq: lastSeq,
        init: parsed.init ? { ...currentRun.init, ...parsed.init } : currentRun.init,
        usage: parsed.usage !== undefined ? parsed.usage : currentRun.usage,
        durationSeconds:
          parsed.durationSeconds !== undefined
            ? parsed.durationSeconds
            : currentRun.durationSeconds,
        numTurns: parsed.numTurns !== undefined ? parsed.numTurns : currentRun.numTurns,
        error: parsed.error !== undefined ? parsed.error : currentRun.error,
      };
      if (parsed.error) {
        emitImmediateUpdate();
      } else {
        scheduleFlush();
      }
    }
  };

  const startPolling = (runId: string, baseUrl: string) => {
    const tick = async () => {
      if (closed) return;
      try {
        const res = await pollOrbCoderRun(runId, baseUrl);
        if (closed) return;
        if (res.run.seq !== lastSeq) {
          lastSeq = res.run.seq;
          currentRun = cloneRunSnapshot(res.run);
          callbacks.onUpdate?.(cloneRunSnapshot(currentRun));
        }
        if (res.run.status !== 'running') {
          finishFromSnapshot(res.run, res.session, res.state);
          return;
        }
      } catch (err) {
        if (closed) return;
        const msg = err instanceof Error ? err.message : 'Lost connection to coder stream.';
        if (/Run not found/i.test(msg)) {
          closed = true;
          cleanupTimers();
          callbacks.onError?.(msg, null, null, null);
          return;
        }
      }
      if (!closed) {
        pollTimer = setTimeout(() => {
          void tick();
        }, 250);
      }
    };
    pollTimer = setTimeout(() => {
      void tick();
    }, 180);
  };

  const scheduleReconnectOrFallback = (runId: string, baseUrl: string) => {
    if (closed || reconnectTimer || pollTimer) return;
    if (retryCount < RETRY_DELAYS.length) {
      const baseDelay = RETRY_DELAYS[retryCount];
      const jitter = Math.round(baseDelay * 0.2 * Math.random());
      const delay = baseDelay + jitter;
      retryCount += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!closed) connectSse(runId, baseUrl);
      }, delay);
    } else {
      startPolling(runId, baseUrl);
    }
  };

  const connectSse = (runId: string, baseUrl: string) => {
    if (closed) return;
    const sincePart = lastSeq > 0 ? `&since=${encodeURIComponent(String(lastSeq))}` : '';
    const streamUrl = `${baseUrl}/api/arlen/orb/sessions/run/${encodeURIComponent(runId)}?stream=1${sincePart}`;

    const EventSourceCtor =
      Platform.OS === 'web' && typeof globalThis !== 'undefined'
        ? (globalThis as { EventSource?: new (url: string) => unknown }).EventSource
        : undefined;

    if (EventSourceCtor) {
      const es = new EventSourceCtor(streamUrl) as {
        addEventListener?: (type: string, listener: (ev: { data: string }) => void) => void;
        onmessage: ((ev: { data: string }) => void) | null;
        onerror: (() => void) | null;
        close: () => void;
      };
      esRef = es;
      const frameEvents = ['snapshot', 'step', 'thinking_delta', 'text_delta', 'meta', 'done'];
      if (typeof es.addEventListener === 'function') {
        for (const evType of frameEvents) {
          es.addEventListener(evType, (ev) => applyFrame(evType, ev.data));
        }
      }
      es.onmessage = (ev) => applyFrame('message', ev.data);
      es.onerror = () => {
        if (closed) return;
        try {
          es.close();
        } catch {}
        esRef = null;
        scheduleReconnectOrFallback(runId, baseUrl);
      };
      return;
    }

    if (typeof XMLHttpRequest !== 'undefined') {
      const xhr = new XMLHttpRequest();
      xhrRef = xhr;
      let consumedLen = 0;
      let sseBuffer = '';

      const drainXhr = () => {
        if (closed) return;
        const text = typeof xhr.responseText === 'string' ? xhr.responseText : '';
        if (text.length > consumedLen) {
          const chunk = text.slice(consumedLen);
          consumedLen = text.length;
          sseBuffer = parseSseChunks(sseBuffer + chunk, (frame) => {
            applyFrame(frame.event, frame.data);
          });
        }
      };

      xhr.open('GET', streamUrl, true);
      xhr.setRequestHeader('Accept', 'text/event-stream');
      xhr.setRequestHeader('Cache-Control', 'no-cache');
      xhr.onprogress = () => drainXhr();
      xhr.onreadystatechange = () => {
        if (closed) return;
        if (xhr.readyState >= 3) {
          drainXhr();
        }
        if (xhr.readyState === 4 && !closed) {
          xhrRef = null;
          if (xhr.status === 404 && /Run not found/i.test(xhr.responseText || '')) {
            closed = true;
            cleanupTimers();
            callbacks.onError?.('Run not found.', null, null, null);
            return;
          }
          scheduleReconnectOrFallback(runId, baseUrl);
        }
      };
      xhr.onerror = () => {
        if (closed) return;
        xhrRef = null;
        scheduleReconnectOrFallback(runId, baseUrl);
      };
      xhr.ontimeout = () => {
        if (closed) return;
        xhrRef = null;
        scheduleReconnectOrFallback(runId, baseUrl);
      };
      xhr.send();
      return;
    }

    startPolling(runId, baseUrl);
  };

  void (async () => {
    try {
      const started = await startOrbCoderRun(payload);
      if (closed) {
        await stopOrbCoderRun(started.runId, started.baseUrl).catch(() => {});
        return;
      }
      activeRunId = started.runId;
      activeBaseUrl = started.baseUrl;
      lastSeq = started.run.seq;
      currentRun = cloneRunSnapshot(started.run);
      callbacks.onStarted?.(started.session, started.run);

      if (started.run.status !== 'running') {
        finishFromSnapshot(started.run, started.session, null);
        return;
      }

      const appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active' && !closed && activeRunId && activeBaseUrl) {
          retryCount = 0;
          if (!esRef && !xhrRef && !reconnectTimer) {
            connectSse(activeRunId, activeBaseUrl);
          }
        }
      });
      const origStop = cleanupTimers;
      cleanupTimers = () => {
        try {
          appStateSub.remove();
        } catch {}
        origStop();
      };

      connectSse(started.runId, started.baseUrl);
    } catch (err) {
      if (closed) return;
      closed = true;
      cleanupTimers();
      callbacks.onError?.(
        err instanceof Error ? err.message : 'Unable to start active coder.',
        null,
        null,
        null
      );
    }
  })();

  return {
    stop: async () => {
      if (closed) return;
      closed = true;
      cleanupTimers();
      if (activeRunId) {
        try {
          const stopped = await stopOrbCoderRun(activeRunId, activeBaseUrl);
          callbacks.onDone?.(stopped.run, stopped.session, stopped.state);
        } catch (err) {
          callbacks.onError?.(
            err instanceof Error ? err.message : 'Stopped coder run.',
            null,
            null,
            null
          );
        }
      }
    },
  };
}

export async function deleteOrbSession(sessionId: string): Promise<OrbBackendState> {
  const res = await apiRequest<{ ok: true; state: OrbBackendState }>(
    `/api/arlen/orb/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' }
  );
  return res.state;
}

export async function clearOrbSessions(serverId?: string): Promise<OrbBackendState> {
  const qs = serverId ? `?serverId=${encodeURIComponent(serverId)}` : '';
  const res = await apiRequest<{ ok: true; state: OrbBackendState }>(
    `/api/arlen/orb/sessions${qs}`,
    { method: 'DELETE' }
  );
  return res.state;
}

/**
 * Re-attaches to an already-running Orb coder run on the server when the user
 * leaves a chat and reopens it. Fetches the latest server snapshot immediately
 * and continues polling/streaming until completion.
 */
export function attachToOrbRun(
  runId: string,
  callbacks: {
    onUpdate?: (run: OrbRunSnapshot) => void;
    onDone?: (
      run: OrbRunSnapshot,
      session: OrbSessionRecord | null,
      state: OrbBackendState | null
    ) => void;
    onError?: (message: string) => void;
  },
  baseUrlOverride?: string
): { close: () => void } {
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const poll = async () => {
    if (closed) return;
    try {
      const res = await pollOrbCoderRun(runId, baseUrlOverride);
      if (closed) return;
      callbacks.onUpdate?.(res.run);
      if (res.run.status !== 'running') {
        callbacks.onDone?.(res.run, res.session ?? null, res.state ?? null);
        return;
      }
      timer = setTimeout(() => void poll(), 900);
    } catch (err) {
      if (closed) return;
      callbacks.onError?.(err instanceof Error ? err.message : 'Unable to resume stream');
    }
  };

  void poll();

  return {
    close: () => {
      closed = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
