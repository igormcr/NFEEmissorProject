import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { ResultPanel } from '@/components/ui/result-panel';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { consultarNfe } from '@/lib/nfe-api';

export default function ConsultarScreen() {
    const [chave, setChave] = useState('');
    const [uf, setUf] = useState('SP');
    const [ambiente, setAmbiente] = useState('1');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);

    const handleConsultar = async () => {
        if (!chave.trim()) {
            Alert.alert('Campo obrigatório', 'Informe a chave da NFe.');
            return;
        }

        setLoading(true);

        try {
            const response = await consultarNfe({ chave: chave.trim(), uf: uf as any, ambiente: ambiente as any });
            setResult(JSON.stringify(response.data ?? response, null, 2));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível consultar a NFe.';
            Alert.alert('Erro', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Consultar NFe' }} />

            <PageHero
                eyebrow="Consulta"
                title="Consultar NFe"
                subtitle="Informe a chave de acesso, a UF e o ambiente para consultar a nota."
                icon="🔍"
                colors={['#0EA5E9', '#3B82F6', '#4F46E5']}
            />

            <Card>
                <SectionHeader
                    icon="🔎"
                    title="Dados da consulta"
                    subtitle="A chave de acesso identifica a nota na SEFAZ."
                    color={Palette.sky}
                    softColor={Palette.skySoft}
                />

                <TextField
                    label="Chave da NFe"
                    required
                    value={chave}
                    onChangeText={setChave}
                    placeholder="Digite a chave da nota"
                    autoCapitalize="none"
                />

                <View style={styles.row}>
                    <TextField
                        label="UF"
                        value={uf}
                        onChangeText={setUf}
                        placeholder="SP"
                        maxLength={2}
                        autoCapitalize="characters"
                    />
                    <TextField
                        label="Ambiente"
                        value={ambiente}
                        onChangeText={setAmbiente}
                        placeholder="1"
                        maxLength={1}
                        keyboardType="numeric"
                        hint="1 = Produção · 2 = Homologação"
                    />
                </View>

                <AppButton
                    label={loading ? 'Consultando...' : 'Consultar'}
                    onPress={handleConsultar}
                    loading={loading}
                    icon="🔎"
                    gradient={['#0EA5E9', '#3B82F6', '#4F46E5']}
                />
            </Card>

            {result ? <ResultPanel title="Resultado da consulta" content={result} icon="🔍" /> : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
});
