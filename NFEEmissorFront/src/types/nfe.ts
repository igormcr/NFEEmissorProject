export type Uf =
    | 'AC'
    | 'AL'
    | 'AM'
    | 'AP'
    | 'BA'
    | 'CE'
    | 'DF'
    | 'ES'
    | 'GO'
    | 'MA'
    | 'MG'
    | 'MS'
    | 'MT'
    | 'PA'
    | 'PB'
    | 'PE'
    | 'PI'
    | 'PR'
    | 'RJ'
    | 'RN'
    | 'RO'
    | 'RR'
    | 'RS'
    | 'SC'
    | 'SE'
    | 'SP'
    | 'TO';

export type CertificateInfo = {
    id: string;
    localFileName?: string;
    subject: string | null;
    cnpj: string | null;
    issuer: string | null;
    serialNumber: string | null;
    clientId: string | null;
    clientName?: string | null;
    clientCnpj?: string | null;
    validFrom: string;
    expiresAt: string;
    status: 'active' | 'expired' | 'revoked';
};

export type Emitter = Client;

export type EnderecoRequest = {
    logradouro: string;
    numero: string;
    complemento?: string;
    bairro: string;
    codigoMunicipio: string;
    nomeMunicipio: string;
    uf: Uf;
    cep: string;
    codigoPais: string;
    nomePais: string;
    telefone?: string;
};

export type Client = {
    id: string;
    legalName: string;
    tradeName: string | null;
    cnpj: string;
    stateRegistration: string | null;
    municipalRegistration: string | null;
    taxRegime: string | null;
    nfseSerie: string | null;
    regimeSimplesNacional: string | null;
    regimeEspecialTributacao: string | null;
    certificateId: string | null;
    address: EnderecoRequest;
};

export type NfseAmbiente = 'homologacao' | 'producao';

export type TributacaoIss = '1' | '2' | '3' | '4';

export type IbsCbsRequest = {
    codigoIndicadorOperacao: string;
    indicadorDestinatario: '0' | '1';
    destinatario?: {
        documento: string;
        razaoSocial: string;
        email?: string;
    };
    cst: string;
    codigoClassificacaoTributaria: string;
    valorAjusteBaseCalculo?: number;
};

export type EmitirNfseRequest = {
    ambiente: NfseAmbiente;
    prestador?: {
        cnpj?: string;
        inscricaoMunicipal?: string;
        codigoMunicipio?: string;
    };
    tomador: {
        documento?: string;
        razaoSocial: string;
        email?: string;
        codigoMunicipio?: string;
    };
    dataCompetencia: string;
    ibsCbs?: IbsCbsRequest;
    servico: {
        codigoMunicipioPrestacao: string;
        codigoTributacaoNacional: string;
        codigoTributacaoMunicipio?: string;
        descricao: string;
        valor: number;
        aliquotaIssPercentual?: number;
        tributacaoIss: TributacaoIss;
        issRetido: boolean;
    };
    referencia?: string;
};

export type CancelarNfseRequest = {
    ambiente: NfseAmbiente;
    identificador: string;
    justificativa: string;
};

export type NfseProviderResponse = {
    id: string;
    status: string;
    raw: unknown;
};

export type NfseHistoricoItem = {
    id: string;
    clientId: string;
    ambiente: NfseAmbiente;
    providerId: string | null;
    status: string;
    dataCompetencia: string;
    referencia: string | null;
    tomador: EmitirNfseRequest['tomador'];
    ibsCbs?: IbsCbsRequest;
    servico: EmitirNfseRequest['servico'];
    createdAt: string;
};
