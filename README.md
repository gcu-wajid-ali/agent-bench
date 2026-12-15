# Agent Bench

Local-first **AI agent workbench** for tool use, traces, and CI evals.

**Stack:** TypeScript · React · Vite · Express · MCP (`@modelcontextprotocol/sdk`) · Ollama · Zod · Node workspaces · GitHub Actions

Two planners:

1. **LLM (default when Ollama is up):** `prompt → Ollama → tool calls → answer`
2. **Heuristic (CI fallback):** keyword planner so golden evals stay deterministic offline

Built as original portfolio work — **not affiliated with any employer**.

## Why this repo

| Capability | What you can inspect |
| --- | --- |
| LLM tool use | Ollama chooses MCP tools from the user prompt |
| Heuristic fallback | Same tools without a model (CI / offline) |
| Traces | Plan, LLM turns, tool args, result preview, timings |
| Refusal | Invented components are rejected, not hallucinated |
| Evals | 10 golden tasks graded in CI (heuristic mode) |

## Packages

| Package | Role |
| --- | --- |
| `@agent-bench/tools-mcp` | Built-in MCP server (list/API/usage/tokens) |
| `@agent-bench/mcp-host` | Stdio MCP client |
| `@agent-bench/agent` | Planner + runner |
| `@agent-bench/graders` | Tool sequence / args / refusal graders |
| `@agent-bench/api` | Express API for runs + eval |
| `@agent-bench/web` | Trace UI |

## Quick start

```bash
npm install
npm run build
npm test
npm run eval
```

### LLM mode (prompt → LLM → tools)

```bash
# install + start Ollama, then:
ollama pull llama3.2
ollama serve

# optional overrides
export AGENT_PLANNER=llm          # auto | llm | heuristic
export OLLAMA_HOST=http://127.0.0.1:11434
export OLLAMA_MODEL=llama3.2
```

With Ollama running, `AGENT_PLANNER=auto` (default) uses the LLM path. Without Ollama it falls back to the heuristic planner.

### API + UI

```bash
# terminal 1
npm run dev:api

# terminal 2
npm run dev:web
```

Open [http://localhost:5173](http://localhost:5173).

API health (shows planner + Ollama status): [http://localhost:8787/health](http://localhost:8787/health)

## Example tasks

- `What props does the Button component accept?` → `get_component_api`
- `Show me a usage example for Modal` → `generate_usage`
- `List the available components` → `list_components`
- `Search design tokens for color` → `search_tokens`
- `What props does WizardPanel accept?` → refuse

## Optional: use Folio DS MCP

By default Agent Bench starts its built-in tools MCP server.

To point at your local [Folio DS](https://github.com/gcu-wajid-ali/folio-ds) server instead:

```bash
export FOLIO_MCP_PATH=/absolute/path/to/folio-ds/packages/mcp-server/dist/index.js
npm run dev:api
```

## Architecture

```text
Web UI ──► API ──► Agent
                      │
          ┌───────────┴───────────┐
          ▼                       ▼
     Ollama LLM              Heuristic planner
   (tool_calls)              (keyword rules)
          │                       │
          └───────────┬───────────┘
                      ▼
                   MCP host ──► tools-mcp (or Folio DS)
                      │
                      ▼
                   Graders ◄── eval/golden/tasks.json
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build all packages |
| `npm test` | Unit tests |
| `npm run eval` | Run golden set (fails CI on regressions) |
| `npm run typecheck` | TypeScript checks |

## License

MIT © Wajid Ali
