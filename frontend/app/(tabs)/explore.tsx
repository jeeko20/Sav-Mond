import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type Country = { id: string; name: any; code: string; flag_emoji: string; image_url: string; dish_count: number };
type Dish = { id: string; name: any; category: string; image_url: string; rating: number; difficulty: string; prep_time: number; cook_time: number };

export default function ExploreScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ country?: string }>();
  const { user } = useAuth();
  const lang = user?.preferred_language || 'fr';

  const [activeTab, setActiveTab] = useState<'country' | 'category'>('country');
  const [countries, setCountries] = useState<Country[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(params.country || null);
  const [selectedCategory, setSelectedCategory] = useState<string>('dish');
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [dishesLoading, setDishesLoading] = useState(false);

  const categories = [
    { key: 'dish', label: 'Plat', icon: 'restaurant' as const },
    { key: 'drink', label: 'Bwason', icon: 'wine' as const },
    { key: 'dessert', label: 'Desè', icon: 'ice-cream' as const },
  ];

  useEffect(() => {
    loadCountries();
  }, []);

  useEffect(() => {
    if (activeTab === 'country' && selectedCountry) {
      loadDishesByCountry(selectedCountry);
    } else if (activeTab === 'category') {
      loadDishesByCategory(selectedCategory);
    }
  }, [activeTab, selectedCountry, selectedCategory]);

  async function loadCountries() {
    try {
      const res = await fetch(`${API_URL}/api/countries`);
      const data = await res.json();
      setCountries(data.countries || []);
      if (!selectedCountry && data.countries?.length > 0) {
        setSelectedCountry(data.countries[0].id);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function loadDishesByCountry(countryId: string) {
    setDishesLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/dishes?country_id=${countryId}`);
      const data = await res.json();
      setDishes(data.dishes || []);
    } catch (e) { console.error(e); }
    setDishesLoading(false);
  }

  async function loadDishesByCategory(cat: string) {
    setDishesLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/dishes?category=${cat}`);
      const data = await res.json();
      setDishes(data.dishes || []);
    } catch (e) { console.error(e); }
    setDishesLoading(false);
  }

  function getName(nameObj: any) {
    if (!nameObj) return '';
    return nameObj[lang] || nameObj['fr'] || nameObj['en'] || '';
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
        <Text style={styles.headerTitle}>Eksplore</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          testID="tab-country"
          style={[styles.tab, activeTab === 'country' && styles.tabActive]}
          onPress={() => setActiveTab('country')}
        >
          <Ionicons name="earth" size={18} color={activeTab === 'country' ? Colors.primary : Colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'country' && styles.tabTextActive]}>Pa Peyi</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="tab-category"
          style={[styles.tab, activeTab === 'category' && styles.tabActive]}
          onPress={() => setActiveTab('category')}
        >
          <Ionicons name="grid" size={18} color={activeTab === 'category' ? Colors.primary : Colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'category' && styles.tabTextActive]}>Pa Kategori</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Filters */}
        {activeTab === 'country' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {countries.map((c) => (
              <TouchableOpacity
                key={c.id}
                testID={`filter-country-${c.code}`}
                style={[styles.filterPill, selectedCountry === c.id && styles.filterPillActive]}
                onPress={() => setSelectedCountry(c.id)}
              >
                <Text style={styles.filterEmoji}>{c.flag_emoji}</Text>
                <Text style={[styles.filterText, selectedCountry === c.id && styles.filterTextActive]}>
                  {getName(c.name)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.categoryRow}>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.key}
                testID={`filter-category-${cat.key}`}
                style={[styles.categoryCard, selectedCategory === cat.key && styles.categoryCardActive]}
                onPress={() => setSelectedCategory(cat.key)}
              >
                <Ionicons name={cat.icon} size={28} color={selectedCategory === cat.key ? Colors.primary : Colors.textSecondary} />
                <Text style={[styles.categoryText, selectedCategory === cat.key && styles.categoryTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Dishes */}
        <View style={styles.dishesSection}>
          {dishesLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ paddingVertical: 40 }} />
          ) : dishes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="search" size={48} color={Colors.border} />
              <Text style={styles.emptyText}>Pa gen plat nan kategori sa a</Text>
            </View>
          ) : (
            dishes.map((dish) => (
              <TouchableOpacity
                key={dish.id}
                testID={`explore-dish-${dish.id}`}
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
                    <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
                    <Text style={styles.dishTime}>{dish.prep_time + dish.cook_time}min</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            ))
          )}
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  tabRow: { flexDirection: 'row', marginHorizontal: 20, marginTop: 8, backgroundColor: Colors.surface, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: Colors.border },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, gap: 6 },
  tabActive: { backgroundColor: '#FFF0E8' },
  tabText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.primary },
  filterRow: { paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
  filterPill: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface, gap: 6
  },
  filterPillActive: { borderColor: Colors.primary, backgroundColor: '#FFF0E8' },
  filterEmoji: { fontSize: 18 },
  filterText: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },
  filterTextActive: { color: Colors.primary, fontWeight: '600' },
  categoryRow: { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  categoryCard: {
    flex: 1, alignItems: 'center', paddingVertical: 20, borderRadius: 16,
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border, gap: 6
  },
  categoryCardActive: { borderColor: Colors.primary, backgroundColor: '#FFF0E8' },
  categoryText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  categoryTextActive: { color: Colors.primary },
  dishesSection: { paddingHorizontal: 20 },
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
  dishTime: { fontSize: 13, color: Colors.textSecondary },
  emptyContainer: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyText: { fontSize: 15, color: Colors.textSecondary },
});
