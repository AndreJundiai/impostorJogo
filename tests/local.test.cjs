// Testes de navegador do modo "num celular só".
const test = require("node:test");
const assert = require("node:assert");
const A = require("./ajuda.cjs");

const NOMES = ["Ana", "Bruno", "Carla", "Davi", "Edu"];

test("modo local", { skip: !A.playwright && "Playwright não instalado" }, async t => {
  const nav = await A.abrirNavegador();
  t.after(() => nav.fechar());

  await t.test("rodadas: impostor muda, ordem em roda e pontos certos", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await A.adicionarJogadores(p, NOMES);
    await p.click('[data-acao="comecar"]');
    const vistos = new Set();
    for (let rod = 0; rod < 5; rod++) {
      const { ordem, impostores, palavra } = await A.revelarTodos(p);
      assert.strictEqual(impostores.length, 1, "um impostor por rodada");
      assert.ok(palavra, "inocentes recebem a palavra");
      assert.ok(!vistos.has(impostores[0]), `impostor repetido antes de todos: ${impostores[0]}`);
      vistos.add(impostores[0]);
      // ordem em roda: começa em alguém e segue a ordem de entrada
      const ini = NOMES.indexOf(ordem[0]);
      assert.deepStrictEqual(ordem, NOMES.slice(ini).concat(NOMES.slice(0, ini)));
      const falas = await A.falarTodos(p);
      assert.deepStrictEqual(falas, ordem, "falas seguem a mesma ordem");
      await p.click('[data-acao="ir-votacao"]');
      const imp = impostores[0];
      // todos votam no impostor (o próprio impostor vota no primeiro da lista)
      await A.votarTodos(p, ops => (ops.includes(imp) ? imp : ops[0]));
      assert.match(await p.textContent(".resultado-titulo"), /descoberto/);
      assert.ok(!(await p.$('[data-acao="ir-chute"]')), "impostor descoberto não tem bônus");
      await p.click('[data-acao="placar"]');
      if (rod < 4) await p.click('[data-acao="proxima"]');
    }
    assert.strictEqual(vistos.size, 5, "todos foram impostor uma vez");
    // cada inocente: +1 voto certo +1 todos pegos, em 4 rodadas = 8; impostor descoberto = 0
    const pl = await A.placar(p);
    for (const j of pl) assert.strictEqual(j.pontos, 8, `${j.nome} deveria ter 8`);
    await p.click('[data-acao="final"]');
    assert.match(await p.textContent(".campeao"), /Empate/);
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("bônus: só o impostor que escapou escreve a palavra", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await A.adicionarJogadores(p, NOMES.slice(0, 4));
    await p.click('[data-acao="comecar"]');
    for (const modo of ["certo", "errado", "pular"]) {
      const { impostores, palavra } = await A.revelarTodos(p);
      const imp = impostores[0];
      await A.falarTodos(p);
      await p.click('[data-acao="ir-votacao"]');
      // todos votam no mesmo inocente para o impostor escapar
      const inocente = NOMES.slice(0, 4).find(n => n !== imp);
      await A.votarTodos(p, ops => (ops.includes(inocente) ? inocente : ops.find(o => o !== imp)));
      assert.ok(!(await p.textContent("#app")).includes(palavra), "palavra escondida antes do bônus");
      await p.click('[data-acao="ir-chute"]');
      await p.click('[data-acao="abrir-chute"]');
      assert.ok(!(await p.textContent("#app")).includes(palavra), "palavra escondida no formulário");
      if (modo === "certo") { await p.fill("#fChute", palavra.toUpperCase()); await p.click("#app button[type=submit]"); }
      else if (modo === "errado") { await p.fill("#fChute", "zzzzzz"); await p.click("#app button[type=submit]"); }
      else await p.click('[data-acao="pular-chute"]');
      const titulo = await p.textContent(".resultado-titulo");
      assert.match(titulo, modo === "certo" ? /Acertou/ : modo === "errado" ? /Errou/ : /arriscar/);
      await p.click('[data-acao="prox-chute"]');
      const pts = (await A.placar(p)).find(j => j.nome === imp);
      const ganhos = await p.$$eval(".placar li", ls => ls.map(l => l.textContent));
      assert.ok(ganhos.some(g => g.includes(imp) && g.includes(modo === "certo" ? "+5" : "+3")), `ganho do impostor (${modo})`);
      assert.ok(pts.pontos >= 3);
      await p.click('[data-acao="proxima"]');
    }
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("estado sobrevive a recarregar a página", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await A.adicionarJogadores(p, NOMES.slice(0, 3));
    await p.click('[data-acao="comecar"]');
    const antes = (await p.textContent(".nome-grande")).trim();
    await p.reload();
    assert.strictEqual((await p.textContent(".nome-grande")).trim(), antes);
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("entrada de jogador no meio do jogo entra na fila de impostores", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await A.adicionarJogadores(p, NOMES.slice(0, 3));
    await p.click('[data-acao="comecar"]');
    const vistos = new Set();
    let r = await A.revelarTodos(p); vistos.add(r.impostores[0]);
    await A.falarTodos(p); await p.click('[data-acao="ir-votacao"]');
    await A.votarTodos(p, ops => ops[0]);
    await p.click((await p.$('[data-acao="ir-chute"]')) ? '[data-acao="ir-chute"]' : '[data-acao="placar"]');
    if (await p.$('[data-acao="abrir-chute"]')) { await p.click('[data-acao="abrir-chute"]'); await p.click('[data-acao="pular-chute"]'); await p.click('[data-acao="prox-chute"]'); }
    await p.fill("#novoNome", "Fabi"); await p.press("#novoNome", "Enter");
    for (let i = 0; i < 3; i++) {
      await p.click('[data-acao="proxima"]');
      r = await A.revelarTodos(p);
      assert.ok(r.ordem.includes("Fabi"));
      vistos.add(r.impostores[0]);
      await A.falarTodos(p); await p.click('[data-acao="ir-votacao"]');
      await A.votarTodos(p, ops => ops[0]);
      await p.click((await p.$('[data-acao="ir-chute"]')) ? '[data-acao="ir-chute"]' : '[data-acao="placar"]');
      if (await p.$('[data-acao="abrir-chute"]')) { await p.click('[data-acao="abrir-chute"]'); await p.click('[data-acao="pular-chute"]'); await p.click('[data-acao="prox-chute"]'); }
    }
    assert.strictEqual(vistos.size, 4, "os 4 (incluindo quem chegou depois) foram impostor");
    assert.deepStrictEqual(p.erros, []);
  });
  await t.test("sons acompanham a rodada e o botão de som silencia", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await p.evaluate(() => { window.__sons = []; window.ImpostorSons.tocar = n => window.__sons.push(n); });
    await A.adicionarJogadores(p, NOMES.slice(0, 3));
    await p.click('[data-acao="comecar"]');
    const { impostores } = await A.revelarTodos(p);
    await A.falarTodos(p);
    await p.click('[data-acao="ir-votacao"]');
    await A.votarTodos(p, ops => (ops.includes(impostores[0]) ? impostores[0] : ops[0]));
    const sons = await p.evaluate(() => window.__sons);
    assert.strictEqual(sons.filter(x => x === "impostor").length, 1, "um som de impostor ao revelar");
    assert.strictEqual(sons.filter(x => x === "revelar").length, 2, "dois sons de carta normal");
    assert.strictEqual(sons.filter(x => x === "vez").length, 3, "um som por vez de falar");
    assert.ok(sons.includes("descoberto"), "som de impostor descoberto");
    // desliga o som: o jogo deixa de chamar o sintetizador
    await p.click('[data-acao="placar"]');
    await p.click('[data-acao="som"]');
    assert.match(await p.textContent('[data-acao="som"]'), /desligado/);
    assert.strictEqual(await p.evaluate(() => window.ImpostorSons.ligado()), false);
    await p.reload();
    assert.match(await p.textContent('[data-acao="som"]'), /desligado/, "preferência de som fica salva");
    assert.deepStrictEqual(p.erros, []);
  });
  await t.test("histórico mostra palavra e impostor de cada rodada; revanche não repete palavras", async () => {
    const p = await A.novaPagina(nav.browser, nav.url);
    await A.adicionarJogadores(p, NOMES.slice(0, 3));
    const palavras = [];
    for (let rodada = 1; rodada <= 2; rodada++) {
      await p.click(rodada === 1 ? '[data-acao="comecar"]' : '[data-acao="proxima"]');
      const { impostores, palavra } = await A.revelarTodos(p);
      palavras.push(palavra);
      await A.falarTodos(p);
      await p.click('[data-acao="ir-votacao"]');
      await A.votarTodos(p, ops => (ops.includes(impostores[0]) ? impostores[0] : ops[0]));
      await p.click('[data-acao="placar"]');
      const hist = await p.textContent(".historico");
      assert.match(hist, new RegExp(`Histórico das rodadas \\(${rodada}\\)`));
      assert.ok(hist.includes(palavra), `histórico tem a palavra ${palavra}`);
      assert.ok(hist.includes(impostores[0]) && hist.includes("pego"), "histórico tem o impostor pego");
    }
    await p.click('[data-acao="final"]');
    assert.ok(await p.$(".historico[open]"), "na tela final o histórico já vem aberto");
    await p.click('[data-acao="revanche"]');
    const usadas = await p.evaluate(() => JSON.parse(localStorage.getItem("impostor:v1")).usadas);
    for (const w of palavras) assert.ok(usadas.includes(w), "revanche lembra as palavras usadas");
    assert.strictEqual(await p.$(".historico"), null, "revanche zera o histórico");
    assert.deepStrictEqual(p.erros, []);
  });
});
