export type Ambiente = "homologacao" | "producao";

export type EmitirNfseRequest = {
    ambiente: Ambiente;
    prestador: {
        cnpj: string;
        inscricaoMunicipal: string;
        codigoMunicipio: string;
        nome: string;
        regimeSimplesNacional: RegimeSimplesNacional;
        regimeEspecialTributacao: RegimeEspecialTributacao;
    };
    tomador: {
        documento?: string;
        razaoSocial: string;
        email?: string;
        codigoMunicipio?: string;
    };
    servico: {
        codigoMunicipioPrestacao: string;
        codigoTributacaoNacional: string;
        codigoTributacaoMunicipio?: string;
        descricao: string;
        valor: number;
        aliquotaIssPercentual?: number;
        tributacaoIss: "1" | "2" | "3" | "4";
        issRetido: boolean;
    };
    dps: {
        serie: string;
        numero: string;
        dataCompetencia: string;
    };
    ibsCbs?: {
        codigoIndicadorOperacao: string;
        indicadorDestinatario: "0" | "1";
        destinatario?: {
            documento: string;
            razaoSocial: string;
            email?: string;
        };
        cst: string;
        codigoClassificacaoTributaria: string;
        valorAjusteBaseCalculo?: number;
    };
    referencia?: string;
};

export type RegimeSimplesNacional = "1" | "2" | "3";
export type RegimeEspecialTributacao = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "9";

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
