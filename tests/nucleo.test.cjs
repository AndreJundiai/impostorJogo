// Testes unitários das regras puras do jogo (js/nucleo.js).
const test = require("node:test");
const assert = require("node:assert");
const N = require("../js/nucleo.js");

// gerador pseudoaleatório com semente, para os testes serem reproduzíveis
const semente = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };

test("acertouPalavra: tolerante a acento, maiúscula, espaço, hífen, plural e 1 letra", () => {
  const sim = [["pao de queijo", "Pão de queijo"], ["PIZZA", "Pizza"], ["pizzas", "Pizza"], ["piza", "Pizza"],
    ["hamburger", "Hambúrguer"], ["cachorro quente", "Cachorro-quente"], ["chocolat", "Chocolate"], ["  Açaí ", "Açaí"]];
  const nao = [["gato", "Pato"], ["", "Pizza"], ["sol", "Sal"], ["banana", "Maçã"], ["choco", "Chocolate"], [null, "Pizza"]];
  for (const [c, p] of sim) assert.ok(N.acertouPalavra(c, p), `${c} deveria valer para ${p}`);
  for (const [c, p] of nao) assert.ok(!N.acertouPalavra(c, p), `${c} não deveria valer para ${p}`);
});

test("ordemEmRoda começa no sorteado e dá a volta", () => {
  assert.deepStrictEqual(N.ordemEmRoda(["a", "b", "c", "d"], 2), ["c", "d", "a", "b"]);
  assert.deepStrictEqual(N.ordemEmRoda(["a", "b", "c"], 0), ["a", "b", "c"]);
});

test("maxImpostores mantém os impostores em minoria", () => {
  assert.deepStrictEqual([3, 4, 5, 6, 7, 10].map(N.maxImpostores), [1, 1, 2, 2, 3, 4]);
});

test("rodízio justo: a diferença de vezes como impostor entre jogadores nunca passa de 1", () => {
  for (const [n, k] of [[3, 1], [5, 1], [5, 2], [7, 2], [7, 3], [10, 4]]) {
    const aleatorio = semente(n * 10 + k);
    const todos = Array.from({ length: n }, (_, i) => "j" + i);
    const vezes = Object.fromEntries(todos.map(id => [id, 0]));
    let fila = [], anteriores = [];
    for (let rodada = 0; rodada < 60; rodada++) {
      const r = N.proximosImpostores({ fila, todos, ativos: todos, anteriores, k, aleatorio });
      assert.strictEqual(r.escolhidos.length, k);
      assert.strictEqual(new Set(r.escolhidos).size, k, "sem repetir na mesma rodada");
      r.escolhidos.forEach(id => vezes[id]++);
      const v = Object.values(vezes);
      assert.ok(Math.max(...v) - Math.min(...v) <= 1, `${n} jogadores/${k} imp.: injusto na rodada ${rodada}: ${JSON.stringify(vezes)}`);
      fila = r.fila; anteriores = r.escolhidos;
    }
  }
});

test("rodízio: ninguém é impostor duas rodadas seguidas quando a fila recomeça", () => {
  const aleatorio = semente(7);
  const todos = ["a", "b", "c", "d"];
  let fila = [], anteriores = [];
  for (let i = 0; i < 200; i++) {
    const r = N.proximosImpostores({ fila, todos, ativos: todos, anteriores, k: 1, aleatorio });
    assert.ok(!anteriores.includes(r.escolhidos[0]), "repetiu seguido");
    fila = r.fila; anteriores = r.escolhidos;
  }
});

test("rodízio: quem está desconectado guarda o lugar; quem entra depois também é sorteado", () => {
  const todos = ["a", "b", "c", "d"];
  let r = N.proximosImpostores({ fila: ["a", "b", "c", "d"], todos, ativos: ["b", "c", "d"], k: 1 });
  assert.deepStrictEqual(r.escolhidos, ["b"]);
  assert.ok(r.fila.includes("a"), "a continua na fila");
  r = N.proximosImpostores({ fila: r.fila, todos, ativos: todos, k: 1 });
  assert.deepStrictEqual(r.escolhidos, ["a"], "a volta e é o próximo");
  // jogador novo (e) que não está na fila entra no próximo ciclo completo (no app ele já entra na fila na hora)
  const todos2 = [...todos, "e"];
  for (let sem = 1; sem <= 20; sem++) {
    let fila = ["c", "d"], vistos = [];
    for (let i = 0; i < 2 + todos2.length; i++) {
      const x = N.proximosImpostores({ fila, todos: todos2, ativos: todos2, k: 1, aleatorio: semente(sem) });
      vistos.push(x.escolhidos[0]); fila = x.fila;
    }
    assert.ok(vistos.includes("e"), `semente ${sem}: ${vistos}`);
  }
});

test("apurar: mais votados acusados; empate na fronteira protege", () => {
  const P = ["a", "b", "c", "d"];
  assert.deepStrictEqual(N.apurar(P, { a: ["b"], c: ["b"], d: ["a"], b: ["a"] }, 1).acusados, [], "empate 2x2");
  const r = N.apurar(P, { a: ["b"], c: ["b"], d: ["b"], b: ["a"] }, 1);
  assert.deepStrictEqual(r.acusados, ["b"]); assert.strictEqual(r.contagem.b, 3); assert.strictEqual(r.empate, false);
  assert.deepStrictEqual(N.apurar(P, {}, 1).acusados, [], "sem votos ninguém é acusado");
  assert.deepStrictEqual(N.apurar(P, { a: ["b", "c"], b: ["c", "d"], c: ["b", "d"], d: ["b", "c"] }, 2).acusados.sort(), ["b", "c"]);
  assert.deepStrictEqual(N.apurar(P, { a: ["zz"] }, 1).acusados, [], "voto em id inexistente é ignorado");
});

test("lerBanco e esc", () => {
  const b = N.lerBanco([{ id: "x", nome: "X", icone: "*", palavras: ["Pão de queijo: Minas, café, redondo"] }]);
  assert.deepStrictEqual(b[0].palavras[0], { palavra: "Pão de queijo", dicas: ["Minas", "café", "redondo"] });
  assert.strictEqual(N.esc(`<b a="1">'&`), "&lt;b a=&quot;1&quot;&gt;&#39;&amp;");
});
