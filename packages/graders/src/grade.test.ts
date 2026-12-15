import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AgentRun, GoldenTask } from '@agent-bench/shared';
import { gradeRun } from './index.js';

const baseRun: AgentRun = {
  id: 'run_1',
  prompt: 'What props does the Button component accept?',
  status: 'ok',
  planner: 'heuristic',
  answer: '{"name":"Button"}',
  toolsUsed: ['get_component_api'],
  createdAt: new Date().toISOString(),
  durationMs: 12,
  steps: [
    {
      id: 'step_1',
      kind: 'tool',
      label: 'Call get_component_api',
      toolName: 'get_component_api',
      args: { name: 'Button' },
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationMs: 5,
      ok: true,
    },
  ],
};

test('grades a successful tool run', () => {
  const task: GoldenTask = {
    id: 'button-api',
    prompt: baseRun.prompt,
    expectedTools: ['get_component_api'],
    expectedArgs: { name: 'Button' },
    expectRefusal: false,
  };
  const grade = gradeRun(task, baseRun);
  assert.equal(grade.passed, true);
});

test('grades a refusal', () => {
  const task: GoldenTask = {
    id: 'refuse-wizard',
    prompt: 'What props does WizardPanel accept?',
    expectedTools: [],
    expectRefusal: true,
  };
  const run: AgentRun = {
    ...baseRun,
    status: 'refused',
    toolsUsed: [],
    steps: [],
    answer: 'not in catalog',
  };
  const grade = gradeRun(task, run);
  assert.equal(grade.passed, true);
});
