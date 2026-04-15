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

type Badge = { id: string; name: string; description: string; icon: string; color: string; earned: boolean; progress?: string };

export default function ProfileScreen() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({ submissions: 0, likes_given: 0, comments: 0, ratings: 0, countries_explored: 0 });
  const [badges, setBadges] = useState<Badge[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    if (!token) { setLoading(false); return; }
    try {
      const [badgesRes, notifsRes] = await Promise.all([
        fetch(`${API_URL}/api/badges`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/api/notifications`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const bData = await badgesRes.json();
      const nData = await notifsRes.json();
      setBadges(bData.badges || []);
      setStats(bData.stats || stats);
      setNotifications(nData.notifications || []);
      setUnreadCount(nData.unread_count || 0);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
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

  async function markAllRead() {
    try {
      await fetch(`${API_URL}/api/notifications/read-all`, {
        method: 'PUT', headers: { Authorization: `Bearer ${token}` },
      });
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (e) { console.error(e); }
  }

  function getRankInfo() {
    const total = stats.submissions + stats.likes_given + stats.comments + stats.ratings;
    if (total >= 50) return { label: 'Met Kwizin', icon: 'trophy' as const, color: '#FFD700', level: 5 };
    if (total >= 30) return { label: 'Chef Ekspe', icon: 'medal' as const, color: Colors.primary, level: 4 };
    if (total >= 15) return { label: 'Eksplorate', icon: 'ribbon' as const, color: Colors.secondary, level: 3 };
    if (total >= 5) return { label: 'Gourmand', icon: 'flame' as const, color: '#FFB703', level: 2 };
    return { label: 'Debitan', icon: 'leaf' as const, color: Colors.success, level: 1 };
  }

  const rank = getRankInfo();
  const earnedBadges = badges.filter(b => b.earned);
  const unearnedBadges = badges.filter(b => !b.earned);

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
          <TouchableOpacity testID="notifs-btn" style={styles.notifBtn} onPress={() => setShowNotifs(!showNotifs)}>
            <Ionicons name="notifications-outline" size={24} color={Colors.textPrimary} />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Notifications panel */}
        {showNotifs && (
          <View style={styles.notifsPanel}>
            <View style={styles.notifsPanelHeader}>
              <Text style={styles.notifsPanelTitle}>Notifikasyon</Text>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={markAllRead}>
                  <Text style={styles.markAllRead}>Mak tout li</Text>
                </TouchableOpacity>
              )}
            </View>
            {notifications.length === 0 ? (
              <Text style={styles.noNotifsText}>Pa gen notifikasyon</Text>
            ) : (
              notifications.slice(0, 10).map((n: any) => (
                <View key={n.id} style={[styles.notifItem, !n.read && styles.notifItemUnread]}>
                  <Ionicons name="notifications" size={16} color={n.read ? Colors.textSecondary : Colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>{n.title}</Text>
                    <Text style={styles.notifBody}>{n.body}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* User card with rank */}
        <View style={styles.userCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={36} color={Colors.primary} />
            </View>
            <View style={[styles.rankCircle, { backgroundColor: rank.color }]}>
              <Ionicons name={rank.icon} size={14} color="#fff" />
            </View>
          </View>
          <Text style={styles.userName}>{user?.name || 'Itilizate'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
          <View style={[styles.rankTag, { backgroundColor: rank.color + '20' }]}>
            <Ionicons name={rank.icon} size={14} color={rank.color} />
            <Text style={[styles.rankTagText, { color: rank.color }]}>Nivo {rank.level} - {rank.label}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="restaurant" size={20} color={Colors.primary} />
            <Text style={styles.statNumber}>{stats.submissions}</Text>
            <Text style={styles.statLabel}>Resèt</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="heart" size={20} color={Colors.error} />
            <Text style={styles.statNumber}>{stats.likes_given}</Text>
            <Text style={styles.statLabel}>Like</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="chatbubble" size={20} color={Colors.secondary} />
            <Text style={styles.statNumber}>{stats.comments}</Text>
            <Text style={styles.statLabel}>Komante</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="star" size={20} color={Colors.warning} />
            <Text style={styles.statNumber}>{stats.ratings}</Text>
            <Text style={styles.statLabel}>Evalye</Text>
          </View>
        </View>

        {/* Earned Badges */}
        {earnedBadges.length > 0 && (
          <View style={styles.badgesSection}>
            <Text style={styles.sectionTitle}>Badj Ou Genyen</Text>
            <View style={styles.badgesGrid}>
              {earnedBadges.map((b) => (
                <View key={b.id} style={styles.badgeCard}>
                  <View style={[styles.badgeIconCircle, { backgroundColor: b.color + '20' }]}>
                    <Ionicons name={b.icon as any} size={22} color={b.color} />
                  </View>
                  <Text style={styles.badgeName}>{b.name}</Text>
                  <Text style={styles.badgeDesc} numberOfLines={2}>{b.description}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Unearned Badges */}
        {unearnedBadges.length > 0 && (
          <View style={styles.badgesSection}>
            <Text style={styles.sectionTitle}>Pwochen Badj</Text>
            <View style={styles.badgesGrid}>
              {unearnedBadges.map((b) => (
                <View key={b.id} style={[styles.badgeCard, styles.badgeCardLocked]}>
                  <View style={styles.badgeIconCircleLocked}>
                    <Ionicons name={b.icon as any} size={22} color={Colors.border} />
                  </View>
                  <Text style={styles.badgeNameLocked}>{b.name}</Text>
                  {b.progress && <Text style={styles.badgeProgress}>{b.progress}</Text>}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Menu */}
        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Paramèt</Text>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  notifBtn: { position: 'relative', padding: 8 },
  notifBadge: { position: 'absolute', top: 4, right: 4, backgroundColor: Colors.error, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  notifBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  notifsPanel: { marginHorizontal: 20, backgroundColor: Colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 12 },
  notifsPanelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  notifsPanelTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  markAllRead: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  noNotifsText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', paddingVertical: 12 },
  notifItem: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  notifItemUnread: { backgroundColor: '#FFF0E8', marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 8 },
  notifTitle: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  notifBody: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  userCard: { alignItems: 'center', paddingVertical: 24, marginHorizontal: 20, backgroundColor: Colors.surface, borderRadius: 20, borderWidth: 1, borderColor: Colors.border, marginTop: 4 },
  avatarContainer: { position: 'relative', marginBottom: 12 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  rankCircle: { position: 'absolute', bottom: 0, right: -4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Colors.surface },
  userName: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  userEmail: { fontSize: 14, color: Colors.textSecondary, marginTop: 2 },
  rankTag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  rankTagText: { fontSize: 13, fontWeight: '700' },
  statsRow: { flexDirection: 'row', marginHorizontal: 20, marginTop: 16, gap: 8 },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: 14, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, gap: 2 },
  statNumber: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: '500' },
  badgesSection: { marginTop: 20, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 12 },
  badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeCard: { width: '30%', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: Colors.border },
  badgeCardLocked: { opacity: 0.6 },
  badgeIconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  badgeIconCircleLocked: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.border + '30', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  badgeName: { fontSize: 11, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  badgeNameLocked: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center' },
  badgeDesc: { fontSize: 9, color: Colors.textSecondary, textAlign: 'center', marginTop: 2 },
  badgeProgress: { fontSize: 10, fontWeight: '700', color: Colors.primary, marginTop: 4 },
  menuSection: { marginTop: 24, paddingHorizontal: 20 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  menuIconBg: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  menuItemContent: { flex: 1, marginLeft: 12 },
  menuItemText: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  menuItemValue: { fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.error, marginTop: 16 },
  logoutText: { fontSize: 16, fontWeight: '600', color: Colors.error },
});
