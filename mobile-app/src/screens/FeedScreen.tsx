import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { CATEGORIES, COLORS } from '../theme';
import { ArticleItem, fetchArticles } from '../services/firestoreApi';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

export const FeedScreen: React.FC = () => {
  const { lang, isHe, toggleLang, isBookmarked, toggleBookmark } = useApp();
  const navigation = useNavigation<any>();
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchArticles(lang, 35);
      setArticles(data);
    } catch (e: any) {
      setError(isHe ? 'לא ניתן לטעון כתבות כרגע. משוך למטה לניסיון נוסף.' : 'Could not load articles right now. Pull to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang, isHe]);

  useEffect(() => {
    load(false);
  }, [load]);

  const filtered = selectedCat === 'all'
    ? articles
    : articles.filter((a) => a.category === selectedCat || (selectedCat === 'ai' && (a.category === 'ai-models' || a.category === 'autonomous-agents')));

  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);

  const renderItem = ({ item, index }: { item: ArticleItem; index: number }) => {
    const saved = isBookmarked(item.id);
    const isHero = index === 0;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.card, isHero && styles.heroCard]}
        onPress={() => navigation.navigate('ArticleDetail', { article: item })}
      >
        <Image
          source={{ uri: item.featuredImage }}
          style={isHero ? styles.heroImage : styles.cardImage}
          resizeMode="cover"
        />
        <View style={styles.cardBody}>
          <View style={[styles.metaRow, { flexDirection: rowDir }]}>
            <View style={styles.catBadge}>
              <Text style={styles.catBadgeText}>{item.category.toUpperCase()}</Text>
            </View>
            <Text style={styles.metaText}>
              {item.readingTimeMinutes} {isHe ? 'דק׳ קריאה' : 'min read'}
            </Text>
            <TouchableOpacity
              onPress={() => toggleBookmark(item)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={autoStartMargin}
            >
              <Ionicons
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={saved ? COLORS.accent : COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>

          <Text
            style={[isHero ? styles.heroTitle : styles.cardTitle, { textAlign: align, writingDirection }]}
            numberOfLines={3}
          >
            {item.title}
          </Text>

          {!!item.excerpt && (
            <Text style={[styles.excerpt, { textAlign: align, writingDirection }]} numberOfLines={2}>
              {item.excerpt}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Brand Header */}
      <View style={[styles.header, { flexDirection: rowDir }]}>
        <View style={[styles.brandWrap, { flexDirection: rowDir }]}>
          <View style={styles.logoMark}>
            <View style={styles.logoTopBar} />
            <View style={styles.logoStem} />
          </View>
          <View>
            <Text style={[styles.brandTitle, { textAlign: align, writingDirection }]}>TrendingTech Daily</Text>
            <Text style={[styles.brandSub, { textAlign: align, writingDirection }]}>
              {isHe ? 'חדשות AI, פיתוח וטכנולוגיה' : 'AI, Dev & Tech Intelligence'}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.langPill} onPress={toggleLang}>
          <Ionicons name="globe-outline" size={15} color={COLORS.text} />
          <Text style={styles.langPillText}>{isHe ? 'EN' : 'עברית'}</Text>
        </TouchableOpacity>
      </View>

      {/* Category Filter Bar */}
      <View style={styles.catBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.catBar, { flexDirection: rowDir }]}
        >
          {CATEGORIES.map((c) => {
            const active = selectedCat === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setSelectedCat(c.id)}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {isHe ? c.he : c.en}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading && !articles.length ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.loadingText}>{isHe ? 'טוען כתבות...' : 'Loading intelligence feed...'}</Text>
        </View>
      ) : error && !articles.length ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={40} color={COLORS.textMuted} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => load(false)}>
            <Text style={styles.retryBtnText}>{isHe ? 'נסה שוב' : 'Retry'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={COLORS.accent} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.errorText}>
                {isHe ? 'אין כתבות בקטגוריה הזו כרגע.' : 'No articles in this category yet.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brandWrap: { alignItems: 'center', gap: 10 },
  logoMark: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoTopBar: { width: 20, height: 4, borderRadius: 2, backgroundColor: COLORS.accent, marginBottom: 2 },
  logoStem: { width: 6, height: 14, borderRadius: 2, backgroundColor: '#FFFFFF' },
  brandTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  brandSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  langPillText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  catBarWrap: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  catBar: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  catChipText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  catChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  listContent: { padding: 14, gap: 14, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroCard: { borderColor: 'rgba(230, 57, 70, 0.45)' },
  heroImage: { width: '100%', height: 200, backgroundColor: COLORS.surfaceElevated },
  cardImage: { width: '100%', height: 155, backgroundColor: COLORS.surfaceElevated },
  cardBody: { padding: 14, gap: 8 },
  metaRow: { alignItems: 'center', gap: 10 },
  catBadge: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catBadgeText: { color: COLORS.accent, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  metaText: { color: COLORS.textMuted, fontSize: 12 },
  heroTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', lineHeight: 27 },
  cardTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', lineHeight: 23 },
  excerpt: { color: COLORS.textSecondary, fontSize: 13.5, lineHeight: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },
  errorText: { color: COLORS.textSecondary, fontSize: 15, textAlign: 'center' },
  retryBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
