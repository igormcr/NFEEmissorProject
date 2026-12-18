# NFEEmissorProject

Plataforma para **emissão de Nota Fiscal de Serviço Eletrônica (NFS-e)** voltada a pequenos negócios e contadores, com foco em uso simples e manuseio seguro de certificados digitais.

O repositório reúne o aplicativo (Front) e o BFF (Backend for Frontend). Um **assistente fiscal com IA (RAG)** está sendo desenvolvido em um repositório separado e será integrado a este projeto.

> **Status:** em desenvolvimento. O Front possui as telas principais; o BFF e a integração com o assistente estão em construção.

## Visão geral

| Módulo | Pasta | Descrição |
|--------|-------|-----------|
| Front | [`NFEEmissorFront`](./NFEEmissorFront) | Interface em Expo + React (TypeScript) para emitir NFS-e, gerenciar presets e certificados |
| BFF | [`NFEEmissorBFF`](./NFEEmissorBFF) | Camada intermediária em Node.js entre o Front e os serviços fiscais (NFS-e): autenticação, dados dos clientes, certificados e roteamento |
| Integração NFS-e | [`NFEEmissorNFSe`](./NFEEmissorNFSe) | Serviço Node.js separado para emissão, consulta e cancelamento de NFS-e via adaptador do Sistema Nacional |
| Assistente fiscal (RAG) | [Repositório separado](https://github.com/igormcr/Assistente-Fiscal-de-NFe--RAG----Integra--o-com-o-NFEEmissorFront) | Assistente com IA que explica rejeições e tira dúvidas de preenchimento, citando a documentação oficial |

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] --> F[NFEEmissorFront<br/>Expo + React + TS<br/>:8081]
    F --> B[NFEEmissorBFF<br/>Node.js<br/>:3000]
    B --> N[NFEEmissorNFSe<br/>Node.js<br/>:3010]
    N --> S[Sistema Nacional NFS-e]
    B --> DB[(MS SQL Server)]
    B -. rota de proxy .-> A[Assistente Fiscal RAG<br/>repositório separado]
    A --> V[(Banco vetorial)]
    A --> L[LLM]
```

**Decisões de projeto:**
- O Front não fala diretamente com o serviço de NFS-e nem guarda certificados de terceiros: isso passa pelo BFF.
- O assistente de IA é um serviço separado, acessado apenas pelo BFF, que mascara dados sensíveis (CNPJ, CPF, nomes) antes de qualquer chamada.
- Certificados digitais e chaves privadas **nunca** são enviados a serviços de IA.

## Funcionalidades

**Já disponíveis (Front):**
- Emissão de NFS-e (serviço) por integração com o serviço de NFS-e
- Consulta, acompanhamento de status e cancelamento de NFS-e
- Gerenciamento de certificado
- Interface responsiva com suporte web

**Em desenvolvimento:**
- BFF com autenticação, cadastro de clientes e armazenamento seguro de certificados
- Migração do Front para consumir o BFF
- Serviço separado de integração com NFS-e, inicialmente preparado para homologação no Sistema Nacional
- Assistente fiscal com IA: explicar rejeições, analisar XML e tirar dúvidas, sempre com citação da fonte

## Como rodar

### Pré-requisitos
- Docker (para o MS SQL Server)
- Node.js 18+ e npm ou yarn
- (Opcional) Expo CLI para testes em dispositivos móveis

### Subindo o ambiente (nesta ordem)

**1. MS SQL Server + migrações do BFF**

Suba o banco e execute as migrações de `NFEEmissorBFF/database/`.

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

## Estrutura do repositório

```
NFEEmissorProject/
├── NFEEmissorFront/   # App Expo + React (TypeScript)
│   └── src/
│       ├── app/          # telas: emitir, consultar, status, certificado
│       ├── components/   # componentes reutilizáveis
│       ├── lib/          # client da API e helpers de certificado
│       ├── constants/ hooks/ types/
├── NFEEmissorBFF/     # Backend for Frontend (Node.js)
├── NFEEmissorNFSe/     # Integração isolada com o Sistema Nacional da NFS-e
└── README.md
```

## Roadmap

- [x] Telas principais do Front (emitir, consultar, status, certificado)
- [x] Monorepo com Front e BFF
- [ ] BFF: contrato da API (OpenAPI) e documentação das rotas de NFS-e
- [ ] BFF: certificados criptografados e autenticação
- [ ] BFF: endpoints de emissão, consulta e status
- [ ] Front: consumir o BFF, login e cadastro de clientes
- [ ] Integração com o assistente fiscal (explicar erro, analisar XML, chat com citações)
- [ ] Testes, CI/CD e deploy no Azure

## Segurança e privacidade

- Certificados digitais são tratados como dados críticos: armazenamento criptografado e acesso restrito.
- Dados de clientes não devem ser usados em testes, demos ou capturas de tela; use dados fictícios ou ambiente de homologação.
- Respostas do assistente de IA são **apoio informativo** e não substituem a validação de um contador.

## Contribuição

Sugestões e issues são bem-vindas. Antes de abrir um PR, rode os testes e siga os tipos definidos em `src/types/` para os formatos de payload.

## Autor

**Igor Marinho Carneiro Rodrigues** — Desenvolvedor Full-Stack  
GitHub: [@igormcr](https://github.com/igormcr)

## Licença

Consulte o arquivo `LICENSE` do repositório. _[adicionar a licença escolhida, caso ainda não exista]_
