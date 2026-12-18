# NFEEmissorBFF

Back-for-front (BFF) responsável por autenticar usuários, custodiar certificados
digitais e intermediar as chamadas do frontend para o serviço de NFS-e e para o
assistente fiscal.

## Funcionalidades atuais

- Cadastro, login e consulta do usuário autenticado.
- Tokens Bearer assinados com HMAC-SHA256, com validade de sete dias.
- Cadastro, atualização, listagem e exclusão de clientes (emitentes), com
  validação do perfil fiscal de NFS-e: inscrição municipal, código IBGE do
  município, série da DPS, regime do Simples Nacional e regime especial de
  tributação.
- Upload de certificados A1 (`.pfx`) em memória, com validação da senha e dos
  metadados do certificado.
- Conferência do CNPJ do certificado contra o CNPJ do emitente no upload e na
  associação; o emitente mantém um certificado ativo selecionado, e o upload de
  um novo certificado passa a associá-lo ao emitente.
- Criptografia do arquivo e da senha do certificado antes da persistência.
- Associação de um certificado a um emitente e exposição somente de metadados
  públicos do certificado.
- Isolamento dos usuários: emitentes e certificados são sempre consultados pelo
  `userId` autenticado.
- Exclusão de um emitente também remove, em transação, os certificados associados
  a ele.
- Proxy autenticado para emissão, consulta de status e cancelamento de NFS-e
  (o cancelamento é rejeitado pelo `NFEEmissorNFSe` até a implementação do XML
  de evento assinado).
- Perfil fiscal de NFS-e por cliente e numeração concorrente/persistente das DPS.
- Histórico persistido das NFS-e emitidas por cliente e ambiente, usado pelo
  frontend para reaproveitar tomador, serviço, valores e competência em novas
  emissões; a consulta de status também atualiza o registro correspondente.
- Encaminhamento do certificado descriptografado apenas para o serviço de NFS-e
  durante a chamada, sem devolvê-lo ao frontend.
- CORS com allowlist configurável por ambiente via `CORS_ORIGINS`.
- Proxy autenticado para o assistente fiscal (`/api/v1/assistente/*`), com
  mascaramento de dados sensíveis (CNPJ, CPF, e-mails, nomes e campos sensíveis)
  e sem encaminhar cabeçalhos de certificado.

## API

Todas as rotas abaixo exigem `Authorization: Bearer <token>`, exceto cadastro,
login e o health check `GET /`.

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/` | Status básico do serviço |
| `POST` | `/api/v1/auth/register` | Criar usuário |
| `POST` | `/api/v1/auth/login` | Autenticar usuário |
| `GET` | `/api/v1/auth/me` | Obter usuário autenticado |
| `GET/POST` | `/api/v1/clientes` | Listar ou criar emitentes |
| `PUT/DELETE` | `/api/v1/clientes/:id` | Atualizar ou excluir emitente |
| `GET` | `/api/v1/certificados` | Listar metadados de certificados |
| `POST` | `/api/v1/certificados` | Enviar certificado (`multipart/form-data`) |
| `PATCH` | `/api/v1/certificados/:id/cliente` | Associar certificado a emitente |
| `DELETE` | `/api/v1/certificados/:id` | Remover certificado |
| `GET` | `/api/v1/nfse/historico` | Listar notas emitidas (aceita `X-Client-Id` e `?limit=`) |
| `*` | `/api/v1/nfse/*` | Encaminhar operação para o serviço NFS-e |
| `*` | `/api/v1/assistente/*` | Encaminhar operação para o assistente fiscal |

O upload de certificado (`POST /api/v1/certificados`) e as operações de NFS-e
que dependem de um emitente exigem o header `X-Client-Id`. A associação de
certificado (`PATCH /api/v1/certificados/:id/cliente`) recebe `clientId` no
corpo JSON.

As operações de NFS-e também exigem que o emitente tenha inscrição municipal,
código IBGE no endereço, série da DPS e os regimes tributários preenchidos. A
emissão aloca o próximo número de DPS por emitente, ambiente e série.

## Configuração

Crie um arquivo `.env` com:

```env
DB_HOST=localhost
DB_PORT=1433
DB_USER=usuario
DB_PASSWORD=senha
DB_NAME=NFEEmissor
PORT=3000
CORS_ORIGINS=http://localhost:8081
NFSE_API_URL=http://localhost:3010
NFSE_INTERNAL_API_KEY=
ASSISTANT_API_URL=http://localhost:3020
ASSISTANT_INTERNAL_API_KEY=
CERTIFICATE_ENCRYPTION_KEY=<chave-base64-de-32-bytes>
JWT_SECRET=uma-chave-com-pelo-menos-32-caracteres
NODE_ENV=development
```

- `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` e
  `CERTIFICATE_ENCRYPTION_KEY` são obrigatórios. `CERTIFICATE_ENCRYPTION_KEY`
  deve ser uma chave de 32 bytes codificada em base64.
- `CORS_ORIGINS` é uma lista de origens separadas por vírgula, sem barra no
  final. Por padrão, `http://localhost:8081` e `http://127.0.0.1:8081` já são
  aceitas; adicione outras origens (por exemplo, um túnel ngrok) nessa variável.
- `NFSE_API_URL` aponta para o `NFEEmissorNFSe` (padrão `http://localhost:3010`)
  e deve usar HTTPS quando `NODE_ENV=production`.
- `NFSE_INTERNAL_API_KEY` é encaminhada ao serviço de NFS-e como
  `X-Internal-Api-Key`; é obrigatória em produção no serviço de NFS-e.
- `ASSISTANT_API_URL` aponta para o serviço do assistente (padrão
  `http://localhost:3020`). `ASSISTANT_INTERNAL_API_KEY`, quando definida, é
  encaminhada como `X-Internal-Api-Key`.

O banco atual é SQL Server/Azure SQL. As migrações em `database/` devem ser
executadas antes de iniciar o serviço; o TypeORM está configurado com
`synchronize: false`.

A migração `004-add-nfse-profile-and-sequences.sql` adiciona o perfil fiscal
necessário à DPS e a tabela de sequência por cliente, ambiente e série. Clientes
existentes precisam ter série, regime do Simples, regime especial, inscrição
municipal e código IBGE configurados antes de emitir NFS-e.

A migração `005-create-nfse-history.sql` cria a tabela `nfse_history`, que guarda
o snapshot dos dados preenchidos em cada emissão (sem certificado) e a resposta
do provedor. A listagem (`GET /api/v1/nfse/historico`) é isolada pelo usuário
autenticado e pode ser filtrada por cliente via header `X-Client-Id`.

## Execução local

```bash
npm install
npm run dev
```

Para gerar e executar a versão compilada:

```bash
npm run build
npm start
```

O endpoint `GET /` retorna o status básico do serviço.

## Segurança

- Nunca versione `.env`, senhas, chaves privadas ou certificados reais.
- O arquivo `.pfx` e sua senha são criptografados separadamente no banco com
  AES-256-GCM, usando `CERTIFICATE_ENCRYPTION_KEY`.
- A resposta da API contém apenas metadados do certificado; o arquivo e a senha
  nunca são devolvidos ao frontend.
- O CNPJ do certificado é conferido contra o CNPJ do emitente; divergências são
  rejeitadas.
- A allowlist de CORS é controlada por `CORS_ORIGINS`.
- O proxy do assistente nunca encaminha certificados e mascara CPF, CNPJ,
  e-mails, nomes e campos sensíveis antes de chamar o serviço de IA.
- `trustServerCertificate: true` está mantido para desenvolvimento local; a
  configuração de produção deve validar o certificado do servidor SQL.
- O BFF é a única camada que manipula certificados no fluxo do Front; o
  certificado descriptografado é encaminhado ao `NFEEmissorNFSe` apenas durante
  a chamada e não é persistido lá. O Front não deve enviar credenciais
  diretamente ao serviço de NFS-e.
