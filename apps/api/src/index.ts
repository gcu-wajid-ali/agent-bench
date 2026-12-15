import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import { getOllamaConfig, getPlannerSetting, isOllamaAvailable, runAgent } from '@agent-bench/agent';
import { runGoldenEval } from './eval.js';
import { store } from './store.js';

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res) => {
  const ollama = getOllamaConfig();
  const ollamaUp = await isOllamaAvailable(ollama);
  res.json({
    ok: true,
    service: 'agent-bench-api',
    plannerSetting: getPlannerSetting(),
    ollama: { host: ollama.host, model: ollama.model, up: ollamaUp },
  });
});

app.get('/runs', (_req, res) => {
  res.json({ items: store.listRuns() });
});

app.get('/runs/:id', (req, res) => {
  const run = store.getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }
  res.json(run);
});

app.post('/runs', async (req, res) => {
  const parsed = z
    .object({
      prompt: z.string().min(3).max(2000),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const run = await runAgent({ prompt: parsed.data.prompt });
    store.saveRun(run);
    res.status(201).json(run);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: message });
  }
});

app.get('/eval', (_req, res) => {
  res.json({ summary: store.getEval() });
});

app.post('/eval', async (_req, res) => {
  try {
    const summary = await runGoldenEval();
    store.saveEval(summary);
    res.json(summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: message });
  }
});

app.listen(port, () => {
  console.log(`agent-bench api listening on http://localhost:${port}`);
});
