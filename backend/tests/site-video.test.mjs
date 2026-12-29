import assert from "node:assert/strict";
import test from "node:test";
import {
  maxSiteVideoBytes,
  siteVideoId,
  validVideoFile,
  videoByteRange,
} from "../dist/modules/site/media/video.model.js";
import { effectiveSiteSettings, parseVisualItems } from "../dist/modules/site/site.model.js";
const id = "12345678-abcd-abcd-abcd-123456789abc",
  url = "/api/site/video?id=" + id;

test("vídeos validam formato, tamanho e identificadores locais sem aceitar rotas arbitrárias", () => {
  const mp4 = Buffer.alloc(32);
  mp4.writeUInt32BE(24);
  mp4.write("ftyp", 4);
  mp4.write("isom", 8);
  const webm = Buffer.alloc(32);
  Buffer.from([0x1a, 0x45, 0xdf, 0xa3]).copy(webm);
  webm.write("webm", 8);
  assert.equal(validVideoFile(mp4, "video/mp4"), true);
  assert.equal(validVideoFile(webm, "video/webm"), true);
  for (const [data, mime] of [
    [mp4, "video/webm"],
    [webm, "video/mp4"],
    [mp4, "text/html"],
    [mp4.subarray(0, 20), "video/mp4"],
  ])
    assert.equal(validVideoFile(data, mime), false);
  mp4.writeUInt32BE(999);
  assert.equal(validVideoFile(mp4, "video/mp4"), false);
  assert.equal(maxSiteVideoBytes, 100000000);
  assert.equal(siteVideoId(url), id);
  for (const value of [
    url + "&admin=1",
    "https://example.com" + url,
    "/api/site/video?id=invalid",
    "//example.com" + url,
  ])
    assert.equal(siteVideoId(value), null);
});
test("busca no vídeo respeita intervalos HTTP, sufixos e limites de bytes", () => {
  for (const [header, expected] of [
    [null, { start: 0, end: 99 }],
    ["bytes=0-1", { start: 0, end: 1 }],
    ["bytes=90-", { start: 90, end: 99 }],
    ["bytes=-10", { start: 90, end: 99 }],
    ["bytes=-200", { start: 0, end: 99 }],
    ["bytes=90-200", { start: 90, end: 99 }],
  ])
    assert.deepEqual(videoByteRange(header, 100), expected);
  for (const value of [
    "bytes=100-",
    "bytes=5-4",
    "bytes=-0",
    "bytes=-",
    "bytes=0-1,4-8",
    "items=0-9",
    "bytes=999999999999999999999-",
    "bytes=0-999999999999999999999",
  ])
    assert.equal(videoByteRange(value, 100), null);
});
test("vídeo enviado só pode ser usado nos trabalhos; conteúdo da prévia permanece privado", () => {
  const item = { title: "Slow motion", description: "", imageUrl: url, url: "" },
    items = JSON.stringify([item]);
  assert.deepEqual(parseVisualItems(items, false, 15, true), [item]);
  assert.equal(parseVisualItems(items), null);
  assert.equal(parseVisualItems(items, true, 15, true), null);
  assert.equal(effectiveSiteSettings({ sportsWorkItems: items }, true).sportsWorkItems, "[]");
  assert.equal(effectiveSiteSettings({ sportsWorkItems: items }, false).sportsWorkItems, items);
});
