import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type Dish = { id: string; name: any; image_url: string; rating: number; likes_count: number; category: string };

export default function FavoritesScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const lang = user?.preferred_language || 'fr';
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { loadFavorites(); }, []);

  async function loadFavorites() {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${API_URL}/api/favorites`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setDishes(data.dishes || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadFavorites();
    setRefreshing(false);
  }, [token]);

  function getName(nameObj: any) {
    return nameObj?.[lang] || nameObj?.['fr'] || nameObj?.['en'] || '';
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Favori Mwen</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{dishes.length}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {dishes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="heart-outline" size={64} color={Colors.border} />
            <Text style={styles.emptyTitle}>Pa gen favori ankò</Text>
            <Text style={styles.emptyText}>Like plat ou renmen yo pou wè yo isit.</Text>
            <TouchableOpacity testID="explore-from-fav-btn" style={styles.exploreBtn} onPress={() => router.push('/(tabs)/explore')}>
              <Ionicons name="compass" size={20} color="#fff" />
              <Text style={styles.exploreBtnText}>Eksplore plat yo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          dishes.map((dish) => (
            <TouchableOpacity
              key={dish.id}
              testID={`fav-dish-${dish.id}`}
              style={styles.dishCard}
              onPress={() => router.push(`/dish/${dish.id}`)}
            >
              <Image source={{ uri: dish.image_url }} style={styles.dishImage} />
              <View style={styles.dishInfo}>
                <Text style={styles.dishName} numberOfLines={1}>{getName(dish.name)}</Text>
                <View style={styles.dishMeta}>
                  <Ionicons name="star" size={14} color={Colors.warning} />
                  <Text style={styles.dishRating}>{dish.rating}</Text>
                  <Text style={styles.dot}> · </Text>
                  <Ionicons name="heart" size={14} color={Colors.error} />
                  <Text style={styles.dishLikes}>{dish.likes_count}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, gap: 10 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  countBadge: { backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  countText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16 },
  emptyContainer: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center' },
  exploreBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14, marginTop: 12 },
  exploreBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  dishCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: Colors.border
  },
  dishImage: { width: 64, height: 64, borderRadius: 12, resizeMode: 'cover' },
  dishInfo: { flex: 1, marginLeft: 12 },
  dishName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  dishMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 3 },
  dishRating: { fontSize: 13, color: Colors.textSecondary },
  dot: { fontSize: 13, color: Colors.textSecondary },
  dishLikes: { fontSize: 13, color: Colors.textSecondary },
});
