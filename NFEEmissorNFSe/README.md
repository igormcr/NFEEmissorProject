# NFEEmissorNFSe

Serviço Node.js separado para integrar a aplicação ao Sistema Nacional da
NFS-e. O projeto não altera o emissor de NF-e (`NFEEmissorBFF`) e mantém o
provedor da NFS-e atrás de um adaptador configurável.

## Estado atual

Este serviço implementa:

- contrato interno de emissão, consulta e cancelamento;
- validação de dados essenciais do prestador, tomador e serviço;
- rotas HTTP autenticáveis por uma chave interna;
- transporte HTTPS com mTLS usando o certificado A1 selecionado pelo BFF;
- helper para o envelope SEFIN em JSON com `dpsXmlGZipB64` (GZIP + Base64);
- tratamento explícito de timeout, respostas inválidas e erros upstream.
- gerador e assinatura XMLDSig para uma fixture fictícia, com teste offline;
- validação da fixture assinada contra o XSD DPS v1.01.

O gerador/assinador atual é um incremento de desenvolvimento, não uma
implementação fiscal pronta. A emissão e o cancelamento continuam retornando
`501`; o serviço não envia o contrato interno como se fosse uma DPS. Ainda
faltam validar os dados e regras fiscais do contribuinte, confirmar as regras
oficiais de XMLDSig para a versão vigente, implementar numeração persistente e
concluir os fluxos SEFIN.

## XSD oficial da NFS-e Nacional

Os XSDs genéricos da NFS-e Nacional, versão 1.01, estão em
[`schemas/national-v1.01`](./schemas/national-v1.01). Foram obtidos do pacote
oficial publicado na página de [documentação técnica atual](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual):

[`esquemas-xsd-v1.01-20260209.zip`](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/esquemas-xsd-v1.01-20260209.zip)

O pacote inclui os esquemas de DPS, NFS-e, eventos, pedidos de registro,
tipos simples/complexos e XMLDSig. Ele é diferente dos esquemas da **NFS-e
Via** (transporte rodoviário), disponíveis em outra página do portal.

Use os arquivos para validar o XML e orientar o gerador/assinador. A presença
do XSD não substitui as regras do manual, anexos de domínio, validações
tributárias nem a conferência de atualizações publicadas pelo portal.

Para executar a geração, assinatura, teste criptográfico e validação XSD da
fixture fictícia:

```powershell
npm test
npm run validate:xsd
```

O comando `validate:xsd` usa um certificado autoassinado temporário e remove
os arquivos temporários ao terminar. Ele valida a estrutura da fixture, mas
não envia nada à SEFIN nem demonstra aceitação fiscal/homologação. Não use
essa fixture ou o certificado temporário para emissão real.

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
- `GET /api/v1/nfse/status/:id`
- `POST /api/v1/nfse/cancelar`

Para consulta, o serviço recebe o PFX do BFF somente durante a chamada e usa
o certificado no handshake mTLS. O certificado nunca é enviado pelo Front nem
persistido neste serviço.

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

Depois de autenticar no Front e cadastrar um cliente com inscrição municipal
e código IBGE do município no endereço, use `emitirNfse` do cliente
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
  "servico": {
    "itemListaServico": "12.07",
    "descricao": "Apresentação musical em ambiente de homologação",
    "valor": 100,
    "aliquotaIss": 0.02,
    "issRetido": false
  }
}
```

O endpoint de emissão continua retornando `501` até a implementação e
validação fiscal do fluxo completo de geração, assinatura e envio da DPS. A
consulta pode ser testada com uma chave de acesso válida e certificado
habilitado no ambiente restrito. O contrato de DPS/eventos deve seguir o XSD
vigente, não apenas o manual v1.2 de 2025.
