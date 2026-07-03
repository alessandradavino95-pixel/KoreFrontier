/** Try candidate Live API models and report which accepts setup */
import { appendFileSync } from 'fs';
import { join } from 'path';
import WebSocket from 'ws';

const LOG = join(__dirname, '../debug-e56d44.log');
const CANDIDATES = [
  'models/gemini-3.5-flash-live-preview',
  'models/gemini-3.5-flash-preview',
  'models/gemini-3.1-flash-live-preview',
  'models/gemini-3-flash-live-preview',
  'models/gemini-live-2.5-flash-preview',
  'models/gemini-2.0-flash-live-preview-04-09',
];

function log(message: string, data: Record<string, unknown>) {
  appendFileSync(
    LOG,
    `${JSON.stringify({
      sessionId: 'e56d44',
      timestamp: Date.now(),
      location: 'server/test-models.ts',
      message,
      data,
      hypothesisId: 'H7',
      runId: 'model-scan',
    })}\n`,
  );
}

function tryModel(model: string): Promise<{ model: string; ok: boolean; reason?: string }> {
  return new Promise((resolve) => {
    const ws = new WebSocket('ws://127.0.0.1:8787');
    let done = false;
    const finish = (ok: boolean, reason?: string) => {
      if (done) return;
      done = true;
      try {
        ws.close();
      } catch {
        // ignore
      }
      resolve({ model, ok, reason });
    };

    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          setup: {
            model,
            generationConfig: { responseModalities: ['AUDIO'] },
          },
        }),
      );
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.setupComplete) finish(true);
        if (msg.error) finish(false, JSON.stringify(msg.error));
      } catch {
        // ignore
      }
    });

    ws.on('close', (_code, reason) => {
      if (!done) finish(false, reason.toString());
    });

    ws.on('error', (err) => finish(false, err.message));
    setTimeout(() => finish(false, 'timeout'), 8000);
  });
}

async function main() {
  for (const model of CANDIDATES) {
    log('trying model', { model });
    const result = await tryModel(model);
    log('model result', result);
    console.log(`${result.ok ? 'OK' : 'FAIL'} ${model} ${result.reason ?? ''}`);
    if (result.ok) {
      process.exit(0);
    }
  }
  process.exit(1);
}

main();
