# NFEEmissorProject

> **English summary** — NFEEmissorProject is a platform for issuing and consulting **NFS-e** (Brazilian electronic service invoices) for small businesses and accountants. This monorepo contains:
>
> - **Front:** React 19 + Expo (TypeScript) UI for issuers, A1 certificates, presets, issuance and status screens
> - **BFF:** Node.js + Express + TypeORM on SQL Server (authentication, issuer management, certificate custody, DPS numbering, routing)
> - **NFEEmissorNFSe:** Node.js + TypeScript service integrating with the national NFS-e system (XML signing with A1 certificates, XSD validation)
> - **nfe-assistant:** AI tax assistant (RAG) built with Python, FastAPI, LangChain, OpenAI and PostgreSQL/pgvector
>
> Security decisions: the front end never talks to the NFS-e service directly, the BFF masks CPF/CNPJ before any AI call, and certificates/private keys are never sent to AI services.
> **Status:** under development — the main issuance, consultation and certificate flows are implemented; end-to-end fiscal homologation, signed cancellation and the assistant UI are pending.

Plataforma para **emissão de Nota Fiscal de Serviço Eletrônica (NFS-e)** voltada a pequenos negócios e contadores, com foco em uso simples e manuseio seguro de certificados digitais.

O repositório reúne o aplicativo (Front), o BFF (Backend for Frontend), o serviço de integração com a NFS-e e o assistente fiscal com IA (RAG). O assistente também está disponível em repositório separado e sua integração com o app está em evolução.

> **Status:** em desenvolvimento. O Front, o BFF e o serviço de NFS-e já possuem os fluxos principais (emitentes, perfil fiscal, certificados A1, presets, emissão, consulta e status). Homologação fiscal ponta a ponta, cancelamento assinado e a interface do assistente no Front ainda estão pendentes.

## Visão geral

| Módulo | Pasta | Descrição |
|--------|-------|-----------|
| Front | [`NFEEmissorFront`](./NFEEmissorFront) | Interface em Expo + React (TypeScript) para gerenciar emitentes, perfil fiscal, certificados A1, presets e operações de NFS-e |
| BFF | [`NFEEmissorBFF`](./NFEEmissorBFF) | Camada intermediária em Node.js entre o Front e os serviços fiscais: autenticação, emitentes, custódia de certificados, numeração de DPS e roteamento para NFS-e e assistente |
| Integração NFS-e | [`NFEEmissorNFSe`](./NFEEmissorNFSe) | Serviço Node.js separado para emissão, consulta e status de NFS-e via adaptador do Sistema Nacional; cancelamento ainda desabilitado |
| Assistente fiscal (RAG) | [`nfe-assistant`](./nfe-assistant) / [repositório separado](https://github.com/igormcr/Assistente-Fiscal-de-NFe--RAG----Integra--o-com-o-NFEEmissorFront) | Assistente com IA que explica rejeições e tira dúvidas de preenchimento, citando a documentação oficial |

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] --> F[NFEEmissorFront<br/>Expo + React + TS<br/>:8081]
    F --> B[NFEEmissorBFF<br/>Node.js<br/>:3000]
    B --> N[NFEEmissorNFSe<br/>Node.js<br/>:3010]
    N --> S[Sistema Nacional NFS-e]
    B --> DB[(MS SQL Server)]
    B -. rota de proxy .-> A[Assistente Fiscal RAG<br/>serviço separado]
    A --> V[(Banco vetorial)]
    A --> L[LLM]
```

**Decisões de projeto:**
- O Front não fala diretamente com o serviço de NFS-e nem guarda certificados de terceiros: isso passa pelo BFF.
- O assistente de IA é um serviço separado, acessado apenas pelo BFF, que mascara dados sensíveis (CNPJ, CPF, nomes) antes de qualquer chamada.
- Certificados digitais e chaves privadas **nunca** são enviados a serviços de IA.

## Funcionalidades

**Já disponíveis:**
- Cadastro de emitentes com perfil fiscal de NFS-e e cadastro do certificado A1
- Upload e associação de certificados A1 ao emitente, com validação de CNPJ e metadados
- Presets de serviço (NFS-e) e de tomador
- Emissão de NFS-e por meio do BFF e do `NFEEmissorNFSe` (fluxo técnico implementado para homologação)
- Consulta e acompanhamento de status de NFS-e
- Tela de Ações NFS-e com aviso de que o cancelamento está indisponível nesta versão (backend desabilitado até a implementação do evento assinado)
- Autenticação, sessão e seletor de emitente
- Proxy autenticado do BFF para o assistente fiscal, com mascaramento de dados sensíveis
- Interface responsiva com suporte web

**Em desenvolvimento:**
- Homologação fiscal ponta a ponta, regras de ISS/retenções e cobertura municipal
- Histórico persistido de NFS-e, idempotência/fila de emissão, auditoria e alertas de vencimento de certificado
- Cancelamento efetivo de NFS-e com XML de evento assinado
- Integração do assistente fiscal no Front (chat, explicar rejeição e analisar XML)
- Contrato OpenAPI do BFF, testes, CI/CD e deploy

## Como rodar

### Pré-requisitos
- Docker (para o MS SQL Server)
- Node.js 18+ e npm ou yarn
- (Opcional) Expo CLI para testes em dispositivos móveis

### Início rápido (script)

Na raiz do repositório, rode:

```powershell
.\start-all.ps1
```

O script verifica as dependências e sobe, nesta ordem: SQL Server (container Docker), PostgreSQL do assistente (`docker compose`), `NFEEmissorNFSe` (`:3010`), BFF (`:3000`), `nfe-assistant` (`:3020`) e Front (`:8081`). Serviços que já estão ativos na porta são mantidos, e os processos iniciados pelo script rodam em segundo plano com logs em `.run/logs`.

```powershell
.\stop-all.ps1          # encerra apenas os serviços iniciados pelo script
.\stop-all.ps1 -Docker  # também para os containers do SQL Server e do PostgreSQL
```

Opções do `start-all.ps1`: `-SkipFront`, `-SkipAssistant`, `-NoInstall` e `-SqlContainer <nome>` (padrão `practical_banzai`). Na primeira execução ele instala dependências que faltarem (npm e venv Python do assistente) e cria `nfe-assistant/.env` a partir do `.env.example` — preencha `OPENAI_API_KEY` e `INTERNAL_API_KEY` para usar o assistente por completo. No Windows também é possível executar `start-all.cmd` e `stop-all.cmd`.

### Subindo o ambiente manualmente (nesta ordem)

**1. MS SQL Server + migrações do BFF**

Suba o banco e execute as migrações de `NFEEmissorBFF/database/`, incluindo a `004-add-nfse-profile-and-sequences.sql`, que adiciona o perfil fiscal e a tabela de sequência de DPS.

**2. Serviço de NFS-e**

```bash
cd NFEEmissorNFSe
npm install
npm run dev
```

Disponível em http://localhost:3010

**3. BFF**

```bash
cd NFEEmissorBFF
npm install
npm run dev
```

Disponível em http://localhost:3000

**4. Front**

```bash
cd NFEEmissorFront
npm install
npm run web
```

Disponível em http://localhost:8081

| Serviço | Comando | URL |
|---------|---------|-----|
| MS SQL Server | Docker | porta `1433` |
| NFEEmissorNFSe | `npm run dev` | http://localhost:3010 |
| BFF | `npm run dev` | http://localhost:3000 |
| Front | `npm run web` | http://localhost:8081 |

### Variáveis de ambiente

Copie os arquivos de exemplo (`.env.example`) de cada módulo e preencha com seus valores. **Nunca** versione chaves, senhas ou certificados.

- **Front:** `EXPO_PUBLIC_BFF_URL` (padrão `http://localhost:3000`). Em desenvolvimento, `EXPO_PUBLIC_SHOW_TEST_CERTS=true` exibe os certificados de exemplo embutidos.
- **BFF:** `DB_*`, `JWT_SECRET`, `CERTIFICATE_ENCRYPTION_KEY`, `CORS_ORIGINS`, `NFSE_API_URL`, `NFSE_INTERNAL_API_KEY`, `ASSISTANT_API_URL` e `ASSISTANT_INTERNAL_API_KEY`. Use `CORS_ORIGINS` para liberar origens além de `http://localhost:8081` e `http://127.0.0.1:8081`.
- **NFEEmissorNFSe:** `NFSE_API_HOMOLOGACAO_*` e `NFSE_API_PRODUCAO_*` (URL base, rota de emissão e template de consulta), `NFSE_INTERNAL_API_KEY` e `NFSE_API_TIMEOUT_MS`.

Consulte os READMEs de cada módulo para detalhes.

## Estrutura do repositório

```
NFEEmissorProject/
├── NFEEmissorFront/   # App Expo + React (TypeScript)
│   └── src/
│       ├── app/          # telas: index, clientes, presets, emitir, consultar, status-nfse, acoes, login
│       ├── components/   # componentes reutilizáveis
│       ├── hooks/        # hooks compartilhados
│       ├── lib/          # cliente da API, autenticação, alertas e prontidão do emitente
│       └── constants/ types/
├── NFEEmissorBFF/     # Backend for Frontend (Node.js)
│   ├── database/      # migrações SQL
│   └── src/           # rotas, autenticação, criptografia e proxies de NFS-e e assistente
├── NFEEmissorNFSe/    # Integração isolada com o Sistema Nacional da NFS-e
├── nfe-assistant/     # Assistente fiscal (RAG) em Python/FastAPI
└── README.md
```

## Roadmap

- [x] Telas principais do Front (login, emitentes, presets, emitir, consultar, status-nfse, ações)
- [x] Monorepo com Front, BFF e serviço de NFS-e
- [ ] BFF: contrato da API (OpenAPI) e documentação das rotas de NFS-e
- [x] BFF: certificados criptografados e autenticação
- [x] BFF: endpoints de emissão, consulta e status (proxy para o NFEEmissorNFSe)
- [x] Front: consumir o BFF, login e cadastro de emitentes
- [ ] Homologação fiscal ponta a ponta e regras municipais/ISS
- [ ] Cancelamento assinado de NFS-e (backend)
- [ ] Integração com o assistente fiscal no Front (explicar erro, analisar XML, chat com citações)
- [ ] Testes, CI/CD e deploy no Azure

## Segurança e privacidade

- Certificados digitais são tratados como dados críticos: armazenamento criptografado e acesso restrito.
- Dados de clientes não devem ser usados em testes, demos ou capturas de tela; use dados fictícios ou ambiente de homologação.
- Respostas do assistente de IA são **apoio informativo** e não substituem a validação de um contador.
- Os certificados de exemplo em `NFEEmissorFront/certs/` são apenas para desenvolvimento e ficam ocultos por padrão; habilite somente em builds de desenvolvimento com `EXPO_PUBLIC_SHOW_TEST_CERTS=true`.

## Contribuição

Sugestões e issues são bem-vindas. Antes de abrir um PR, rode os testes e siga os tipos definidos em `src/types/` para os formatos de payload.

## Autor

**Igor Marinho Carneiro Rodrigues** — Desenvolvedor Full-Stack  
GitHub: [@igormcr](https://github.com/igormcr)

## Licença

A licença do projeto ainda precisa ser definida; ainda não há arquivo `LICENSE` no repositório.
