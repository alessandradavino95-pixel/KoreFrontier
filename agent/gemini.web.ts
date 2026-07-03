import { WebAudioPipeline } from './audio.web';
import { GeminiLiveSession, type GeminiSessionCallbacks } from './gemini';

export function resolveWebProxyUrl(): string {
  if (typeof window === 'undefined') {
    return 'ws://127.0.0.1:8787/ws';
  }
  // Dev locale: connessione diretta al proxy (evita problemi WS proxy Vite)
  if (import.meta.env?.DEV) {
    return 'ws://127.0.0.1:8787/ws';
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function createWebGeminiSession(
  callbacks: GeminiSessionCallbacks,
  model?: string,
): GeminiLiveSession {
  const proxyUrl = resolveWebProxyUrl();
  return new GeminiLiveSession({
    ...callbacks,
    proxyUrl,
    audio: new WebAudioPipeline(),
    model,
  });
}
