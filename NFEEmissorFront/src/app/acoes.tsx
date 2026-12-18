import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { ResultPanel } from '@/components/ui/result-panel';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { cancelarNfe, enviarCartaCorrecao, inutilizarNfe } from '@/lib/nfe-api';

type ActionKey = 'cancelar' | 'cce' | 'inutilizar';

const initialData = {
    ambiente: '1',
    uf: 'SP',
    chaveAcesso: '',
    cnpjEmitente: '',
    protocoloAutorizacao: '',
    justificativa: '',
    correcao: '',
    sequenciaEvento: '1',
    ano: '2026',
    serie: '1',
    numeroInicial: '1',
    numeroFinal: '1',
};

const actionOptions: {
    key: ActionKey;
    label: string;
    icon: string;
    color: string;
    soft: string;
    title: string;
    subtitle: string;
    gradient: readonly [string, string, ...string[]];
}[] = [
    {
        key: 'cancelar',
        label: 'Cancelar',
        icon: '🚫',
        color: Palette.rose,
        soft: Palette.roseSoft,
        title: 'Cancelar NFe',
        subtitle: 'Cancele uma nota autorizada informando protocolo e justificativa.',
        gradient: ['#F43F5E', '#FB7185', '#F97316'],
    },
    {
        key: 'cce',
        label: 'Carta de correção',
        icon: '✏️',
        color: Palette.sky,
        soft: Palette.skySoft,
        title: 'Carta de correção',
        subtitle: 'Envie uma correção para dados que não alteram valores fiscais.',
        gradient: ['#0EA5E9', '#3B82F6', '#6366F1'],
    },
    {
        key: 'inutilizar',
        label: 'Inutilizar',
        icon: '🗑️',
        color: Palette.amber,
        soft: Palette.amberSoft,
        title: 'Inutilizar numeração',
        subtitle: 'Inutilize uma faixa de números que não será utilizada.',
        gradient: ['#F59E0B', '#F97316', '#F43F5E'],
    },
];

export default function AcoesScreen() {
    const [selectedAction, setSelectedAction] = useState<ActionKey>('cancelar');
    const [data, setData] = useState(initialData);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);

    const activeOption = actionOptions.find((option) => option.key === selectedAction) ?? actionOptions[0];

    const updateField = (field: string, value: string) => {
        setData((current) => ({ ...current, [field]: value }));
    };

    const handleSubmit = async () => {
        setLoading(true);

        try {
            let response;

            if (selectedAction === 'cancelar') {
                response = await cancelarNfe({
                    ambiente: data.ambiente as any,
                    uf: data.uf as any,
                    chaveAcesso: data.chaveAcesso,
                    cnpjEmitente: data.cnpjEmitente,
                    protocoloAutorizacao: data.protocoloAutorizacao,
                    justificativa: data.justificativa,
                });
            }

            if (selectedAction === 'cce') {
                response = await enviarCartaCorrecao({
                    ambiente: data.ambiente as any,
                    uf: data.uf as any,
                    chaveAcesso: data.chaveAcesso,
                    cnpjEmitente: data.cnpjEmitente,
                    correcao: data.correcao,
                    sequenciaEvento: Number(data.sequenciaEvento || 1),
                });
            }

            if (selectedAction === 'inutilizar') {
                response = await inutilizarNfe({
                    ambiente: data.ambiente as any,
                    uf: data.uf as any,
                    cnpjEmitente: data.cnpjEmitente,
                    ano: data.ano,
                    serie: data.serie,
                    numeroInicial: Number(data.numeroInicial || 1),
                    numeroFinal: Number(data.numeroFinal || 1),
                    justificativa: data.justificativa,
                    modelo: '55',
                });
            }

            setResult(JSON.stringify(response?.data ?? response ?? {}, null, 2));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível completar a operação.';
            Alert.alert('Erro', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Ações NFe' }} />

            <PageHero
                eyebrow="Operações fiscais"
                title="Ações NFe"
                subtitle="Cancele, envie carta de correção ou inutilize numeração de notas."
                icon="🛠️"
                colors={['#F43F5E', '#FB7185', '#F97316']}
            />

            <View style={styles.segmented}>
                {actionOptions.map((option) => {
                    const selected = selectedAction === option.key;
                    return (
                        <Pressable
                            key={option.key}
                            onPress={() => setSelectedAction(option.key)}
                            style={({ pressed }) => [
                                styles.segmentButton,
                                selected
                                    ? { backgroundColor: option.color, borderColor: option.color }
                                    : { backgroundColor: Palette.surface, borderColor: Palette.border },
                                pressed && styles.pressed,
                            ]}>
                            <Text style={styles.segmentIcon}>{option.icon}</Text>
                            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                                {option.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <Card>
                <SectionHeader
                    icon={activeOption.icon}
                    title={activeOption.title}
                    subtitle={activeOption.subtitle}
                    color={activeOption.color}
                    softColor={activeOption.soft}
                />

                <View style={styles.fieldRow}>
                    <TextField
                        label="Ambiente"
                        value={data.ambiente}
                        onChangeText={(value) => updateField('ambiente', value)}
                        hint="1 = Produção · 2 = Homologação"
                    />
                    <TextField
                        label="UF"
                        value={data.uf}
                        onChangeText={(value) => updateField('uf', value)}
                        maxLength={2}
                        autoCapitalize="characters"
                    />
                </View>

                <TextField
                    label="CNPJ emitente"
                    value={data.cnpjEmitente}
                    onChangeText={(value) => updateField('cnpjEmitente', value)}
                    placeholder="Somente números"
                    keyboardType="numeric"
                />

                {selectedAction !== 'inutilizar' && (
                    <TextField
                        label="Chave de acesso"
                        value={data.chaveAcesso}
                        onChangeText={(value) => updateField('chaveAcesso', value)}
                        placeholder="Chave da NFe"
                        autoCapitalize="none"
                    />
                )}

                {selectedAction === 'cancelar' && (
                    <>
                        <TextField
                            label="Protocolo"
                            value={data.protocoloAutorizacao}
                            onChangeText={(value) => updateField('protocoloAutorizacao', value)}
                            placeholder="Protocolo de autorização"
                        />
                        <TextField
                            label="Justificativa"
                            value={data.justificativa}
                            onChangeText={(value) => updateField('justificativa', value)}
                            placeholder="Motivo do cancelamento"
                            multiline
                        />
                    </>
                )}

                {selectedAction === 'cce' && (
                    <>
                        <TextField
                            label="Correção"
                            value={data.correcao}
                            onChangeText={(value) => updateField('correcao', value)}
                            placeholder="Descreva a correção"
                            multiline
                        />
                        <TextField
                            label="Sequência do evento"
                            value={data.sequenciaEvento}
                            onChangeText={(value) => updateField('sequenciaEvento', value)}
                            keyboardType="numeric"
                        />
                    </>
                )}

                {selectedAction === 'inutilizar' && (
                    <>
                        <View style={styles.fieldRow}>
                            <TextField
                                label="Ano"
                                value={data.ano}
                                onChangeText={(value) => updateField('ano', value)}
                                keyboardType="numeric"
                            />
                            <TextField
                                label="Série"
                                value={data.serie}
                                onChangeText={(value) => updateField('serie', value)}
                            />
                        </View>
                        <View style={styles.fieldRow}>
                            <TextField
                                label="Nº inicial"
                                value={data.numeroInicial}
                                onChangeText={(value) => updateField('numeroInicial', value)}
                                keyboardType="numeric"
                            />
                            <TextField
                                label="Nº final"
                                value={data.numeroFinal}
                                onChangeText={(value) => updateField('numeroFinal', value)}
                                keyboardType="numeric"
                            />
                        </View>
                        <TextField
                            label="Justificativa"
                            value={data.justificativa}
                            onChangeText={(value) => updateField('justificativa', value)}
                            placeholder="Motivo da inutilização"
                            multiline
                        />
                    </>
                )}

                <AppButton
                    label={loading ? 'Processando...' : 'Enviar operação'}
                    onPress={handleSubmit}
                    loading={loading}
                    icon="🚀"
                    gradient={activeOption.gradient}
                />
            </Card>

            {result ? <ResultPanel title="Resposta da operação" content={result} icon="🧾" /> : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    pressed: {
        opacity: 0.86,
        transform: [{ scale: 0.99 }],
    },
    segmented: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    segmentButton: {
        flexGrow: 1,
        flexBasis: 140,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderWidth: 1.5,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    segmentIcon: {
        fontSize: 16,
    },
    segmentText: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '800',
    },
    segmentTextSelected: {
        color: Palette.white,
    },
    fieldRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
});
