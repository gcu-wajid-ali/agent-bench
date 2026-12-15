import type { PlannerMode } from '@agent-bench/shared';
import { isOllamaAvailable } from './ollama.js';

export type PlannerSetting = 'auto' | PlannerMode;

export function getPlannerSetting(): PlannerSetting {
  const raw = (process.env.AGENT_PLANNER ?? 'auto').trim().toLowerCase();
  if (raw === 'llm' || raw === 'heuristic' || raw === 'auto') return raw;
  return 'auto';
}

export async function resolvePlannerMode(
  preferred?: PlannerSetting,
): Promise<{ mode: PlannerMode; reason: string }> {
  const setting = preferred ?? getPlannerSetting();

  if (setting === 'heuristic') {
    return { mode: 'heuristic', reason: 'AGENT_PLANNER=heuristic' };
  }

  if (setting === 'llm') {
    const up = await isOllamaAvailable();
    if (!up) {
      throw new Error(
        'AGENT_PLANNER=llm but Ollama is not reachable. Start Ollama or set AGENT_PLANNER=heuristic.',
      );
    }
    return { mode: 'llm', reason: 'AGENT_PLANNER=llm' };
  }

  const up = await isOllamaAvailable();
  if (up) {
    return { mode: 'llm', reason: 'Ollama available (auto)' };
  }
  return { mode: 'heuristic', reason: 'Ollama unavailable — heuristic fallback' };
}
