import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SARCASM_MODES } from '../../../src/shared/sarcasm';
import type { SarcasmMode } from '../../../src/shared/types';
import { saveMobileToken } from '../../src/api/client';

const MODES: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

export default function MobileProfileScreen() {
  const [mode, setMode] = useState<SarcasmMode>('playful');

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tone & Session</Text>
      <Text style={styles.subtitle}>Default Sarcasm Mode</Text>

      <View style={styles.row}>
        {MODES.map((m) => (
          <Pressable
            key={m}
            style={[styles.chip, mode === m && styles.chipActive]}
            onPress={() => setMode(m)}
          >
            <Text style={styles.chipText}>{SARCASM_MODES[m].label}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable style={styles.signOutBtn} onPress={() => saveMobileToken(null)}>
        <Text style={styles.signOutText}>Clear Secure Session Token</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 20 },
  title: { color: '#f4f4f8', fontSize: 22, fontWeight: '800' },
  subtitle: { color: '#a1a1ba', fontSize: 13, marginTop: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: '#11111e', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  chipActive: { backgroundColor: '#8b5cf6' },
  chipText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  signOutBtn: {
    marginTop: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  signOutText: { color: '#f4f4f8', fontWeight: '600' },
});
