# Sistema Gestor - ALPHA SET

Versão **1.2.0**. Plataforma de gestão da ALPHA SET: agenda de eventos e equipe, clientes, usuários, calendário, conteúdo do site, álbuns, artes e monitoramento.

O produto se chama **Sistema Gestor - ALPHA SET**. A agenda continua sendo um módulo; rotas, variáveis de ambiente e estruturas de banco existentes mantêm seus identificadores para preservar compatibilidade.

## Estrutura

```text
backend/
  src/
    index.ts                 # inicialização HTTP e encaminhamento das rotas
    modules/                 # recursos de negócio: agenda, clientes, site etc.
    integrations/            # provedores externos: álbuns, Instagram e Railway
    infrastructure/database/ # conexão e schema PostgreSQL
    shared/                  # autenticação, contexto HTTP, datas e segurança
  db/migrations/             # histórico de migrações SQL
  scripts/                   # operações de banco
  tests/                     # testes funcionais e de integração
frontend/
  app/                       # entradas do Next.js: páginas, layout e rotas API
  src/
    features/                # telas e regras agrupadas por funcionalidade
    components/              # componentes de interface compartilhados
    hooks/                   # comportamento reutilizável de React
    lib/                     # cliente HTTP do painel
    config/                  # identidade e versão do produto
    server/                  # comunicação e configuração exclusivas do servidor
    styles/                  # estilos globais
  public/                    # arquivos públicos
scripts/                     # verificação e atualização de versões
```

## Rodar localmente, sem Docker

O backend e os frontends executam no Mac. Somente o PostgreSQL fica na Railway, em banco separado de produção. A conexão usa um túnel SSH privado da CLI oficial: não é necessário instalar Docker, PostgreSQL ou `psql` no computador.

```sh
npm ci
npm --prefix frontend ci
npm --prefix backend ci
npm run local:preparar
npm run railway:login
npm run dev
```

O perfil padrão é `.local/desenvolvimento.env`, com credenciais próprias. Os arquivos `.env` antigos não são carregados pelos comandos novos. O login do gestor está no arquivo desse perfil; nunca envie esse arquivo ao GitHub.

| Página                    | Endereço local                           |
| ------------------------- | ---------------------------------------- |
| Gestor                    | http://localhost:3000                    |
| Agenda da equipe          | http://127.0.0.1:3000                    |
| Site / escolha de área    | http://localhost:3002                    |
| Esporte completo em teste | http://localhost:3002/esporte            |
| Studio completo em teste  | http://localhost:3002/studio             |
| Calendário esportivo      | http://localhost:3002/esporte/calendario |

Use `npm run dev:gestor` para gestor e agenda, ou `npm run dev:site` para os sites. O backend e o túnel iniciam automaticamente. Encerre uma execução com Ctrl+C antes de iniciar outra. Os dois sites compartilham o mesmo frontend público; gestor e agenda compartilham o frontend interno, em hosts diferentes.

Edite os arquivos de `frontend/src/features/` e salve para ver a atualização no navegador. Alterações de variáveis ou configuração do Next exigem reiniciar o comando. Os caches e tipos de cada frontend ficam separados em `.local/frontends/`, sem misturar credenciais públicas e privadas.

Para acessar o banco de homologação pelo Mac: `npm run dev -- --ambiente homologacao`. O backend local usa os hosts locais; os serviços de homologação na nuvem usam os domínios de homologação.

A preparação de dados é explícita e não roda ao iniciar o app. O comando `npm run local:db:copiar -- desenvolvimento` aceita somente destino vazio e lê produção em transação de leitura. Para homologação, use `npm run local:db:copiar -- homologacao`; os campos pessoais são mascarados antes do commit. Consulte o [guia dos ambientes](docs/AMBIENTES.md) antes de repetir qualquer preparação de banco.

## Verificações

| Comando na raiz                | Função                                            |
| ------------------------------ | ------------------------------------------------- |
| `npm run format`               | Formata os arquivos suportados com Prettier       |
| `npm run format:check`         | Verifica formatação sem modificar arquivos        |
| `npm run typecheck`            | Verifica TypeScript dos dois pacotes              |
| `npm test`                     | Executa testes de ferramentas, backend e frontend |
| `npm run check`                | Executa versões, formatação, tipos e testes       |
| `npm run build`                | Gera backend e build de produção do frontend      |
| `npm run version:check`        | Detecta divergências de nome e versão             |
| `npm run version:set -- 1.1.1` | Atualiza os seis manifestos de versão             |

Cursor e VS Code usam a configuração local em `.vscode/`: Prettier como formatador, formatação ao salvar e limite visual de 100 colunas. A extensão recomendada é `esbenp.prettier-vscode`.

## Arquivos do macOS e Git

Arquivos `._*` são metadados AppleDouble associados a arquivos em alguns volumes externos; `.DS_Store` guarda preferências do Finder. Não são código. Estão excluídos do Git, da compilação TypeScript, do formatador e da visualização/pesquisa do editor. O macOS pode criá-los novamente.

O Git acompanha os arquivos salvos na pasta do repositório. Use `git status --short` e `git diff` no terminal dessa pasta. Uma alteração já commitada aparece em `git log`, e arquivos ignorados não aparecem no status normal. Verifique a branch e seu upstream com `git branch -vv` antes de enviar alterações.

## Documentação

- [Desenvolvimento, homologação, dados e DNS](docs/AMBIENTES.md)
- [Arquitetura e responsabilidades](docs/ARQUITETURA.md)
- [Contribuição e versões](docs/CONTRIBUICAO.md)
- [Histórico de versões](CHANGELOG.md)
- [Manual funcional e operacional anterior](docs/MANUAL-DA-PLATAFORMA.md): preservado para consulta; caminhos de código antigos devem ser lidos conforme a estrutura acima.
- [Importação de álbuns](docs/IMPORTACAO-ALBUNS.md)
