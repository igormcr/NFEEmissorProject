import type { PropsWithChildren } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/theme';

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Shared screen shell with soft decorative color blobs and a centered,
 * responsive content container.
 */
export function Screen({ children, scroll = true, contentContainerStyle, style }: ScreenProps) {
  return (
    <SafeAreaView style={[styles.safeArea, style]}>
      <View pointerEvents="none" style={styles.decor}>
        <View style={styles.blobPink} />
        <View style={styles.blobSky} />
        <View style={styles.blobAmber} />
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export const cardShadow = Platform.select({
  web: { boxShadow: '0 12px 32px rgba(31, 41, 90, 0.08)' },
  default: {
    elevation: 2,
    shadowColor: '#1F295A',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
});

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  decor: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  blobPink: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 999,
    backgroundColor: Palette.pink,
    opacity: 0.12,
  },
  blobSky: {
    position: 'absolute',
    top: 260,
    left: -140,
    width: 300,
    height: 300,
    borderRadius: 999,
    backgroundColor: Palette.sky,
    opacity: 0.1,
  },
  blobAmber: {
    position: 'absolute',
    bottom: -120,
    right: -100,
    width: 280,
    height: 280,
    borderRadius: 999,
    backgroundColor: Palette.amber,
    opacity: 0.12,
  },
  content: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 48,
    gap: 18,
  },
  fill: {
    flex: 1,
  },
});
