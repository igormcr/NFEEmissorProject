# NFEEmissorFront

Frontend para emissão de Nota Fiscal de Serviço Eletrônica (NFS-e) — uma
interface web leve em Expo + React (TypeScript) que usa o NFEEmissorBFF para
autenticação, gestão de emitentes, custódia de certificados e operações fiscais.

## Visão geral

O NFEEmissorFront é um frontend em TypeScript React/Expo que oferece uma
interface para emitir notas fiscais de serviço (NFS-e). Ele é focado em fluxos
com múltiplos emitentes, usabilidade para pequenos negócios e na manutenção do
material do certificado fora do dispositivo.

## Principais recursos

- Emissão de NFS-e usando a integração com o NFEEmissorNFSe por meio do BFF
- Gerenciamento de presets de serviço (NFS-e) e de tomador
- Consulta de NFS-e por identificador e acompanhamento do status de processamento
- Tela de Ações NFS-e que informa a indisponibilidade do cancelamento nesta versão
  (o backend permanece desabilitado até a implementação do evento assinado)
- Autenticação com o BFF e manutenção da sessão (SecureStore no nativo;
  `sessionStorage` no web, que sobrevive a recargas mas não ao fechamento da aba)
- Cadastro e seleção de emitentes, incluindo perfil fiscal (inscrição municipal,
  código IBGE, série da DPS, regime do Simples Nacional e regime especial de
  tributação) e preenchimento de dados da empresa via BrasilAPI
- Cadastro e substituição de certificado A1 no fluxo do emitente, com upload
  para o BFF, associação ao emitente e exibição de metadados/status
- Catálogo local de certificados de exemplo apenas para desenvolvimento e
  demonstração; fica oculto por padrão e só é habilitado em builds de
  desenvolvimento com `EXPO_PUBLIC_SHOW_TEST_CERTS=true`
- Alternativa web para alertas e confirmações em `src/lib/alert.ts`, usando
  `window.alert`/`window.confirm` no lugar do `Alert.alert` do React Native Web
- Interface responsiva com suporte web (React + Expo)

## Início rápido

Pré-requisitos:

- Node.js (versão compatível com o Expo SDK 57) e npm ou yarn
- (Opcional) Expo CLI para testes em dispositivos móveis/nativos

Instale as dependências:

```bash
npm install
# ou
yarn install
```

Para rodar o app no modo web:

```bash
npm run web
# ou
yarn web
```

O comando `npm start` também está disponível para iniciar o servidor de
desenvolvimento do Expo e escolher a plataforma no menu.

O app espera o BFF em `http://localhost:3000` por padrão. Para usar outra URL,
defina `EXPO_PUBLIC_BFF_URL` antes de iniciar o Expo.

No PowerShell:

```powershell
$env:EXPO_PUBLIC_BFF_URL="http://localhost:3000"
npm run web
```

No bash:

```bash
EXPO_PUBLIC_BFF_URL=http://localhost:3000 npm run web
```

Abra a URL de desenvolvimento no navegador para visualizar o app.

Para exibir os certificados de exemplo em desenvolvimento, defina também:

```powershell
$env:EXPO_PUBLIC_SHOW_TEST_CERTS="true"
npm run web
```

## Estrutura do projeto (alto nível)

- `src/app/` : páginas de rota e telas principais (index, clientes, presets,
  emitir, consultar, status-nfse, acoes, login)
- `src/components/` : componentes reutilizáveis e primitivos de UI
- `src/lib/` : clientes da API do BFF, autenticação, alertas e helpers de
  prontidão do emitente
- `src/constants/`, `src/hooks/`, `src/types/` : utilitários e tipos compartilhados

Veja também: [SKILLS.md](SKILLS.md) e [CONTRIBUTING.md](CONTRIBUTING.md)

## Arquivos importantes

- [src/lib/nfe-api.ts](src/lib/nfe-api.ts) — cliente da API para interações com NFS-e e com o BFF
- [src/lib/auth-api.ts](src/lib/auth-api.ts) — API de cadastro, login e usuário atual
- [src/lib/alert.ts](src/lib/alert.ts) — alternativa multiplataforma para alertas e confirmações
- [src/lib/emitter-readiness.ts](src/lib/emitter-readiness.ts) — validações de CNPJ/CPF, CEP e prontidão fiscal do emitente
- [src/app/emitir.tsx](src/app/emitir.tsx) — tela de emissão de NFS-e
- [src/app/consultar.tsx](src/app/consultar.tsx) — tela de consulta de NFS-e
- [src/app/status-nfse.tsx](src/app/status-nfse.tsx) — tela de status de processamento da NFS-e
- [src/app/acoes.tsx](src/app/acoes.tsx) — tela de ações NFS-e (aviso de cancelamento indisponível)
- [src/app/clientes.tsx](src/app/clientes.tsx) — emitente, perfil fiscal e cadastro de certificado
- [src/app/presets.tsx](src/app/presets.tsx) — presets de serviço e de tomador
- [src/components/ui/client-picker.tsx](src/components/ui/client-picker.tsx) — seletor de emitente

Os metadados e a prontidão do certificado vêm do BFF. Os certificados de exemplo
embutidos ficam ocultos por padrão, a menos que o build de desenvolvimento defina
`EXPO_PUBLIC_SHOW_TEST_CERTS=true`.

## Notas de desenvolvimento

- Siga os tipos TypeScript em `src/types/` para os formatos de payload
- Mantenha o manuseio de certificados seguro: não persista chaves privadas nem
  senhas de certificado no dispositivo e não os envie para o controle de versão
- O fluxo de emissão usa NFS-e por meio do BFF e do `NFEEmissorNFSe`. Itens
  restantes do backlog de NFS-e são acompanhados em `backlog-nfse-emissor.md` e
  dependem do provedor e das regras municipais
- O Front não chama o `NFEEmissorNFSe` diretamente; todas as operações passam pelo BFF
- Use `src/lib/alert.ts` em vez de importar `Alert` diretamente de `react-native`,
  para manter o feedback funcional também no web

## Licença

A licença do projeto ainda precisa ser definida; ainda não há arquivo `LICENSE`
no repositório.
