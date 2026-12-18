import type { PropsWithChildren, ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { cardShadow } from '@/components/ui/screen';
import { Palette } from '@/constants/theme';

type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, cardShadow, style]}>{children}</View>;
}

type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  icon?: string;
  color?: string;
  softColor?: string;
  action?: ReactNode;
};

export function SectionHeader({
  title,
  subtitle,
  icon,
  color = Palette.indigo,
  softColor = Palette.indigoSoft,
  action,
}: SectionHeaderProps) {
  return (
    <View style={styles.header}>
      {!!icon && (
        <View style={[styles.iconTile, { backgroundColor: softColor }]}>
          <Text style={styles.icon}>{icon}</Text>
        </View>
      )}
      <View style={styles.headerText}>
        <Text style={[styles.headerTitle, { color: Palette.ink }]}>{title}</Text>
        {!!subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
      </View>
      {!!action && <View>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.surface,
    borderColor: Palette.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
    lineHeight: 26,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  headerTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 18,
  },
});
