# NFEEmissorNFSe

Serviço Node.js separado para integrar a aplicação ao Sistema Nacional da
NFS-e. O BFF (`NFEEmissorBFF`) é a única camada que fala com este serviço, e o
provedor da NFS-e fica atrás de um adaptador configurável.

## Estado atual

Este serviço implementa:

- contrato interno de emissão, consulta e cancelamento;
- validação de dados essenciais do prestador, tomador e serviço;
- rotas HTTP autenticáveis por uma chave interna;
- transporte HTTPS com mTLS usando o certificado A1 selecionado pelo BFF;
- helper para o envelope SEFIN em JSON com `dpsXmlGZipB64` (GZIP + Base64);
- tratamento explícito de timeout, respostas inválidas e erros upstream.
- geração e assinatura XMLDSig de DPS v1.01 no fluxo de emissão;
- seleção de endpoint/rota separada por ambiente;

A emissão agora monta a DPS, assina o elemento `infDPS`, comprime o XML assinado
em GZIP/Base64 e envia ao endpoint SEFIN configurado para o ambiente selecionado.
O cancelamento continua desabilitado. O sucesso dos testes offline não comprova
aceitação fiscal: antes de homologar, confirme a versão de leiaute/XSD, regras
de XMLDSig, dados fiscais e rotas vigentes para o município e contribuinte.

## XSD oficial da NFS-e Nacional

O diretório [`schemas/national-v1.01`](./schemas/national-v1.01) contém arquivos
XSD associados à documentação técnica da NFS-e Nacional. Consulte a página de
[documentação técnica atual](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual)
para obter a versão vigente:

[`esquemas-xsd-v1.01-20260209.zip`](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/esquemas-xsd-v1.01-20260209.zip)

Os arquivos locais estão inconsistentes: há referências cujo nome não
corresponde ao conteúdo e namespaces esperados. Não os use para declarar
conformidade até substituir e validar o pacote completo. Os XSDs também não
substituem regras fiscais e anexos de domínio.

Para executar a geração, assinatura e teste criptográfico offline da fixture:

```powershell
npm test
npm run validate:xsd
```

Os testes offline usam um certificado autoassinado e não enviam nada à SEFIN.
No estado atual, `npm run validate:xsd` falha porque os arquivos XSD locais têm
inconsistências de nomes/namespace; portanto, não considere a fixture validada
contra o schema oficial até substituir e conferir o pacote XSD. Isso também não
demonstra aceitação fiscal/homologação. Não use a fixture ou seu certificado
temporário para emissão real.

## Execução

```powershell
Copy-Item .env.example .env
npm install
npm run build
npm start
```

Configure uma chave interna (obrigatória em produção) e envie:

```text
X-Internal-Api-Key: valor-configurado
```

Rotas:

- `GET /health`
- `POST /api/v1/nfse/emitir`
- `POST /api/v1/nfse/status/:id` — recebe no corpo JSON `{"ambiente":"homologacao"}` ou `{"ambiente":"producao"}` (e o certificado interno quando chamado pelo BFF)
- `POST /api/v1/nfse/cancelar` — rota existe, mas o cancelamento permanece desabilitado e retorna erro até a implementação do XML de evento assinado

Configure no `.env` endpoints distintos:

```env
NFSE_API_HOMOLOGACAO_BASE_URL=https://sefin.producaorestrita.nfse.gov.br/SefinNacional
NFSE_API_HOMOLOGACAO_EMIT_PATH=/nfse
NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE=/nfse/{id}
NFSE_API_PRODUCAO_BASE_URL=
NFSE_API_PRODUCAO_EMIT_PATH=/nfse
NFSE_API_PRODUCAO_STATUS_PATH_TEMPLATE=/nfse/{id}
NFSE_API_TIMEOUT_MS=30000
```

`NFSE_API_TIMEOUT_MS` é opcional e define o timeout das chamadas à SEFIN em
milissegundos (padrão `30000`).

O serviço exige HTTPS e mTLS. Configure a URL de produção somente após confirmar
o endpoint, a versão do leiaute e as rotas na documentação oficial vigente. O
certificado A1 é recebido do BFF apenas durante a chamada e não é persistido
neste serviço.

## Integração com o Front e o BFF

O Front não chama este serviço diretamente. O fluxo é:

```text
Front --Bearer + X-Client-Id--> NFEEmissorBFF --X-Internal-Api-Key--> NFEEmissorNFSe
```

O BFF encaminha o certificado e a senha no corpo da chamada interna; em
produção, `NFSE_API_URL` deve usar HTTPS. O Front não recebe material do A1.

Configure no `.env` do BFF:

```env
NFSE_API_URL=http://localhost:3010
NFSE_INTERNAL_API_KEY=uma-chave-local
```

Configure a mesma chave no `.env` deste projeto:

```env
NFSE_INTERNAL_API_KEY=uma-chave-local
```

Depois de autenticar no Front, configure no perfil do cliente a inscrição
municipal, código IBGE do município emissor, série da DPS, regime do Simples e
regime especial. O BFF aloca o número da DPS em SQL Server de forma persistente,
por cliente/ambiente/série. Use `emitirNfse` do cliente
`NFEEmissorFront/src/lib/nfe-api.ts`. O BFF seleciona o cliente por
`X-Client-Id` e substitui os dados do prestador pelos dados cadastrados.

Exemplo de corpo enviado ao BFF:

```json
{
  "ambiente": "homologacao",
  "tomador": {
    "documento": "12345678000199",
    "razaoSocial": "Contratante de Teste",
    "email": "teste@example.com"
  },
  "ibsCbs": {
    "codigoIndicadorOperacao": "010101",
    "indicadorDestinatario": "0",
    "cst": "000",
    "codigoClassificacaoTributaria": "000001"
  },
  "servico": {
    "codigoMunicipioPrestacao": "3304557",
    "codigoTributacaoNacional": "120701",
    "descricao": "Apresentação musical em ambiente de homologação",
    "valor": 100,
    "aliquotaIssPercentual": 2,
    "tributacaoIss": "1",
    "issRetido": false
  },
  "dataCompetencia": "2026-12-17"
}
```

O código de tributação nacional deve ser o código de seis dígitos da tabela
vigente; ele não é inferido automaticamente do item da lista da LC 116. O campo
de enquadramento do ISS segue os códigos do XSD. A resposta de emissão deve
conter chave de acesso/identificador da NFS-e. Não use dados fiscais fictícios
para tentar uma emissão no servidor restrito.

Conforme o aviso do Portal Nacional reproduzido nas telas fornecidas, IBS/CBS
pode ser informado para competências a partir de 01/01/2026 e é obrigatório a
partir de 01/01/2027. O backend valida e serializa o indicador da operação, o
indicador/dados do destinatário e os códigos CST/classificação. Ajustes positivos
de base para comércio exterior são bloqueados porque o layout DPS 1.01 atualmente
usado pelo emissor não tem um elemento correspondente; confirme o leiaute oficial
vigente antes de habilitar a emissão em produção após a atualização da SEFIN.
