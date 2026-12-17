export type Ambiente = "homologacao" | "producao";

export type EmitirNfseRequest = {
    ambiente: Ambiente;
    prestador: {
        cnpj: string;
        inscricaoMunicipal: string;
        codigoMunicipio: string;
    };
    tomador: {
        documento?: string;
        razaoSocial: string;
        email?: string;
        codigoMunicipio?: string;
    };
    servico: {
        codigoTributacaoMunicipio?: string;
        itemListaServico?: string;
        descricao: string;
        valor: number;
        aliquotaIss?: number;
        issRetido?: boolean;
    };
    referencia?: string;
};

export type CancelarNfseRequest = {
    ambiente: Ambiente;
    identificador: string;
    justificativa: string;
};

export type ProviderResponse = {
    id: string;
    status: string;
    raw: unknown;
};

export type ClientCertificate = {
    pfx: Buffer;
    password: string;
};

export interface NfseProvider {
    emitir(request: EmitirNfseRequest, certificate: ClientCertificate): Promise<ProviderResponse>;
    consultar(id: string, ambiente: Ambiente, certificate: ClientCertificate): Promise<ProviderResponse>;
    cancelar(request: CancelarNfseRequest, certificate: ClientCertificate): Promise<ProviderResponse>;
}
