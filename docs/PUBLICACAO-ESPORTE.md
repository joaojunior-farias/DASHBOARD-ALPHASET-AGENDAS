# Publicação do Esporte — versão 1.4.0

A versão está preparada na branch local `desenvolvimento`. O usuário fará o commit, o push e as promoções por PR, no fluxo `desenvolvimento → homologacao → main`.

## Antes de publicar

- Backend, gestor e site de homologação acompanham `homologacao`.
- Os serviços de produção acompanham `main`.
- Homologação executa `npm --prefix backend run db:migrate` antes do deploy, com a raiz do repositório.
- Produção já executa `npm run db:migrate` antes do deploy, com o diretório `/backend`. Preserve essa diferença de diretório.
- Um backup gerenciado do PostgreSQL de produção foi criado na Railway em 29/12/2026 antes desta publicação. O banco não foi exportado para o Mac.

## Fluxo

1. Faça o commit e o push das alterações locais em `desenvolvimento`.
2. Abra o PR com base `homologacao` e comparação `desenvolvimento`. Aguarde as checagens e o deploy após o merge; confira calendário, mídias e Eu Vou em homologação.
3. Abra o PR com base `main` e comparação `homologacao`. Aguarde as checagens e o deploy dos serviços de produção após o merge.
4. No **gestor de produção**, entre em **Gestão do Esporte → Apresentação e links**, marque **Site de Esporte publicado** e clique em **Salvar apresentação**.
5. Confira `https://alphasetstudio.com.br/esporte`, `/esporte/calendario` e `/esporte/eu-vou`.

O Esporte utiliza os dados do banco do ambiente correspondente. Promover o código não copia eventos ou configurações de homologação para produção. A opção de publicação também é independente por ambiente.

## Voltar à tela de construção

Desmarque **Site de Esporte publicado** e salve. Os eventos, álbuns, artes e demais configurações permanecem cadastrados. O componente original `company-construction.tsx` continua no código. Studio permanece em construção nesta versão de produção.

## Verificação desta versão

Foram aprovados 91 testes, verificação de tipos, formatação e build. O layout dos eventos foi conferido no navegador em computador e em largura de celular, com dados de teste isolados e sem gravação nos bancos reais.
