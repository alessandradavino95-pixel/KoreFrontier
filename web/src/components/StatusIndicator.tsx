import type { AgentStatus } from '@types/index';
import './StatusIndicator.css';

interface StatusIndicatorProps {
  status: AgentStatus;
}

const STATUS_LABELS: Record<AgentStatus, string> = {
  idle: 'Pronto',
  ascolto: 'In ascolto',
  parla: 'KORə sta parlando',
  elaborazione: 'Elaborazione...',
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  return (
    <div
      className={`status-indicator status-indicator--${status}`}
      role="status"
      aria-live="polite"
    >
      <span className="status-indicator__dot" />
      <span className="status-indicator__label">{STATUS_LABELS[status]}</span>
    </div>
  );
}
