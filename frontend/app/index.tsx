import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Dimensions, Image, ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const slides = [
  {
    id: '1',
    title: 'Dekouvri Mond lan',
    subtitle: 'Explorez les saveurs du monde',
    description: 'Des plats, boissons et desserts de chaque coin de la planete.',
    icon: 'earth' as const,
  },
  {
    id: '2',
    title: 'Pataje Resèt Ou',
    subtitle: 'Partagez vos recettes',
    description: 'Soumettez vos recettes familiales et celebrez votre culture.',
    icon: 'restaurant' as const,
  },
  {
    id: '3',
    title: 'Jwenn Kominote A',
    subtitle: 'Rejoignez la communaute',
    description: 'Connectez-vous avec des passionnes de cuisine du monde entier.',
    icon: 'people' as const,
  },
];

export default function Onboarding() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    checkState();
  }, [loading, user]);

  async function checkState() {
    if (loading) return;
    if (user) {
      router.replace('/(tabs)/home');
      return;
    }
    const seen = await AsyncStorage.getItem('onboarding_seen');
    if (seen === 'true') {
      router.replace('/(auth)/login');
      return;
    }
    setCheckingOnboarding(false);
  }

  async function handleGetStarted() {
    await AsyncStorage.setItem('onboarding_seen', 'true');
    router.replace('/(auth)/login');
  }

  function handleNext() {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
    }
  }

  if (loading || checkingOnboarding) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.logoContainer}>
          <Ionicons name="earth" size={48} color={Colors.primary} />
          <Text style={styles.logo}>SaveMond</Text>
          <Text style={styles.logoSub}>Dekouvri mond lan atravè manje</Text>
        </View>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          setCurrentIndex(Math.round(e.nativeEvent.contentOffset.x / width));
        }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <View style={styles.slideIconContainer}>
              <Ionicons name={item.icon} size={80} color={Colors.primary} />
            </View>
            <View style={styles.slideContent}>
              <Text style={styles.slideTitle}>{item.title}</Text>
              <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
              <Text style={styles.slideDescription}>{item.description}</Text>
            </View>
          </View>
        )}
      />

      <View style={styles.dotsContainer}>
        {slides.map((_, i) => (
          <View key={i} style={[styles.dot, i === currentIndex && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.buttonContainer}>
        {currentIndex < slides.length - 1 ? (
          <>
            <TouchableOpacity testID="skip-btn" style={styles.skipButton} onPress={handleGetStarted}>
              <Text style={styles.skipText}>Pase</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="next-btn" style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextText}>Swivan</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity testID="get-started-btn" style={styles.getStartedButton} onPress={handleGetStarted}>
            <Text style={styles.getStartedText}>Komanse</Text>
            <Ionicons name="arrow-forward" size={22} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
  logoContainer: { alignItems: 'center', marginBottom: 32 },
  logo: { fontSize: 40, fontWeight: '800', color: Colors.primary, marginTop: 12 },
  logoSub: { fontSize: 14, color: Colors.textSecondary, marginTop: 4 },
  slide: { width, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  slideIconContainer: {
    width: 160, height: 160, borderRadius: 80, backgroundColor: '#FFF0E8',
    alignItems: 'center', justifyContent: 'center', marginBottom: 40
  },
  slideContent: { alignItems: 'center' },
  slideTitle: { fontSize: 32, fontWeight: '800', color: Colors.primary, marginBottom: 8, textAlign: 'center' },
  slideSubtitle: { fontSize: 20, fontWeight: '600', color: Colors.textPrimary, marginBottom: 16, textAlign: 'center' },
  slideDescription: { fontSize: 16, color: Colors.textSecondary, lineHeight: 24, textAlign: 'center' },
  dotsContainer: { flexDirection: 'row', justifyContent: 'center', paddingBottom: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border, marginHorizontal: 4 },
  dotActive: { backgroundColor: Colors.primary, width: 28 },
  buttonContainer: { flexDirection: 'row', paddingHorizontal: 24, paddingBottom: 48, gap: 12 },
  skipButton: {
    flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: 14,
    borderWidth: 2, borderColor: Colors.border, backgroundColor: Colors.surface
  },
  skipText: { fontSize: 16, fontWeight: '600', color: Colors.textSecondary },
  nextButton: {
    flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: 14,
    backgroundColor: Colors.primary, flexDirection: 'row', justifyContent: 'center', gap: 8
  },
  nextText: { fontSize: 16, fontWeight: '600', color: '#fff' },
  getStartedButton: {
    flex: 1, paddingVertical: 18, alignItems: 'center', borderRadius: 14,
    backgroundColor: Colors.primary, flexDirection: 'row', justifyContent: 'center', gap: 8
  },
  getStartedText: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
