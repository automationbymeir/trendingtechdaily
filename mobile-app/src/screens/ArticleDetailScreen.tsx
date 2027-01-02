import React from 'react';
import {
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS } from '../theme';
import { ArticleItem } from '../services/firestoreApi';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

export const ArticleDetailScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { isBookmarked, toggleBookmark } = useApp();
  const article: ArticleItem = route.params.article;

  const isHe = article.language === 'he';
  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);
  const saved = isBookmarked(article.id);

  const onShare = async () => {
    try {
      await Share.share({
        title: article.title,
        message: `${article.title}\n${article.canonicalUrl}`,
        url: article.canonicalUrl,
      });
    } catch (_) {}
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Action Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.topActions}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => toggleBookmark(article)}>
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={21}
              color={saved ? COLORS.accent : COLORS.text}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={onShare}>
            <Ionicons name="share-outline" size={21} color={COLORS.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Image source={{ uri: article.featuredImage }} style={styles.cover} resizeMode="cover" />

        <View style={styles.body}>
          <View style={[styles.metaRow, { flexDirection: rowDir }]}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{article.category.toUpperCase()}</Text>
            </View>
            <Text style={styles.metaText}>
              {article.readingTimeMinutes} {isHe ? 'דק׳ קריאה' : 'min read'}
            </Text>
          </View>

          <Text style={[styles.title, { textAlign: align, writingDirection }]}>{article.title}</Text>
          <Text style={[styles.author, { textAlign: align, writingDirection }]}>{article.author}</Text>

          <View style={styles.divider} />

          {article.paragraphs.map((p, idx) => (
            <Text key={idx} style={[styles.paragraph, { textAlign: align, writingDirection }]}>
              {p}
            </Text>
          ))}

          <TouchableOpacity
            style={styles.webBtn}
            onPress={() => Linking.openURL(article.canonicalUrl)}
          >
            <Ionicons name="open-outline" size={18} color="#FFFFFF" />
            <Text style={styles.webBtnText}>
              {isHe ? 'לכתבה המלאה, מקורות ואינטראקטיב באתר' : 'Open Full Interactive Report on Web'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topActions: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { paddingBottom: 44 },
  cover: { width: '100%', height: 220, backgroundColor: COLORS.surfaceElevated },
  body: { padding: 18, gap: 12 },
  metaRow: { alignItems: 'center', gap: 10 },
  badge: { backgroundColor: COLORS.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { color: COLORS.accent, fontSize: 11, fontWeight: '800' },
  metaText: { color: COLORS.textMuted, fontSize: 12.5 },
  title: { color: COLORS.text, fontSize: 23, fontWeight: '800', lineHeight: 31 },
  author: { color: COLORS.textMuted, fontSize: 13 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 4 },
  paragraph: { color: COLORS.textSecondary, fontSize: 16, lineHeight: 26 },
  webBtn: {
    marginTop: 14,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  webBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
});
