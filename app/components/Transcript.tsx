import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TranscriptEntry } from '../../types';

interface TranscriptProps {
  entries: TranscriptEntry[];
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

export function Transcript({ entries }: TranscriptProps) {
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [entries.length]);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {entries.length === 0 ? (
        <Text style={styles.placeholder}>
          La conversazione apparirà qui in tempo reale.
        </Text>
      ) : (
        entries.map((entry) => (
          <View
            key={entry.id}
            style={[
              styles.bubble,
              entry.role === 'user' ? styles.userBubble : styles.agentBubble,
            ]}
          >
            <Text style={styles.role}>
              {entry.role === 'user' ? 'Lei' : 'KORə'} · {formatTime(entry.timestamp)}
            </Text>
            <Text style={styles.text}>{entry.text}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#161B22',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  placeholder: {
    fontSize: 18,
    color: '#8B949E',
    textAlign: 'center',
    paddingVertical: 32,
  },
  bubble: {
    borderRadius: 12,
    padding: 14,
    maxWidth: '95%',
  },
  userBubble: {
    backgroundColor: '#1F3A5F',
    alignSelf: 'flex-end',
  },
  agentBubble: {
    backgroundColor: '#2A2F1F',
    alignSelf: 'flex-start',
  },
  role: {
    fontSize: 14,
    color: '#8B949E',
    marginBottom: 6,
    fontWeight: '600',
  },
  text: {
    fontSize: 20,
    color: '#F0F6FC',
    lineHeight: 28,
  },
});
