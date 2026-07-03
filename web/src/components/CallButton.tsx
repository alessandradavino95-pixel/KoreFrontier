import './CallButton.css';

interface CallButtonProps {
  isActive: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function CallButton({ isActive, onPress, disabled }: CallButtonProps) {
  return (
    <button
      type="button"
      className={`call-button ${isActive ? 'call-button--active' : 'call-button--idle'}${disabled ? ' call-button--disabled' : ''}`}
      onClick={onPress}
      disabled={disabled}
      aria-label={isActive ? 'Termina chiamata con KORə' : 'Chiama KORə'}
    >
      <span className="call-button__icon" aria-hidden="true">
        {isActive ? '✕' : '📞'}
      </span>
      <span className="call-button__label">
        {isActive ? 'Termina chiamata' : 'Chiama KORə'}
      </span>
    </button>
  );
}
