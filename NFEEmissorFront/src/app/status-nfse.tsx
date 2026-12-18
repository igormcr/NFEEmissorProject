import { Stack } from 'expo-router';
import { useState } from 'react';

import { AmbienteSelector } from '@/components/ui/ambiente-selector';
import { AppButton } from '@/components/ui/button';
import { ClientPicker } from '@/components/ui/client-picker';
import { InlineNotice } from '@/components/ui/inline-notice';
import { NfseResultCard } from '@/components/ui/nfse-result-card';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { useClients } from '@/hooks/use-clients';
import { Alert } from '@/lib/alert';
import { consultarNfse } from '@/lib/nfe-api';
import type { NfseAmbiente } from '@/types/nfe';

export default function NfseStatusScreen() {
    const { clients, selectedClient, selectedClientId, setSelectedClientId } = useClients();
    const [identificador, setIdentificador] = useState('');
    const [ambiente, setAmbiente] = useState<NfseAmbiente>('homologacao');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<unknown>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleStatus = async () => {
        if (!selectedClient) {
            Alert.alert('Dados obrigatórios', 'Selecione o prestador do serviço.');
            return;
        }
        if (!identificador.trim()) {
            Alert.alert('Campo obrigatório', 'Informe o identificador da NFS-e.');
            return;
        }

        setLoading(true);
        setResult(null);
        setErrorMessage(null);

        try {
            const response = await consultarNfse(identificador.trim(), ambiente, selectedClient.id);
            setResult(response.data ?? response);
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Não foi possível buscar o status da NFS-e.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Status da NFS-e' }} />

            <PageHero
                eyebrow="Monitoramento"
                title="Status da NFS-e"
                subtitle="Acompanhe o processamento de uma NFS-e pelo identificador retornado na emissão."
                icon="📡"
                colors={['#0D9488', '#14B8A6', '#10B981']}
            />

            <Card>
                <SectionHeader
                    icon="🆔"
                    title="Identificador da operação"
                    subtitle="Use o ID retornado no momento da emissão para consultar o status."
                    color={Palette.teal}
                    softColor={Palette.tealSoft}
                />

                <ClientPicker
                    clients={clients}
                    selectedClientId={selectedClientId}
                    onSelect={setSelectedClientId}
                    label="Emitente"
                    hint="A consulta de status usa o certificado digital A1 vinculado a este emitente."
                />

                <TextField
                    label="Identificador da NFS-e"
                    required
                    value={identificador}
                    onChangeText={setIdentificador}
                    placeholder="ID ou chave de acesso recebido ao emitir"
                    autoCapitalize="none"
                />

                <AmbienteSelector value={ambiente} onChange={setAmbiente} />

                <AppButton
                    label={loading ? 'Consultando...' : 'Consultar status'}
                    onPress={handleStatus}
                    loading={loading}
                    icon="📡"
                    gradient={['#0D9488', '#14B8A6', '#10B981']}
                />
                {errorMessage ? <InlineNotice message={errorMessage} /> : null}

            </Card>

            {result ? <NfseResultCard data={result} title="Status da NFS-e" icon="📡" /> : null}
        </Screen>
    );
}
