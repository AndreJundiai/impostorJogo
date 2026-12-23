// Estados salvos corrompidos ou antigos não podem travar o jogo; erros mostram a tela de recuperação.
const test = require("node:test");
const assert = require("node:assert");
const A = require("./ajuda.cjs");

const JOG = [
  { id: "j1", nome: "Ana", cor: "#ff3d6e", pontos: 2 }, { id: "j2", nome: "Bruno", cor: "#4cc9f0", pontos: 0 },
  { id: "j3", nome: "Carla", cor: "#2ee59d", pontos: 1 }
];

test("estabilidade", { skip: !A.playwright && "Playwright não instalado" }, async t => {
  const nav = await A.abrirNavegador();
  t.after(() => nav.fechar());

  async function comEstado(valor) {
    const ctx = await nav.browser.newContext({ viewport: { width: 400, height: 860 } });
    await ctx.addInitScript(v => { if (!sessionStorage.getItem("ok")) { localStorage.setItem("impostor:v1", v); sessionStorage.setItem("ok", "1"); } window.IMPOSTOR_TESTE = true; }, valor);
    const p = await ctx.newPage();
    p.erros = []; p.on("pageerror", e => p.erros.push(e.message));
    await p.goto(nav.url);
    return p;
  }

  await t.test("JSON inválido abre o início limpo", async () => {
    const p = await comEstado("{lixo");
    assert.ok(await p.$("#novoNome"));
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("fase de rodada sem rodada volta ao início mantendo os jogadores", async () => {
    const p = await comEstado(JSON.stringify({ fase: "votacao", jogadores: JOG, r: null }));
    assert.ok(await p.$("#novoNome"));
    assert.strictEqual((await p.$$(".jogador")).length, 3);
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("estado de versão antiga (sem timer, sem vez de falar) continua jogável", async () => {
    const r = { palavra: "Pizza", categoria: "alimentos", dicas: ["forno"], dicasPorImpostor: { j2: ["forno"] }, impostores: ["j2"],
      participantes: ["j1", "j2", "j3"], ordem: ["j1", "j2", "j3"], votos: {}, pegos: [], acusados: [] };
    const p = await comEstado(JSON.stringify({ fase: "discussao", jogadores: JOG, config: { rodadas: 3 }, rodada: 1, r }));
    assert.ok(await p.$(".vez-de-falar"));
    assert.deepStrictEqual(await A.falarTodos(p), ["Ana", "Bruno", "Carla"]);
    assert.deepStrictEqual(p.erros, []);
  });

  await t.test("jogador com id duplicado ou sem nome é descartado; novo jogador não repete id", async () => {
    const p = await comEstado(JSON.stringify({ fase: "lobby", seq: 1, jogadores: [...JOG, { id: "j1", nome: "Clone" }, { id: "j9", nome: "  " }] }));
    assert.strictEqual((await p.$$(".jogador")).length, 3);
    await A.adicionarJogadores(p, ["Davi"]);
    const ids = await p.evaluate(() => window.__impostor.estado().jogadores.map(j => j.id));
    assert.strictEqual(new Set(ids).size, 4);
  });

  await t.test("erro ao desenhar mostra a tela de recuperação, que volta ao início com os jogadores", async () => {
    const p = await comEstado(JSON.stringify({ fase: "lobby", jogadores: JOG }));
    await p.click('[data-acao="comecar"]');
    // quebra o estado de propósito e força um redesenho
    await p.evaluate(() => { const e = window.__impostor.estado(); e.fase = "resultado"; e.r.participantes = null; window.__impostor.render(); });
    assert.deepStrictEqual(p.erros, [], "o erro é contido, sem quebrar a página");
    assert.ok(await p.$('[data-acao="erro-recomecar"]'), "tela de recuperação aparece");
    await p.click('[data-acao="erro-recomecar"]');
    assert.ok(await p.$("#novoNome"));
    assert.strictEqual((await p.$$(".jogador")).length, 3);
  });
});
