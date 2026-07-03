import { Pressable, StyleSheet, Text, View } from 'react-native';

interface CallButtonProps {
  isActive: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function CallButton({ isActive, onPress, disabled }: CallButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        isActive ? styles.buttonActive : styles.buttonIdle,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={isActive ? 'Termina chiamata con KORə' : 'Chiama KORə'}
    >
      <Text style={styles.icon}>{isActive ? '✕' : '📞'}</Text>
      <Text style={styles.label}>
        {isActive ? 'Termina chiamata' : 'Chiama KORə'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 220,
    height: 220,
    borderRadius: 110,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  buttonIdle: {
    backgroundColor: '#238636',
  },
  buttonActive: {
    backgroundColor: '#DA3633',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  icon: {
    fontSize: 48,
    marginBottom: 8,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
});
