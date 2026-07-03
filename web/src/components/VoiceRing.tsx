import type { AgentStatus } from '@types/index';
import './VoiceRing.css';

interface VoiceRingProps {
  status: AgentStatus;
  isCallActive: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function VoiceRing({ status, isCallActive, onPress, disabled }: VoiceRingProps) {
  return (
    <button
      type="button"
      className={[
        'voice-ring',
        `voice-ring--${status}`,
        isCallActive ? 'voice-ring--call-active' : '',
        disabled ? 'voice-ring--disabled' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onPress}
      disabled={disabled}
      aria-label={isCallActive ? 'Termina chiamata con KORə' : 'Chiama KORə'}
    >
      <span className="voice-ring__wave voice-ring__wave--1" aria-hidden="true" />
      <span className="voice-ring__wave voice-ring__wave--2" aria-hidden="true" />
      <span className="voice-ring__wave voice-ring__wave--3" aria-hidden="true" />
      <span className="voice-ring__ring" aria-hidden="true" />
      <span className="voice-ring__core">
        <span className="voice-ring__label">
          {isCallActive ? 'Termina' : 'Chiama Kore'}
        </span>
      </span>
    </button>
  );
}
