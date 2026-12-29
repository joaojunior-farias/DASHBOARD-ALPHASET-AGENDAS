import test from "node:test";
import assert from "node:assert/strict";
import {
  albumIdentity,
  catalogUrl,
  catalogDate,
  catalogFromHtml,
  albumFromHtml,
  fotopPageAlbums,
  validateCatalogAlbum,
  previewCatalog,
} from "../dist/integrations/album-platforms/catalog.service.js";
const base = "https://alphaset.fotop.com";
const row = {
  title: "CORRE DE QUINTA",
  eventDate: "2026-10-22",
  city: "Barcarena, PA",
  category: "",
  externalUrl: base + "/eventos/corre/e/351532",
  coverUrl: "https://photos.fotop.com/cover.jpg",
  availability: "available",
  availableAt: null,
};
test("identifica o álbum independente da loja e rejeita dashboards", () => {
  assert.equal(albumIdentity(row.externalUrl), "fotop:351532");
  assert.equal(
    albumIdentity("https://esporte.alphasetstudio.com.br/album/2de664-teste?utm_source=x"),
    "banlek:2de664",
  );
  assert.equal(albumIdentity("https://banlek.com/album/2de664-outro"), "banlek:2de664");
  for (const url of [
    "https://banlek.com/dashboard/albums",
    "https://dashboard.fotop.com/painel/meus-eventos",
    "https://banlek.com.evil.test/album/abc",
    "https://user:pass@banlek.com/",
    "http://banlek.com/",
  ])
    assert.equal(catalogUrl(url), null);
  assert.equal(catalogDate("quinta-feira - 22.10.26"), "2026-10-22");
  assert.equal(catalogDate("30/02/2026"), "");
});
test("lê cards públicos sem confundir scripts, logotipo e capa", () => {
  const html = `<meta property="og:image" content="https://example.com/logo.png"><script><a href="/eventos/falso/e/9" class="a-card-evento-home-busca"><b class="card-titulo-evento">Falso</b></a></script><div class="card-evt-busca card-evento-destaque-ativo"><a class="a-card-evento-home-busca" href="/eventos/corre/e/351532"><img src="${row.coverUrl}"><h3 class="card-titulo-evento">CORRE DE QUINTA</h3><span class="card-data-evento">22/10/2026</span><p class="card-cid-evento">Barcarena, PA</p></a></div><a href="/?status=ativo">Ver todos os eventos</a>`;
  const parsed = catalogFromHtml(html, base + "/fotos/");
  assert.deepEqual(parsed.albums, [row]);
  assert.equal(parsed.allUrl, base + "/?status=ativo");
  assert.equal(
    catalogFromHtml(
      '<a href="/album/abc-teste"><h3>Teste</h3><p>Belém</p><p>01/12/2026</p><span>Hyrox</span></a>',
      "https://banlek.com",
    ).albums[0].coverUrl,
    "",
  );
});
test("paginação aproveita apenas metadados de venda no mesmo domínio", () => {
  const raw = [
    {
      id_produtos_eventos: "351532",
      nome: row.title,
      data: row.eventDate,
      cidade: "Barcarena",
      estado: "PA",
      tem_foto_evento: "1",
      qtd_fotos: "300",
      url: "/eventos/corre/e/351532",
      senha: "never-import",
    },
    {
      id_produtos_eventos: "123",
      nome: "Other",
      data: row.eventDate,
      url: "https://other.fotop.com/eventos/x/e/123",
    },
  ];
  const albums = fotopPageAlbums(raw, base);
  assert.equal(albums.length, 1);
  assert.equal(albums[0].city, row.city);
  assert.equal(albums[0].availability, "available");
  assert.equal("senha" in albums[0], false);
  assert.equal(
    albums[0].coverUrl,
    "https://photos.fotop.com/fotos/imagens/produtos_eventos/foto_351532_g.jpg",
  );
});
test("nenhuma foto ou data de evento não confirma publicação", () => {
  const html =
    '<div class="nome-evento-interna"><a>Fotos Teste</a></div><div class="data-local-evento-interna"><span class="data-evento">22.10.26</span><span class="itens-evento">0 fotos</span></div>';
  assert.equal(albumFromHtml(html, row.externalUrl).availability, "unknown");
  assert.equal(validateCatalogAlbum({ ...row, eventDate: "2026-02-30" }), null);
  assert.equal(validateCatalogAlbum({ ...row, availableAt: "2027-01-01T00:00:00Z" }), null);
  assert.equal(
    validateCatalogAlbum({ ...row, availability: "pending", availableAt: "2027-01-01T00:00:00Z" })
      .availableAt,
    "2027-01-01T00:00:00.000Z",
  );
});

test("consulta usa seleção pública de idioma e datas ISO, independente dos rótulos traduzidos", async () => {
  const calls = [];
  const result = await previewCatalog(base + "/fotos/", async (url) => {
    const u = new URL(url);
    calls.push(u);
    if (u.pathname === "/fotos/eventos/busca-eventos/")
      return {
        url,
        type: "application/json",
        body: JSON.stringify([
          {
            id_produtos_eventos: "351532",
            nome: row.title,
            data: row.eventDate,
            cidade: "Barcarena",
            estado: "PA",
            tem_foto_evento: "1",
            qtd_fotos: "300",
            url: "/eventos/corre/e/351532",
          },
        ]),
      };
    if (u.searchParams.get("status") === "ativo")
      return {
        url,
        type: "text/html",
        body: `<div class="card-evt-busca"><a class="a-card-evento-home-busca" href="/eventos/corre/e/351532"><b class="card-titulo-evento">Example</b><span class="card-data-evento">10/22/2026</span></a></div><button class="btn-mais-eventos">More</button><script>var path='/fotos/eventos/busca-eventos/'</script>`,
      };
    return { url, type: "text/html", body: '<a href="/?status=ativo">View all events</a>' };
  });
  assert.equal(calls[0].searchParams.get("lang"), "br");
  assert.equal(calls[1].searchParams.get("lang"), "br");
  assert.equal(calls[2].searchParams.get("pag"), "1");
  assert.equal(result.albums.length, 1);
  assert.equal(result.albums[0].eventDate, "2026-10-22");
  assert.equal(result.hasMore, false);
});
