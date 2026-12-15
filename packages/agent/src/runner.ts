import { McpHost, defaultToolsCommand } from '@agent-bench/mcp-host';
import { createId, type AgentRun, type TraceStep } from '@agent-bench/shared';
import { planActions } from './planner.js';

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

export interface RunAgentOptions {
  prompt: string;
  host?: McpHost;
}

export async function runAgent(options: RunAgentOptions): Promise<AgentRun> {
  const startedAt = Date.now();
  const runId = createId('run');
  const steps: TraceStep[] = [];
  const toolsUsed: string[] = [];

  const ownedHost = !options.host;
  const command = defaultToolsCommand();
  const host = options.host ?? new McpHost(command);

  try {
    const planStarted = Date.now();
    const actions = planActions(options.prompt);
    steps.push(
      step('plan', 'Plan tool calls', planStarted, {
        detail: JSON.stringify(actions),
      }),
    );

    const refuse = actions.find((action) => action.type === 'refuse');
    if (refuse && refuse.type === 'refuse') {
      steps.push(
        step('refuse', 'Refuse unsupported request', Date.now(), {
          detail: refuse.reason,
        }),
      );
      return {
        id: runId,
        prompt: options.prompt,
        status: 'refused',
        answer: refuse.reason,
        steps,
        toolsUsed,
        createdAt: new Date(startedAt).toISOString(),
        durationMs: Date.now() - startedAt,
      };
    }

    await host.connect();

    const toolResults: string[] = [];
    for (const action of actions) {
      if (action.type !== 'tool') continue;
      const toolStarted = Date.now();
      toolsUsed.push(action.toolName);
      try {
        const result = await host.callTool(action.toolName, action.args);
        toolResults.push(result.text);
        steps.push(
          step('tool', `Call ${action.toolName}`, toolStarted, {
            toolName: action.toolName,
            args: action.args,
            resultPreview: preview(result.text),
            ok: result.ok,
            detail: result.isError ? 'Tool returned an error payload' : undefined,
          }),
        );
        if (!result.ok) {
          const answer = `Tool ${action.toolName} failed: ${preview(result.text, 400)}`;
          steps.push(step('error', 'Tool failure', Date.now(), { detail: answer, ok: false }));
          return {
            id: runId,
            prompt: options.prompt,
            status: 'error',
            answer,
            steps,
            toolsUsed,
            createdAt: new Date(startedAt).toISOString(),
            durationMs: Date.now() - startedAt,
          };
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        steps.push(
          step('error', `Call ${action.toolName} failed`, toolStarted, {
            toolName: action.toolName,
            args: action.args,
            detail: message,
            ok: false,
          }),
        );
        return {
          id: runId,
          prompt: options.prompt,
          status: 'error',
          answer: message,
          steps,
          toolsUsed,
          createdAt: new Date(startedAt).toISOString(),
          durationMs: Date.now() - startedAt,
        };
      }
    }

    const answer = toolResults.join('\n\n') || 'No tool output.';
    steps.push(
      step('answer', 'Return grounded answer', Date.now(), {
        detail: preview(answer, 400),
      }),
    );

    return {
      id: runId,
      prompt: options.prompt,
      status: 'ok',
      answer,
      steps,
      toolsUsed,
      createdAt: new Date(startedAt).toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } finally {
    if (ownedHost) {
      await host.close().catch(() => undefined);
    }
  }
}
