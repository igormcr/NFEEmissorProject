import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { ResultPanel } from '@/components/ui/result-panel';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { getNfeStatus } from '@/lib/nfe-api';

export default function NfeStatusScreen() {
    const [correlationId, setCorrelationId] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);

    const handleStatus = async () => {
        if (!correlationId.trim()) {
            Alert.alert('Campo obrigatório', 'Informe o correlationId da operação.');
            return;
        }

        setLoading(true);

        try {
            const response = await getNfeStatus(correlationId.trim());
            setResult(JSON.stringify(response.data ?? response, null, 2));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível buscar o status.';
            Alert.alert('Erro', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Status da operação' }} />

            <PageHero
                eyebrow="Monitoramento"
                title="Status da operação"
                subtitle="Acompanhe o processamento de uma emissão usando o correlation ID."
                icon="📡"
                colors={['#0D9488', '#14B8A6', '#10B981']}
            />

            <Card>
                <SectionHeader
                    icon="🆔"
                    title="Identificador da operação"
                    subtitle="Use o ID retornado no momento da emissão."
                    color={Palette.teal}
                    softColor={Palette.tealSoft}
                />
                <TextField
                    label="Correlation ID"
                    required
                    value={correlationId}
                    onChangeText={setCorrelationId}
                    placeholder="ID recebido ao emitir"
                    autoCapitalize="none"
                />
                <AppButton
                    label={loading ? 'Consultando...' : 'Consultar status'}
                    onPress={handleStatus}
                    loading={loading}
                    icon="📡"
                    gradient={['#0D9488', '#14B8A6', '#10B981']}
                />
            </Card>

            {result ? <ResultPanel title="Resultado do status" content={result} icon="📡" /> : null}
        </Screen>
    );
}
