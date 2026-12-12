/**
 * SplashScreen.tsx
 *
 * App boot screen shown by `RootNavigator` before it mounts the real
 * navigation tree. Not part of any navigator itself — it renders standalone
 * while the stored auth token (if any) and theme preference are loaded
 * from AsyncStorage into `authStore`/`themeStore`, so a previously-signed-in
 * user's requests carry their token and their chosen theme is already
 * known from the very first screen, then reports completion via `onReady`.
 */
import React, { useEffect } from 'react';
import { View, Text, Image, StyleSheet, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { FontSize } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';

interface Props {
  onReady: () => void;
}

// The logo artwork's own dark navy background. The splash uses it in both
// light and dark theme (and app.json's native splash uses the same value), so
// the logo's faded edges melt into the screen with no visible box.
const SPLASH_NAVY = '#01091C';

/**
 * Renders the StepsDoor splash/logo screen while checking for a persisted
 * session. Reads no route params (rendered directly by `RootNavigator`, not
 * inside a stack); its only prop is the `onReady` callback (see `Props`)
 * which `RootNavigator` uses to know when to mount the real navigation tree.
 * Use case: brief branded loading screen that also performs the auth-token
 * bootstrap before any screen (which always lands on the tabbed app, auth
 * gate or not) can make an authenticated request.
 */
export function SplashScreen({ onReady }: Props) {
  // loadFromStorage reads the persisted token/user from AsyncStorage into
  // the auth store, so it's available before any screen mounts.
  const { loadFromStorage } = useAuthStore();
  // Rehydrates the persisted theme preference (see store/themeStore.ts).
  const loadTheme = useThemeStore((s) => s.loadFromStorage);
  // Logo fills the screen width: its outer ~14% on each side is the faded navy
  // margin, so the artwork itself ends up ~70% wide with soft edges. Capped by
  // height so the tagline still fits (short/landscape screens).
  const { width, height } = useWindowDimensions();
  const logoSize = Math.min(width, height * 0.75);

  // On mount: hydrate auth + theme state from AsyncStorage in parallel,
  // then, after a short delay (to let the splash branding show), tell
  // RootNavigator hydration is done so it can mount the real navigation tree.
  useEffect(() => {
    Promise.all([loadFromStorage(), loadTheme()]).then(() => {
      setTimeout(onReady, 800);
    });
  }, []);

  return (
    <View style={styles.container}>
      {/* White status-bar icons on the navy background, whatever the theme;
          App's own StatusBar takes over again when this screen unmounts. */}
      <StatusBar style="light" />
      {/* splash-logo.png is the dark-background logo padded with its own navy,
          with rounded corners that fade to transparent (a feathered alpha
          mask), so it blends into SPLASH_NAVY instead of showing a square. */}
      <Image
        source={require('../../../assets/images/splash-logo.png')}
        style={{ width: logoSize, height: logoSize }}
        resizeMode="contain"
      />
      <Text style={styles.tagline}>Jobs & Tenders in India</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SPLASH_NAVY, alignItems: 'center', justifyContent: 'center' },
  // The logo is sized inline from the screen (see logoSize). Negative margin
  // pulls the tagline up into the logo's transparent bottom fade.
  tagline: { fontSize: FontSize.base, color: 'rgba(255,255,255,0.8)', marginTop: -Spacing[8] },
});
