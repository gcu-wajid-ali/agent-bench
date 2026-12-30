# Agent Bench

Local-first **AI agent workbench** for tool use, traces, and CI evals.

**Stack:** TypeScript · React · Vite · Express · Ollama (LLM tool calling) · MCP (`@modelcontextprotocol/sdk`) · Zod · Node workspaces · GitHub Actions

Two planners:

1. **LLM (default when Ollama is up):** `prompt → Ollama → tool calls → answer`
2. **Heuristic (CI fallback):** keyword planner so golden evals stay deterministic offline

Built as original portfolio work — **not affiliated with any employer**.

**Related project:** [Folio DS](https://github.com/gcu-wajid-ali/folio-ds) — cross-platform design system (tokens, React, React Native, Storybook, MCP) that Agent Bench can call as tools.

## Requirements

- Node.js **20+**
- npm
- Optional for LLM mode: [Ollama](https://ollama.com) + model `llama3.2` (or another tool-capable model)

Local clone path (this machine): `/Users/wajidali/Projects/agent-bench`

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
| `@agent-bench/agent` | Planner + runner (heuristic + Ollama LLM) |
| `@agent-bench/graders` | Tool sequence / args / refusal graders |
| `@agent-bench/api` | Express API for runs + eval |
| `@agent-bench/web` | Trace UI (blueprint / flight-recorder lab aesthetic) |

## Run Agent Bench

```bash
cd /Users/wajidali/Projects/agent-bench
# or: git clone https://github.com/gcu-wajid-ali/agent-bench.git && cd agent-bench

npm install
npm run build
npm test
npm run eval
```

### LLM mode (prompt → LLM → tools)

Agent Bench needs the **Ollama server**, not Docker. (`docker compose up -d` in the [RAG-Chatbot](https://github.com/gcu-wajid-ali/RAG-Chatbot) repo starts **ChromaDB** only — it does not start Ollama.)

```bash
# 1) Start the Ollama server first (leave this terminal open)
#    If you see "could not find ollama app", the server is not running yet.
ollama serve

# 2) In another terminal — pull a tool-capable model, then run Agent Bench
ollama pull llama3.2
curl http://127.0.0.1:11434/api/tags   # should return JSON if Ollama is up

export AGENT_PLANNER=llm          # auto | llm | heuristic
export OLLAMA_HOST=http://127.0.0.1:11434
export OLLAMA_MODEL=llama3.2
```

With Ollama running, `AGENT_PLANNER=auto` (default) uses the LLM path. Without Ollama it falls back to the heuristic planner.

### API + UI

```bash
cd /Users/wajidali/Projects/agent-bench

# terminal 1
npm run dev:api

# terminal 2
npm run dev:web
```

- UI: [http://localhost:5173](http://localhost:5173)
- API health (planner + Ollama status): [http://localhost:8787/health](http://localhost:8787/health)

### UI preview

Slate blueprint paper, charcoal type, cyan accents, and mono traces — distinct from warm portfolio demos.

![Agent Bench — task input, example prompts, run agent and golden eval](./docs/images/agent-bench-ui.png)

### Sample grounded answer

![Agent Bench — Modal usage example returned from generate_usage](./docs/images/agent-bench-answer.png)

## Run Folio DS (sibling design-system project)

```bash
cd /Users/wajidali/Projects/folio-ds
# or: git clone https://github.com/gcu-wajid-ali/folio-ds.git && cd folio-ds

npm install
npm run build
npm test
npm run storybook
```

Storybook: [http://localhost:6006](http://localhost:6006)

Build Folio MCP (needed if Agent Bench should use Folio tools):

```bash
cd /Users/wajidali/Projects/folio-ds
npm run build -w @folio-ds/mcp-server
```

Repo: [github.com/gcu-wajid-ali/folio-ds](https://github.com/gcu-wajid-ali/folio-ds)

## Connect both projects (Folio MCP → Agent Bench)

By default Agent Bench starts its **built-in** tools MCP server.

To use your local Folio DS MCP server instead:

```bash
# terminal A — Folio DS already built
# terminal B — Agent Bench API
export FOLIO_MCP_PATH=/Users/wajidali/Projects/folio-ds/packages/mcp-server/dist/index.js
export AGENT_PLANNER=llm   # optional
cd /Users/wajidali/Projects/agent-bench
npm run dev:api
```

Then open the Agent Bench UI and ask for component props / usage — tools resolve through Folio DS.

## Example tasks

- `What props does the Button component accept?` → `get_component_api`
- `Show me a usage example for Modal` → `generate_usage`
- `What props does Accordion accept?` → `get_component_api`
- `Show me a usage example for EmptyState` → `generate_usage`
- `What props does SegmentedControl accept?` → `get_component_api`
- `Show me a usage example for Pagination` → `generate_usage`
- `List the available components` → `list_components`
- `Search design tokens for color` → `search_tokens`
- `What props does WizardPanel accept?` → refuse

## Architecture

Agent Bench and [Voice AI](https://github.com/gcu-wajid-ali/voice-ai) share the same tool loop (API → Ollama or heuristic → MCP → traces/evals). The UIs stay distinct: Agent Bench is a blueprint / flight-recorder lab; Voice AI is a dark signal voice surface.

![Shared architecture — Agent Bench & Voice AI](./docs/images/shared-architecture.png)

```mermaid
flowchart TB
  AB["Agent Bench UI<br/>text prompt · blueprint lab"]
  VA["Voice AI UI<br/>STT mic · dark signal"]
  API["Express API"]
  LLM["Ollama LLM"]
  HEUR["Heuristic fallback"]
  MCP["MCP host"]
  TOOLS["MCP tools<br/>built-in or Folio DS"]
  EVAL["Traces · Graders · golden evals"]

  AB --> API
  VA --> API
  API --> LLM
  API --> HEUR
  LLM --> MCP
  HEUR --> MCP
  MCP --> TOOLS
  TOOLS --> EVAL
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build all packages |
| `npm test` | Unit tests |
| `npm run eval` | Run golden set (fails CI on regressions) |
| `npm run typecheck` | TypeScript checks |
| `npm run dev:api` | Express API on `:8787` |
| `npm run dev:web` | Vite UI on `:5173` |

## License

MIT © Wajid Ali
