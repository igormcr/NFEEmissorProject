import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Palette } from '@/constants/theme';

type TextFieldProps = TextInputProps & {
  label?: string;
  required?: boolean;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function TextField({
  label,
  required = false,
  hint,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  multiline,
  style,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.field, containerStyle]}>
      {!!label && (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      )}
      <TextInput
        {...inputProps}
        multiline={multiline}
        placeholderTextColor={inputProps.placeholderTextColor ?? Palette.muted}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          focused && styles.inputFocused,
          multiline && styles.multiline,
          style,
          inputStyle,
        ]}
      />
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  label: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  required: {
    color: Palette.rose,
  },
  input: {
    backgroundColor: Palette.surfaceMuted,
    borderColor: Palette.border,
    borderRadius: 14,
    borderWidth: 1.5,
    color: Palette.ink,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputFocused: {
    backgroundColor: Palette.surface,
    borderColor: Palette.indigo,
  },
  multiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  hint: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 16,
  },
});
