import { useMemo, useState, type FormEvent } from 'react';
import type { AgentRun, EvalSummary } from './types';

const EXAMPLES = [
  'What props does the Button component accept?',
  'Show me a usage example for Modal',
  'What props does Accordion accept?',
  'Show me a usage example for EmptyState',
  'What props does SegmentedControl accept?',
  'Show me a usage example for Pagination',
  'List the available components',
  'Search design tokens for colour',
  'What props does WizardPanel accept?',
];

const apiBase = import.meta.env.VITE_API_URL ?? '/api';

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? 'Request failed');
  }
  return data as T;
}

export function App() {
  const [prompt, setPrompt] = useState(EXAMPLES[0]);
  const [run, setRun] = useState<AgentRun | null>(null);
  const [evalSummary, setEvalSummary] = useState<EvalSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusLabel = useMemo(() => {
    if (!run) return 'Idle';
    if (run.status === 'ok') return 'Grounded';
    if (run.status === 'refused') return 'Refused';
    return 'Error';
  }, [run]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await postJson<AgentRun>('/runs', { prompt });
      setRun(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function onEval() {
    setBusy(true);
    setError(null);
    try {
      const summary = await postJson<EvalSummary>('/eval');
      setEvalSummary(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <div className="brand-lockup">
          <p className="brand">
            <span className="brand-mark" aria-hidden />
            Agent Bench
          </p>
          <span className="brand-meta">Flight recorder · local-first</span>
        </div>
        <h1>Agents that call tools, refuse unknowns, and score themselves.</h1>
        <p className="lede">
          MCP tool use, step traces, and golden-set evals in one workbench.
        </p>
        <div className="hero-actions">
          <a className="hero-cta" href="#task">
            Start a run
          </a>
          <p className="hero-note">
            With Ollama: <strong>prompt → LLM → tool calls</strong>. Without it, the heuristic
            planner keeps CI deterministic.
          </p>
        </div>
      </header>

      <main className="layout">
        <section className="panel" id="task">
          <form onSubmit={onSubmit} className="prompt-form">
            <label htmlFor="prompt">Task</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={4}
            />
            <div className="examples">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="chip"
                  onClick={() => setPrompt(example)}
                >
                  {example}
                </button>
              ))}
            </div>
            <div className="actions">
              <button type="submit" disabled={busy}>
                {busy ? 'Running (LLM can take 20–60s)…' : 'Run agent'}
              </button>
              <button type="button" className="secondary" onClick={onEval} disabled={busy}>
                Run golden eval
              </button>
            </div>
          </form>
          {error ? <p className="error">{error}</p> : null}
        </section>

        <section className="panel trace">
          <div className="trace-head">
            <h2>Trace</h2>
            <span className={`status status-${run?.status ?? 'idle'}`}>{statusLabel}</span>
          </div>

          {!run ? (
            <p className="empty">Run a task to see plan → tool → answer steps.</p>
          ) : (
            <>
              <p className="meta">
                {run.durationMs} ms · planner: {run.planner} · tools:{' '}
                {run.toolsUsed.join(', ') || 'none'}
              </p>
              <ol className="steps">
                {run.steps.map((step) => (
                  <li key={step.id} className={step.ok ? undefined : 'bad'}>
                    <div className="step-top">
                      <strong>{step.label}</strong>
                      <span>{step.durationMs} ms</span>
                    </div>
                    {step.toolName ? (
                      <code>
                        {step.toolName}
                        {step.args ? `(${JSON.stringify(step.args)})` : ''}
                      </code>
                    ) : null}
                    {step.resultPreview ? <p>{step.resultPreview}</p> : null}
                    {step.detail && !step.resultPreview ? <p>{step.detail}</p> : null}
                  </li>
                ))}
              </ol>
              <div className="answer">
                <h3>Answer</h3>
                <pre>{run.answer}</pre>
              </div>
            </>
          )}
        </section>

        {evalSummary ? (
          <section className="panel eval">
            <h2>Golden eval</h2>
            <p className="meta">
              {evalSummary.passed}/{evalSummary.total} passed · score{' '}
              {(evalSummary.score * 100).toFixed(0)}%
            </p>
            <ul>
              {evalSummary.results.map((result) => (
                <li key={result.taskId} className={result.passed ? 'pass' : 'fail'}>
                  <strong>{result.passed ? 'PASS' : 'FAIL'}</strong> {result.taskId}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  );
}