import Constants from 'expo-constants';
import { AudioPipeline } from './audio';
import { GeminiLiveSession, type GeminiSessionCallbacks } from './gemini';

export function createNativeGeminiSession(
  callbacks: GeminiSessionCallbacks,
  model?: string,
): GeminiLiveSession {
  const proxyUrl =
    (Constants.expoConfig?.extra?.proxyUrl as string) ?? 'ws://10.0.2.2:8787';

  return new GeminiLiveSession({
    ...callbacks,
    proxyUrl,
    audio: new AudioPipeline(),
    model,
  });
}
