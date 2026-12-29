import assert from "node:assert/strict";
import test from "node:test";
import {
  sportsEvents,
  normalizeSearch,
  contactWhatsapp,
  instagramHandle,
} from "../src/features/public-site/sports/sports-model.ts";

test("prévia acrescenta exemplos sem misturar Studio ou rascunhos", () => {
  const rows = [
    { id: "real", segment: "sports", published: true },
    { id: "studio", segment: "studio", published: true },
    { id: "draft", segment: "sports", published: false },
  ];
  assert.deepEqual(
    sportsEvents(rows, false).map((row) => row.id),
    ["real"],
  );
  const examples = sportsEvents(rows, true);
  assert.equal(examples.length, 13);
  assert.equal(examples.filter((row) => row.demo).length, 12);
  assert.equal(rows.length, 3);
  assert.equal(normalizeSearch("Superação"), "superacao");
});

test("contato prepara somente nome, assunto e mensagem para WhatsApp", () => {
  const url = new URL(
    contactWhatsapp("5591999999999", " João ", "Parceria", " Quero conversar & planejar. "),
  );
  assert.equal(url.origin, "https://wa.me");
  assert.equal(url.pathname, "/5591999999999");
  assert.equal(
    url.searchParams.get("text"),
    "Olá, Alpha Set!\n\nNome: João\nAssunto: Parceria\n\nQuero conversar & planejar.",
  );
  assert.equal(instagramHandle("https://www.instagram.com/alphaset_oficial/"), "@alphaset_oficial");
});

test("álbuns usam data do evento, busca brasileira e identidade da plataforma", async () => {
  const { matchesAlbum, albumKey, releaseCountdown } =
    await import("../src/features/public-site/sports/sports-model.ts");
  const rows = [
    {
      id: "old",
      segment: "sports",
      published: true,
      eventDate: "2026-11-01",
      title: "Antigo",
      featured: true,
      sortOrder: -10,
    },
    {
      id: "new",
      segment: "sports",
      published: true,
      eventDate: "2026-12-27",
      title: "Simulação HYROX",
      city: "Barcarena",
      category: "Hyrox",
    },
  ];
  assert.deepEqual(
    sportsEvents(rows, false).map((r) => r.id),
    ["new", "old"],
  );
  assert.equal(matchesAlbum(rows[1], "simulacao", ""), true);
  assert.equal(matchesAlbum(rows[1], "27/12/2026", "2026-12-27"), true);
  assert.equal(matchesAlbum(rows[1], "", "2026-12-26"), false);
  assert.equal(
    albumKey("https://banlek.com/album/2de664-x"),
    albumKey("https://esporte.alphasetstudio.com.br/album/2de664-y"),
  );
  const now = Date.parse("2026-12-27T12:00:00Z");
  assert.equal(releaseCountdown("2026-12-28T13:02:03Z", now), "1d 01:02:03");
  assert.equal(releaseCountdown("2026-12-26T12:00:00Z", now), "");
});

test("plataforma combina com nome e data, reconhecendo o domínio personalizado da Banlek", async () => {
  const { albumPlatform, matchesAlbum } =
    await import("../src/features/public-site/sports/sports-model.ts");
  const banlek = {
    title: "Simulação HYROX",
    eventDate: "2026-12-27",
    city: "Barcarena",
    category: "Hyrox",
    externalUrl: "https://esporte.alphasetstudio.com.br/album/2de664-simulacao",
  };
  const fotop = { ...banlek, externalUrl: "https://alphaset.fotop.com/events/treino/e/351532" };
  assert.equal(albumPlatform(banlek), "Banlek");
  assert.equal(albumPlatform(fotop), "Fotop");
  assert.equal(matchesAlbum(banlek, "simulacao", "2026-12-27", "Banlek"), true);
  assert.equal(matchesAlbum(banlek, "", "2026-12-27", "Fotop"), false);
  assert.equal(matchesAlbum(fotop, "barcarena", "", "Fotop"), true);
  assert.equal(matchesAlbum(fotop, "", "2026-12-26", "Fotop"), false);
  assert.equal(
    albumPlatform({ ...banlek, externalUrl: "https://banlek.com.evil.test/album/1-x" }),
    "",
  );
  assert.equal(matchesAlbum({ ...banlek, externalUrl: "", demo: true }, "", "", "Banlek"), false);
});

test("JSON exporta todos os selecionados por filtro, só com campos públicos de catálogo", async () => {
  const { albumCatalog, matchesAlbum } =
    await import("../src/features/public-site/sports/sports-model.ts");
  const base = {
    id: "1",
    title: "Álbum",
    eventDate: "2026-12-27",
    city: "Barcarena",
    category: "Hyrox",
    segment: "sports",
    published: false,
    externalUrl: "https://banlek.com/album/2de664-x",
    coverRemoteUrl: "https://example.com/cover.png",
    coverUrl: "/api/site/imagem?id=123",
    coverAssetId: "123",
    version: 9,
    privateNote: "not-exported",
  };
  const rows = [
    base,
    { ...base, id: "2", externalUrl: "https://alphaset.fotop.com/events/x/e/351532" },
    { ...base, id: "3", segment: "studio" },
    { ...base, id: "4", externalUrl: "https://example.com/gallery" },
  ];
  const selected = rows.filter((row) => matchesAlbum(row, "", "", "Banlek"));
  const result = JSON.parse(JSON.stringify(albumCatalog(selected)));
  assert.equal(result.albums.length, 1);
  assert.deepEqual(result.albums[0], {
    title: "Álbum",
    eventDate: "2026-12-27",
    city: "Barcarena",
    category: "Hyrox",
    externalUrl: base.externalUrl,
    coverUrl: base.coverRemoteUrl,
    availability: "unknown",
    availableAt: null,
  });
  assert.equal(albumCatalog(rows).albums.length, 2);
  assert.equal(albumCatalog([{ ...base, coverRemoteUrl: "" }]).albums[0].coverUrl, "");
  assert.equal(
    albumCatalog([{ ...base, availability: "pending", availableAt: "2026-12-28T12:00:00Z" }])
      .albums[0].availableAt,
    "2026-12-28T12:00:00Z",
  );
});
