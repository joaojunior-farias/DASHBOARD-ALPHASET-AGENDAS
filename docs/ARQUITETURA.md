# Arquitetura

O sistema tem dois pacotes de execução independentes: frontend Next.js e API Node.js/TypeScript. O pacote da raiz concentra as ferramentas de manutenção, sem alterar os diretórios de build usados no deploy.

## Backend

`src/index.ts` inicia o servidor, valida a configuração, resolve o escopo do serviço e encaminha requisições aos módulos. As rotas continuam sob `/api/`; a saída compilada continua em `dist/index.js`.

`modules/<domínio>` reúne cada recurso de negócio. Arquivos `.routes.ts` expõem os handlers HTTP; `.model.ts` concentra regras e transformações sem acesso HTTP quando já existe essa separação; `.service.ts` representa operações de suporte. Não se deve colocar um novo serviço na raiz de `src` por conveniência.

`integrations/` encapsula comunicação e adaptação de provedores externos. `infrastructure/database/` contém o pool e o schema. `shared/` abriga apenas responsabilidades utilizadas entre domínios. Evite transformar essa pasta em um depósito de funções sem relação.

As migrações permanecem em `backend/db/migrations/`, com seus nomes originais. A reorganização não renomeia tabelas nem executa migrações em bases reais.

## Frontend

`app/` é a entrada do roteamento do Next.js. As páginas importam suas telas de `src/features/`. Os agrupamentos principais são agenda, calendário, clientes, usuários, autenticação, monitoramento, gestão do site e site público. O site público se divide em esportes, estúdio e elementos compartilhados.

`src/components/` contém interface compartilhada. O cliente HTTP fica em `src/lib/api-client.ts`, e o controle de envio dos formulários em `src/hooks/use-submit.ts`. Isso permite alterar tratamento HTTP sem misturá-lo ao layout dos diálogos.

`src/server/` concentra a ponte para o backend e as decisões de host/sessão. Esses arquivos pertencem ao lado servidor. O alias `@/` aponta para `frontend/src/`. CSS de uma funcionalidade fica próximo dela; CSS global fica em `src/styles/`.

## Limites da revisão

A revisão 1.1.0 organiza responsabilidades, imports, formatação e documentação. Preserva as regras existentes, os contratos HTTP e o modelo de implantação. Alguns componentes e handlers ainda são extensos: sua decomposição adicional deve ocorrer por fluxo de negócio, com testes de comportamento, e não por um limite arbitrário de linhas.
