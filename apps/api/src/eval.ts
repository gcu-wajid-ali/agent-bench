import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAgent } from '@agent-bench/agent';
import { gradeRun, summariseGrades } from '@agent-bench/graders';
import type { EvalSummary, GoldenTask } from '@agent-bench/shared';

export function loadGoldenTasks(): GoldenTask[] {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../../../eval/golden/tasks.json');
  return JSON.parse(readFileSync(root, 'utf8')) as GoldenTask[];
}

export async function runGoldenEval(): Promise<EvalSummary> {
  const tasks = loadGoldenTasks();
  const results = [];

  for (const task of tasks) {
    const run = await runAgent({ prompt: task.prompt, planner: 'heuristic' });
    results.push(gradeRun(task, run));
  }

  return summariseGrades(results);
}
