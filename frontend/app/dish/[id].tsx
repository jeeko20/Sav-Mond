import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type Dish = {
  id: string; name: any; country_id: string; category: string;
  description: any; image_url: string; difficulty: string;
  prep_time: number; cook_time: number; servings: number;
  is_vegetarian: boolean; rating: number; likes_count: number; views_count: number;
  ingredients: any[]; steps: any[];
};
type Comment = { id: string; user_name: string; text: string; created_at: string; user_id: string };

function StarRating({ score, onRate, size = 24 }: { score: number; onRate?: (n: number) => void; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => onRate?.(n)} disabled={!onRate} testID={`star-${n}`}>
          <Ionicons
            name={n <= score ? 'star' : n - 0.5 <= score ? 'star-half' : 'star-outline'}
            size={size} color={Colors.warning}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function DishDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, token } = useAuth();
  const lang = user?.preferred_language || 'fr';

  const [dish, setDish] = useState<Dish | null>(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [activeSection, setActiveSection] = useState<'ingredients' | 'steps' | 'comments'>('ingredients');
  const [userRating, setUserRating] = useState(0);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    if (id) { loadDish(); checkLiked(); loadComments(); loadUserRating(); }
  }, [id]);

  async function loadDish() {
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}`);
      const data = await res.json();
      setDish(data.dish);
      setLikeCount(data.dish?.likes_count || 0);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function checkLiked() {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/liked`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setLiked(data.liked);
    } catch (e) { console.error(e); }
  }

  async function loadComments() {
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/comments`);
      const data = await res.json();
      setComments(data.comments || []);
      setCommentsTotal(data.total || 0);
    } catch (e) { console.error(e); }
  }

  async function loadUserRating() {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/rating`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setUserRating(data.score || 0);
    } catch (e) { console.error(e); }
  }

  async function handleLike() {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setLiked(data.liked);
      setLikeCount(prev => data.liked ? prev + 1 : prev - 1);
    } catch (e) { console.error(e); }
  }

  async function handleRate(score: number) {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ score }),
      });
      const data = await res.json();
      setUserRating(score);
      if (dish) setDish({ ...dish, rating: data.average });
    } catch (e) { console.error(e); }
  }

  async function handleComment() {
    if (!token || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`${API_URL}/api/dishes/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: commentText.trim() }),
      });
      if (res.ok) {
        setCommentText('');
        loadComments();
      }
    } catch (e) { console.error(e); }
    setSubmittingComment(false);
  }

  async function handleDeleteComment(commentId: string) {
    Alert.alert('Efase', 'Efase kòmantè sa a?', [
      { text: 'Anile', style: 'cancel' },
      {
        text: 'Wi', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_URL}/api/comments/${commentId}`, {
              method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
            });
            loadComments();
          } catch (e) { console.error(e); }
        }
      },
    ]);
  }

  function getName(nameObj: any) {
    return nameObj?.[lang] || nameObj?.['fr'] || nameObj?.['en'] || '';
  }
  function getDesc(descObj: any) {
    return descObj?.[lang] || descObj?.['fr'] || descObj?.['en'] || '';
  }
  function timeAgo(dateStr: string) {
    const d = new Date(dateStr);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}j`;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!dish) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Ionicons name="sad-outline" size={48} color={Colors.border} />
          <Text style={styles.notFoundText}>Plat la pa jwenn</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtnAlt}>
            <Text style={styles.backBtnAltText}>Retounen</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const difficultyLabel = dish.difficulty === 'easy' ? 'Fasil' : dish.difficulty === 'hard' ? 'Difisil' : 'Mwayen';
  const difficultyColor = dish.difficulty === 'easy' ? Colors.success : dish.difficulty === 'hard' ? Colors.error : Colors.warning;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Image */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: dish.image_url }} style={styles.heroImage} />
          <View style={styles.heroOverlay} />
          <SafeAreaView style={styles.heroNav} edges={['top']}>
            <TouchableOpacity testID="dish-back-btn" style={styles.navBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity testID="dish-like-btn" style={styles.navBtn} onPress={handleLike}>
              <Ionicons name={liked ? 'heart' : 'heart-outline'} size={22} color={liked ? Colors.error : '#fff'} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        <View style={styles.content}>
          <Text style={styles.dishTitle}>{getName(dish.name)}</Text>
          <Text style={styles.dishDescription}>{getDesc(dish.description)}</Text>

          {/* Rating section */}
          <View style={styles.ratingSection}>
            <View style={styles.ratingDisplay}>
              <Text style={styles.ratingBig}>{dish.rating}</Text>
              <StarRating score={Math.round(dish.rating)} size={18} />
            </View>
            {token && (
              <View style={styles.yourRating}>
                <Text style={styles.yourRatingLabel}>Ou evalye:</Text>
                <StarRating score={userRating} onRate={handleRate} size={26} />
              </View>
            )}
          </View>

          {/* Badges row */}
          <View style={styles.badgesRow}>
            <View style={styles.badge}>
              <Ionicons name="heart" size={16} color={Colors.error} />
              <Text style={styles.badgeText}>{likeCount}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: difficultyColor + '15' }]}>
              <Text style={[styles.badgeText, { color: difficultyColor }]}>{difficultyLabel}</Text>
            </View>
            {dish.is_vegetarian && (
              <View style={[styles.badge, { backgroundColor: Colors.success + '15' }]}>
                <Ionicons name="leaf" size={14} color={Colors.success} />
                <Text style={[styles.badgeText, { color: Colors.success }]}>Vejetaryen</Text>
              </View>
            )}
          </View>

          {/* Time info */}
          <View style={styles.timeRow}>
            <View style={styles.timeCard}>
              <Ionicons name="timer-outline" size={22} color={Colors.primary} />
              <Text style={styles.timeValue}>{dish.prep_time}min</Text>
              <Text style={styles.timeLabel}>Preparasyon</Text>
            </View>
            <View style={styles.timeCard}>
              <Ionicons name="flame-outline" size={22} color={Colors.primary} />
              <Text style={styles.timeValue}>{dish.cook_time}min</Text>
              <Text style={styles.timeLabel}>Kwison</Text>
            </View>
            <View style={styles.timeCard}>
              <Ionicons name="people-outline" size={22} color={Colors.primary} />
              <Text style={styles.timeValue}>{dish.servings}</Text>
              <Text style={styles.timeLabel}>Posyon</Text>
            </View>
          </View>

          {/* Section tabs - now 3 */}
          <View style={styles.sectionTabs}>
            {(['ingredients', 'steps', 'comments'] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                testID={`tab-${tab}`}
                style={[styles.sectionTab, activeSection === tab && styles.sectionTabActive]}
                onPress={() => setActiveSection(tab)}
              >
                <Text style={[styles.sectionTabText, activeSection === tab && styles.sectionTabTextActive]}>
                  {tab === 'ingredients' ? `Engredyan (${dish.ingredients?.length || 0})`
                    : tab === 'steps' ? `Etap (${dish.steps?.length || 0})`
                    : `Kòmantè (${commentsTotal})`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Ingredients */}
          {activeSection === 'ingredients' && (
            <View style={styles.ingredientsList}>
              {dish.ingredients?.map((ing: any, i: number) => (
                <View key={i} style={styles.ingredientItem}>
                  <View style={styles.ingredientDot} />
                  <Text style={styles.ingredientName}>
                    {lang === 'en' ? (ing.name_en || ing.name_fr) : ing.name_fr}
                  </Text>
                  <Text style={styles.ingredientQty}>{ing.quantity} {ing.unit}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Steps */}
          {activeSection === 'steps' && (
            <View style={styles.stepsList}>
              {dish.steps?.map((step: any, i: number) => (
                <View key={i} style={styles.stepItem}>
                  <View style={styles.stepNumberContainer}>
                    <Text style={styles.stepNumber}>{step.order || i + 1}</Text>
                  </View>
                  <Text style={styles.stepDescription}>
                    {lang === 'en' ? (step.description_en || step.description_fr) : step.description_fr}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Comments */}
          {activeSection === 'comments' && (
            <View style={styles.commentsSection}>
              {/* Add comment */}
              {token && (
                <View style={styles.addComment}>
                  <View style={styles.commentAvatar}>
                    <Ionicons name="person" size={16} color={Colors.primary} />
                  </View>
                  <TextInput
                    testID="comment-input"
                    style={styles.commentInput}
                    placeholder="Kite yon kòmantè..."
                    placeholderTextColor={Colors.textSecondary}
                    value={commentText}
                    onChangeText={setCommentText}
                    multiline
                  />
                  <TouchableOpacity
                    testID="submit-comment-btn"
                    style={[styles.commentSendBtn, (!commentText.trim() || submittingComment) && { opacity: 0.4 }]}
                    onPress={handleComment}
                    disabled={!commentText.trim() || submittingComment}
                  >
                    <Ionicons name="send" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              )}

              {comments.length === 0 ? (
                <View style={styles.emptyComments}>
                  <Ionicons name="chatbubble-outline" size={36} color={Colors.border} />
                  <Text style={styles.emptyCommentsText}>Pa gen kòmantè ankò</Text>
                </View>
              ) : (
                comments.map((c) => (
                  <View key={c.id} style={styles.commentCard} testID={`comment-${c.id}`}>
                    <View style={styles.commentHeader}>
                      <View style={styles.commentAvatarSmall}>
                        <Ionicons name="person" size={12} color={Colors.primary} />
                      </View>
                      <Text style={styles.commentUserName}>{c.user_name}</Text>
                      <Text style={styles.commentTime}>{timeAgo(c.created_at)}</Text>
                      {(c.user_id === user?.id) && (
                        <TouchableOpacity onPress={() => handleDeleteComment(c.id)} style={styles.commentDeleteBtn}>
                          <Ionicons name="trash-outline" size={14} color={Colors.error} />
                        </TouchableOpacity>
                      )}
                    </View>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                ))
              )}
            </View>
          )}
        </View>

        <View style={{ height: 48 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notFoundText: { fontSize: 18, color: Colors.textSecondary },
  backBtnAlt: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, backgroundColor: Colors.primary },
  backBtnAltText: { color: '#fff', fontWeight: '600' },
  heroContainer: { height: 300, width: '100%' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.2)' },
  heroNav: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 8 },
  navBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 20, marginTop: -20, backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  dishTitle: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary },
  dishDescription: { fontSize: 15, color: Colors.textSecondary, lineHeight: 22, marginTop: 8 },
  ratingSection: { marginTop: 16, backgroundColor: Colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border },
  ratingDisplay: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ratingBig: { fontSize: 32, fontWeight: '800', color: Colors.textPrimary },
  yourRating: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  yourRatingLabel: { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  badgeText: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  timeRow: { flexDirection: 'row', marginTop: 20, gap: 10 },
  timeCard: { flex: 1, alignItems: 'center', paddingVertical: 14, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, gap: 4 },
  timeValue: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  timeLabel: { fontSize: 11, color: Colors.textSecondary },
  sectionTabs: { flexDirection: 'row', marginTop: 24, backgroundColor: Colors.surface, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: Colors.border },
  sectionTab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  sectionTabActive: { backgroundColor: '#FFF0E8' },
  sectionTabText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  sectionTabTextActive: { color: Colors.primary },
  ingredientsList: { marginTop: 16 },
  ingredientItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  ingredientDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginRight: 12 },
  ingredientName: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  ingredientQty: { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  stepsList: { marginTop: 16 },
  stepItem: { flexDirection: 'row', marginBottom: 16, gap: 12 },
  stepNumberContainer: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepNumber: { color: '#fff', fontWeight: '700', fontSize: 14 },
  stepDescription: { flex: 1, fontSize: 15, color: Colors.textPrimary, lineHeight: 22, paddingTop: 4 },
  commentsSection: { marginTop: 16 },
  addComment: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  commentInput: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: Colors.textPrimary, maxHeight: 80 },
  commentSendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  emptyComments: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyCommentsText: { fontSize: 14, color: Colors.textSecondary },
  commentCard: { backgroundColor: Colors.surface, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  commentAvatarSmall: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  commentUserName: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary, flex: 1 },
  commentTime: { fontSize: 11, color: Colors.textSecondary },
  commentDeleteBtn: { padding: 4 },
  commentText: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },
});
