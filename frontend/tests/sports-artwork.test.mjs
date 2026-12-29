import assert from "node:assert/strict";
import test from "node:test";
import {
  artworkFileError,
  artworkSize,
  initialAdjustment,
  photoPlacement,
} from "../src/features/public-site/sports/sports-artwork-model.ts";
test("arte exporta Stories 9:16 e Feed 4:5 sem distorcer a foto", () => {
  assert.deepEqual(artworkSize("story"), { width: 1080, height: 1920 });
  assert.deepEqual(artworkSize("feed"), { width: 1080, height: 1350 });
  const p = photoPlacement({ width: 2000, height: 1000 }, "story", initialAdjustment);
  assert.equal(p.width / p.height, 2);
  assert.equal(p.height, 1920);
  assert.equal(p.x, 540);
  assert.equal(p.y, 960);
  const moved = photoPlacement({ width: 1000, height: 2000 }, "feed", {
    zoom: 2,
    rotation: 90,
    x: 0.1,
    y: -0.1,
  });
  assert.equal(moved.width, 2160);
  assert.equal(moved.x, 648);
  assert.equal(moved.y, 540);
  assert.equal(moved.rotation, Math.PI / 2);
});
test("foto do atleta limita tamanho e formatos locais", () => {
  assert.equal(artworkFileError({ type: "image/jpeg", size: 15_000_000 }), "");
  assert.match(artworkFileError({ type: "image/png", size: 15_000_001 }), /15 MB/);
  assert.match(artworkFileError({ type: "image/svg+xml", size: 100 }), /JPG/);
  assert.match(artworkFileError({ type: "image/webp", size: 0 }), /vazia/);
});
