import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseToolArguments, toOllamaTools } from './ollama.js';

test('parseToolArguments accepts object and JSON string', () => {
  assert.deepEqual(parseToolArguments({ name: 'Button' }), { name: 'Button' });
  assert.deepEqual(parseToolArguments('{"name":"Modal"}'), { name: 'Modal' });
  assert.deepEqual(parseToolArguments('not-json'), {});
});

test('toOllamaTools maps MCP defs', () => {
  const tools = toOllamaTools([
    {
      name: 'get_component_api',
      description: 'Return props',
      inputSchema: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      },
    },
  ]);
  assert.equal(tools[0]?.type, 'function');
  assert.equal(tools[0]?.function.name, 'get_component_api');
});
