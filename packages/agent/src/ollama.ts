import type { McpToolDef } from '@agent-bench/mcp-host';

export interface OllamaConfig {
  host: string;
  model: string;
}

export interface OllamaToolCall {
  id?: string;
  type?: string;
  function: {
    name: string;
    arguments: Record<string, unknown> | string;
  };
}

export interface OllamaMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: OllamaToolCall[];
  tool_name?: string;
}

export interface OllamaChatResponse {
  message: OllamaMessage;
}

export function getOllamaConfig(): OllamaConfig {
  return {
    host: (process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434').replace(/\/$/, ''),
    model: process.env.OLLAMA_MODEL ?? 'llama3.2',
  };
}

export async function isOllamaAvailable(config = getOllamaConfig()): Promise<boolean> {
  try {
    const response = await fetch(`${config.host}/api/tags`, {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function toOllamaTools(defs: McpToolDef[]) {
  return defs.map((def) => ({
    type: 'function' as const,
    function: {
      name: def.name,
      description: def.description,
      parameters: def.inputSchema,
    },
  }));
}

export const REFUSE_TOOL: McpToolDef = {
  name: 'refuse',
  description:
    'Refuse the user request when it asks for an unknown component, invented API, or anything outside the design-system tools.',
  inputSchema: {
    type: 'object',
    properties: {
      reason: {
        type: 'string',
        description: 'Short refusal reason for the user',
      },
    },
    required: ['reason'],
  },
};

export function parseToolArguments(
  value: Record<string, unknown> | string | undefined,
): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return value;
}

function asToolCall(name: unknown, args: unknown): OllamaToolCall | null {
  if (typeof name !== 'string' || !name.trim()) return null;
  return {
    type: 'function',
    function: {
      name: name.trim(),
      arguments: parseToolArguments(args as Record<string, unknown> | string | undefined),
    },
  };
}

/**
 * Some local models print a tool request as JSON text instead of Ollama tool_calls.
 * Example: {"name":"get_component_api","parameters":{"name":"Button"}}
 */
export function extractToolCallsFromContent(content: string | undefined): OllamaToolCall[] {
  if (!content?.trim()) return [];

  const trimmed = content.trim();
  const candidates: string[] = [trimmed];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());

  const embedded = trimmed.match(/\{[\s\S]*"name"\s*:\s*"[^"]+"[\s\S]*\}/);
  if (embedded?.[0]) candidates.push(embedded[0]);

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      const calls: OllamaToolCall[] = [];

      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const record = item as Record<string, unknown>;

        if (record.function && typeof record.function === 'object') {
          const fn = record.function as Record<string, unknown>;
          const call = asToolCall(fn.name, fn.arguments ?? fn.parameters);
          if (call) calls.push(call);
          continue;
        }

        const call = asToolCall(
          record.name,
          record.arguments ?? record.parameters ?? record.args,
        );
        if (call) calls.push(call);
      }

      if (calls.length) return calls;
    } catch {
      // try next candidate
    }
  }

  return [];
}

export function resolveToolCalls(message: OllamaMessage): OllamaToolCall[] {
  const native = message.tool_calls ?? [];
  if (native.length) {
    return native.map((call) => ({
      ...call,
      function: {
        name: call.function.name,
        arguments: parseToolArguments(call.function.arguments),
      },
    }));
  }
  return extractToolCallsFromContent(message.content);
}

export async function chatWithTools(options: {
  config?: OllamaConfig;
  messages: OllamaMessage[];
  tools: ReturnType<typeof toOllamaTools>;
}): Promise<OllamaMessage> {
  const config = options.config ?? getOllamaConfig();
  const response = await fetch(`${config.host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      stream: false,
      messages: options.messages,
      tools: options.tools,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama chat failed (${response.status}): ${body}`);
  }

  const data = (await response.json()) as OllamaChatResponse;
  return data.message;
}

export const SYSTEM_PROMPT = `You are Agent Bench, a local tool-using assistant for a design system.

Rules:
- When you need data, call a tool with the native function-calling interface (tool_calls). Do not only print JSON.
- Available tools: list_components, get_component_api, generate_usage, search_tokens, refuse.
- If the user asks about a component that is not in the catalog, call refuse with a clear reason.
- Never invent props, components, or token values.
- After tool results arrive, reply with a short grounded answer in plain language (not another tool JSON).`;
