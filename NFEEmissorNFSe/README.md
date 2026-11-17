# NFEEmissorNFSe

Serviço Node.js separado para integrar a aplicação ao Sistema Nacional da
NFS-e. O projeto não altera o emissor de NF-e (`NFEEmissorBFF`) e mantém o
provedor da NFS-e atrás de um adaptador configurável.

## Estado atual

Este serviço implementa:

- contrato interno de emissão, consulta e cancelamento;
- validação de dados essenciais do prestador, tomador e serviço;
- rotas HTTP autenticáveis por uma chave interna;
- adaptador HTTP para a API oficial, com caminhos configurados por ambiente;
- tratamento explícito de timeout, respostas inválidas e erros upstream.

Os caminhos e a autenticação da API nacional não são presumidos no código:
preencha-os conforme a versão do manual oficial que será homologada.

## Execução

```powershell
Copy-Item .env.example .env
npm install
npm run build
npm start
```

Para proteger as rotas, configure `NFSE_INTERNAL_API_KEY` e envie:

```text
X-Internal-Api-Key: valor-configurado
```

Rotas:

- `GET /health`
- `POST /api/v1/nfse/emitir`
- `GET /api/v1/nfse/status/:id`
- `POST /api/v1/nfse/cancelar`

O payload recebido é convertido para um envelope `DPS` pelo adaptador. O
leiaute oficial/XML e os campos específicos do município devem ser validados
com os XSD e tabelas da versão do manual antes da emissão fiscal.

## Integração com o Front e o BFF

O Front não chama este serviço diretamente. O fluxo é:

```text
Front --Bearer + X-Client-Id--> NFEEmissorBFF --X-Internal-Api-Key--> NFEEmissorNFSe
```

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

O serviço responde `202` quando o provedor aceita a solicitação. O `id`
retornado deve ser consultado por `consultarNfse`. Esse teste somente será uma
emissão fiscal de homologação quando `NFSE_API_BASE_URL`, os caminhos
`NFSE_API_*_PATH` e a autenticação forem preenchidos conforme o manual oficial.
