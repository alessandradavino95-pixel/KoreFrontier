export const INPUT_SAMPLE_RATE = 16000;
export const OUTPUT_SAMPLE_RATE = 24000;

export interface AudioPipelineLike {
  initialize(onChunk: (base64Pcm: string) => void): Promise<void>;
  startCapture(): void;
  stopCapture(): void;
  /** Temporarily suppress mic chunks (e.g. while agent speaks). */
  pauseInput(): void;
  resumeInput(): void;
  /** Drop scheduled agent playback (e.g. on barge-in). */
  clearPlayback(): void;
  enqueueOutputPcm(base64Data: string): void;
  dispose(): Promise<void>;
  /** True when microphone capture is available (false = text-only fallback). */
  readonly canCapture: boolean;
}
