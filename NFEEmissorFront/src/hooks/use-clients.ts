import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from '@/lib/alert';
import { getEmitterCertificate } from '@/lib/emitter-readiness';
import { listCertificates, listClients } from '@/lib/nfe-api';
import type { CertificateInfo, Client } from '@/types/nfe';

export function useClients() {
    const [clients, setClients] = useState<Client[]>([]);
    const [certificates, setCertificates] = useState<CertificateInfo[]>([]);
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
    const [loadingClients, setLoadingClients] = useState(true);

    useFocusEffect(useCallback(() => {
        let active = true;
        setLoadingClients(true);

        Promise.all([listClients(), listCertificates()])
            .then(([response, certificateResponse]) => {
                if (!active) return;
                setClients(response.data);
                setCertificates(certificateResponse.data);
                setSelectedClientId((current) => (
                    response.data.some((client) => client.id === current)
                        ? current
                        : response.data[0]?.id ?? null
                ));
            })
            .catch((error) => {
                if (active) {
                    Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os emitentes.');
                }
            })
            .finally(() => {
                if (active) setLoadingClients(false);
            });

        return () => {
            active = false;
        };
    }, []));

    const selectedClient = clients.find((client) => client.id === selectedClientId) ?? null;
    const selectedCertificate = selectedClient ? getEmitterCertificate(selectedClient, certificates) : null;

    return {
        clients,
        certificates,
        selectedClientId,
        selectedClient,
        selectedCertificate,
        setSelectedClientId,
        loadingClients,
    };
}
