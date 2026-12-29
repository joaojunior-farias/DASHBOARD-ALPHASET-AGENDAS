import assert from "node:assert/strict";
import test from "node:test";
import { parseVisualItems } from "../dist/modules/site/site.model.js";

test("carrossel de trabalhos aceita 15 mídias, mantendo os limites das outras coleções", () => {
  const item = {
    title: "Cobertura Alpha",
    description: "",
    imageUrl: "https://example.com/slow.mp4",
    url: "",
  };
  const rows = Array.from({ length: 15 }, () => item);
  assert.equal(parseVisualItems(JSON.stringify(rows), false, 15).length, 15);
  assert.equal(parseVisualItems(JSON.stringify([...rows, item]), false, 15), null);
  assert.equal(parseVisualItems(JSON.stringify(rows)), null);
  assert.equal(parseVisualItems(JSON.stringify(rows.slice(0, 12))).length, 12);
  assert.equal(
    parseVisualItems(JSON.stringify([{ ...item, imageUrl: "javascript:alert(1)" }]), false, 15),
    null,
  );
});
