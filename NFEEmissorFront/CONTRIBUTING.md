# Contribuição

Obrigado por querer contribuir com o NFEEmissorFront! Siga estas orientações
para manter a colaboração tranquila.

1. Relatos de bugs

- Abra uma issue com título claro, passos de reprodução, comportamento esperado e comportamento atual.
- Inclua detalhes do ambiente: versão do Node, sistema operacional e passos para reproduzir.

2. Pedidos de funcionalidade

- Descreva o problema do usuário, a sugestão de UI/UX e as mudanças de API necessárias.
- Se possível, inclua mockups e exemplos de payload.

3. Fluxo de desenvolvimento

- Faça um fork ou crie uma branch a partir de `main`.
- Use nomes descritivos de branch, como `feat/emit-nfe` ou `fix/cert-storage`.
- Rode lint, checagem de tipos e testes antes de enviar um PR.

4. Envio de pull requests (PRs)

- Mantenha os PRs focados e pequenos.
- Adicione capturas de tela para mudanças de UI e inclua os passos de teste.
- Referencie issues relacionadas (por exemplo, `Closes #12`).

5. Estilo de código

- Siga os padrões existentes de TypeScript e React no repositório.
- Prefira tipagem explícita em funções públicas e props.

6. Segurança e segredos

- Nunca faça commit de chaves privadas, senhas ou certificados.
- Use variáveis de ambiente ou armazenamentos seguros para segredos.

7. Testes

- Adicione testes unitários para novas lógicas quando possível. Se adicionar testes, documente como executá-los.
- Comandos úteis por módulo:
  - Front: `cd NFEEmissorFront && npm run lint`
  - BFF: `cd NFEEmissorBFF && npm run build`
  - Serviço de NFS-e: `cd NFEEmissorNFSe && npm run build && npm test`

Se precisar de ajuda para começar, abra uma issue e marque os mantenedores.
