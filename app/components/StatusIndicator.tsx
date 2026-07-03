import { StyleSheet, Text, View } from 'react-native';
import type { AgentStatus } from '../../types';

interface StatusIndicatorProps {
  status: AgentStatus;
}

const STATUS_CONFIG: Record<
  AgentStatus,
  { label: string; color: string; bg: string }
> = {
  idle: { label: 'Pronto', color: '#8B949E', bg: '#21262D' },
  ascolto: { label: 'In ascolto', color: '#3FB950', bg: '#1A3A2A' },
  parla: { label: 'KORə sta parlando', color: '#58A6FF', bg: '#1A2A3A' },
  elaborazione: { label: 'Elaborazione...', color: '#D29922', bg: '#3A2A1A' },
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const config = STATUS_CONFIG[status];

  return (
    <View style={[styles.container, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.color }]} />
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 10,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  label: {
    fontSize: 20,
    fontWeight: '600',
  },
});
