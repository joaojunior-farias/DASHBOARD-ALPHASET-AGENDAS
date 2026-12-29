# Contribuição e versões

## Antes de alterar

1. Abra a raiz correta no Cursor e confira `git status --short` e `git branch -vv`.
2. Mantenha alterações salvas; buffers não salvos não aparecem no Git.
3. Instale dependências com `npm ci` na raiz e em cada pacote.
4. Use nomes de domínio claros e coloque arquivos no módulo responsável.

## Padrão de código

Prettier controla indentação, quebras e pontuação. O padrão usa duas posições, aspas duplas e largura preferida de 100 colunas. Não quebre manualmente URLs, literais ou expressões cuja divisão alteraria o comportamento.

Prefira funções com uma responsabilidade e nomes que expressem a operação. Comentários devem explicar decisões, restrições e invariantes; evite repetir o que a linha já diz. Isole integrações externas das regras de negócio e mantenha código exclusivo do servidor fora do cliente.

Execute `npm run check` e `npm run build` antes de integrar alterações que afetem código. Testes de backend usam banco temporário; não substitua sua conexão por uma base de produção. Não inclua `.env`, dependências, builds ou metadados do macOS nos commits.

## Publicar uma versão

Os pacotes raiz, frontend e backend compartilham uma versão de produto. Use SemVer: correção compatível incrementa o patch; funcionalidade compatível incrementa o minor; quebra de compatibilidade incrementa o major.

```sh
npm run version:set -- 1.1.1
npm run format
npm run check
npm run build
```

O comando sincroniza `name` e `version` nos três `package.json` e seus `package-lock.json`, sem atualizar versões de dependências. A verificação também compara a entrada raiz `packages[""]` dos lockfiles. O painel lê a versão do manifesto do frontend.

Atualize o `CHANGELOG.md` com mudanças e validação. Revise `git diff`, faça o commit e só então crie uma tag ou envie à branch desejada. Os scripts de versão não fazem commit, tag ou push automaticamente.

## Diagnosticar alterações que não aparecem

- `git rev-parse --show-toplevel`: confirma qual pasta está sendo acompanhada.
- `git status --short`: mostra alterações salvas e arquivos novos não ignorados.
- `git diff --stat` e `git diff`: mostram mudanças ainda não preparadas.
- `git diff --cached`: mostra o que já está preparado para commit.
- `git log -5 --oneline`: mostra alterações já commitadas.
- `git check-ignore -v caminho`: identifica a regra que ignora um arquivo específico.

A análise inicial encontrou o repositório funcionando, na branch `codex/security-site-agenda`, e uma alteração local em `frontend/app/site/site-catalog-import.tsx`. Essa alteração foi mantida no arquivo reorganizado em `frontend/src/features/site-management/site-catalog-import.tsx`. A mudança de pasta aparece no Git como remoção e criação até que o Git reconheça a similaridade do conteúdo.
