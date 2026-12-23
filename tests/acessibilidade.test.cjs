// Auditoria de acessibilidade com axe-core nas telas principais (falha em problemas moderados, sérios ou críticos).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const A = require("./ajuda.cjs");

let axe = null;
try { axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) { /* sem axe-core */ }

async function auditar(p, tela) {
  await p.addScriptTag({ content: axe });
  const res = await p.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations"] });
    return r.violations.filter(v => ["moderate", "serious", "critical"].includes(v.impact))
      .map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`);
  });
  return res.map(x => `[${tela}] ${x}`);
}

test("acessibilidade (axe-core)", { skip: (!A.playwright && "Playwright não instalado") || (!axe && "rode npm install (axe-core)") }, async t => {
  const nav = await A.abrirNavegador();
  t.after(() => nav.fechar());
  const p = await A.novaPagina(nav.browser, nav.url);
  const problemas = [];
  problemas.push(...await auditar(p, "início"));
  await p.click('[data-acao="ajuda"]');
  problemas.push(...await auditar(p, "como jogar"));
  await p.click('[data-acao="fechar-modal"]');
  await A.adicionarJogadores(p, ["Ana", "Bruno", "Carla"]);
  await p.click('[data-acao="comecar"]');
  problemas.push(...await auditar(p, "passar celular"));
  await p.click('[data-acao="revelar"]');
  problemas.push(...await auditar(p, "carta"));
  await p.click('[data-acao="esconder"]');
  await A.revelarTodos(p);
  problemas.push(...await auditar(p, "vez de falar"));
  await A.falarTodos(p);
  await p.click('[data-acao="ir-votacao"]');
  await p.click('[data-acao="votar"]');
  problemas.push(...await auditar(p, "votação"));
  assert.deepStrictEqual(problemas, []);
});
