import type { McpHost } from '@agent-bench/mcp-host';
import { createId, type TraceStep } from '@agent-bench/shared';
import {
  REFUSE_TOOL,
  SYSTEM_PROMPT,
  chatWithTools,
  getOllamaConfig,
  parseToolArguments,
  resolveToolCalls,
  toOllamaTools,
  type OllamaMessage,
} from './ollama.js';

function preview(text: string, max = 280): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > max ? `${compact.slice(0, max)}…` : compact;
}

function step(
  kind: TraceStep['kind'],
  label: string,
  started: number,
  extra: Partial<TraceStep> = {},
): TraceStep {
  const ended = Date.now();
  return {
    id: createId('step'),
    kind,
    label,
    startedAt: new Date(started).toISOString(),
    endedAt: new Date(ended).toISOString(),
    durationMs: ended - started,
    ok: extra.ok ?? true,
    ...extra,
  };
}

export interface LlmLoopResult {
  status: 'ok' | 'refused' | 'error';
  answer: string;
  steps: TraceStep[];
  toolsUsed: string[];
}

/**
 * prompt → LLM (Ollama) → optional tool calls → answer
 */
export async function runLlmToolLoop(options: {
  prompt: string;
  host: McpHost;
  maxTurns?: number;
}): Promise<LlmLoopResult> {
  const maxTurns = options.maxTurns ?? 4;
  const steps: TraceStep[] = [];
  const toolsUsed: string[] = [];
  const config = getOllamaConfig();

  await options.host.connect();
  const mcpTools = await options.host.listToolDefs();
  const toolDefs = [...mcpTools, REFUSE_TOOL];
  const ollamaTools = toOllamaTools(toolDefs);

  const messages: OllamaMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: options.prompt },
  ];

  steps.push(
    step('plan', 'Use LLM planner (Ollama)', Date.now(), {
      detail: `model=${config.model} tools=${toolDefs.map((tool) => tool.name).join(', ')}`,
    }),
  );

  for (let turn = 0; turn < maxTurns; turn += 1) {
    const llmStarted = Date.now();
    let assistant: OllamaMessage;
    try {
      assistant = await chatWithTools({
        config,
        messages,
        tools: ollamaTools,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      steps.push(step('error', 'LLM call failed', llmStarted, { detail: message, ok: false }));
      return { status: 'error', answer: message, steps, toolsUsed };
    }

    const toolCalls = resolveToolCalls(assistant);
    const parsedFromText =
      !(assistant.tool_calls && assistant.tool_calls.length) && toolCalls.length > 0;

    steps.push(
      step('llm', `LLM turn ${turn + 1}`, llmStarted, {
        detail: toolCalls.length
          ? `${parsedFromText ? 'parsed text tool_calls' : 'tool_calls'}=${toolCalls
              .map((call) => call.function.name)
              .join(', ')}`
          : preview(assistant.content || '(no content)'),
      }),
    );

    messages.push({
      role: 'assistant',
      content: assistant.content ?? '',
      tool_calls: toolCalls.length ? toolCalls : undefined,
    });

    if (!toolCalls.length) {
      const answer = (assistant.content || '').trim() || 'No answer from model.';
      const refused = /not in the (design-system )?catalog|do not invent|cannot help with unknown/i.test(
        answer,
      );
      steps.push(
        step(refused ? 'refuse' : 'answer', refused ? 'Model refused' : 'Final answer', Date.now(), {
          detail: preview(answer, 400),
        }),
      );
      return {
        status: refused ? 'refused' : 'ok',
        answer,
        steps,
        toolsUsed,
      };
    }

    for (const call of toolCalls) {
      const toolName = call.function.name;
      const args = parseToolArguments(call.function.arguments);
      const toolStarted = Date.now();

      if (toolName === 'refuse') {
        const reason =
          typeof args.reason === 'string' && args.reason.trim()
            ? args.reason.trim()
            : 'Request is outside the design-system catalog.';
        toolsUsed.push('refuse');
        steps.push(
          step('refuse', 'LLM called refuse', toolStarted, {
            toolName: 'refuse',
            args,
            detail: reason,
          }),
        );
        return { status: 'refused', answer: reason, steps, toolsUsed };
      }

      toolsUsed.push(toolName);
      try {
        const result = await options.host.callTool(toolName, args);
        steps.push(
          step('tool', `Call ${toolName}`, toolStarted, {
            toolName,
            args,
            resultPreview: preview(result.text),
            ok: result.ok,
            detail: result.isError ? 'Tool returned an error payload' : undefined,
          }),
        );
        messages.push({
          role: 'tool',
          tool_name: toolName,
          content: result.text,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        steps.push(
          step('error', `Call ${toolName} failed`, toolStarted, {
            toolName,
            args,
            detail: message,
            ok: false,
          }),
        );
        return { status: 'error', answer: message, steps, toolsUsed };
      }
    }
  }

  const answer = 'Stopped after max LLM tool turns without a final answer.';
  steps.push(step('error', 'Max turns reached', Date.now(), { detail: answer, ok: false }));
  return { status: 'error', answer, steps, toolsUsed };
}
