import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'violet' | 'neutral';

const tones: Record<BadgeTone, { background: string; color: string }> = {
  success: { background: Palette.emeraldSoft, color: Palette.green },
  warning: { background: Palette.amberSoft, color: Palette.warning },
  danger: { background: Palette.roseSoft, color: Palette.danger },
  info: { background: Palette.skySoft, color: Palette.sky },
  violet: { background: Palette.violetSoft, color: Palette.violet },
  neutral: { background: Palette.backgroundAlt, color: Palette.inkSoft },
};

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: string;
};

export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  const palette = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      {!!icon && <Text style={[styles.icon, { color: palette.color }]}>{icon}</Text>}
      <Text style={[styles.label, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  icon: {
    fontSize: 11,
    fontWeight: '800',
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
});
