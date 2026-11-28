import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Message } from '../../src/shared/types';
import { mobileApi } from '../../src/api/client';

export default function MobileChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!id) return;
    mobileApi
      .getMessages(String(id))
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [id]);

  const handleSend = async () => {
    if (!id || !draft.trim()) return;
    const nonce = `m-${Date.now()}`;
    const res = await mobileApi.sendMessage(String(id), draft.trim(), nonce);
    setMessages((prev) => [...prev, res.message]);
    setDraft('');
  };

  const handleSuggest = async () => {
    if (!id) return;
    const res = await mobileApi.getWittyReplies(String(id), 'sarcastic');
    if (res.suggestions[0]) setDraft(res.suggestions[0].text);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.bubble}>
            <Text style={styles.sender}>{item.sender_display_name}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
      />
      <View style={styles.composerRow}>
        <Pressable style={styles.aiBtn} onPress={handleSuggest}>
          <Text style={styles.aiText}>AI</Text>
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a reply..."
          placeholderTextColor="#70708e"
          style={styles.input}
        />
        <Pressable style={styles.sendBtn} onPress={handleSend}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 12 },
  bubble: { backgroundColor: '#11111e', borderRadius: 12, padding: 12, marginBottom: 8 },
  sender: { color: '#22d3ee', fontSize: 11, fontWeight: '700' },
  body: { color: '#f4f4f8', fontSize: 14, marginTop: 4 },
  composerRow: { flexDirection: 'row', gap: 8, paddingTop: 8, alignItems: 'center' },
  aiBtn: { backgroundColor: '#1c1630', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  aiText: { color: '#c4b5fd', fontWeight: '700' },
  input: {
    flex: 1,
    backgroundColor: '#11111e',
    color: '#f4f4f8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendBtn: { backgroundColor: '#8b5cf6', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  sendText: { color: '#ffffff', fontWeight: '700' },
});
