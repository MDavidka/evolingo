export type SessionStatus = 'running' | 'needs-input' | 'idle' | 'failed' | 'done' | 'archived';
export type PermissionMode = 'ask' | 'auto-edit' | 'autonomous';
export type FeedAgent = 'main' | 'tests' | 'docs';

export interface DiffLine { t: '+' | '-' | ' '; text: string }
export interface DiffHunk {
  id: string;
  header: string;
  lines: DiffLine[];
  state: 'pending' | 'accepted' | 'rejected';
  comments: string[];
}
export interface DiffFile { path: string; hunks: DiffHunk[] }
export interface FeedItem { id: string; agent: FeedAgent; kind: string; text: string; time: string }
export interface Checkpoint { id: string; label: string; time: string }
export interface CheckResult { name: string; ok: boolean }

export interface CloudSession {
  id: string;
  title: string;
  repo: string;
  branch: string;
  status: SessionStatus;
  updatedLabel: string;
  additions: number;
  deletions: number;
  filesChanged: number;
  stack: string;
  hue: string;
  model: string;
  permission: PermissionMode;
  pinned: boolean;
  queued: boolean;
  dryRun: boolean;
  warm: boolean;
  hasPreview: boolean;
  conflict: boolean | 'mine';
  project: string | null;
  elapsedSec: number;
  contextPct: number;
  dirty: number;
  cpu: number;
  ramMb: number;
  port: number | null;
  currentStep: string;
  feed: FeedItem[];
  diff: DiffFile[];
  files: { path: string; content: string }[];
  checks: CheckResult[];
  checkpoints: Checkpoint[];
  audit: string[];
  skills: string[];
}

export const MODELS = ['Claude Code', 'OpenAI Codex', 'Antigravity', 'Cursor'] as const;

export const PERMISSION_LABELS: Record<PermissionMode, string> = {
  ask: 'Ask Every Time',
  'auto-edit': 'Auto-Edit Files',
  autonomous: 'Full Sandbox Autonomous',
};

export const STATUS_LABELS: Record<SessionStatus, string> = {
  running: 'Running',
  'needs-input': 'Needs Approval',
  idle: 'Idle',
  failed: 'Failed',
  done: 'Done',
  archived: 'Archived',
};

export const STATUS_COLORS: Record<SessionStatus, string> = {
  running: '#218347',
  'needs-input': '#946200',
  idle: '#626262',
  failed: '#C62828',
  done: '#101010',
  archived: '#858585',
};

export function makeSession(
  partial: Partial<CloudSession> & { id: string; title: string; repo: string }
): CloudSession {
  return {
    branch: 'main',
    status: 'idle',
    updatedLabel: 'just now',
    additions: 0,
    deletions: 0,
    filesChanged: 0,
    stack: '',
    hue: '#111111',
    model: MODELS[0],
    permission: 'ask',
    pinned: false,
    queued: false,
    dryRun: false,
    warm: false,
    hasPreview: false,
    conflict: false,
    project: null,
    elapsedSec: 0,
    contextPct: 0,
    dirty: 0,
    cpu: 0,
    ramMb: 0,
    port: null,
    currentStep: partial.currentStep ?? 'Ready',
    feed: [],
    diff: [],
    files: [],
    checks: [],
    checkpoints: [],
    audit: [],
    skills: [],
    ...partial,
  };
}

export function diffToText(session: CloudSession): string {
  const lines: string[] = [`# ${session.title} (${session.repo}@${session.branch})`, ''];
  for (const file of session.diff) {
    lines.push(`diff --git a/${file.path} b/${file.path}`);
    for (const hunk of file.hunks) {
      lines.push(hunk.header);
      for (const line of hunk.lines) lines.push(`${line.t}${line.text}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
