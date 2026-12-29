import assert from "node:assert/strict";
import test from "node:test";
import {
  instagramFeed,
  instagramPosts,
  mergeInstagramPosts,
} from "../dist/integrations/instagram/instagram.service.js";
import { parseVisualItems } from "../dist/modules/site/site.model.js";

test("coleções validam imagens, links e identificação dos arquivos", () => {
  const row = {
    title: "Banner",
    imageUrl: "/capa-corrida.jpg",
    url: "https://example.com/",
    description: "",
  };
  assert.equal(parseVisualItems(JSON.stringify([row])).length, 1);
  for (const imageUrl of [
    "javascript:alert(1)",
    "http://localhost/image",
    "/api/site/imagem?id=" + "-".repeat(36),
  ]) {
    assert.equal(parseVisualItems(JSON.stringify([{ ...row, imageUrl }])), null);
  }
  assert.equal(parseVisualItems(JSON.stringify([row]), true), null);
  assert.equal(
    parseVisualItems(JSON.stringify([{ ...row, url: "https://www.instagram.com/p/abc/" }]), true)
      .length,
    1,
  );
  assert.equal(parseVisualItems(JSON.stringify(Array(13).fill(row))), null);
});

test("Instagram seleciona imagens e thumbnails válidas, em ordem recente", () => {
  const row = {
    id: "1",
    permalink: "https://www.instagram.com/p/a/",
    media_url: "https://cdn.example.com/image.jpg",
    timestamp: "2026-12-01",
  };
  const posts = instagramPosts({
    data: [
      row,
      {
        ...row,
        id: "2",
        media_type: "VIDEO",
        thumbnail_url: "https://cdn.example.com/thumb.jpg",
        timestamp: "2026-12-02",
      },
      { ...row, id: "3", permalink: "https://evil.example/p/" },
    ],
  });
  assert.deepEqual(
    posts.map((post) => post.id),
    ["2", "1"],
  );
  assert.equal(posts[0].imageUrl, "https://cdn.example.com/thumb.jpg");
});

test("junção de posts próprios e colaborações ordena antes de limitar, sem duplicar", () => {
  const own = Array.from({ length: 12 }, (_, i) => ({
    id: "own-" + i,
    timestamp: `2026-11-${String(12 - i).padStart(2, "0")}T00:00:00Z`,
    caption: "own",
    url: "https://www.instagram.com/p/own/",
    imageUrl: "https://cdn.example.com/own.jpg",
  }));
  const collaborations = Array.from({ length: 12 }, (_, i) => ({
    ...own[0],
    id: "collab-" + i,
    timestamp: `2026-12-${String(22 - i).padStart(2, "0")}T00:00:00Z`,
    collaboration: true,
  }));
  const merged = mergeInstagramPosts(own, collaborations, [own[0]]);
  assert.equal(merged.length, 12);
  assert.deepEqual(
    merged.map((post) => post.id),
    collaborations.map((post) => post.id),
  );
  assert.equal(mergeInstagramPosts([own[0]], [own[0]]).length, 1);
  assert.deepEqual(
    mergeInstagramPosts(
      [{ ...own[0], id: "a", timestamp: "2026-12-22T09:30:00+02:00" }],
      [{ ...own[0], id: "b", timestamp: "2026-12-22T08:00:00Z" }],
    ).map((post) => post.id),
    ["b", "a"],
  );
});

test("conexão do Instagram mantém credenciais no servidor e trata falhas", async () => {
  const previous = { ...process.env };
  try {
    delete process.env.INSTAGRAM_LOGIN_MODE;
    delete process.env.INSTAGRAM_ACCESS_TOKEN;
    delete process.env.INSTAGRAM_ACCOUNT_ID;
    assert.equal((await instagramFeed()).status, "not_configured");
    process.env.INSTAGRAM_ACCESS_TOKEN = "token-de-teste";
    process.env.INSTAGRAM_ACCOUNT_ID = "123456";
    let calls = 0;
    const fetcher = async (url, options) => {
      calls++;
      assert.equal(url.origin, "https://graph.facebook.com");
      assert.ok(
        ["/v27.0/123456/media", "/v27.0/123456/collaborative_media"].includes(url.pathname),
      );
      assert.equal(options.method, "GET");
      assert.equal(url.searchParams.has("access_token"), false);
      assert.equal(options.headers.Authorization, "Bearer token-de-teste");
      return Response.json({ data: [] });
    };
    const feed = await instagramFeed(fetcher);
    assert.equal(feed.status, "connected");
    assert.equal(JSON.stringify(feed).includes("token-de-teste"), false);
    await instagramFeed(fetcher);
    assert.equal(calls, 2);
    process.env.INSTAGRAM_LOGIN_MODE = "instagram";
    let legacyCalls = 0;
    assert.equal(
      (
        await instagramFeed(async (url, options) => {
          legacyCalls++;
          assert.equal(url.origin, "https://graph.instagram.com");
          assert.equal(options.headers.Authorization, "Bearer token-de-teste");
          return Response.json({ data: [] });
        })
      ).status,
      "connected",
    );
    assert.equal(legacyCalls, 1);
    process.env.INSTAGRAM_LOGIN_MODE = "https://outro.example";
    assert.equal((await instagramFeed(fetcher)).status, "error");
    assert.equal(calls, 2);
    process.env.INSTAGRAM_LOGIN_MODE = "unified";
    process.env.INSTAGRAM_ACCESS_TOKEN = "outro-token-de-teste";
    assert.equal(
      (
        await instagramFeed(async () => {
          throw new Error("failure");
        })
      ).status,
      "error",
    );
    process.env.INSTAGRAM_ACCESS_TOKEN = "teste-colaboracoes";
    const item = (id, date, username) => ({
      id,
      caption: id,
      media_type: "IMAGE",
      media_url: "https://cdn.example.com/" + id + ".jpg",
      permalink: "https://www.instagram.com/p/" + id + "/",
      timestamp: date,
      username,
    });
    const merged = await instagramFeed(async (url) =>
      Response.json({
        data: url.pathname.endsWith("/collaborative_media")
          ? [
              item("kid-1", "2026-12-22T10:00:00Z", "dardson_"),
              item("kid-2", "2026-12-22T09:00:00Z", "dardson_"),
              item("runner", "2026-12-22T08:00:00Z", "atleta"),
            ]
          : [item("old", "2026-11-30T08:00:00Z", "alphaset_oficial")],
      }),
    );
    assert.equal(merged.status, "connected");
    assert.equal(merged.includesCollaborations, true);
    assert.deepEqual(
      merged.posts.slice(0, 3).map((post) => post.id),
      ["kid-1", "kid-2", "runner"],
    );
    assert.equal(merged.posts[0].author, "dardson_");
    assert.equal(merged.posts[0].collaboration, true);
    process.env.INSTAGRAM_ACCESS_TOKEN = "teste-falha-parcial";
    const partial = await instagramFeed(async (url) =>
      url.pathname.endsWith("/collaborative_media")
        ? Response.json({ error: "missing" }, { status: 403 })
        : Response.json({ data: [item("own", "2026-12-01", "alphaset_oficial")] }),
    );
    assert.equal(partial.status, "partial");
    assert.equal(partial.includesCollaborations, false);
    assert.deepEqual(
      partial.posts.map((post) => post.id),
      ["own"],
    );
    process.env.INSTAGRAM_ACCESS_TOKEN = "teste-resposta-invalida";
    assert.equal(
      (await instagramFeed(async () => Response.json({ unexpected: true }))).status,
      "error",
    );
    process.env.INSTAGRAM_ACCOUNT_ID = "../../bad";
    assert.equal((await instagramFeed(fetcher)).status, "error");
  } finally {
    for (const key of [
      "INSTAGRAM_ACCESS_TOKEN",
      "INSTAGRAM_ACCOUNT_ID",
      "INSTAGRAM_API_VERSION",
      "INSTAGRAM_LOGIN_MODE",
    ]) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

test("Instagram simulado não acessa a rede e não funciona em produção", async () => {
  const before = { APP_ENV: process.env.APP_ENV, INTEGRATIONS_MODE: process.env.INTEGRATIONS_MODE };
  process.env.APP_ENV = "development";
  process.env.INTEGRATIONS_MODE = "mock";
  try {
    const feed = await instagramFeed(async () => {
      throw new Error("A simulação não deve acessar a rede.");
    });
    assert.equal(feed.simulated, true);
    assert.equal(feed.posts.length, 6);
    process.env.APP_ENV = "production";
    await assert.rejects(instagramFeed(), /não é permitido/);
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
