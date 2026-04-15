import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  TextInput, ActivityIndicator, FlatList, Dimensions, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

type Country = { id: string; name: any; code: string; flag_emoji: string; image_url: string; dish_count: number };
type Dish = { id: string; name: any; country_id: string; category: string; image_url: string; rating: number; likes_count: number; difficulty: string; prep_time: number; cook_time: number; is_featured: boolean };

export default function HomeScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [countries, setCountries] = useState<Country[]>([]);
  const [featured, setFeatured] = useState<Dish[]>([]);
  const [allDishes, setAllDishes] = useState<Dish[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Dish[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const lang = user?.preferred_language || 'fr';

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const [countriesRes, featuredRes, dishesRes] = await Promise.all([
        fetch(`${API_URL}/api/countries`),
        fetch(`${API_URL}/api/dishes/featured`),
        fetch(`${API_URL}/api/dishes?limit=20`),
      ]);
      const cData = await countriesRes.json();
      const fData = await featuredRes.json();
      const dData = await dishesRes.json();
      setCountries(cData.countries || []);
      setFeatured(fData.dishes || []);
      setAllDishes(dData.dishes || []);
    } catch (e) {
      console.error('Load data error:', e);
    } finally {
      setLoading(false);
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, []);

  async function handleSearch(q: string) {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); setSearching(false); return; }
    setSearching(true);
    try {
      const res = await fetch(`${API_URL}/api/dishes?search=${encodeURIComponent(q)}`);
      const data = await res.json();
      setSearchResults(data.dishes || []);
    } catch (e) { console.error(e); }
    setSearching(false);
  }

  function getName(nameObj: any) {
    if (!nameObj) return '';
    return nameObj[lang] || nameObj['fr'] || nameObj['en'] || '';
  }

  function getDifficultyColor(d: string) {
    if (d === 'easy') return Colors.success;
    if (d === 'hard') return Colors.error;
    return Colors.warning;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Bonjou{user ? `, ${user.name}` : ''} !</Text>
            <Text style={styles.tagline}>Ki sa w ap dekouvri jodi a?</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="earth" size={32} color={Colors.primary} />
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            testID="home-search-input"
            style={styles.searchInput}
            placeholder="Chèche yon plat, bwason..."
            placeholderTextColor={Colors.textSecondary}
            value={searchQuery}
            onChangeText={handleSearch}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
              <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Search results */}
        {searchQuery.length >= 2 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rezilta rechèch</Text>
            {searching ? <ActivityIndicator color={Colors.primary} /> : (
              searchResults.length === 0 ? (
                <Text style={styles.emptyText}>Pa gen rezilta pou "{searchQuery}"</Text>
              ) : (
                searchResults.map((dish) => (
                  <TouchableOpacity
                    key={dish.id}
                    testID={`search-dish-${dish.id}`}
                    style={styles.dishRow}
                    onPress={() => router.push(`/dish/${dish.id}`)}
                  >
                    <Image source={{ uri: dish.image_url }} style={styles.dishRowImage} />
                    <View style={styles.dishRowInfo}>
                      <Text style={styles.dishRowName} numberOfLines={1}>{getName(dish.name)}</Text>
                      <View style={styles.dishRowMeta}>
                        <Ionicons name="star" size={14} color={Colors.warning} />
                        <Text style={styles.dishRowRating}>{dish.rating}</Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
                  </TouchableOpacity>
                ))
              )
            )}
          </View>
        ) : (
          <>
            {/* Countries */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Peyi yo</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.countriesRow}>
                {countries.map((country) => (
                  <TouchableOpacity
                    key={country.id}
                    testID={`country-${country.code}`}
                    style={styles.countryCard}
                    onPress={() => router.push(`/(tabs)/explore?country=${country.id}`)}
                  >
                    <Image source={{ uri: country.image_url }} style={styles.countryImage} />
                    <View style={styles.countryOverlay} />
                    <View style={styles.countryInfo}>
                      <Text style={styles.countryFlag}>{country.flag_emoji}</Text>
                      <Text style={styles.countryName}>{getName(country.name)}</Text>
                      <Text style={styles.countryDishCount}>{country.dish_count} plat</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Featured dishes */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Plat vedèt yo</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dishesRow}>
                {featured.map((dish) => (
                  <TouchableOpacity
                    key={dish.id}
                    testID={`featured-dish-${dish.id}`}
                    style={styles.dishCard}
                    onPress={() => router.push(`/dish/${dish.id}`)}
                  >
                    <Image source={{ uri: dish.image_url }} style={styles.dishCardImage} />
                    <View style={styles.dishCardContent}>
                      <Text style={styles.dishCardName} numberOfLines={2}>{getName(dish.name)}</Text>
                      <View style={styles.dishCardMeta}>
                        <View style={styles.ratingBadge}>
                          <Ionicons name="star" size={12} color={Colors.warning} />
                          <Text style={styles.ratingText}>{dish.rating}</Text>
                        </View>
                        <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(dish.difficulty) + '20' }]}>
                          <Text style={[styles.difficultyText, { color: getDifficultyColor(dish.difficulty) }]}>
                            {dish.difficulty === 'easy' ? 'Fasil' : dish.difficulty === 'hard' ? 'Difisil' : 'Mwayen'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* All dishes */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tout plat yo</Text>
              {allDishes.map((dish) => (
                <TouchableOpacity
                  key={dish.id}
                  testID={`dish-${dish.id}`}
                  style={styles.dishRow}
                  onPress={() => router.push(`/dish/${dish.id}`)}
                >
                  <Image source={{ uri: dish.image_url }} style={styles.dishRowImage} />
                  <View style={styles.dishRowInfo}>
                    <Text style={styles.dishRowName} numberOfLines={1}>{getName(dish.name)}</Text>
                    <View style={styles.dishRowMeta}>
                      <Ionicons name="star" size={14} color={Colors.warning} />
                      <Text style={styles.dishRowRating}>{dish.rating}</Text>
                      <Text style={styles.dishRowDot}> · </Text>
                      <Ionicons name="heart" size={14} color={Colors.error} />
                      <Text style={styles.dishRowLikes}>{dish.likes_count}</Text>
                      <Text style={styles.dishRowDot}> · </Text>
                      <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.dishRowTime}>{dish.prep_time + dish.cook_time}min</Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  greeting: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary },
  tagline: { fontSize: 15, color: Colors.textSecondary, marginTop: 2 },
  headerIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    marginHorizontal: 20, marginTop: 16, paddingHorizontal: 16, paddingVertical: 14,
    borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border, gap: 10
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  section: { marginTop: 24, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, marginBottom: 14 },
  countriesRow: { gap: 12, paddingRight: 20 },
  countryCard: { width: 140, height: 180, borderRadius: 16, overflow: 'hidden' },
  countryImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  countryOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  countryInfo: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', padding: 12 },
  countryFlag: { fontSize: 24 },
  countryName: { fontSize: 15, fontWeight: '700', color: '#fff', marginTop: 4 },
  countryDishCount: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  dishesRow: { gap: 14, paddingRight: 20 },
  dishCard: { width: 200, borderRadius: 16, overflow: 'hidden', backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  dishCardImage: { width: '100%', height: 140, resizeMode: 'cover' },
  dishCardContent: { padding: 12 },
  dishCardName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary, marginBottom: 8 },
  dishCardMeta: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  difficultyBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  difficultyText: { fontSize: 11, fontWeight: '600' },
  dishRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: Colors.border
  },
  dishRowImage: { width: 60, height: 60, borderRadius: 12, resizeMode: 'cover' },
  dishRowInfo: { flex: 1, marginLeft: 12 },
  dishRowName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  dishRowMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 3 },
  dishRowRating: { fontSize: 13, color: Colors.textSecondary },
  dishRowDot: { fontSize: 13, color: Colors.textSecondary },
  dishRowLikes: { fontSize: 13, color: Colors.textSecondary },
  dishRowTime: { fontSize: 13, color: Colors.textSecondary },
  emptyText: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', paddingVertical: 20 },
});
