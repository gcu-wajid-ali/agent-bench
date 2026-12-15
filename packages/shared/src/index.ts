export type TraceKind = 'plan' | 'llm' | 'tool' | 'answer' | 'refuse' | 'error';

export type PlannerMode = 'heuristic' | 'llm';

export interface TraceStep {
  id: string;
  kind: TraceKind;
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
  planner: PlannerMode;
  answer: string;
  steps: TraceStep[];
  toolsUsed: string[];
  createdAt: string;
  durationMs: number;
}

export interface GoldenTask {
  id: string;
  prompt: string;
  expectedTools: string[];
  expectedArgs?: Record<string, unknown>;
  expectRefusal: boolean;
  notes?: string;
}

export interface GradeResult {
  taskId: string;
  passed: boolean;
  score: number;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
}

export interface EvalSummary {
  total: number;
  passed: number;
  failed: number;
  score: number;
  results: GradeResult[];
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
