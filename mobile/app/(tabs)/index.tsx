import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { mobileApi, saveMobileToken } from '../../src/api/client';

export default function MobileHomeScreen() {
  const router = useRouter();
  const [status, setStatus] = useState('Ready to enter orbit.');

  const handleDemo = async () => {
    try {
      const res = await mobileApi.demoLogin('explorer');
      await saveMobileToken(res.token);
      setStatus(`Signed in as ${res.profile.display_name}`);
      router.push('/chats');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Connection failed.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.kicker}>SASSVERSE MOBILE</Text>
      <Text style={styles.title}>Normal conversations are overrated.</Text>
      <Text style={styles.subtitle}>{status}</Text>

      <Pressable style={styles.primaryBtn} onPress={handleDemo}>
        <Text style={styles.primaryText}>Enter SASSVERSE Universe</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 24, justifyContent: 'center' },
  kicker: { color: '#22d3ee', fontSize: 12, letterSpacing: 2, fontWeight: '700' },
  title: { color: '#f4f4f8', fontSize: 30, fontWeight: '800', marginTop: 12 },
  subtitle: { color: '#a1a1ba', fontSize: 14, marginTop: 12 },
  primaryBtn: {
    marginTop: 24,
    backgroundColor: '#8b5cf6',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
});
