import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

type InlineNoticeProps = {
  message: string;
  tone?: 'error' | 'warning' | 'success';
};

const colors = {
  error: { background: Palette.dangerSoft, border: '#FFD1D1', text: Palette.danger, icon: '!' },
  warning: { background: Palette.amberSoft, border: '#FFE0BF', text: Palette.ink, icon: '!' },
  success: { background: Palette.emeraldSoft, border: '#B9EBD8', text: Palette.emerald, icon: '✓' },
};

export function InlineNotice({ message, tone = 'error' }: InlineNoticeProps) {
  const color = colors[tone];
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: color.background, borderColor: color.border }]}>
      <Text style={[styles.icon, { color: color.text }]}>{color.icon}</Text>
      <Text style={[styles.message, { color: color.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    alignItems: 'flex-start',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 9,
    padding: 12,
  },
  icon: {
    fontSize: 14,
    fontWeight: '900',
  },
  message: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
  },
});
