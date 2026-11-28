import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { FriendRecord } from '../../../src/shared/types';
import { mobileApi } from '../../src/api/client';

export default function MobileFriendsScreen() {
  const [friends, setFriends] = useState<FriendRecord[]>([]);

  useEffect(() => {
    mobileApi
      .getFriends()
      .then((res) => setFriends(res.friends))
      .catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      <FlatList
        data={friends}
        keyExtractor={(item) => item.user_id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.display_name}</Text>
            <Text style={styles.handle}>
              @{item.username} · {item.relation}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 16 },
  card: { backgroundColor: '#11111e', borderRadius: 14, padding: 14, marginBottom: 10 },
  name: { color: '#f4f4f8', fontSize: 15, fontWeight: '700' },
  handle: { color: '#a1a1ba', fontSize: 12, marginTop: 2 },
});
