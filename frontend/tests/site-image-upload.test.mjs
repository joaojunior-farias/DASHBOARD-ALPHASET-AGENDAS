import assert from "node:assert/strict";
import test from "node:test";
import { siteImageLayout } from "../src/features/site-management/site-image-model.ts";
test("molduras exigem medidas exatas e explicam o tamanho recebido e o necessário", () => {
  for (const [source, format, expected, received] of [
    [{ width: 941, height: 1672 }, "story", "1080 × 1920", "941 × 1672"],
    [{ width: 1122, height: 1402 }, "feed", "1080 × 1350", "1122 × 1402"],
    [{ width: 1080, height: 1350 }, "story", "1080 × 1920", "1080 × 1350"],
    [{ width: 1920, height: 1080 }, "feed", "1080 × 1350", "1920 × 1080"],
  ]) {
    assert.throws(
      () => siteImageLayout(source, format),
      (error) => {
        assert.match(error.message, /não está nas medidas adequadas/);
        assert.ok(error.message.includes(expected));
        assert.ok(error.message.includes(received));
        return true;
      },
    );
  }
});
test("molduras válidas não são redimensionadas e apenas capas comuns mantêm redução", () => {
  for (const [format, height] of [
    ["story", 1920],
    ["feed", 1350],
  ])
    assert.deepEqual(siteImageLayout({ width: 1080, height }, format), {
      width: 1080,
      height,
      drawWidth: 1080,
      drawHeight: height,
      x: 0,
      y: 0,
    });
  assert.throws(() => siteImageLayout({ width: 0, height: 1080 }, "feed"), /imagem válida/);
  assert.throws(() => siteImageLayout({ width: 10000, height: 10000 }), /50 megapixels/);
  const cover = siteImageLayout({ width: 4000, height: 2000 });
  assert.equal(cover.width, 1600);
  assert.equal(cover.height, 800);
});
