import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ProfileScreen() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({ submissions_count: 0, likes_given: 0, countries_explored: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  async function loadProfile() {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${API_URL}/api/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setStats(data.stats || { submissions_count: 0, likes_given: 0, countries_explored: 0 });
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  }, [token]);

  function handleLogout() {
    Alert.alert('Dekonekte', 'Ou sèten ou vle dekonekte?', [
      { text: 'Anile', style: 'cancel' },
      {
        text: 'Wi, Dekonekte', style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        }
      },
    ]);
  }

  function getBadge() {
    const total = stats.submissions_count + stats.likes_given;
    if (total >= 50) return { label: 'Mèt Kwizin', icon: 'trophy' as const, color: '#FFD700' };
    if (total >= 20) return { label: 'Eksplorate', icon: 'medal' as const, color: Colors.primary };
    if (total >= 5) return { label: 'Gourmand', icon: 'ribbon' as const, color: Colors.secondary };
    return { label: 'Debitan', icon: 'leaf' as const, color: Colors.success };
  }

  const badge = getBadge();

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Pwofil</Text>
        </View>

        {/* User card */}
        <View style={styles.userCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={36} color={Colors.primary} />
            </View>
            <View style={[styles.badgeCircle, { backgroundColor: badge.color }]}>
              <Ionicons name={badge.icon} size={14} color="#fff" />
            </View>
          </View>
          <Text style={styles.userName}>{user?.name || 'Itilizatè'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
          <View style={styles.badgeTag}>
            <Ionicons name={badge.icon} size={14} color={badge.color} />
            <Text style={[styles.badgeTagText, { color: badge.color }]}>{badge.label}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="restaurant" size={24} color={Colors.primary} />
            <Text style={styles.statNumber}>{stats.submissions_count}</Text>
            <Text style={styles.statLabel}>Resèt soumèt</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="heart" size={24} color={Colors.error} />
            <Text style={styles.statNumber}>{stats.likes_given}</Text>
            <Text style={styles.statLabel}>Like bay</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="earth" size={24} color={Colors.secondary} />
            <Text style={styles.statNumber}>{stats.countries_explored}</Text>
            <Text style={styles.statLabel}>Peyi eksplore</Text>
          </View>
        </View>

        {/* Menu */}
        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Paramèt</Text>
          <TouchableOpacity testID="menu-language" style={styles.menuItem}>
            <View style={styles.menuIconBg}>
              <Ionicons name="language" size={20} color={Colors.primary} />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemText}>Lang</Text>
              <Text style={styles.menuItemValue}>
                {user?.preferred_language === 'ht' ? 'Kreyol' :
                  user?.preferred_language === 'fr' ? 'Francais' :
                  user?.preferred_language === 'en' ? 'English' : 'Espanol'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity testID="menu-submissions" style={styles.menuItem}>
            <View style={[styles.menuIconBg, { backgroundColor: '#E8F8F5' }]}>
              <Ionicons name="document-text" size={20} color={Colors.secondary} />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemText}>Resèt mwen yo</Text>
              <Text style={styles.menuItemValue}>{stats.submissions_count} soumèt</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color={Colors.error} />
            <Text style={styles.logoutText}>Dekonekte</Text>
          </TouchableOpacity>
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
  userCard: { alignItems: 'center', paddingVertical: 24, marginHorizontal: 20, backgroundColor: Colors.surface, borderRadius: 20, borderWidth: 1, borderColor: Colors.border, marginTop: 12 },
  avatarContainer: { position: 'relative', marginBottom: 12 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  badgeCircle: { position: 'absolute', bottom: 0, right: -4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Colors.surface },
  userName: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  userEmail: { fontSize: 14, color: Colors.textSecondary, marginTop: 2 },
  badgeTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: Colors.background },
  badgeTagText: { fontSize: 13, fontWeight: '600' },
  statsRow: { flexDirection: 'row', marginHorizontal: 20, marginTop: 16, gap: 10 },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: 16, backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, gap: 4 },
  statNumber: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500', textAlign: 'center' },
  menuSection: { marginTop: 24, paddingHorizontal: 20 },
  menuSectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary, marginBottom: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  menuIconBg: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  menuItemContent: { flex: 1, marginLeft: 12 },
  menuItemText: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  menuItemValue: { fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.error, marginTop: 16 },
  logoutText: { fontSize: 16, fontWeight: '600', color: Colors.error },
});
