export type RegimeSimplesNacional = "1" | "2" | "3";
export type RegimeEspecialTributacao = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "9";

export type DpsInput = {
    ambiente: "homologacao" | "producao";
    codigoMunicipioEmissor: string;
    cnpjPrestador: string;
    inscricaoMunicipal: string;
    nomePrestador: string;
    serie: string;
    numero: bigint;
    dataCompetencia: string;
    regimeSimplesNacional: RegimeSimplesNacional;
    regimeEspecialTributacao: RegimeEspecialTributacao;
    tomador?: {
        documento?: string;
        nome: string;
        email?: string;
    };
    servico: {
        codigoMunicipioPrestacao: string;
        codigoTributacaoNacional: string;
        codigoTributacaoMunicipio?: string;
        descricao: string;
    };
    valorServico: number;
    tributacaoIss: "1" | "2" | "3" | "4";
    retencaoIss: "1" | "2" | "3";
    aliquotaIssPercentual?: number;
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
    };
};

function assertMatch(value: string, expression: RegExp, field: string): void {
    if (!expression.test(value)) throw new Error(`${field} has an invalid format`);
}

function escapeXml(value: string): string {
    return value.replace(/[<>&"']/g, (character) => ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
    })[character]!);
}

function element(name: string, value: string): string {
    return `<${name}>${escapeXml(value)}</${name}>`;
}

function fixedDigits(value: string, width: number, field: string): string {
    assertMatch(value, /^\d+$/, field);
    if (value.length > width) throw new Error(`${field} exceeds ${width} digits`);
    return value.padStart(width, "0");
}

function buildDpsId(input: DpsInput): string {
    assertMatch(input.codigoMunicipioEmissor, /^\d{7}$/, "codigoMunicipioEmissor");
    assertMatch(input.cnpjPrestador, /^\d{14}$/, "cnpjPrestador");
    const digits = [
        input.codigoMunicipioEmissor,
        "2",
        input.cnpjPrestador,
        fixedDigits(input.serie, 5, "serie"),
        fixedDigits(input.numero.toString(), 15, "numero"),
    ].join("");
    return `DPS${digits}`;
}

function formatMoney(value: number, field: string): string {
    if (!Number.isFinite(value) || value < 0) throw new Error(`${field} must be a non-negative number`);
    return value.toFixed(2);
}

export function buildDpsXml(input: DpsInput, emittedAt = new Date()): string {
    const id = buildDpsId(input);
    assertMatch(input.dataCompetencia, /^\d{4}-\d{2}-\d{2}$/, "dataCompetencia");
    assertMatch(input.inscricaoMunicipal, /^\d{1,15}$/, "inscricaoMunicipal");
    assertMatch(input.servico.codigoMunicipioPrestacao, /^\d{7}$/, "servico.codigoMunicipioPrestacao");
    assertMatch(input.servico.codigoTributacaoNacional, /^\d{6}$/, "servico.codigoTributacaoNacional");
    if (!input.nomePrestador.trim()) throw new Error("nomePrestador is required");
    if (!input.servico.descricao.trim()) throw new Error("servico.descricao is required");

    const issuerId = element("CNPJ", input.cnpjPrestador);
    const issuerRegistration = element("IM", input.inscricaoMunicipal);
    const issuerName = element("xNome", input.nomePrestador.trim());
    const taxProfile = `<regTrib>${element("opSimpNac", input.regimeSimplesNacional)}${element("regEspTrib", input.regimeEspecialTributacao)}</regTrib>`;
    const provider = `<prest>${issuerId}${issuerRegistration}${issuerName}${taxProfile}</prest>`;

    const recipient = input.tomador?.documento
        ? (() => {
            assertMatch(input.tomador!.documento, /^\d{11}$|^\d{14}$/, "tomador.documento");
            if (!input.tomador!.nome.trim()) throw new Error("tomador.nome is required");
            const idElement = input.tomador!.documento.length === 11 ? "CPF" : "CNPJ";
            const email = input.tomador!.email ? element("email", input.tomador!.email.trim()) : "";
            return `<toma>${element(idElement, input.tomador!.documento)}${element("xNome", input.tomador!.nome.trim())}${email}</toma>`;
        })()
        : "";

    if (input.aliquotaIssPercentual !== undefined && (input.aliquotaIssPercentual < 0 || input.aliquotaIssPercentual > 100)) {
        throw new Error("aliquotaIssPercentual must be between 0 and 100");
    }
    const percentage = input.aliquotaIssPercentual === undefined
        ? ""
        : element("pAliq", formatMoney(input.aliquotaIssPercentual, "aliquotaIssPercentual"));
    const issueDate = emittedAt.toISOString().replace(/\.\d{3}Z$/, "+00:00");
    const environment = input.ambiente === "homologacao" ? "2" : "1";
    const municipalTaxCode = input.servico.codigoTributacaoMunicipio
        ? element("cTribMun", input.servico.codigoTributacaoMunicipio)
        : "";
    const service = `<serv><locPrest>${element("cLocPrestacao", input.servico.codigoMunicipioPrestacao)}</locPrest><cServ>${element("cTribNac", input.servico.codigoTributacaoNacional)}${municipalTaxCode}${element("xDescServ", input.servico.descricao.trim())}</cServ></serv>`;
    const retention = input.retencaoIss === "1" ? "1" : "2";
    const values = `<valores><vServPrest>${element("vServ", formatMoney(input.valorServico, "valorServico"))}</vServPrest><trib><tribMun>${element("tribISSQN", input.tributacaoIss)}${element("tpRetISSQN", retention)}${percentage}</tribMun><totTrib>${element("indTotTrib", "0")}</totTrib></trib></valores>`;
    const ibsCbs = input.ibsCbs
        ? (() => {
            assertMatch(input.ibsCbs!.codigoIndicadorOperacao, /^\d{6}$/, "ibsCbs.codigoIndicadorOperacao");
            assertMatch(input.ibsCbs!.cst, /^\d{3}$/, "ibsCbs.cst");
            assertMatch(input.ibsCbs!.codigoClassificacaoTributaria, /^\d{6}$/, "ibsCbs.codigoClassificacaoTributaria");
            if (input.ibsCbs!.indicadorDestinatario === "1" && !input.ibsCbs!.destinatario) {
                throw new Error("ibsCbs.destinatario is required when the recipient differs from the acquirer");
            }
            if (input.ibsCbs!.indicadorDestinatario === "0" && input.ibsCbs!.destinatario) {
                throw new Error("ibsCbs.destinatario must not be provided when the recipient is the acquirer");
            }
            const recipient = input.ibsCbs!.destinatario
                ? (() => {
                    const destination = input.ibsCbs!.destinatario!;
                    assertMatch(destination.documento, /^\d{11}$|^\d{14}$/, "ibsCbs.destinatario.documento");
                    if (!destination.razaoSocial.trim()) throw new Error("ibsCbs.destinatario.razaoSocial is required");
                    const documentElement = destination.documento.length === 11 ? "CPF" : "CNPJ";
                    return `<dest>${element(documentElement, destination.documento)}${element("xNome", destination.razaoSocial.trim())}${destination.email ? element("email", destination.email.trim()) : ""}</dest>`;
                })()
                : "";
            return `<IBSCBS>${element("finNFSe", "0")}${element("cIndOp", input.ibsCbs!.codigoIndicadorOperacao)}${element("indDest", input.ibsCbs!.indicadorDestinatario)}${recipient}<valores><trib><gIBSCBS>${element("CST", input.ibsCbs!.cst)}${element("cClassTrib", input.ibsCbs!.codigoClassificacaoTributaria)}</gIBSCBS></trib></valores></IBSCBS>`;
        })()
        : "";
    const info = [
        element("tpAmb", environment),
        element("dhEmi", issueDate),
        element("verAplic", "NFEEmissorNFSe/0.1.0"),
        element("serie", fixedDigits(input.serie, 5, "serie")),
        element("nDPS", input.numero.toString()),
        element("dCompet", input.dataCompetencia),
        element("tpEmit", "1"),
        element("cLocEmi", input.codigoMunicipioEmissor),
        provider,
        recipient,
        service,
        values,
        ibsCbs,
    ].join("");

    return `<?xml version="1.0" encoding="UTF-8"?><DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infDPS Id="${id}">${info}</infDPS></DPS>`;
}
