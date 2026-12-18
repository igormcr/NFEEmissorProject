import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Palette } from '@/constants/theme';
import type { Client } from '@/types/nfe';

type ClientPickerProps = {
    clients: Client[];
    selectedClientId: string | null;
    onSelect: (clientId: string) => void;
    label?: string;
    hint?: string;
};

export function ClientPicker({
    clients,
    selectedClientId,
    onSelect,
    label = 'Emitente',
    hint,
}: ClientPickerProps) {
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState(false);

    const selectedClient = clients.find((client) => client.id === selectedClientId) ?? null;
    const filteredClients = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return clients;
        return clients.filter((client) =>
            `${client.legalName} ${client.tradeName ?? ''} ${client.cnpj}`.toLowerCase().includes(term),
        );
    }, [clients, search]);

    return (
        <View style={styles.wrap}>
            <View style={styles.field}>
                <Text style={styles.label}>{label}</Text>
                <View style={styles.pickerRow}>
                    <TextInput
                        value={search}
                        onChangeText={(value) => {
                            setSearch(value);
                            setOpen(true);
                        }}
                        onFocus={() => setOpen(true)}
                        placeholder="Pesquisar por razão social ou CNPJ"
                        placeholderTextColor={Palette.muted}
                        style={styles.searchInput}
                        autoCapitalize="sentences"
                    />
                    <Pressable
                        onPress={() => setOpen((current) => !current)}
                        style={styles.dropdownButton}
                        accessibilityRole="button"
                        accessibilityLabel={open ? 'Fechar lista de emitentes' : 'Abrir lista de emitentes'}>
                        <Text style={styles.dropdownIcon}>{open ? '▴' : '▾'}</Text>
                    </Pressable>
                </View>
                {!!hint && <Text style={styles.hint}>{hint}</Text>}
            </View>

            {open && (
                <View style={styles.clientList}>
                    {filteredClients.map((client) => (
                        <Pressable
                            key={client.id}
                            onPress={() => {
                                onSelect(client.id);
                                setSearch('');
                                setOpen(false);
                            }}
                            style={[styles.clientOption, client.id === selectedClientId && styles.clientOptionSelected]}>
                            <Text style={styles.clientOptionTitle}>{client.legalName}</Text>
                            <Text style={styles.clientOptionText}>
                                {client.tradeName || 'Sem nome fantasia'} · CNPJ {client.cnpj}
                            </Text>
                        </Pressable>
                    ))}
                    {!clients.length && <Text style={styles.emptyHint}>Cadastre um emitente para começar.</Text>}
                    {!!clients.length && !filteredClients.length && (
                        <Text style={styles.emptyHint}>Nenhum emitente encontrado.</Text>
                    )}
                </View>
            )}

            {!!selectedClient && !open && (
                <View style={styles.selectedClientBox}>
                    <Text style={styles.selectedClientText}>
                        ✅ Selecionado: {selectedClient.legalName} · CNPJ {selectedClient.cnpj}
                    </Text>
                    <Text style={styles.selectedClientMeta}>
                        Inscrição municipal: {selectedClient.municipalRegistration?.trim() || 'não informada'}
                        {' · '}Município (IBGE): {selectedClient.address?.codigoMunicipio?.trim() || 'não informado'}
                    </Text>
                </View>
            )}

            {!open && !clients.length && (
                <Text style={styles.emptyHint}>Nenhum emitente cadastrado. Cadastre um emitente para continuar.</Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        gap: 10,
    },
    field: {
        gap: 6,
    },
    label: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '700',
    },
    pickerRow: {
        flexDirection: 'row',
    },
    searchInput: {
        flex: 1,
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.border,
        borderBottomLeftRadius: 14,
        borderTopLeftRadius: 14,
        borderWidth: 1.5,
        color: Palette.ink,
        fontSize: 15,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    dropdownButton: {
        alignItems: 'center',
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.border,
        borderBottomRightRadius: 14,
        borderTopRightRadius: 14,
        borderWidth: 1.5,
        justifyContent: 'center',
        minWidth: 46,
    },
    dropdownIcon: {
        color: Palette.indigo,
        fontSize: 18,
        fontWeight: '800',
    },
    clientList: {
        gap: 8,
    },
    clientOption: {
        backgroundColor: Palette.surface,
        borderColor: Palette.border,
        borderRadius: 14,
        borderWidth: 1.5,
        gap: 3,
        padding: 12,
    },
    clientOptionSelected: {
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.indigo,
    },
    clientOptionTitle: {
        color: Palette.ink,
        fontSize: 14,
        fontWeight: '800',
    },
    clientOptionText: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    selectedClientBox: {
        backgroundColor: Palette.emeraldSoft,
        borderColor: '#B7ECD5',
        borderWidth: 1,
        borderRadius: 14,
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    selectedClientText: {
        color: Palette.green,
        fontSize: 13,
        fontWeight: '700',
    },
    selectedClientMeta: {
        color: Palette.inkSoft,
        fontSize: 12,
        lineHeight: 17,
    },
    hint: {
        color: Palette.muted,
        fontSize: 12,
        lineHeight: 16,
    },
    emptyHint: {
        color: Palette.warning,
        fontSize: 13,
    },
});
