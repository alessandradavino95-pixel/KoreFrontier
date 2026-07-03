/** Quick smoke test: proxy WS + Gemini setup handshake */
import { appendFileSync } from 'fs';
import { join } from 'path';
import WebSocket from 'ws';

const LOG = join(__dirname, '../debug-e56d44.log');
function log(message: string, data: Record<string, unknown>, hypothesisId: string) {
  appendFileSync(
    LOG,
    `${JSON.stringify({
      sessionId: 'e56d44',
      timestamp: Date.now(),
      location: 'server/test-ws.ts',
      message,
      data,
      hypothesisId,
      runId: 'ws-smoke',
    })}\n`,
  );
}

const ws = new WebSocket('ws://127.0.0.1:8787');
let setupComplete = false;

ws.on('open', () => {
  log('ws open to local proxy', {}, 'H3');
  ws.send(
    JSON.stringify({
      setup: {
        model: 'models/gemini-3.1-flash-live-preview',
        generationConfig: { responseModalities: ['AUDIO'] },
      },
    }),
  );
});

ws.on('message', (raw) => {
  const text = raw.toString();
  try {
    const msg = JSON.parse(text);
    log('gemini message', {
      keys: Object.keys(msg),
      setupComplete: Boolean(msg.setupComplete),
      hasError: Boolean(msg.error),
      errorMsg: msg.error?.message ?? msg.error ?? null,
    }, 'H3');
    if (msg.setupComplete) {
      setupComplete = true;
      log('setupComplete from gemini via proxy', {}, 'H3');
      ws.close();
      process.exit(0);
    }
    if (msg.error) {
      log('gemini error via proxy', { error: msg.error }, 'H3');
      ws.close();
      process.exit(1);
    }
  } catch {
    log('non-json message', { preview: text.slice(0, 200) }, 'H3');
  }
});

ws.on('error', (err) => {
  log('ws error', { error: err.message }, 'H3');
  process.exit(1);
});

setTimeout(() => {
  log('ws smoke timeout', { setupComplete }, 'H3');
  process.exit(setupComplete ? 0 : 1);
}, 20000);
