import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { Conversation } from '../../../src/shared/types';
import { mobileApi } from '../../src/api/client';

export default function MobileChatsScreen() {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const res = await mobileApi.getConversations();
      setConversations(res.conversations);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#8b5cf6" />}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => router.push(`/chat/${item.id}`)}>
            <Text style={styles.cardTitle}>{item.title ?? 'Direct Orbit'}</Text>
            <Text style={styles.cardBody} numberOfLines={1}>
              {item.last_message?.body ?? 'No messages yet'}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Sign in from Home to sync conversations.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 16 },
  card: {
    backgroundColor: '#11111e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardTitle: { color: '#f4f4f8', fontSize: 16, fontWeight: '700' },
  cardBody: { color: '#a1a1ba', fontSize: 13, marginTop: 4 },
  empty: { color: '#a1a1ba', textAlign: 'center', marginTop: 48 },
});
