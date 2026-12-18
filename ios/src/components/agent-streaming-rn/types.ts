export interface DiffLine {
  type: 'context' | 'add' | 'del';
  lineNumber?: number;
  content: string;
}

export type AgentEvent =
  | {
      id: string;
      kind: 'working';
      status: 'active' | 'done' | 'compacting';
      label?: string;
      durationLabel?: string;
    }
  | {
      id: string;
      kind: 'thinking';
      status: 'active' | 'done';
      content: string;
      durationLabel?: string;
    }
  | {
      id: string;
      kind: 'subagent';
      status: 'active' | 'done';
      name: string;
      detail: string;
      color: string;
    }
  | {
      id: string;
      kind: 'skill';
      status: 'active' | 'done';
      name: string;
    }
  | {
      id: string;
      kind: 'edit';
      status: 'active' | 'done';
      fileName: string;
      additions: number;
      deletions: number;
      diff: DiffLine[];
    }
  | {
      id: string;
      kind: 'step';
      status: 'active' | 'done' | 'error';
      label: string;
      doneLabel?: string;
      detail?: string;
      output?: string;
      durationLabel?: string;
    }
  | {
      id: string;
      kind: 'problem';
      message: string;
      details?: string;
      recoverable?: boolean;
    }
  | {
      id: string;
      kind: 'message';
      status: 'streaming' | 'done';
      markdown: string;
    };
