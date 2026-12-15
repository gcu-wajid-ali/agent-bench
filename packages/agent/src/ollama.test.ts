import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extractToolCallsFromContent,
  parseToolArguments,
  resolveToolCalls,
  toOllamaTools,
} from './ollama.js';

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

test('extractToolCallsFromContent parses name/parameters JSON', () => {
  const calls = extractToolCallsFromContent(
    '{"name": "get_component_api", "parameters": {"name": "Button"}}',
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.function.name, 'get_component_api');
  assert.deepEqual(calls[0]?.function.arguments, { name: 'Button' });
});

test('resolveToolCalls prefers native tool_calls', () => {
  const calls = resolveToolCalls({
    role: 'assistant',
    content: '{"name":"search_tokens","parameters":{"query":"color"}}',
    tool_calls: [
      {
        function: {
          name: 'list_components',
          arguments: {},
        },
      },
    ],
  });
  assert.equal(calls[0]?.function.name, 'list_components');
});
