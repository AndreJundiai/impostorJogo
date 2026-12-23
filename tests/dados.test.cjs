// Valida o banco de palavras: formato, quantidade de dicas, duplicadas e dicas que entregam a palavra.
const test = require("node:test");
const assert = require("node:assert");
global.window = {};
require("../js/palavras.js");
const CATS = window.CATEGORIAS;

const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const palavras = [];
for (const c of CATS) for (const linha of c.palavras) {
  const i = linha.indexOf(":");
  palavras.push({ cat: c.id, palavra: linha.slice(0, i).trim(), dicas: linha.slice(i + 1).split(",").map(s => s.trim()).filter(Boolean), linha });
}

test("categorias têm id, nome, ícone e pelo menos 15 palavras", () => {
  const ids = new Set();
  for (const c of CATS) {
    assert.ok(c.id && c.nome && c.icone, `categoria incompleta: ${JSON.stringify(c.id)}`);
    assert.ok(!ids.has(c.id), `id repetido: ${c.id}`); ids.add(c.id);
    assert.ok(c.palavras.length >= 15, `${c.id} tem só ${c.palavras.length} palavras`);
  }
});

test("toda linha tem o formato 'Palavra: dica, dica, dica'", () => {
  for (const p of palavras) {
    assert.ok(p.palavra.length > 0, `sem palavra: ${p.linha}`);
    assert.ok(p.dicas.length >= 3, `${p.palavra} tem menos de 3 dicas`);
  }
});

test("nenhuma palavra se repete entre temas", () => {
  const vistos = new Map();
  const dup = [];
  for (const p of palavras) {
    const k = norm(p.palavra);
    if (vistos.has(k)) dup.push(`${p.palavra} (${vistos.get(k)} e ${p.cat})`);
    vistos.set(k, p.cat);
  }
  assert.deepStrictEqual(dup, []);
});

test("nenhuma dica entrega a palavra", () => {
  const ruins = [];
  for (const p of palavras) {
    const partes = norm(p.palavra).split(/[\s-]+/).filter(x => x.length > 3);
    for (const d of p.dicas) if (partes.some(x => norm(d).includes(x))) ruins.push(`${p.palavra} → ${d}`);
  }
  assert.deepStrictEqual(ruins, []);
});

test("dicas de uma palavra não se repetem", () => {
  for (const p of palavras) assert.strictEqual(new Set(p.dicas.map(norm)).size, p.dicas.length, `dica repetida em ${p.palavra}`);
});
