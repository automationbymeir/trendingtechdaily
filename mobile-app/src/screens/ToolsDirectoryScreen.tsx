import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { AiToolItem, fetchAiTools } from '../services/firestoreApi';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

export const ToolsDirectoryScreen: React.FC = () => {
  const { isHe } = useApp();
  const [tools, setTools] = useState<AiToolItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAiTools(50)
      .then(setTools)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? tools.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.shortDescEn.toLowerCase().includes(q) ||
          t.shortDescHe.toLowerCase().includes(q)
      )
    : tools;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { textAlign: align, writingDirection }]}>
          {isHe ? 'מדריך כלי AI ו-MCP' : 'AI Tools & MCP Directory'}
        </Text>
        <View style={[styles.searchBox, { flexDirection: rowDir }]}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={isHe ? 'חפש כלי, MCP או קטגוריה...' : 'Search AI tools, MCP servers...'}
            placeholderTextColor={COLORS.textMuted}
            style={[styles.searchInput, { textAlign: align, writingDirection }]}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.accent} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={[styles.cardTop, { flexDirection: rowDir }]}>
                <Text style={[styles.name, { textAlign: align, writingDirection }]}>{item.name}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.pricing.toUpperCase()}</Text>
                </View>
              </View>
              <Text style={[styles.desc, { textAlign: align, writingDirection }]} numberOfLines={3}>
                {isHe ? item.shortDescHe : item.shortDescEn}
              </Text>
              <View style={[styles.footerRow, { flexDirection: rowDir }]}>
                <Text style={styles.catLabel}>#{item.category}</Text>
                <TouchableOpacity
                  style={styles.openBtn}
                  onPress={() =>
                    Linking.openURL(
                      isHe
                        ? `https://www.trendingtechdaily.com/he/ai-tools/${item.slug}`
                        : `https://www.trendingtechdaily.com/ai-tools/${item.slug}`
                    )
                  }
                >
                  <Text style={styles.openBtnText}>{isHe ? 'פרטים מלאים' : 'Explore'}</Text>
                  <Ionicons name="open-outline" size={14} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  searchBox: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14.5 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  cardTop: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { color: COLORS.text, fontSize: 17, fontWeight: '800', flex: 1 },
  badge: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: { color: COLORS.cyan, fontSize: 10.5, fontWeight: '800' },
  desc: { color: COLORS.textSecondary, fontSize: 13.5, lineHeight: 20 },
  footerRow: { alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  catLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
});
