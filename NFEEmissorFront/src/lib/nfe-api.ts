import axios, { type InternalAxiosRequestConfig } from 'axios';

import { authStorage } from '@/lib/auth-storage';
import type {
    CancelarNfseRequest,
    Client,
    CertificateInfo,
    EmitirNfseRequest,
    NfseAmbiente,
    NfseHistoricoItem,
    NfseProviderResponse,
} from '@/types/nfe';

const baseURL = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:3000';

async function addAuthHeader(config: InternalAxiosRequestConfig) {
    const token = await authStorage.getToken();
    if (token) config.headers.set('Authorization', 'Bearer ' + token);
    return config;
}

const bffApi = axios.create({ baseURL, timeout: 30000 });
bffApi.interceptors.request.use(addAuthHeader);

function throwApiError(error: unknown, fallback: string): never {
    if (axios.isAxiosError(error)) {
        const serverMessage = error.response?.data?.message;
        if (typeof serverMessage === 'string' && serverMessage.trim()) {
            const message = serverMessage.trim();
            const diagnostic = error.response?.data?.diagnostic;
            if (
                diagnostic &&
                typeof diagnostic === 'object' &&
                typeof diagnostic.stage === 'string' &&
                typeof diagnostic.reason === 'string'
            ) {
                throw new Error(`${message}\nEtapa: ${diagnostic.stage}\nDetalhe: ${diagnostic.reason}`);
            }
            if (/NFSE_API_(HOMOLOGACAO|PRODUCAO)_/.test(message)) {
                throw new Error('Integração NFS-e indisponível. Fale com o administrador.');
            }
            if (/no active certificate|certificate.*not configured/i.test(message)) {
                throw new Error('Envie um certificado A1 ativo para este emitente.');
            }
            if (/certificate cnpj does not match/i.test(message)) {
                throw new Error('O CNPJ do certificado é diferente do CNPJ do emitente. Confira o arquivo antes de continuar.');
            }
            if (/cancellation is disabled/i.test(message)) {
                throw new Error('O cancelamento ainda não está disponível nesta versão.');
            }
            if (error.response && error.response.status >= 500) {
                throw new Error('O serviço fiscal está indisponível no momento. Tente novamente mais tarde.');
            }
            throw new Error(message);
        }
        if (!error.response) {
            throw new Error('Não foi possível conectar ao serviço fiscal. Verifique sua conexão e tente novamente.');
        }
    }
    if (error instanceof Error && error.message) throw error;
    throw new Error(fallback);
}

export async function emitirNfse(payload: EmitirNfseRequest, clientId: string) {
    try {
        return await bffApi.post<NfseProviderResponse>('/api/v1/nfse/emitir', payload, {
            headers: { 'X-Client-Id': clientId },
        });
    } catch (error) {
        throwApiError(error, 'Não foi possível emitir a NFS-e.');
    }
}

export async function listarHistoricoNfse(clientId: string, limit = 10) {
    try {
        return await bffApi.get<NfseHistoricoItem[]>('/api/v1/nfse/historico', {
            headers: { 'X-Client-Id': clientId },
            params: { limit },
        });
    } catch (error) {
        throwApiError(error, 'Não foi possível carregar o histórico de NFS-e.');
    }
}

export async function consultarNfse(id: string, ambiente: NfseAmbiente, clientId: string) {
    try {
        return await bffApi.post<NfseProviderResponse>(
            `/api/v1/nfse/status/${encodeURIComponent(id)}`,
            { ambiente },
            { headers: { 'X-Client-Id': clientId } },
        );
    } catch (error) {
        throwApiError(error, 'Não foi possível consultar a NFS-e.');
    }
}

export async function cancelarNfse(payload: CancelarNfseRequest, clientId: string) {
    try {
        return await bffApi.post<NfseProviderResponse>('/api/v1/nfse/cancelar', payload, {
            headers: { 'X-Client-Id': clientId },
        });
    } catch (error) {
        throwApiError(error, 'Não foi possível cancelar a NFS-e.');
    }
}

export async function uploadCertificate(file: Blob, fileName: string, password: string, clientId: string) {
    const formData = new FormData();
    formData.append('file', file, fileName);
    formData.append('password', password);
    try {
        return await bffApi.post('/api/v1/certificados', formData, { headers: { 'X-Client-Id': clientId } });
    } catch (error) {
        throwApiError(error, 'Não foi possível enviar o certificado.');
    }
}

export async function inspectCertificateCnpj(file: Blob, fileName: string, password: string) {
    const formData = new FormData();
    formData.append('file', file, fileName);
    formData.append('password', password);
    try {
        return await bffApi.post<{ cnpj: string }>('/api/v1/certificados/consultar-cnpj', formData);
    } catch (error) {
        throwApiError(error, 'Não foi possível ler o CNPJ do certificado.');
    }
}

export async function listCertificates() {
    try {
        return await bffApi.get<CertificateInfo[]>('/api/v1/certificados');
    } catch (error) {
        throwApiError(error, 'Não foi possível carregar os certificados.');
    }
}

export async function associateCertificateClient(certificateId: string, clientId: string) {
    try {
        return await bffApi.patch(`/api/v1/certificados/${certificateId}/cliente`, { clientId });
    } catch (error) {
        throwApiError(error, 'Não foi possível associar o certificado ao cliente.');
    }
}

export async function listClients() {
    try {
        return await bffApi.get<Client[]>('/api/v1/clientes');
    } catch (error) {
        throwApiError(error, 'Não foi possível carregar os clientes.');
    }
}

export async function createClient(client: Omit<Client, 'id' | 'certificateId'>) {
    try {
        return await bffApi.post<Client>('/api/v1/clientes', client);
    } catch (error) {
        throwApiError(error, 'Não foi possível cadastrar o cliente.');
    }
}

export async function updateClient(id: string, client: Omit<Client, 'id' | 'certificateId'>) {
    try {
        return await bffApi.put<Client>(`/api/v1/clientes/${id}`, client);
    } catch (error) {
        throwApiError(error, 'Não foi possível atualizar o cliente.');
    }
}

export async function deleteClient(id: string) {
    try {
        return await bffApi.delete(`/api/v1/clientes/${id}`);
    } catch (error) {
        throwApiError(error, 'Não foi possível excluir o cliente.');
    }
}
