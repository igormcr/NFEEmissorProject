import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

type ResultPanelProps = {
  title?: string;
  content: string;
  icon?: string;
};

/** Dark code-style panel used to display API responses. */
export function ResultPanel({ title = 'Resposta', content, icon = '💬' }: ResultPanelProps) {
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.dots}>
          <View style={[styles.dot, { backgroundColor: Palette.coral }]} />
          <View style={[styles.dot, { backgroundColor: Palette.amber }]} />
          <View style={[styles.dot, { backgroundColor: Palette.emerald }]} />
        </View>
        <Text style={styles.title}>
          {icon} {title}
        </Text>
      </View>
      <Text style={styles.code} selectable>
        {content}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#141B34',
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#2A355C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dots: {
    flexDirection: 'row',
    gap: 5,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
  title: {
    color: '#C7D2FE',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  code: {
    color: '#E2E8FF',
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
});
