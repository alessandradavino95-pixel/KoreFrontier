import { DialogEngine } from './dialogEngine';
import { BASE_SYSTEM_PROMPT, CALL_START_TRIGGER } from './systemPrompt';
import {
  TOOL_DECLARATIONS,
  handleToolCall,
  toolResponseToContext,
} from './tools';
import { INPUT_SAMPLE_RATE, type AudioPipelineLike } from './audio.types';
import type { AgentStatus, TranscriptEntry } from '../types';

const DEFAULT_MODEL = 'models/gemini-3.1-flash-live-preview';
const FALLBACK_MODEL = 'models/gemini-live-2.5-flash-preview';
const SETUP_TIMEOUT_MS = 15000;
const MAX_PENDING_AUDIO_CHUNKS = 32;

export interface GeminiSessionCallbacks {
  onStatusChange: (status: AgentStatus) => void;
  onTranscript: (entry: TranscriptEntry) => void;
  onError: (error: string) => void;
}

export interface GeminiSessionOptions extends GeminiSessionCallbacks {
  proxyUrl: string;
  audio: AudioPipelineLike;
  model?: string;
}

export class GeminiLiveSession {
  private ws: WebSocket | null = null;
  private engine = new DialogEngine();
  private audio: AudioPipelineLike;
  private callbacks: GeminiSessionCallbacks;
  private proxyUrl: string;
  private model: string;
  private connected = false;
  private setupComplete = false;
  private greetingTurnComplete = false;
  private pendingAudioChunks: string[] = [];
  private transcriptCounter = 0;
  private agentTranscriptBuffer = '';
  private userTranscriptBuffer = '';
  private connectResolve?: () => void;
  private connectReject?: (err: Error) => void;
  private setupTimeoutId?: ReturnType<typeof setTimeout>;

  constructor(options: GeminiSessionOptions) {
    this.callbacks = options;
    this.proxyUrl = options.proxyUrl;
    this.audio = options.audio;
    this.model = options.model ?? DEFAULT_MODEL;
  }

  async connect(): Promise<void> {
    this.engine.reset();
    this.greetingTurnComplete = false;
    this.pendingAudioChunks = [];
    this.callbacks.onStatusChange('elaborazione');

    const setupPromise = new Promise<void>((resolve, reject) => {
      this.connectResolve = resolve;
      this.connectReject = reject;
    });

    this.setupTimeoutId = setTimeout(() => {
      if (!this.setupComplete) {
        this.callbacks.onError('Timeout connessione Gemini. Verifica proxy attivo e API key in .env.');
        this.rejectConnect(new Error('Timeout connessione Gemini'));
      }
    }, SETUP_TIMEOUT_MS);

    const audioInit = this.audio.initialize((base64Pcm) => {
      this.sendAudioInput(base64Pcm);
    });

    const wsConnect = this.openWebSocket();

    try {
      await Promise.all([audioInit, wsConnect]);
      await setupPromise;
    } catch (err) {
      this.clearSetupTimeout();
      throw err;
    }
  }

  private rejectConnect(err: Error): void {
    this.clearSetupTimeout();
    if (this.connectReject) {
      this.connectReject(err);
      this.connectResolve = undefined;
      this.connectReject = undefined;
    }
  }

  private resolveConnect(): void {
    this.clearSetupTimeout();
    if (this.connectResolve) {
      this.connectResolve();
      this.connectResolve = undefined;
      this.connectReject = undefined;
    }
  }

  private clearSetupTimeout(): void {
    if (this.setupTimeoutId !== undefined) {
      clearTimeout(this.setupTimeoutId);
      this.setupTimeoutId = undefined;
    }
  }

  private openWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.proxyUrl);

        this.ws.onopen = () => {
          this.connected = true;
          this.sendSetup();
          resolve();
        };

        this.ws.onmessage = (event) => {
          void this.handleRawMessage(event.data);
        };

        this.ws.onerror = () => {
          this.callbacks.onError('Errore connessione al server proxy. Verifica che avvia-web.bat sia aperto.');
          this.rejectConnect(new Error('WebSocket error'));
          reject(new Error('WebSocket error'));
        };

        this.ws.onclose = (ev) => {
          this.connected = false;
          if (!this.setupComplete) {
            this.callbacks.onError('Connessione chiusa prima del setup. Avvia il proxy con avvia-web.bat.');
            this.rejectConnect(new Error(`WebSocket closed: ${ev.code}`));
            reject(new Error(`WebSocket closed: ${ev.code}`));
          }
          this.setupComplete = false;
          this.greetingTurnComplete = false;
          this.pendingAudioChunks = [];
          this.callbacks.onStatusChange('idle');
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  private async handleRawMessage(data: string | ArrayBuffer | Blob): Promise<void> {
    let raw: string;
    if (typeof data === 'string') {
      raw = data;
    } else if (data instanceof Blob) {
      raw = await data.text();
    } else {
      raw = new TextDecoder().decode(data);
    }
    this.handleMessage(raw);
  }

  private sendSetup(): void {
    const setup = {
      setup: {
        model: this.model,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Aoede' },
            },
          },
        },
        systemInstruction: {
          parts: [{ text: BASE_SYSTEM_PROMPT }],
        },
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
    };
    this.ws?.send(JSON.stringify(setup));
  }

  private sendOpeningGreeting(): void {
    this.ws?.send(
      JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text: CALL_START_TRIGGER }] }],
          turnComplete: true,
        },
      }),
    );
    this.callbacks.onStatusChange('elaborazione');
  }

  private sendAudioInput(base64Pcm: string): void {
    if (!this.setupComplete) {
      if (this.pendingAudioChunks.length < MAX_PENDING_AUDIO_CHUNKS) {
        this.pendingAudioChunks.push(base64Pcm);
      }
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          audio: {
            mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
            data: base64Pcm,
          },
        },
      }),
    );
  }

  private flushPendingAudio(): void {
    if (!this.setupComplete || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const chunks = this.pendingAudioChunks;
    this.pendingAudioChunks = [];
    for (const chunk of chunks) {
      this.sendAudioInput(chunk);
    }
  }

  private beginAgentSpeech(): void {
    this.audio.pauseInput();
    this.callbacks.onStatusChange('parla');
  }

  private endAgentSpeech(): void {
    this.audio.resumeInput();
    this.callbacks.onStatusChange('ascolto');
  }

  private startMicAfterGreeting(): void {
    if (this.greetingTurnComplete) return;
    this.greetingTurnComplete = true;
    if (this.audio.canCapture) {
      this.audio.startCapture();
      this.flushPendingAudio();
    }
    this.callbacks.onStatusChange('ascolto');
  }

  sendTextInput(text: string): void {
    if (!this.setupComplete || !this.ws) return;
    this.addTranscript('user', text);
    this.ws.send(
      JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text }] }],
          turnComplete: true,
        },
      }),
    );
    this.callbacks.onStatusChange('elaborazione');
  }

  private sendToolResponses(
    functionCalls: Array<{ id?: string; name: string; args?: Record<string, unknown> | string }>,
  ): void {
    const functionResponses = functionCalls.map((fc) => {
      let args: Record<string, unknown> = {};
      if (typeof fc.args === 'string') {
        try {
          args = JSON.parse(fc.args) as Record<string, unknown>;
        } catch {
          args = {};
        }
      } else {
        args = (fc.args ?? {}) as Record<string, unknown>;
      }
      const result = handleToolCall(this.engine, fc.name, args);
      const context = toolResponseToContext(result);

      return {
        id: fc.id ?? `${fc.name}-${Date.now()}`,
        name: fc.name,
        response: {
          ...result,
          contesto: context,
        },
      };
    });

    this.ws?.send(
      JSON.stringify({
        toolResponse: { functionResponses },
      }),
    );
    this.callbacks.onStatusChange('elaborazione');
  }

  private addTranscript(role: 'user' | 'agent', text: string): void {
    if (!text.trim()) return;
    this.transcriptCounter += 1;
    this.callbacks.onTranscript({
      id: `${role}-${this.transcriptCounter}`,
      role,
      text: text.trim(),
      timestamp: Date.now(),
    });
  }

  private flushAgentTranscript(): void {
    if (this.agentTranscriptBuffer.trim()) {
      this.addTranscript('agent', this.agentTranscriptBuffer);
    }
    this.agentTranscriptBuffer = '';
  }

  private flushUserTranscript(): void {
    if (this.userTranscriptBuffer.trim()) {
      this.addTranscript('user', this.userTranscriptBuffer);
    }
    this.userTranscriptBuffer = '';
  }

  private onSetupComplete(): void {
    this.setupComplete = true;
    this.flushPendingAudio();
    this.sendOpeningGreeting();
    this.resolveConnect();
  }

  private handleMessage(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.setupComplete) {
      this.onSetupComplete();
      return;
    }

    if (msg.serverContent) {
      const serverContent = msg.serverContent as Record<string, unknown>;

      if (serverContent.inputTranscription) {
        const text = (serverContent.inputTranscription as { text?: string }).text;
        if (text) this.userTranscriptBuffer += text;
      }

      if (serverContent.outputTranscription) {
        const text = (serverContent.outputTranscription as { text?: string }).text;
        if (text) {
          this.agentTranscriptBuffer += text;
          this.beginAgentSpeech();
        }
      }

      if (serverContent.interrupted) {
        this.flushAgentTranscript();
        this.flushUserTranscript();
        this.audio.clearPlayback();
        this.audio.resumeInput();
        this.callbacks.onStatusChange('ascolto');
      }

      if (serverContent.turnComplete) {
        this.flushAgentTranscript();
        this.flushUserTranscript();
        if (!this.greetingTurnComplete) {
          this.startMicAfterGreeting();
        } else {
          this.endAgentSpeech();
        }
      }

      const modelTurn = serverContent.modelTurn as { parts?: Array<Record<string, unknown>> } | undefined;
      if (modelTurn?.parts) {
        for (const part of modelTurn.parts) {
          if (part.inlineData) {
            const data = (part.inlineData as { data?: string }).data;
            if (data) {
              this.beginAgentSpeech();
              this.audio.enqueueOutputPcm(data);
            }
          }
        }
      }
    }

    if (msg.toolCall) {
      const toolCall = msg.toolCall as {
        functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> | string }>;
      };
      if (toolCall.functionCalls?.length) {
        this.sendToolResponses(toolCall.functionCalls);
      }
    }

    const serverContentForTools = msg.serverContent as Record<string, unknown> | undefined;
    const modelTurnForTools = serverContentForTools?.modelTurn as
      | { parts?: Array<{ functionCall?: { id?: string; name: string; args?: Record<string, unknown> | string } }> }
      | undefined;

    if (modelTurnForTools?.parts) {
      const calls = modelTurnForTools.parts
        .filter((p) => p.functionCall)
        .map((p) => ({
          id: p.functionCall!.id,
          name: p.functionCall!.name,
          args: p.functionCall!.args,
        }));
      if (calls.length > 0) {
        this.sendToolResponses(calls);
      }
    }
  }

  async disconnect(): Promise<void> {
    this.clearSetupTimeout();
    this.audio.stopCapture();
    await this.audio.dispose();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.setupComplete = false;
    this.greetingTurnComplete = false;
    this.pendingAudioChunks = [];
    this.agentTranscriptBuffer = '';
    this.userTranscriptBuffer = '';
    this.connectResolve = undefined;
    this.connectReject = undefined;
    this.callbacks.onStatusChange('idle');
  }

  isConnected(): boolean {
    return this.connected && this.setupComplete;
  }

  getEngine(): DialogEngine {
    return this.engine;
  }
}

export { DEFAULT_MODEL, FALLBACK_MODEL };
