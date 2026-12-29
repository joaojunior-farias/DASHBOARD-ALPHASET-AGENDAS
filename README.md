# Sistema Gestor - ALPHA SET

Versão **1.1.0**. Plataforma de gestão da ALPHA SET: agenda de eventos e equipe, clientes, usuários, calendário, conteúdo do site, álbuns, artes e monitoramento.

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

## Preparar o desenvolvimento

Requer Node.js **22.13 ou superior**, npm e PostgreSQL para os fluxos que usam banco.

Na raiz do projeto:

```sh
npm ci
npm --prefix frontend ci
npm --prefix backend ci
```

Use os arquivos `.env.example` de cada pacote como modelo. Crie seus arquivos `.env` localmente e preencha os valores do ambiente. Não versione credenciais. A configuração de hosts e papéis dos serviços está no [manual operacional](docs/MANUAL-DA-PLATAFORMA.md).

O backend executa JavaScript compilado. Faça o primeiro build e mantenha a compilação em um terminal:

```sh
npm --prefix backend run build
npm --prefix backend run build:watch
```

Em outro terminal, execute `npm run dev:backend`. Para o frontend, execute `npm run dev:frontend` em um terceiro terminal. O frontend atende em `127.0.0.1:3000`; o backend usa a porta configurada em seu ambiente.

As migrações e o banco de desenvolvimento são operações explícitas. Consulte os scripts do backend e o manual antes de escolher a base de destino. Os testes de integração usam um PostgreSQL temporário isolado.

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

- [Arquitetura e responsabilidades](docs/ARQUITETURA.md)
- [Contribuição e versões](docs/CONTRIBUICAO.md)
- [Histórico de versões](CHANGELOG.md)
- [Manual funcional e operacional anterior](docs/MANUAL-DA-PLATAFORMA.md): preservado para consulta; caminhos de código antigos devem ser lidos conforme a estrutura acima.
- [Importação de álbuns](docs/IMPORTACAO-ALBUNS.md)
