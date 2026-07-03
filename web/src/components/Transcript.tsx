import { useEffect, useRef } from 'react';
import type { TranscriptEntry } from '@types/index';
import './Transcript.css';

interface TranscriptProps {
  entries: TranscriptEntry[];
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

export function Transcript({ entries }: TranscriptProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries.length]);

  return (
    <div className="transcript" ref={scrollRef} role="log" aria-live="polite">
      {entries.length === 0 ? (
        <p className="transcript__placeholder">
          La conversazione apparirà qui in tempo reale.
        </p>
      ) : (
        entries.map((entry) => (
          <div
            key={entry.id}
            className={`transcript__entry transcript__entry--${entry.role}`}
          >
            <span className="transcript__icon" aria-hidden="true">
              {entry.role === 'user' ? '◦' : '◎'}
            </span>
            <div className="transcript__body">
              <span className="transcript__meta">
                {entry.role === 'user' ? 'Lei' : 'KORə'}
                <span className="transcript__time">{formatTime(entry.timestamp)}</span>
              </span>
              <p className="transcript__text">{entry.text}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
