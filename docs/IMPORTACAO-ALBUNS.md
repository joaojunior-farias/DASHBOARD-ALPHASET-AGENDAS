# Catálogo esportivo

Em Gestão do Esporte → Álbuns de fotos → Importar catálogo, use o endereço público da loja ou de um álbum. Links de dashboard não são links de venda.

A Fotop fornece dados no HTML público. A consulta segue “Ver todos os eventos” e a paginação pública anunciada nessa página, com limite de 500 álbuns e 30 segundos. Revise a seleção, os dados e a opção de disponibilizar na prévia antes de importar. O campo categoria pode ficar vazio quando a origem não informa.

A Banlek pode responder com um bloqueio de automação (202/403/429). Nesse caso o servidor para. Não são usadas credenciais, cookies, endpoints privados ou formas de contornar o bloqueio. É possível coletar os cards públicos pelo navegador e trazer os dados em um catálogo JSON (arquivo ou texto), ou cadastrar manualmente. Essa coleta pelo navegador é assistida; não há sincronização contínua da Banlek.

Formato do arquivo:

```json
{
  "albums": [
    {
      "title": "Nome da prova",
      "eventDate": "2026-12-27",
      "city": "Barcarena, PA",
      "category": "Corrida",
      "externalUrl": "https://esporte.alphasetstudio.com.br/album/2de664-simulacao-hyrox-vila-box",
      "coverUrl": "",
      "availability": "unknown",
      "availableAt": null
    }
  ]
}
```

Cada lote aceita 100 álbuns. A tela divide seleções maiores em lotes. Duplicados são reconhecidos pelo ID da plataforma, inclusive com outro domínio de loja; os cadastros existentes são preservados. Repetir a importação cadastra apenas os novos, sem atualizar os anteriores.

Na vitrine, os álbuns seguem a data do evento, do mais recente ao mais antigo. A busca aceita nome, cidade e data; o filtro de data usa o dia do evento.

“Na vitrine” controla se o card aparece. A disponibilidade na plataforma é independente: disponível, aguardando publicação ou não confirmada. A data da prova não confirma publicação. Um horário previsto pode mostrar contagem regressiva; ao vencer, permanece aguardando confirmação, sem liberar o link automaticamente. Não há monitoramento contínuo das liberações nas plataformas.

As imagens continuam hospedadas nas plataformas de origem; alterações ou remoções por elas podem exigir uma nova capa. Nenhuma foto de venda é copiada para o banco da Alpha.

O filtro “Plataforma” mostra Todos, Banlek ou Fotop e funciona junto com a busca por nome/data, no gestor e na prévia esportiva. Ao trocar o filtro, a navegação volta à primeira página.

Para obter um arquivo dos dados já cadastrados, filtre por Banlek ou Fotop e clique em **Baixar catálogo JSON**. A exportação considera os filtros e todas as páginas da lista, incluindo rascunhos. Contém apenas os campos de catálogo aceitos pelo importador; capas enviadas diretamente ao sistema não são incorporadas no arquivo. Isso não coleta álbuns novos da plataforma. Para novos álbuns, cole o link público em Importar catálogo ou em Novo álbum. Se houver bloqueio pela plataforma, use cadastro manual ou coleta assistida pelo navegador.

Para atualizar vários álbuns, marque as caixas dos cards, use **Selecionar página atual** ou **Selecionar todos os resultados**. A seleção de página acrescenta seus álbuns à seleção anterior; mudar os filtros limpa a seleção. Escolha a publicação na página e a disponibilidade para venda, depois clique em **Aplicar a N álbuns**. A opção “Não alterar” preserva aquele campo. O lote aceita até 1.000 álbuns e é aplicado por inteiro; se algum cadastro tiver sido alterado ou excluído, nenhum é modificado e é necessário recarregar a lista. Marcar disponível remove a contagem de liberação prevista. A operação atualiza apenas os cards da Alpha Set; a venda e a ativação na Banlek/Fotop continuam sob controle da plataforma.
