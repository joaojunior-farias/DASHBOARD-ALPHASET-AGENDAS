# Agenda Alpha Set

Um repositório GitHub com duas pastas executáveis de forma independente. O frontend recebe os dois domínios. A API e o banco ficam na rede privada do Railway.

```text
dashboard.alpha7studio.com.br ─┐
                             ├─ frontend → backend → PostgreSQL
agenda.alpha7studio.com.br ───┘
```

O dashboard pede usuário e senha antes de mostrar eventos e respostas. A conta master cria usuários do painel. Os fotógrafos podem criar conta com nome, e-mail e senha diretamente na página da agenda. Depois, entram com e-mail e senha. As respostas ficam na conta, inclusive as anteriores quando o cadastro é feito no navegador que ainda tem o convite original salvo.

Em **Clientes**, cadastre o nome e, se desejar, e-mail e telefone. Ao criar ou editar um evento do calendário, digite o nome do cliente para buscar até três sugestões. Quando o cliente ainda não estiver cadastrado, clique em **Cadastrar** no próprio formulário. Na página **Clientes**, use **Editar** para completar ou corrigir nome, e-mail e telefone.

No calendário, **Data de início** e **Data de fim** incluem os dois dias e mostram o evento em todos os dias do intervalo, inclusive quando ele atravessa meses. Marque **Dia inteiro** ou preencha o horário de início e, opcionalmente, o horário de fim.

Ao criar um evento, escolha a repetição semanal para gerar ocorrências em todas as datas do mesmo dia da semana naquele mês, inclusive as anteriores à data selecionada. Cada ocorrência mantém a duração, os horários e o cliente e pode ser editada individualmente.

Em **Gestão da equipe**, use **Encerrar** para fechar as inscrições e manter o card em lilás no dashboard. Em **Montar escala**, selecione uma conta de fotógrafo ou adicione o nome de quem ainda não tem cadastro. Fotógrafos cadastrados recebem a confirmação em **Minhas respostas**. Nomes digitados ficam na escala do dashboard.

Em **Usuários**, a conta master pode resetar senhas de operadores e fotógrafos. Defina `USER_RESET_PASSWORD` no backend com 12 a 256 caracteres. Ao resetar, as sessões anteriores são encerradas e, no próximo login, a pessoa precisa usar a senha temporária e cadastrar uma senha própria.

O **Calendário** do dashboard é a agenda interna de trabalho. A aba **Configurações** permite cadastrar categorias, modalidades, status com cores e tipos de trabalho. Em eventos esportivos, **Salvar e criar card** abre um rascunho na agenda da equipe com os dados do calendário preenchidos. A criação do card mantém o mês aberto do calendário. O card aparece para os fotógrafos após a publicação na agenda da equipe. As modalidades têm busca por digitação, com até três sugestões da categoria selecionada.

A agenda e o painel mostram até nove cards por página e usam cabeçalhos em degradê, sem fotografia. Na virada do dia em **America/Belem**, eventos passados deixam de aparecer no portal da equipe, tanto em **Para responder** quanto em **Minhas respostas**, independentemente da aprovação. Eventos vinculados a um período do calendário permanecem até o último dia. Os registros e respostas são preservados no banco; o servidor também rejeita respostas para eventos passados.

No dashboard, **Cards da equipe** mostra somente cards que ainda não foram concluídos nem encerrados. **Eventos encerrados** reúne os cards encerrados manualmente cuja data ainda não passou. Depois do último dia, o card sai dessa guia e aparece em **Eventos concluídos**, com o status **Concluído**. A opção **Concluído** em **Eventos por status** abre a mesma lista. Todas as guias mostram até nove cards por página. No calendário, o status efetivo dos eventos passados também é Concluído e eles continuam em cinza. A conclusão é calculada pela data em America/Belem e acompanha a virada do dia com a página aberta, sem depender de uma tarefa agendada.

Ao abrir um evento do calendário, **Excluir evento** pede confirmação. A exclusão remove aquela ocorrência e, se houver, o card vinculado, suas respostas e sua escala, em uma única transação. As outras ocorrências semanais e o cadastro do cliente são preservados.

## Público dos eventos e contas

Ao clicar em **Publicar**, escolha **Equipe padrão** ou **Escolher fotógrafos**. A equipe padrão inclui as contas atuais e futuras que não estejam restritas. Na seleção individual, use **Marcar todos**, **Desmarcar todos** ou marque os nomes desejados. Apenas as pessoas selecionadas conseguem ler ou responder ao evento. **Quem pode ver** permite ajustar o público depois, inclusive retirando o acesso de quem já respondeu; a resposta anterior é preservada para o administrador. Mudanças concorrentes do público exigem reabrir a seleção.

Em **Usuários**, a conta master pode abrir **Visibilidade** de um fotógrafo e marcar **Mostrar somente eventos em que eu selecionar esta pessoa**. Esse fotógrafo fica fora das publicações gerais, inclusive das que já existiam, até ser selecionado explicitamente em um evento. A montagem manual da escala também concede acesso ao fotógrafo escalado. A escolha do público não aprova a participação automaticamente.

A conta master também pode **Excluir usuário**, com confirmação, tanto para operadores do dashboard quanto para fotógrafos. As sessões são revogadas e o histórico anterior de participação permanece. A conta master, configurada por variáveis de ambiente, não pode ser excluída pela tela.

Esta evolução inclui a migração **012_event_audience.sql**. Execute `npm run db:migrate` no backend antes de iniciar a versão nova; no Railway, o comando de pré-deploy já documentado aplica essa migração. Não é necessário cadastrar novamente os usuários ou eventos existentes: o público inicial é Equipe padrão e nenhuma conta nasce restrita.

Rascunhos aparecem no dashboard. Ao publicar, o evento entra na lista de quem ainda precisa responder. Despublicar encerra as inscrições e mantém o evento no histórico de quem já respondeu. As respostas podem ser alteradas enquanto o evento estiver publicado.

## Configurar no Railway

No mesmo projeto e ambiente do Railway, conecte **dois serviços ao mesmo repositório do GitHub**. O serviço da captura pode servir de frontend. Em **Settings → Root Directory**, defina a pasta que cada serviço executa. [Guia de monorepos do Railway](https://docs.railway.com/deployments/monorepo)

| Serviço | Root Directory | Build | Start | Pre-deploy |
| --- | --- | --- | --- | --- |
| frontend | `/frontend` | `npm run build` | `npm start` | — |
| backend | `/backend` | `npm run build` | `npm start` | `npm run db:migrate` |

Adicione ou selecione o serviço PostgreSQL no mesmo ambiente. A tabela de migrações existente é compatível com a versão anterior. Use o mesmo PostgreSQL se estiver fazendo a transição de um ambiente com dados. [PostgreSQL no Railway](https://docs.railway.com/databases/postgresql) · [Comando de pré-deploy](https://docs.railway.com/deployments/pre-deploy-command)

Configure as variáveis na aba **Variables** de cada serviço. Os exemplos abaixo usam os nomes de serviços `backend` e `Postgres`. Troque esses nomes nas referências se seus serviços tiverem outros rótulos.

| Variável | frontend | backend |
| --- | --- | --- |
| `DASHBOARD_URL` | `https://dashboard.alpha7studio.com.br` | `https://dashboard.alpha7studio.com.br` |
| `AGENDA_URL` | `https://agenda.alpha7studio.com.br` | `https://agenda.alpha7studio.com.br` |
| `BACKEND_URL` | `http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:${{backend.PORT}}` | — |
| `PORT` | Porta injetada pelo Railway | `3001` |
| `API_SERVICE_TOKEN` | `${{backend.API_SERVICE_TOKEN}}` | Novo token com 64 caracteres hexadecimais |
| `DATABASE_URL` | — | `${{Postgres.DATABASE_URL}}` |
| `ADMIN_USERNAME` | — | Nome da conta master. O padrão é `AlphaSetStudio` |
| `ADMIN_PASSWORD` | — | Senha da conta master, de 12 a 256 caracteres |
| `SESSION_SECRET` | — | Segredo de sessão com pelo menos 32 caracteres |

Para gerar o token de serviço ou o segredo de sessão, rode o comando abaixo separadamente para cada valor. Guarde os valores na aba Variables.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No serviço **frontend**, vá em **Settings → Public Networking → Custom Domain**. Cadastre `dashboard.alpha7studio.com.br` e `agenda.alpha7studio.com.br`, depois adicione na Cloudflare os registros DNS que o Railway indicar para cada domínio. Use apenas o endereço privado do Railway para o backend. [Domínios no Railway](https://docs.railway.com/networking/domains/working-with-domains)

Para testar sem mudar o deploy que usa a raiz antiga, faça o primeiro deploy da separação em uma branch e um ambiente de teste. Nesse ambiente, use os endereços de teste da equipe nas variáveis dos dois serviços e um PostgreSQL separado. Quando for trocar o serviço de produção, a mudança do **Root Directory** deve acompanhar a versão do repositório com as duas pastas.

## Rodar no Cursor

Para validar as regras de data e histórico, execute `npm test` em `frontend/`. Em `backend/`, `npm test` compila o servidor e testa o ciclo dos eventos com um PostgreSQL temporário isolado; é necessário permitir a abertura de uma porta local. Os testes não usam o banco configurado no `.env`.

Abra a raiz que contém `frontend/` e `backend/`. Use Node.js 22.13 ou posterior. Os arquivos locais `frontend/.env` e `backend/.env` são ignorados pelo Git. Para entrar localmente, use `AlphaSetStudio` e a senha de teste `ADMIN_PASSWORD` do backend. Os arquivos `.env.example` servem de referência para preencher as variáveis no Railway.

Terminal 1, PostgreSQL de teste

```sh
cd backend
npm ci
npm run db:local
```

Terminal 2, API

```sh
cd backend
npm run db:migrate
npm run build
npm run dev
```

Terminal 3, telas

```sh
cd frontend
npm ci
npm run dev
```

Abra o painel em http://localhost:3000 e a agenda dos fotógrafos em http://127.0.0.1:3000. O frontend acessa internamente a API em http://127.0.0.1:3001. Ao editar o backend, rode `npm run build` de novo para que o processo em modo de desenvolvimento recarregue o JavaScript. Se você usa outro PostgreSQL local, ajuste o `DATABASE_URL` no backend e inicie esse banco em vez de executar `npm run db:local`.
