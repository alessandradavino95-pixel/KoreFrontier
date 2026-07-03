/** Test WS via Vite dev proxy (5173/ws -> 8787) */
import { appendFileSync } from 'fs';
import { join } from 'path';
import WebSocket from 'ws';
import { BASE_SYSTEM_PROMPT } from '../agent/systemPrompt';
import { TOOL_DECLARATIONS } from '../agent/tools';

const LOG = join(__dirname, '../debug-e56d44.log');
function log(message: string, data: Record<string, unknown>, hypothesisId: string) {
  appendFileSync(
    LOG,
    `${JSON.stringify({
      sessionId: 'e56d44',
      timestamp: Date.now(),
      location: 'server/test-ws-vite.ts',
      message,
      data,
      hypothesisId,
      runId: 'vite-ws-smoke',
    })}\n`,
  );
}

const url = process.argv[2] ?? 'ws://127.0.0.1:5173/ws';
const ws = new WebSocket(url);
let setupComplete = false;

ws.on('open', () => {
  log('ws open', { url }, 'H1');
  ws.send(
    JSON.stringify({
      setup: {
        model: 'models/gemini-3.1-flash-live-preview',
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
          },
        },
        systemInstruction: { parts: [{ text: BASE_SYSTEM_PROMPT }] },
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
    }),
  );
  log('full setup sent', { toolCount: TOOL_DECLARATIONS.length }, 'H2');
});

ws.on('message', (raw) => {
  const text = raw.toString();
  try {
    const msg = JSON.parse(text);
    log('gemini message', {
      keys: Object.keys(msg),
      setupComplete: Boolean(msg.setupComplete),
      hasError: Boolean(msg.error),
      errorMsg: typeof msg.error === 'object' ? (msg.error as { message?: string }).message : msg.error,
    }, 'H2');
    if (msg.setupComplete) {
      setupComplete = true;
      ws.close();
      process.exit(0);
    }
    if (msg.error) {
      process.exit(1);
    }
  } catch {
    log('non-json', { preview: text.slice(0, 120) }, 'H2');
  }
});

ws.on('error', (err) => {
  log('ws error', { error: err.message, url }, 'H1');
  process.exit(1);
});

ws.on('close', (code, reason) => {
  log('ws close', { code, reason: reason.toString(), setupComplete }, 'H1');
});

setTimeout(() => {
  log('timeout', { setupComplete, url }, 'H1');
  process.exit(setupComplete ? 0 : 1);
}, 25000);
