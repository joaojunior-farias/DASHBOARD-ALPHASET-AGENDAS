import assert from "node:assert/strict";
import test from "node:test";
import {
  posterMime,
  posterFilename,
  posterTarget,
} from "../dist/modules/site/calendar/calendar-poster.service.js";
test("cartaz baixa apenas imagens e usa nome seguro com extensão correspondente", () => {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFlsAAAAASUVORK5CYII=",
    "base64",
  );
  assert.equal(posterMime(png), "image/png");
  assert.equal(posterMime(Buffer.from("<html>cartaz</html>")), null);
  assert.equal(posterMime(png.subarray(0, 8)), null);
  assert.equal(
    posterFilename('Corrida da família / 7º lote\r\n"', "image/png"),
    "cartaz-Corrida-da-familia-7o-lote.png",
  );
  assert.equal(posterFilename("///", "image/webp"), "cartaz-evento.webp");
});
test("cartaz remoto resolve apenas HTTPS público, antes de iniciar a conexão", async () => {
  const resolve = async (host, options) => {
    assert.equal(host, "example.com");
    assert.equal(options.family, 4);
    return [{ address: "8.8.8.8", family: 4 }];
  };
  const target = await posterTarget("https://example.com/cartaz.png", resolve);
  assert.equal(target.address, "8.8.8.8");
  assert.equal(target.url.hostname, "example.com");
  for (const url of [
    "http://example.com/x",
    "https://localhost/x",
    "https://127.0.0.1/x",
    "https://user:pass@example.com/x",
  ])
    await assert.rejects(posterTarget(url, resolve));
  for (const address of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.0.1", "::1"])
    await assert.rejects(
      posterTarget("https://example.com/x", async () => [{ address, family: 4 }]),
    );
  await assert.rejects(posterTarget("https://example.com/x", async () => []));
});
