import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette, type GradientColors } from '@/constants/theme';

type PageHeroProps = {
  title: string;
  subtitle?: string;
  icon?: string;
  eyebrow?: string;
  colors?: GradientColors;
  right?: ReactNode;
  children?: ReactNode;
  compact?: boolean;
};

const defaultGradient: GradientColors = ['#4F46E5', '#7C3AED', '#EC4899'];

export function PageHero({
  title,
  subtitle,
  icon,
  eyebrow,
  colors = defaultGradient,
  right,
  children,
  compact = false,
}: PageHeroProps) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, compact && styles.heroCompact]}>
      <View pointerEvents="none" style={styles.circleLarge} />
      <View pointerEvents="none" style={styles.circleSmall} />
      <View pointerEvents="none" style={styles.circleTiny} />

      <View style={styles.topRow}>
        <View style={styles.headingRow}>
          {!!icon && (
            <View style={styles.iconTile}>
              <Text style={styles.icon}>{icon}</Text>
            </View>
          )}
          <View style={styles.titleWrap}>
            {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>}
            <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
          </View>
        </View>
        {!!right && <View>{right}</View>}
      </View>

      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      {!!children && <View style={styles.children}>{children}</View>}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 28,
    padding: 22,
    gap: 12,
  },
  heroCompact: {
    paddingVertical: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  icon: {
    fontSize: 24,
    lineHeight: 30,
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  title: {
    color: Palette.white,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 640,
  },
  children: {
    marginTop: 4,
  },
  circleLarge: {
    position: 'absolute',
    top: -70,
    right: -50,
    width: 190,
    height: 190,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  circleSmall: {
    position: 'absolute',
    bottom: -80,
    left: -30,
    width: 150,
    height: 150,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  circleTiny: {
    position: 'absolute',
    top: 26,
    right: 92,
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
});
