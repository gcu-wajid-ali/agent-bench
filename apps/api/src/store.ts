import type { AgentRun, EvalSummary } from '@agent-bench/shared';

const runs = new Map<string, AgentRun>();
let lastEval: EvalSummary | null = null;

export const store = {
  saveRun(run: AgentRun): void {
    runs.set(run.id, run);
  },
  getRun(id: string): AgentRun | undefined {
    return runs.get(id);
  },
  listRuns(): AgentRun[] {
    return [...runs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  saveEval(summary: EvalSummary): void {
    lastEval = summary;
  },
  getEval(): EvalSummary | null {
    return lastEval;
  },
};
