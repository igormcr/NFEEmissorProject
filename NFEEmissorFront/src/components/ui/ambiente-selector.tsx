import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';
import type { NfseAmbiente } from '@/types/nfe';

type AmbienteSelectorProps = {
    value: NfseAmbiente;
    onChange: (value: NfseAmbiente) => void;
    label?: string;
};

const options: { value: NfseAmbiente; label: string; color: string }[] = [
    { value: 'homologacao', label: 'Homologação', color: Palette.amber },
    { value: 'producao', label: 'Produção', color: Palette.emerald },
];

export function AmbienteSelector({ value, onChange, label = 'Ambiente' }: AmbienteSelectorProps) {
    return (
        <View style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.group}>
                {options.map((option) => {
                    const selected = value === option.value;
                    return (
                        <Pressable
                            key={option.value}
                            onPress={() => onChange(option.value)}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            style={[
                                styles.choice,
                                selected && { backgroundColor: option.color, borderColor: option.color },
                            ]}>
                            <Text style={selected ? styles.choiceTextSelected : styles.choiceText}>
                                {option.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        alignItems: 'center',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10,
    },
    label: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '700',
    },
    group: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    choice: {
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.borderStrong,
        borderRadius: 12,
        borderWidth: 1.5,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    choiceText: {
        color: Palette.inkSoft,
        fontSize: 13,
        fontWeight: '700',
    },
    choiceTextSelected: {
        color: Palette.white,
        fontSize: 13,
        fontWeight: '800',
    },
});
