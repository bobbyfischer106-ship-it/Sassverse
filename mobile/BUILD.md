# SASSVERSE Mobile (iOS & Android)

This directory contains the React Native + Expo Router mobile application for SASSVERSE, sharing TypeScript domain types, Zod validation schemas, Sarcasm Mode microcopy, and chat themes directly from `../src/shared/`.

## Local Development

```bash
cd mobile
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_URL` to your running SASSVERSE server URL (e.g. `http://localhost:3000` or your Cloud Run URL).

## Native Builds (EAS)

- Configure `eas.json` with your Apple Developer Team ID and Google Play service account before submitting production binaries.
- Token persistence uses `expo-secure-store` on native iOS Keychain / Android Keystore (never unencrypted storage).
- Deep linking scheme: `sassverse://` (`sassverse://chat/<conversationId>`).
