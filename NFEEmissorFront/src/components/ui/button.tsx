import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Palette, type GradientColors } from '@/constants/theme';

type ButtonVariant = 'primary' | 'soft' | 'outline' | 'danger' | 'ghost';

type AppButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  gradient?: GradientColors;
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
};

const defaultGradient: GradientColors = ['#4F46E5', '#7C3AED', '#C026D3'];

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  gradient = defaultGradient,
  icon,
  disabled = false,
  loading = false,
  style,
  textStyle,
  accessibilityLabel,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  if (variant === 'primary') {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        style={({ pressed }) => [pressed && styles.pressed, isDisabled && styles.disabled, style]}>
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.primary}>
          {loading ? (
            <ActivityIndicator color={Palette.white} size="small" />
          ) : (
            !!icon && <Text style={styles.primaryIcon}>{icon}</Text>
          )}
          <Text style={[styles.primaryText, textStyle]}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  const variantStyle =
    variant === 'soft'
      ? styles.soft
      : variant === 'outline'
        ? styles.outline
        : variant === 'danger'
          ? styles.danger
          : styles.ghost;
  const variantTextStyle =
    variant === 'soft'
      ? styles.softText
      : variant === 'outline'
        ? styles.outlineText
        : variant === 'danger'
          ? styles.dangerText
          : styles.ghostText;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.base,
        variantStyle,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={Palette.indigo} size="small" />
      ) : (
        !!icon && <Text style={styles.icon}>{icon}</Text>
      )}
      <Text style={[styles.baseText, variantTextStyle, textStyle]}>{label}</Text>
    </Pressable>
  );
}

type ActionPillProps = {
  label: string;
  onPress?: () => void;
  icon?: string;
  color?: string;
  softColor?: string;
  disabled?: boolean;
};

/** Small pill-shaped action button used for links like "Configurar" or "Editar". */
export function ActionPill({
  label,
  onPress,
  icon,
  color = Palette.indigo,
  softColor = Palette.indigoSoft,
  disabled = false,
}: ActionPillProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: softColor },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {!!icon && <Text style={styles.icon}>{icon}</Text>}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.55,
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  primaryIcon: {
    fontSize: 16,
  },
  primaryText: {
    color: Palette.white,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  baseText: {
    fontSize: 14,
    fontWeight: '800',
  },
  soft: {
    backgroundColor: Palette.indigoSoft,
  },
  softText: {
    color: Palette.indigo,
  },
  outline: {
    backgroundColor: Palette.surface,
    borderColor: Palette.borderStrong,
  },
  outlineText: {
    color: Palette.indigo,
  },
  danger: {
    backgroundColor: Palette.roseSoft,
  },
  dangerText: {
    color: Palette.danger,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  ghostText: {
    color: Palette.indigo,
  },
  icon: {
    fontSize: 15,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
