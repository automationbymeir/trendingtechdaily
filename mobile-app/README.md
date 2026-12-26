# TrendingTech Daily — Native Mobile App (iOS & Android)

Native React Native (Expo SDK 58 / TypeScript) mobile app for **TrendingTech Daily** (`https://www.trendingtechdaily.com`), operated by **Automation by Meir**.

- **Bundle ID / Package Name:** `com.trendingtechdaily.app`
- **Version:** `1.0.0` (`versionCode: 1`, `buildNumber: "1"`)

## Features
- **Live Bilingual News Feed (EN / HE):** Pulls directly from Firestore (`articles` & `he_articles`) with AsyncStorage offline caching, category filters, and native article reader.
- **Native Offline AI Calculators:** LLM API Pricing Calculator (frontier models) & Local LLM VRAM / GPU Hardware Calculator.
- **Live AI Tools & MCP Directory:** Searchable directory synced with Firestore `ai_tools`.
- **Saved Reading List:** Persistent local bookmarks with haptic feedback and native Share Sheet.
- **Daily Briefing Notifications:** Optional local 09:00 daily briefing reminder via `expo-notifications`.

## Build Commands

### Android Signed Release Bundle (`.aab`)
```bash
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=~/Library/Android/sdk ./gradlew bundleRelease
```
Output: `android/app/build/outputs/bundle/release/app-release.aab`

### iOS Archive (App Store Connect)
Open `ios/TrendingTechDaily.xcworkspace` in Xcode:
1. Select **Any iOS Device (arm64)**
2. **Product -> Archive**
3. **Distribute App -> App Store Connect -> Upload**
