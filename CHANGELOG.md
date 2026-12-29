# Histórico de versões

## 1.6.3 — 2026-12-29

- Legendas dos cards do Instagram com texto escuro e legível sobre o fundo claro.
- Menu do computador permanece aberto no topo, sem acompanhar a rolagem da página.

## 1.6.2 — 2026-12-29

- Barra de navegação aberta e fixa durante a rolagem no computador.
- Destaques no desktop com cabeçalho e dados mais compactos, mantendo cartaz completo, informações e botões visíveis com menos rolagem.

## 1.6.1 — 2026-12-29

- Identidade fixa do Esporte em tons escuros e laranja, com cards de destaque translúcidos e remoção da troca de tema.
- Botão de voltar ao topo fixo no mobile, respeitando a área segura e com espaço reservado no rodapé.
- Estudo de inscrições e Asaas documentado, com condições consultadas, margem, split, lotes e proposta dos três painéis; sem implementação financeira.

## 1.6.0 — 2026-12-29

- Calendário abre no primeiro mês com corridas e navega somente entre meses com eventos publicados e futuros.
- Formulário de inscrição nos destaques, calendário e cartaz ampliado, no computador e no celular.
- Nome, idade e cidade obrigatórios; equipe opcional; dados validados incluídos na mensagem para o organizador no WhatsApp.
- Inscrições em breve ou encerradas continuam bloqueadas; formulário não grava dados pessoais no servidor.

## 1.5.1 — 2026-12-29

- Calendário no computador em lista de cards retangulares, um abaixo do outro, com cartaz à esquerda e informações ao lado.
- Melhor aproveitamento da largura e agrupamento dos dados, preservando o layout do celular.
- Seleção de evento do Eu Vou em modal pesquisável também no computador, com nome, data e carregamento de mais eventos.

## 1.5.0 — 2026-12-29

- Compartilhamento da arte Eu Vou como PNG com a foto aplicada, pelo menu do celular, incluindo WhatsApp.
- Download e envio liberados somente com foto e composição atual pronta; orientação para navegadores sem suporte a arquivos.
- Botão para compartilhar o evento ao lado da inscrição, com link direto ao mês e aos detalhes do evento.
- Alternativa de copiar o link quando o compartilhamento nativo não está disponível.

## 1.4.1 — 2026-12-29

- Destaques compactos no celular, no tamanho dos cards de fotos, com nome, data, percurso e acesso aos detalhes no calendário.
- Calendário móvel em uma coluna, com dados completos, três eventos por dia e botão para mostrar mais.
- Arte Eu Vou adaptada ao toque, com prévia maior, seleção de evento em modal pesquisável e ações de trocar foto, redefinir e baixar juntas.
- Controles completos e apresentação do computador preservados; cartaz ampliado disponível no botão da imagem.

## 1.4.0 — 2026-12-29

- Publicação do Esporte pelo gestor, com retorno à tela de construção sem perder o conteúdo.
- Rotas públicas de calendário, cartazes, artes Eu Vou e mídias dos eventos publicados.
- Dados dos cards maiores, agrupados e com local completo, incluindo apresentação legível no celular.
- Exemplos de eventos e Instagram restritos às prévias internas.

## 1.3.0 — 2026-12-29

- Calendário esportivo com valor de kit e organizador opcionais.
- Inscrições abertas, em breve ou encerradas; reabertura de lotes sem bloquear as artes Eu Vou.
- Conclusão automática no dia seguinte em Belém, com histórico preservado no gestor e retirada do site.
- Cartaz ampliado com download de imagens enviadas ou URLs HTTPS públicas.
- Molduras Eu Vou com validação estrita de dimensões, erros junto ao campo, prévia e confirmação de salvamento.
- Migrações aditivas para os novos campos, aplicadas inicialmente apenas em desenvolvimento.

## 1.2.0 — 2026-12-29

- Execução local de backend, gestor, agenda e sites com seleção de módulos e atualização ao salvar.
- Perfis isolados e túnel SSH privado da Railway, sem Docker ou servidor PostgreSQL instalado no Mac.
- Prévia completa dos sites em desenvolvimento e homologação, com navegação própria e Instagram simulado.
- Validação do destino do banco e recusa de recursos de teste em produção.
- Cópia transacional do banco por streaming, conferência por tabela, recusa de sobrescrita e mascaramento de campos pessoais na homologação.
- Configuração e documentação dos ambientes separados, branches e registros DNS.

## 1.1.0 — 2026-12-29

- Identidade do produto atualizada para Sistema Gestor - ALPHA SET; versão visível no painel.
- Backend organizado por domínio, integrações, infraestrutura e código compartilhado.
- Frontend organizado em funcionalidades, componentes, hooks, configuração e código do servidor.
- Cliente HTTP e controle de envio de formulários separados dos componentes de interface.
- Prettier, EditorConfig e configurações locais do Cursor/VS Code adicionados.
- Metadados do macOS excluídos da compilação, formatação, pesquisa e visualização do editor.
- Scripts para sincronizar e verificar nomes e versões dos três pacotes e lockfiles.
- README atualizado; manual anterior preservado em `docs/MANUAL-DA-PLATAFORMA.md`.

O histórico funcional anterior, sem uma versão de produto sincronizada, permanece no manual preservado. Esta revisão não atualiza dependências da aplicação nem altera o schema do banco.
