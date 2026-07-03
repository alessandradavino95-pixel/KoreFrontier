import {
  INPUT_SAMPLE_RATE,
  OUTPUT_SAMPLE_RATE,
  type AudioPipelineLike,
} from './audio.types';

/** Smaller buffer = lower capture latency (~43ms at 48kHz vs ~85ms at 4096). */
const CAPTURE_BUFFER_SIZE = 2048;

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export class WebAudioPipeline implements AudioPipelineLike {
  private inputContext: AudioContext | null = null;
  private outputContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private onAudioChunk?: (base64Pcm: string) => void;
  private capturing = false;
  private inputPaused = false;
  private nextPlayTime = 0;
  private scheduledSources: AudioBufferSourceNode[] = [];

  private _canCapture = false;
  get canCapture(): boolean {
    return this._canCapture;
  }

  async initialize(onAudioChunk: (base64Pcm: string) => void): Promise<void> {
    this.onAudioChunk = onAudioChunk;
    this.outputContext = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
    await this.outputContext.resume();

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.inputContext = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE });
      await this.inputContext.resume();
      this.sourceNode = this.inputContext.createMediaStreamSource(this.mediaStream);
      this.processor = this.inputContext.createScriptProcessor(CAPTURE_BUFFER_SIZE, 1, 1);

      this.processor.onaudioprocess = (event) => {
        if (!this.capturing || this.inputPaused) return;
        const input = event.inputBuffer.getChannelData(0);
        const int16 = new Int16Array(input.length);
        for (let i = 0; i < input.length; i++) {
          const s = Math.max(-1, Math.min(1, input[i]));
          int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        this.onAudioChunk?.(int16ToBase64(int16));
      };

      this.sourceNode.connect(this.processor);
      this.processor.connect(this.inputContext.destination);
      this._canCapture = true;
    } catch {
      this._canCapture = false;
    }
  }

  startCapture(): void {
    if (!this._canCapture) return;
    this.capturing = true;
    this.inputPaused = false;
    void this.inputContext?.resume();
    void this.outputContext?.resume();
  }

  stopCapture(): void {
    this.capturing = false;
    this.inputPaused = false;
  }

  pauseInput(): void {
    this.inputPaused = true;
  }

  resumeInput(): void {
    if (this.capturing) {
      this.inputPaused = false;
    }
  }

  clearPlayback(): void {
    for (const source of this.scheduledSources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    this.scheduledSources = [];
    this.nextPlayTime = 0;
  }

  enqueueOutputPcm(base64Data: string): void {
    if (!this.outputContext) return;

    try {
      const float32 = base64ToFloat32(base64Data);
      const buffer = this.outputContext.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE);
      buffer.copyToChannel(float32, 0);

      const source = this.outputContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.outputContext.destination);

      const now = this.outputContext.currentTime;
      if (this.nextPlayTime < now) {
        this.nextPlayTime = now;
      }
      source.onended = () => {
        const idx = this.scheduledSources.indexOf(source);
        if (idx >= 0) this.scheduledSources.splice(idx, 1);
      };
      source.start(this.nextPlayTime);
      this.scheduledSources.push(source);
      this.nextPlayTime += buffer.duration;
    } catch {
      // Skip malformed audio chunks
    }
  }

  async dispose(): Promise<void> {
    this.stopCapture();
    this.clearPlayback();
    this.processor?.disconnect();
    this.sourceNode?.disconnect();
    this.processor = null;
    this.sourceNode = null;

    this.mediaStream?.getTracks().forEach((track) => track.stop());
    this.mediaStream = null;

    if (this.inputContext) {
      await this.inputContext.close();
      this.inputContext = null;
    }
    if (this.outputContext) {
      await this.outputContext.close();
      this.outputContext = null;
    }
    this.nextPlayTime = 0;
    this._canCapture = false;
  }
}
