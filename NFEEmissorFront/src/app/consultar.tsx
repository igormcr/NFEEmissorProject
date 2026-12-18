import { Stack } from 'expo-router';
import { useState } from 'react';

import { AmbienteSelector } from '@/components/ui/ambiente-selector';
import { AppButton } from '@/components/ui/button';
import { ClientPicker } from '@/components/ui/client-picker';
import { PageHero } from '@/components/ui/page-hero';
import { InlineNotice } from '@/components/ui/inline-notice';
import { NfseResultCard } from '@/components/ui/nfse-result-card';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { useClients } from '@/hooks/use-clients';
import { Alert } from '@/lib/alert';
import { consultarNfse } from '@/lib/nfe-api';
import type { NfseAmbiente } from '@/types/nfe';

export default function ConsultarScreen() {
    const { clients, selectedClient, selectedClientId, setSelectedClientId } = useClients();
    const [identificador, setIdentificador] = useState('');
    const [ambiente, setAmbiente] = useState<NfseAmbiente>('homologacao');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<unknown>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleConsultar = async () => {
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
            setErrorMessage(error instanceof Error ? error.message : 'Não foi possível consultar a NFS-e.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Consultar NFS-e' }} />

            <PageHero
                eyebrow="Consulta"
                title="Consultar NFS-e"
                subtitle="Informe o identificador da nota e o ambiente para consultar a NFS-e."
                icon="🔍"
                colors={['#0EA5E9', '#3B82F6', '#4F46E5']}
            />

            <Card>
                <SectionHeader
                    icon="🔎"
                    title="Dados da consulta"
                    subtitle="O identificador é a chave de acesso ou o ID retornado na emissão."
                    color={Palette.sky}
                    softColor={Palette.skySoft}
                />

                <ClientPicker
                    clients={clients}
                    selectedClientId={selectedClientId}
                    onSelect={setSelectedClientId}
                    label="Emitente"
                    hint="A consulta usa o certificado digital A1 vinculado a este emitente."
                />

                <TextField
                    label="Identificador da NFS-e"
                    required
                    value={identificador}
                    onChangeText={setIdentificador}
                    placeholder="Chave de acesso ou ID da NFS-e"
                    autoCapitalize="none"
                />

                <AmbienteSelector value={ambiente} onChange={setAmbiente} />

                <AppButton
                    label={loading ? 'Consultando...' : 'Consultar NFS-e'}
                    onPress={handleConsultar}
                    loading={loading}
                    icon="🔎"
                    gradient={['#0EA5E9', '#3B82F6', '#4F46E5']}
                />
                {errorMessage ? <InlineNotice message={errorMessage} /> : null}
            </Card>

            {result ? <NfseResultCard data={result} title="Resultado da consulta" icon="🔍" /> : null}
        </Screen>
    );
}
