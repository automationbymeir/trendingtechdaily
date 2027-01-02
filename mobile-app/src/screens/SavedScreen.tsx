import React from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS } from '../theme';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

export const SavedScreen: React.FC = () => {
  const { isHe, bookmarks, toggleBookmark } = useApp();
  const navigation = useNavigation<any>();
  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { textAlign: align, writingDirection }]}>
          {isHe ? 'כתבות שמורות' : 'Saved Reading List'}
        </Text>
      </View>

      {bookmarks.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="bookmark-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>
            {isHe ? 'עדיין אין כתבות שמורות' : 'No saved articles yet'}
          </Text>
          <Text style={styles.emptySub}>
            {isHe
              ? 'לחץ על אייקון הסימנייה בכל כתבה כדי לשמור אותה לקריאה מהירה.'
              : 'Tap the bookmark icon on any story to save it for quick offline access.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={bookmarks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('ArticleDetail', { article: item })}
            >
              <View style={[styles.row, { flexDirection: rowDir }]}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.cat, { textAlign: align, writingDirection }]}>{item.category.toUpperCase()}</Text>
                  <Text style={[styles.cardTitle, { textAlign: align, writingDirection }]} numberOfLines={2}>
                    {item.title}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => toggleBookmark(item)} style={styles.removeBtn}>
                  <Ionicons name="trash-outline" size={19} color={COLORS.accent} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  emptySub: { color: COLORS.textMuted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  list: { padding: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { alignItems: 'center', gap: 12 },
  cat: { color: COLORS.accent, fontSize: 10.5, fontWeight: '800' },
  cardTitle: { color: COLORS.text, fontSize: 15.5, fontWeight: '700', lineHeight: 22 },
  removeBtn: { padding: 8 },
});
