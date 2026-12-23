// Teste do modo online com vídeo: servidor PeerJS local + câmeras falsas do Chromium.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const A = require("./ajuda.cjs");

let peerOk = true;
try { require.resolve("peer"); require.resolve("peerjs/dist/peerjs.min.js"); } catch (e) { peerOk = false; }

test("modo online", { skip: (!A.playwright && "Playwright não instalado") || (!peerOk && "rode npm install (peer, peerjs)"), timeout: 180000 }, async t => {
  const express = require("express");
  const { ExpressPeerServer } = require("peer");
  const app = express();
  const srvPeer = await new Promise(ok => { const s = app.listen(0, "127.0.0.1", () => ok(s)); });
  app.use("/", ExpressPeerServer(srvPeer, { path: "/" }));
  const portaPeer = srvPeer.address().port;
  const lib = fs.readFileSync(require.resolve("peerjs/dist/peerjs.min.js"), "utf8");
  const nav = await A.abrirNavegador(["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"]);
  t.after(async () => { await nav.fechar(); srvPeer.close(); });

  async function jogador(url) {
    const ctx = await nav.browser.newContext({ viewport: { width: 400, height: 860 }, permissions: ["camera", "microphone"] });
    await ctx.route("https://unpkg.com/**", r => r.fulfill({ body: lib, contentType: "application/javascript" }));
    await ctx.addInitScript(porta => { window.PEER_SERVIDOR = { host: "127.0.0.1", port: porta, path: "/", secure: false }; window.IMPOSTOR_TESTE = true; }, portaPeer);
    const p = await ctx.newPage();
    p.erros = []; p.on("pageerror", e => p.erros.push(e.message));
    p.recebido = [];
    await p.goto(url);
    return p;
  }

  const host = await jogador(nav.url);
  await host.click('[data-acao="tela-criar"]');
  await host.fill("#fNome", "Ana");
  await host.click("button[type=submit]");
  await host.waitForSelector(".convite .codigo", { timeout: 20000 });
  const codigo = (await host.textContent(".convite .codigo")).trim();
  const todos = [host];
  for (const nome of ["Bruno", "Carla", "Davi"]) {
    const p = await jogador(nav.url + "?sala=" + codigo);
    await p.fill("#fNome", nome);
    await p.click("button[type=submit]");
    await p.waitForSelector(".convite", { timeout: 20000 });
    p.nome = nome; todos.push(p);
  }
  host.nome = "Ana";

  await t.test("vídeo em malha: cada um recebe os outros 3", async () => {
    await host.waitForFunction(() => document.querySelectorAll("#palcoVideos video").length === 4, null, { timeout: 15000 });
    for (const p of todos) {
      await p.waitForFunction(() => [...document.querySelectorAll("#palcoVideos video")].filter(v => v.videoWidth > 0).length === 4, null, { timeout: 15000 });
    }
  });

  await t.test("rodada completa: cartas, vez de falar, voto e bônus", async () => {
    await host.click('[data-acao="comecar"]');
    let imp, palavra;
    for (const p of todos) {
      await p.waitForSelector('[data-acao="o-ver"]');
      await p.click('[data-acao="o-ver"]');
      if (await p.$(".carta-segredo.impostor")) imp = p;
      else palavra = (await p.textContent(".carta-segredo .palavra")).trim();
      await p.click('[data-acao="o-pronto"]');
    }
    assert.ok(imp && palavra);
    // segurança: nenhum celular de convidado recebe a palavra, a lista de impostores ou pistas de quem é
    for (const p of todos.slice(1)) {
      const est = await p.evaluate(() => window.__impostor.estado());
      const texto = JSON.stringify(est);
      assert.ok(!est.r.minha.impostor ? true : !texto.includes(palavra), `${p.nome}: impostor recebeu a palavra`);
      assert.deepStrictEqual(est.r.impostores, [], `${p.nome}: recebeu a lista de impostores`);
      assert.deepStrictEqual(est.fila, [], `${p.nome}: recebeu a fila de impostores`);
      assert.ok(est.jogadores.every(j => j.vezesImpostor === 0), `${p.nome}: vezesImpostor entrega o impostor`);
    }
    // segurança: o impostor não recebe a palavra nem pelo estado da rede
    const estadoImp = await imp.evaluate(() => document.body.innerText);
    assert.ok(!estadoImp.includes(palavra));
    await host.waitForSelector(".vez-de-falar");
    for (let i = 0; i < 4; i++) {
      let falou = false;
      for (const p of todos) if (await p.$('[data-acao="o-falei"]')) { await p.click('[data-acao="o-falei"]'); falou = true; break; }
      assert.ok(falou, "alguém estava na vez");
      await host.waitForTimeout(300);
    }
    await todos[1].waitForSelector("text=Todo mundo falou");
    await host.click('[data-acao="ir-votacao"]');
    for (const p of todos) {
      await p.waitForSelector('[data-acao="o-sel"]');
      const ops = await p.$$eval('[data-acao="o-sel"] .nome', e => e.map(x => x.textContent));
      await p.locator('[data-acao="o-sel"]', { hasText: ops.filter(n => n !== imp.nome).sort()[0] }).click();
      await p.click('[data-acao="o-votar"]');
    }
    await imp.waitForSelector(".resultado-titulo");
    assert.ok(!(await imp.textContent("#app")).includes(palavra), "palavra escondida no resultado");
    await host.click('[data-acao="ir-chute"]');
    await imp.waitForSelector("#fChute");
    // enquanto o impostor digita, chega uma atualização da sala (outro jogador cai e volta): o texto não pode sumir
    await imp.click("#fChute");
    await imp.keyboard.type("meio digit");
    const quemCai = todos.slice(1).find(p => p !== imp);
    await quemCai.evaluate(() => window.__impostor.derrubarConexao());
    await quemCai.waitForSelector("#avisoRede", { state: "detached", timeout: 30000 });
    await imp.waitForTimeout(300);
    assert.strictEqual(await imp.inputValue("#fChute"), "meio digit", "texto digitado foi preservado");
    assert.strictEqual(await imp.evaluate(() => document.activeElement && document.activeElement.id), "fChute", "cursor continua no campo");
    await imp.fill("#fChute", palavra.toLowerCase());
    await imp.click("#app button[type=submit]");
    await todos.find(p => p !== imp).waitForSelector("text=acertou");
    await host.click('[data-acao="placar"]');
    const outro = todos.find(p => p !== imp);
    await outro.waitForSelector(".placar");
    const pl = await A.placar(outro);
    assert.strictEqual(pl.find(j => j.nome === imp.nome).pontos, 5);
    for (const p of todos) assert.deepStrictEqual(p.erros, [], p.nome);
  });
  await t.test("conexão cai e o convidado volta sozinho, com o mesmo lugar e os mesmos pontos", async () => {
    const [host, bruno] = todos;
    const pontosAntes = await host.evaluate(() => window.__impostor.estado().jogadores.find(j => j.nome === "Bruno").pontos);
    await bruno.evaluate(() => window.__impostor.derrubarConexao());
    await bruno.waitForSelector("#avisoRede", { timeout: 5000 });
    await bruno.waitForSelector("#avisoRede", { state: "detached", timeout: 30000 });
    await bruno.waitForSelector("text=Reconectado", { timeout: 5000 });
    await host.waitForFunction(() => window.__impostor.estado().jogadores.find(j => j.nome === "Bruno").online, null, { timeout: 10000 });
    const st = await host.evaluate(() => window.__impostor.estado());
    assert.strictEqual(st.jogadores.filter(j => j.nome === "Bruno").length, 1, "não duplicou o jogador");
    assert.strictEqual(st.jogadores.find(j => j.nome === "Bruno").pontos, pontosAntes, "manteve os pontos");
    // a tela do Bruno volta a acompanhar o jogo
    const faseHost = st.fase;
    await bruno.waitForFunction(f => window.__impostor.estado().fase === f, faseHost, { timeout: 10000 });
    // ninguém recebe a senha de reconexão dos outros
    const visto = await todos[2].evaluate(() => JSON.stringify(window.__impostor.estado().jogadores));
    assert.ok(!visto.includes("chave"), "senha de reconexão vazou");
  });

  await t.test("anfitrião encerra a sala: convidados recebem o aviso na hora (sem ficar reconectando)", async () => {
    const [host, , carla] = todos;
    await host.click('[data-acao="sair-online"]');
    await host.click('[data-acao="confirmar-ok"]');
    await carla.waitForSelector("text=O anfitrião encerrou a sala", { timeout: 8000 });
    assert.strictEqual(await carla.evaluate(() => !!document.querySelector("#avisoRede")), false, "aviso de reconexão não deve aparecer");
  });
});
