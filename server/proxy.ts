import { config } from 'dotenv';
import { createReadStream, existsSync, statSync } from 'fs';
import { createServer, IncomingMessage, ServerResponse } from 'http';
import { extname, join } from 'path';
import { WebSocketServer, WebSocket } from 'ws';

const ENV_PATH = join(__dirname, '../.env');
config({ path: ENV_PATH, override: true });

const PORT = parseInt(process.env.PROXY_PORT ?? '8787', 10);
const API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_WS_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const WEB_DIST = join(__dirname, '../web/dist');

const PLACEHOLDER_KEYS = new Set(['your_api_key_here', 'changeme', '']);
const trimmedKey = API_KEY?.trim() ?? '';

if (!trimmedKey || PLACEHOLDER_KEYS.has(trimmedKey)) {
  console.error(
    `GEMINI_API_KEY non configurata o ancora placeholder in ${ENV_PATH}.`,
  );
  console.error(
    'Apri .env, inserisci la chiave reale e salva il file (Ctrl+S) prima di riavviare.',
  );
  process.exit(1);
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
};

function serveStatic(req: IncomingMessage, res: ServerResponse): void {
  if (!existsSync(WEB_DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...CORS_HEADERS });
    res.end('KORə Gemini Live API Proxy\n');
    return;
  }

  let urlPath = req.url?.split('?')[0] ?? '/';
  if (urlPath === '/') {
    urlPath = '/index.html';
  }

  const filePath = join(WEB_DIST, urlPath);
  const resolvedDist = join(WEB_DIST, '/');

  if (!filePath.startsWith(resolvedDist)) {
    res.writeHead(403, CORS_HEADERS);
    res.end('Forbidden');
    return;
  }

  if (existsSync(filePath) && statSync(filePath).isFile()) {
    const ext = extname(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      ...CORS_HEADERS,
    });
    createReadStream(filePath).pipe(res);
    return;
  }

  const indexPath = join(WEB_DIST, 'index.html');
  if (existsSync(indexPath)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...CORS_HEADERS });
    createReadStream(indexPath).pipe(res);
    return;
  }

  res.writeHead(404, CORS_HEADERS);
  res.end('Not found');
}

const server = createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }
  const urlPath = req.url?.split('?')[0] ?? '/';
  if (urlPath === '/health' && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...CORS_HEADERS });
    if (req.method !== 'HEAD') {
      res.end('ok');
    } else {
      res.end();
    }
    return;
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(req, res);
    return;
  }
  res.writeHead(405, CORS_HEADERS);
  res.end('Method not allowed');
});

const wss = new WebSocketServer({ noServer: true });

function handleClientConnection(clientWs: WebSocket): void {
  const googleUrl = `${GEMINI_WS_URL}?key=${API_KEY}`;
  const googleWs = new WebSocket(googleUrl);
  const pendingFromClient: Array<{ data: WebSocket.RawData; isBinary: boolean }> = [];

  const flushPendingToGoogle = () => {
    for (const item of pendingFromClient) {
      googleWs.send(item.data, { binary: item.isBinary });
    }
    pendingFromClient.length = 0;
  };

  googleWs.on('open', () => {
    console.log('[proxy] Connesso a Gemini Live API');
    flushPendingToGoogle();
  });

  googleWs.on('message', (data, isBinary) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(data, { binary: isBinary });
    }
  });

  googleWs.on('error', (err) => {
    console.error('[proxy] Errore Google WS:', err.message);
    clientWs.close(1011, 'Google connection error');
  });

  googleWs.on('close', (code, reason) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.close(code, reason);
    }
  });

  clientWs.on('message', (data, isBinary) => {
    if (googleWs.readyState === WebSocket.OPEN) {
      googleWs.send(data, { binary: isBinary });
    } else if (googleWs.readyState === WebSocket.CONNECTING) {
      pendingFromClient.push({ data, isBinary });
    }
  });

  clientWs.on('close', () => {
    if (googleWs.readyState === WebSocket.OPEN) {
      googleWs.close();
    }
    console.log('[proxy] Client disconnesso');
  });

  clientWs.on('error', (err) => {
    console.error('[proxy] Errore client WS:', err.message);
    googleWs.close();
  });
}

wss.on('connection', (clientWs) => {
  handleClientConnection(clientWs);
});

server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url ?? '/', `http://${request.headers.host}`).pathname;
  if (pathname === '/ws' || pathname === '/') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Porta ${PORT} gia in uso. Eseguire: npm run start-proxy (oppure taskkill /PID <pid> /F)`,
    );
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`KORə proxy in ascolto su ws://0.0.0.0:${PORT}/ws`);
  if (existsSync(WEB_DIST)) {
    console.log(`Web app servita su http://0.0.0.0:${PORT}/`);
  }
  console.log('Emulatore Android (legacy): ws://10.0.2.2:' + PORT);
  console.log('Device fisico (legacy): ws://<IP-LAN-PC>:' + PORT + '/ws');
});
