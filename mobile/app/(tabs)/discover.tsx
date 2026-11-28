import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { Community } from '../../../src/shared/types';
import { mobileApi } from '../../src/api/client';

export default function MobileDiscoverScreen() {
  const [communities, setCommunities] = useState<Community[]>([]);

  useEffect(() => {
    mobileApi
      .getCommunities()
      .then((res) => setCommunities(res.communities))
      .catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      <FlatList
        data={communities}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={[styles.planet, { backgroundColor: item.planet_color }]} />
            <View style={styles.meta}>
              <Text style={styles.title}>{item.name}</Text>
              <Text style={styles.tagline}>{item.tagline}</Text>
              <Text style={styles.count}>
                {item.member_count} members · {item.category}
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a', padding: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#11111e',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  planet: { width: 34, height: 34, borderRadius: 17, marginRight: 12 },
  meta: { flex: 1 },
  title: { color: '#f4f4f8', fontSize: 15, fontWeight: '700' },
  tagline: { color: '#a1a1ba', fontSize: 12, marginTop: 2 },
  count: { color: '#22d3ee', fontSize: 11, marginTop: 4 },
});
