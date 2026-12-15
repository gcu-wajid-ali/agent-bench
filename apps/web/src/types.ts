export interface TraceStep {
  id: string;
  kind: 'plan' | 'llm' | 'tool' | 'answer' | 'refuse' | 'error';
  label: string;
  detail?: string;
  toolName?: string;
  args?: Record<string, unknown>;
  resultPreview?: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  ok: boolean;
}

export interface AgentRun {
  id: string;
  prompt: string;
  status: 'ok' | 'refused' | 'error';
  planner: 'heuristic' | 'llm';
  answer: string;
  steps: TraceStep[];
  toolsUsed: string[];
  createdAt: string;
  durationMs: number;
}

export interface EvalSummary {
  total: number;
  passed: number;
  failed: number;
  score: number;
  results: Array<{
    taskId: string;
    passed: boolean;
    score: number;
    checks: Array<{ name: string; passed: boolean; detail: string }>;
  }>;
}
