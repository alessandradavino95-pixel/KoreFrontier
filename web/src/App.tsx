import { useCallback, useEffect, useRef, useState } from 'react';
import { createWebGeminiSession } from '@agent/gemini.web';
import type { GeminiLiveSession } from '@agent/gemini';
import type { AgentStatus, TranscriptEntry } from '@types/index';
import { StatusIndicator } from './components/StatusIndicator';
import { Transcript } from './components/Transcript';
import { VoiceRing } from './components/VoiceRing';
import './App.css';

export function App() {
  const [status, setStatus] = useState<AgentStatus>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isCallActive, setIsCallActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [proxyReady, setProxyReady] = useState<boolean | null>(null);
  const sessionRef = useRef<GeminiLiveSession | null>(null);

  const checkProxy = useCallback(async (): Promise<boolean> => {
    const healthUrl = import.meta.env.DEV ? '/api/proxy-health' : '/health';
    try {
      const res = await fetch(healthUrl, { method: 'GET' });
      const ok = res.ok;
      setProxyReady(ok);
      return ok;
    } catch (err) {
      setProxyReady(false);
      return false;
    }
  }, []);

  useEffect(() => {
    void checkProxy();
    const id = setInterval(() => void checkProxy(), 5000);
    return () => clearInterval(id);
  }, [checkProxy]);

  const handleTranscript = useCallback((entry: TranscriptEntry) => {
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === entry.role && last.text === entry.text) {
        return prev;
      }
      return [...prev, entry];
    });
  }, []);

  const startCall = async () => {
    const proxyOk = await checkProxy();
    if (!proxyOk) {
      setError('Proxy non attivo. Esegui avvia-web.bat e attendi "Proxy PRONTO su porta 8787".');
      return;
    }

    setError(null);
    setTranscript([]);
    setIsCallActive(true);

    const session = createWebGeminiSession({
      onStatusChange: setStatus,
      onTranscript: handleTranscript,
      onError: (msg) => {
        setError(msg);
      },
    });

    sessionRef.current = session;

    try {
      await session.connect();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connessione fallita';
      setError(message);
      setIsCallActive(false);
      setStatus('idle');
    }
  };

  const endCall = async () => {
    if (sessionRef.current) {
      await sessionRef.current.disconnect();
      sessionRef.current = null;
    }
    setIsCallActive(false);
    setStatus('idle');
  };

  const toggleCall = () => {
    if (isCallActive) {
      void endCall();
    } else {
      void startCall();
    }
  };

  const sendText = () => {
    if (!textInput.trim() || !sessionRef.current?.isConnected()) return;
    sessionRef.current.sendTextInput(textInput.trim());
    setTextInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      sendText();
    }
  };

  return (
    <div className="app">
      <div className="layout">
        <aside className="layout__left">
          <header className="brand">
            <h1 className="brand__title">KORə</h1>
            <p className="brand__payoff">Prenotazioni SSR Campania</p>
          </header>

          <div className="proxy-status" role="status">
            <span
              className={`proxy-status__dot${proxyReady === true ? ' proxy-status__dot--active' : proxyReady === false ? ' proxy-status__dot--inactive' : ''}`}
            />
            <span className="proxy-status__label">
              Stato: {proxyReady === true ? 'Proxy attivo' : proxyReady === false ? 'Proxy non attivo' : 'Verifica proxy...'}
            </span>
          </div>

          <StatusIndicator status={status} />

          {proxyReady === false && !isCallActive && (
            <p className="error" role="alert">
              Proxy non raggiungibile su porta 8787. Avvia avvia-web.bat e attendi &quot;Proxy PRONTO&quot;.
            </p>
          )}
        </aside>

        <main className="layout__center">
          <VoiceRing
            status={status}
            isCallActive={isCallActive}
            onPress={toggleCall}
            disabled={proxyReady === false && !isCallActive}
          />

          {error && <p className="error error--center" role="alert">{error}</p>}

          {isCallActive ? (
            <div className="text-input-row">
              <input
                className="text-input"
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Scrivi un messaggio (fallback dev)..."
                aria-label="Messaggio testuale"
              />
              <button type="button" className="send-btn" onClick={sendText}>
                Invia
              </button>
            </div>
          ) : (
            <p className="idle-hint">Pronto...</p>
          )}
        </main>

        <aside className="layout__right">
          <Transcript entries={transcript} />
        </aside>
      </div>
    </div>
  );
}
