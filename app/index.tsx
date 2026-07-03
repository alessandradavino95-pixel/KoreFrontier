import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createNativeGeminiSession } from '../agent/gemini.native';
import type { GeminiLiveSession } from '../agent/gemini';
import { CallButton } from './components/CallButton';
import { StatusIndicator } from './components/StatusIndicator';
import { Transcript } from './components/Transcript';
import type { AgentStatus, TranscriptEntry } from '../types';

export default function HomeScreen() {
  const [status, setStatus] = useState<AgentStatus>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isCallActive, setIsCallActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const sessionRef = useRef<GeminiLiveSession | null>(null);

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
    setError(null);
    setTranscript([]);
    setIsCallActive(true);

    const session = createNativeGeminiSession({
      onStatusChange: setStatus,
      onTranscript: handleTranscript,
      onError: (msg) => {
        setError(msg);
        Alert.alert('Errore', msg);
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
      Alert.alert(
        'Connessione fallita',
        'Assicurati che il proxy sia avviato con npm run server e che GEMINI_API_KEY sia configurata.',
      );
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
      endCall();
    } else {
      startCall();
    }
  };

  const sendText = () => {
    if (!textInput.trim() || !sessionRef.current?.isConnected()) return;
    sessionRef.current.sendTextInput(textInput.trim());
    setTextInput('');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.title}>KORə</Text>
          <Text style={styles.subtitle}>Prenotazioni cardiologiche SSR Campania</Text>
        </View>

        <StatusIndicator status={status} />

        <View style={styles.transcriptWrapper}>
          <Transcript entries={transcript} />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        {isCallActive && (
          <View style={styles.textInputRow}>
            <TextInput
              style={styles.textInput}
              value={textInput}
              onChangeText={setTextInput}
              placeholder="Scrivi un messaggio (fallback dev)..."
              placeholderTextColor="#8B949E"
              onSubmitEditing={sendText}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={sendText}>
              <Text style={styles.sendBtnText}>Invia</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.buttonWrapper}>
          <CallButton isActive={isCallActive} onPress={toggleCall} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0D1117',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 16,
  },
  header: {
    alignItems: 'center',
    paddingTop: 8,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: '#F0F6FC',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 16,
    color: '#8B949E',
    marginTop: 4,
    textAlign: 'center',
  },
  transcriptWrapper: {
    flex: 1,
    minHeight: 200,
  },
  error: {
    color: '#F85149',
    fontSize: 16,
    textAlign: 'center',
  },
  textInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#21262D',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    color: '#F0F6FC',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  sendBtn: {
    backgroundColor: '#238636',
    borderRadius: 12,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  buttonWrapper: {
    alignItems: 'center',
    paddingVertical: 8,
  },
});
