import { config } from 'dotenv';
import { appendFileSync } from 'fs';
import { join } from 'path';
import WebSocket from 'ws';

config({ path: join(__dirname, '../.env'), override: true });

const LOG = join(__dirname, '../debug-e56d44.log');
const API_KEY = process.env.GEMINI_API_KEY?.trim() ?? '';
const BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage';
const VERSIONS = ['v1alpha', 'v1beta'];
const CANDIDATES = [
  'models/gemini-3.5-flash-live-preview',
  'models/gemini-3.5-flash-preview',
  'models/gemini-3.5-flash',
  'models/gemini-3.1-flash-live-preview',
];

function log(message: string, data: Record<string, unknown>) {
  appendFileSync(
    LOG,
    `${JSON.stringify({ sessionId: 'e56d44', timestamp: Date.now(), location: 'server/test-models-direct.ts', message, data, hypothesisId: 'H7', runId: 'model-scan-v1alpha' })}\n`,
  );
}

function tryModel(version: string, model: string): Promise<boolean> {
  return new Promise((resolve) => {
    const url = `${BASE}.${version}.GenerativeService.BidiGenerateContent?key=${API_KEY}`;
    const ws = new WebSocket(url);
    let done = false;
    const finish = (ok: boolean, reason?: string) => {
      if (done) return;
      done = true;
      log('direct result', { version, model, ok, reason });
      try {
        ws.close();
      } catch {
        // ignore
      }
      resolve(ok);
    };
    ws.on('open', () => {
      ws.send(JSON.stringify({ setup: { model, generationConfig: { responseModalities: ['AUDIO'] } } }));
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
    ws.on('close', (_c, r) => {
      if (!done) finish(false, r.toString());
    });
    ws.on('error', (e) => finish(false, e.message));
    setTimeout(() => finish(false, 'timeout'), 8000);
  });
}

async function main() {
  for (const version of VERSIONS) {
    for (const model of CANDIDATES) {
      const ok = await tryModel(version, model);
      console.log(`${ok ? 'OK' : 'FAIL'} ${version} ${model}`);
      if (ok) process.exit(0);
    }
  }
  process.exit(1);
}

main();
