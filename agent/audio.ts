import {
  AudioContext,
  AudioBufferQueueSourceNode,
  AudioRecorder,
} from 'react-native-audio-api';
import {
  INPUT_SAMPLE_RATE,
  OUTPUT_SAMPLE_RATE,
  type AudioPipelineLike,
} from './audio.types';

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class AudioPipeline implements AudioPipelineLike {
  private audioContext: AudioContext | null = null;
  private queueSource: AudioBufferQueueSourceNode | null = null;
  private recorder: AudioRecorder | null = null;
  private onAudioChunk?: (base64Pcm: string) => void;
  private inputPaused = false;
  private capturing = false;

  private _canCapture = false;
  get canCapture(): boolean {
    return this._canCapture;
  }

  async initialize(onAudioChunk: (base64Pcm: string) => void): Promise<void> {
    this.onAudioChunk = onAudioChunk;
    try {
      this.audioContext = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
      this.queueSource = new AudioBufferQueueSourceNode(this.audioContext);
      this.queueSource.connect(this.audioContext.destination);
      this.queueSource.start();

      this.recorder = new AudioRecorder({
        sampleRate: INPUT_SAMPLE_RATE,
        bufferLengthInSamples: INPUT_SAMPLE_RATE / 10,
      });

      this.recorder.onAudioReady((event) => {
        if (!this.capturing || this.inputPaused) return;
        const channel = event.buffer.getChannelData(0);
        const int16 = new Int16Array(channel.length);
        for (let i = 0; i < channel.length; i++) {
          const s = Math.max(-1, Math.min(1, channel[i]));
          int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        this.onAudioChunk?.(int16ToBase64(int16));
      });
      this._canCapture = true;
    } catch {
      this.recorder = null;
      this._canCapture = false;
    }
  }

  startCapture(): void {
    this.capturing = true;
    this.inputPaused = false;
    this.recorder?.start();
  }

  stopCapture(): void {
    this.capturing = false;
    this.inputPaused = false;
    this.recorder?.stop();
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
    // Native queue drains automatically; nothing to cancel.
  }

  enqueueOutputPcm(base64Data: string): void {
    if (!this.audioContext || !this.queueSource) return;

    try {
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768;
      }

      const buffer = this.audioContext.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE);
      buffer.copyToChannel(float32, 0);
      this.queueSource.enqueueBuffer(buffer);
    } catch {
      // Skip malformed audio chunks
    }
  }

  async dispose(): Promise<void> {
    this.stopCapture();
    this.recorder = null;
    if (this.queueSource) {
      try {
        this.queueSource.stop();
      } catch {
        // already stopped
      }
      this.queueSource = null;
    }
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
    this._canCapture = false;
  }
}

export { INPUT_SAMPLE_RATE, OUTPUT_SAMPLE_RATE };
