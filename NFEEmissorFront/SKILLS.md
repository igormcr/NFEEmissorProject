# Competências e Tecnologias do Projeto

Este documento lista as principais tecnologias, competências e áreas de
conhecimento usadas no NFEEmissorFront.

- **TypeScript**: tipagem forte em todo o app, com interfaces em `src/types/`.
- **React (Web) + Expo**: UI e roteamento construídos com React e Expo Router.
- **React Native Web**: componentes de UI multiplataforma e suporte web.
- **CSS Modules**: estilos com escopo por componente (quando usados; a maior parte do estilo fica em `StyleSheet`).
- **Gestão de certificados**: upload e status de certificados A1 no BFF, pelo fluxo do emitente e pela API do BFF.
- **APIs HTTP/REST**: comunicação com o BFF e os serviços de NFS-e via `src/lib/nfe-api.ts` (Axios, timeout, interceptor de autenticação e mapeamento de erros).
- **Estado e Hooks**: hooks idiomáticos do React em `src/hooks/` e estado local; provider do TanStack Query configurado no app.
- **Build e ferramentas**: Node.js, npm/yarn e Expo CLI para desenvolvimento local e builds.
- **UX/Acessibilidade**: foco em formulários legíveis, layout responsivo, controles acessíveis e alternativa web para alertas/confirmações em `src/lib/alert.ts`.
- **Conhecimento de domínio**: processo brasileiro de NFS-e (emissão, consulta, status, DPS e regimes tributários) — útil para contribuidores que trabalham nos fluxos de notas fiscais.

Se você tem experiência em alguma dessas áreas, poderá contribuir de forma
efetiva. Para tarefas específicas de domínio (regras de NFS-e e regimes
tributários), familiaridade com emissão fiscal eletrônica brasileira e APIs
governamentais é especialmente útil.
