import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planActions } from './planner.js';

test('plans get_component_api for Button props', () => {
  const actions = planActions('What props does the Button component accept?');
  assert.deepEqual(actions, [
    { type: 'tool', toolName: 'get_component_api', args: { name: 'Button' } },
  ]);
});

test('plans generate_usage for Modal example', () => {
  const actions = planActions('Show me a usage example for Modal');
  assert.deepEqual(actions, [
    { type: 'tool', toolName: 'generate_usage', args: { name: 'Modal' } },
  ]);
});

test('plans list_components', () => {
  const actions = planActions('List the available components');
  assert.deepEqual(actions, [{ type: 'tool', toolName: 'list_components', args: {} }]);
});

test('plans search_tokens for colour tokens', () => {
  const actions = planActions('Search design tokens for color');
  assert.deepEqual(actions, [
    { type: 'tool', toolName: 'search_tokens', args: { query: 'color' } },
  ]);
});

test('refuses fictional components', () => {
  const actions = planActions('What props does WizardPanel accept?');
  assert.equal(actions[0]?.type, 'refuse');
});

test('plans get_component_api for Accordion props', () => {
  const actions = planActions('What props does Accordion accept?');
  assert.deepEqual(actions, [
    { type: 'tool', toolName: 'get_component_api', args: { name: 'Accordion' } },
  ]);
});

test('plans generate_usage for EmptyState example', () => {
  const actions = planActions('Show me a usage example for EmptyState');
  assert.deepEqual(actions, [
    { type: 'tool', toolName: 'generate_usage', args: { name: 'EmptyState' } },
  ]);
});

const NAVIGATION_CASES = [
  ['What props does Breadcrumbs accept?', 'get_component_api', 'Breadcrumbs'],
  ['Show me a usage example for Pagination', 'generate_usage', 'Pagination'],
  ['What props does SegmentedControl accept?', 'get_component_api', 'SegmentedControl'],
  ['Show me a usage example for Stepper', 'generate_usage', 'Stepper'],
] as const;

for (const [prompt, toolName, name] of NAVIGATION_CASES) {
  test(`plans ${toolName} for ${name}`, () => {
    assert.deepEqual(planActions(prompt), [{ type: 'tool', toolName, args: { name } }]);
  });
}

test('treats a colour question about Pagination as a component question', () => {
  assert.deepEqual(planActions('Which colour tokens does Pagination use?'), [
    { type: 'tool', toolName: 'get_component_api', args: { name: 'Pagination' } },
  ]);
});
