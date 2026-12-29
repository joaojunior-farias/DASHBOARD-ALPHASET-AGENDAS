import assert from "node:assert/strict";
import test from "node:test";
import {
  createArtworkFile,
  artworkFilename,
} from "../src/features/public-site/sports/sports-artwork-export.ts";
import {
  shareArtworkFile,
  shareEventLink,
} from "../src/features/public-site/sports/sports-sharing-model.ts";

const filename = artworkFilename("2º TREINÃO / Caripi", "story");
const png = new File(["png composto"], filename, { type: "image/png" });
test("download e compartilhamento recusam moldura sem foto antes de gerar qualquer arquivo", async () => {
  let touched = false;
  const canvas = {
    toBlob() {
      touched = true;
    },
  };
  await assert.rejects(
    createArtworkFile(canvas, { hasPhoto: false, frameReady: true, filename }),
    /foto/,
  );
  await assert.rejects(
    createArtworkFile(canvas, { hasPhoto: true, frameReady: false, filename }),
    /moldura/,
  );
  assert.equal(touched, false);
  let called = false;
  const browser = {
    canShare() {
      called = true;
      return true;
    },
    async share() {
      called = true;
    },
  };
  await assert.rejects(shareArtworkFile(png, false, browser), /foto/);
  await assert.rejects(shareArtworkFile(null, true, browser), /foto/);
  assert.equal(called, false);
});
test("exportação usa o canvas composto e gera um arquivo PNG com nome e formato do evento", async () => {
  const file = await createArtworkFile(
    {
      toBlob(callback, type) {
        assert.equal(type, "image/png");
        callback(new Blob(["composição final"], { type }));
      },
    },
    { hasPhoto: true, frameReady: true, filename },
  );
  assert.equal(file.type, "image/png");
  assert.equal(file.name, filename);
  assert.equal(await file.text(), "composição final");
  assert.match(file.name, /TREINAO-Caripi-story.png$/);
  assert.match(artworkFilename("EVENTO", "feed"), /-feed.png$/);
  await assert.rejects(
    createArtworkFile(
      {
        toBlob(callback) {
          callback(null);
        },
      },
      { hasPhoto: true, frameReady: true, filename },
    ),
    /gerar/,
  );
});
test("envio compartilha o arquivo da arte, sem URL, link da moldura ou substituição por texto", async () => {
  let shared;
  const result = await shareArtworkFile(png, true, {
    canShare(data) {
      assert.deepEqual(Object.keys(data), ["files"]);
      return true;
    },
    async share(data) {
      shared = data;
    },
  });
  assert.equal(result, "shared");
  assert.deepEqual(shared, { files: [png] });
  assert.equal(shared.files[0], png);
  assert.equal(shared.url, undefined);
  assert.equal(shared.text, undefined);
});
test("navegador sem suporte não tenta enviar link; cancelamento não vira erro de envio", async () => {
  let called = false;
  assert.equal(await shareArtworkFile(png, true, {}), "unavailable");
  assert.equal(
    await shareArtworkFile(png, true, {
      canShare() {
        return false;
      },
      async share() {
        called = true;
      },
    }),
    "unavailable",
  );
  assert.equal(called, false);
  assert.equal(
    await shareArtworkFile(png, true, {
      canShare() {
        return true;
      },
      async share() {
        throw new DOMException("cancelado", "AbortError");
      },
    }),
    "cancelled",
  );
  await assert.rejects(
    shareArtworkFile(png, true, {
      canShare() {
        return true;
      },
      async share() {
        throw new Error("falha real");
      },
    }),
    /falha real/,
  );
});

test("compartilhamento do evento conserva o link completo e oferece cópia sem confundir cancelamento", async () => {
  const data = {
    title: "TREINÃO",
    text: "TREINÃO • 07/01/2027",
    url: "https://alphasetstudio.com.br/esporte/calendario?evento=abc#evento-abc",
  };
  let payload;
  assert.equal(
    await shareEventLink(data, {
      async share(value) {
        payload = value;
      },
    }),
    "shared",
  );
  assert.deepEqual(payload, data);
  assert.equal(await shareEventLink(data, {}), "copy");
  assert.equal(
    await shareEventLink(data, {
      async share() {
        throw new DOMException("cancelado", "AbortError");
      },
    }),
    "cancelled",
  );
  assert.equal(
    await shareEventLink(data, {
      async share() {
        throw new Error("não suportado");
      },
    }),
    "copy",
  );
});
