import React, { useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { COLORS } from '../theme';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

export const SettingsScreen: React.FC = () => {
  const { lang, isHe, setLang } = useApp();
  const [notifEnabled, setNotifEnabled] = useState(false);

  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);

  const handleToggleNotif = async (val: boolean) => {
    if (!val) {
      setNotifEnabled(false);
      await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
      return;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        isHe ? 'הרשאת התראות' : 'Notification Permission',
        isHe ? 'יש לאשר התראות בהגדרות המכשיר.' : 'Please enable notifications in device settings.'
      );
      return;
    }
    setNotifEnabled(true);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'TrendingTech Daily',
        body: isHe
          ? 'מבזק ה-AI והטכנולוגיה היומי שלך מוכן לקריאה!'
          : 'Your daily AI & developer intelligence briefing is ready!',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 0,
      },
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { textAlign: align, writingDirection }]}>
          {isHe ? 'הגדרות ואודות' : 'Settings & About'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { textAlign: align, writingDirection }]}>
            {isHe ? 'שפת האפליקציה' : 'Edition Language'}
          </Text>
          <View style={styles.langRow}>
            <TouchableOpacity
              style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langBtnText, lang === 'en' && styles.langBtnTextActive]}>English (EN)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langBtn, lang === 'he' && styles.langBtnActive]}
              onPress={() => setLang('he')}
            >
              <Text style={[styles.langBtnText, lang === 'he' && styles.langBtnTextActive]}>עברית (HE)</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <View style={[styles.row, { flexDirection: rowDir }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.itemTitle, { textAlign: align, writingDirection }]}>
                {isHe ? 'תזכורת מבזק יומי (09:00)' : 'Daily Briefing Reminder (9:00 AM)'}
              </Text>
              <Text style={[styles.itemSub, { textAlign: align, writingDirection }]}>
                {isHe ? 'עדכון יומי קצר על פריצות דרך ב-AI ופיתוח' : 'One crisp daily alert for top AI & dev breakthroughs'}
              </Text>
            </View>
            <Switch
              value={notifEnabled}
              onValueChange={handleToggleNotif}
              trackColor={{ false: COLORS.border, true: COLORS.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { textAlign: align, writingDirection }]}>
            {isHe ? 'קישורים ומידע משפטי' : 'Links & Legal'}
          </Text>
          {[
            { label: isHe ? 'אתר האינטרנט' : 'Website (trendingtechdaily.com)', url: 'https://www.trendingtechdaily.com' },
            { label: isHe ? 'מדיניות פרטיות' : 'Privacy Policy', url: 'https://www.trendingtechdaily.com/privacy' },
            { label: isHe ? 'תנאי שימוש' : 'Terms of Service', url: 'https://www.trendingtechdaily.com/terms' },
            { label: isHe ? 'יצירת קשר (info@trendingtechdaily.com)' : 'Contact Editorial Desk', url: 'mailto:info@trendingtechdaily.com' },
          ].map((link) => (
            <TouchableOpacity
              key={link.url}
              style={[styles.linkRow, { flexDirection: rowDir }]}
              onPress={() => Linking.openURL(link.url)}
            >
              <Text style={[styles.linkText, { textAlign: align, writingDirection }]}>{link.label}</Text>
              <Ionicons name="open-outline" size={17} color={COLORS.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.aboutBox}>
          <Text style={styles.aboutBrand}>TrendingTech Daily v1.0.1</Text>
          <Text style={styles.aboutSub}>Operated by Automation by Meir · Jerusalem, Israel</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  scroll: { padding: 14, gap: 14, paddingBottom: 40 },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionTitle: { color: COLORS.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  langRow: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  langBtnActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  langBtnText: { color: COLORS.textSecondary, fontWeight: '700' },
  langBtnTextActive: { color: '#FFFFFF' },
  row: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  itemSub: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 2 },
  linkRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  linkText: { color: COLORS.text, fontSize: 14.5, fontWeight: '600' },
  aboutBox: { alignItems: 'center', paddingVertical: 16, gap: 4 },
  aboutBrand: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  aboutSub: { color: COLORS.textMuted, fontSize: 12 },
});
