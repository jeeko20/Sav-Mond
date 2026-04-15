import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const CACHE_KEY = 'savemond_favorites_cache';

type Dish = { id: string; name: any; image_url: string; rating: number; likes_count: number; category: string };

export default function FavoritesScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const lang = user?.preferred_language || 'fr';
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => { loadFavorites(); }, []);

  async function loadFavorites() {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${API_URL}/api/favorites`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const favDishes = data.dishes || [];
      setDishes(favDishes);
      setIsOffline(false);
      // Cache for offline
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(favDishes));
    } catch (e) {
      console.error('Failed to load favorites, trying cache:', e);
      // Load from cache
      try {
        const cached = await AsyncStorage.getItem(CACHE_KEY);
        if (cached) {
          setDishes(JSON.parse(cached));
          setIsOffline(true);
        }
      } catch (ce) { console.error(ce); }
    }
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

  function getCategoryIcon(cat: string) {
    if (cat === 'drink') return 'wine';
    if (cat === 'dessert') return 'ice-cream';
    return 'restaurant';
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
          <Ionicons name="heart" size={12} color="#fff" />
          <Text style={styles.countText}>{dishes.length}</Text>
        </View>
      </View>

      {isOffline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={16} color={Colors.warning} />
          <Text style={styles.offlineText}>Mod hors liy - done nan kach</Text>
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {dishes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="heart-outline" size={48} color={Colors.border} />
            </View>
            <Text style={styles.emptyTitle}>Pa gen favori anko</Text>
            <Text style={styles.emptyText}>Like plat ou renmen yo pou wè yo isit la.</Text>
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
              activeOpacity={0.7}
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
              <View style={styles.categoryBadge}>
                <Ionicons name={getCategoryIcon(dish.category) as any} size={14} color={Colors.textSecondary} />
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
  countBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  countText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 20, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: Colors.warning + '15', borderRadius: 10, marginBottom: 8 },
  offlineText: { fontSize: 13, color: Colors.warning, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8 },
  emptyContainer: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyIconCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center' },
  exploreBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14, marginTop: 16 },
  exploreBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  dishCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: Colors.border
  },
  dishImage: { width: 68, height: 68, borderRadius: 14 },
  dishInfo: { flex: 1, marginLeft: 14 },
  dishName: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  dishMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 3 },
  dishRating: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  dot: { fontSize: 13, color: Colors.textSecondary },
  dishLikes: { fontSize: 13, color: Colors.textSecondary },
  categoryBadge: { width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
});
