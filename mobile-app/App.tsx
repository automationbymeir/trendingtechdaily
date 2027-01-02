import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppProvider, useApp } from './src/context/AppContext';
import { COLORS } from './src/theme';
import { FeedScreen } from './src/screens/FeedScreen';
import { ArticleDetailScreen } from './src/screens/ArticleDetailScreen';
import { CalculatorsScreen } from './src/screens/CalculatorsScreen';
import { ToolsDirectoryScreen } from './src/screens/ToolsDirectoryScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const NavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.bg,
    card: COLORS.surface,
    text: COLORS.text,
    border: COLORS.border,
    primary: COLORS.accent,
  },
};

function MainTabs() {
  const { isHe } = useApp();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 58 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => {
          const map: Record<string, keyof typeof Ionicons.glyphMap> = {
            Feed: 'newspaper-outline',
            Calculators: 'calculator-outline',
            Tools: 'apps-outline',
            Saved: 'bookmark-outline',
            Settings: 'settings-outline',
          };
          return <Ionicons name={map[route.name] || 'ellipse-outline'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Feed" component={FeedScreen} options={{ title: isHe ? 'חדשות' : 'Feed' }} />
      <Tab.Screen name="Calculators" component={CalculatorsScreen} options={{ title: isHe ? 'מחשבונים' : 'Calculators' }} />
      <Tab.Screen name="Tools" component={ToolsDirectoryScreen} options={{ title: isHe ? 'כלי AI' : 'AI Tools' }} />
      <Tab.Screen name="Saved" component={SavedScreen} options={{ title: isHe ? 'שמורים' : 'Saved' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: isHe ? 'הגדרות' : 'Settings' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <NavigationContainer theme={NavTheme}>
          <StatusBar style="light" />
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="ArticleDetail" component={ArticleDetailScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </AppProvider>
    </SafeAreaProvider>
  );
}
