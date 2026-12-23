// Funções compartilhadas pelos testes de navegador.
const { iniciar } = require("./servidor.cjs");

let playwright = null;
try { playwright = require("playwright"); } catch (e) { /* sem Playwright: testes de navegador são pulados */ }

async function abrirNavegador(args = []) {
  const { srv, url } = await iniciar();
  const browser = await playwright.chromium.launch({ args });
  return { srv, url, browser, fechar: async () => { await browser.close(); srv.close(); } };
}

// Página limpa (sem estado salvo) e coletando erros de JavaScript
async function novaPagina(browser, url, opcoes = {}) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, ...opcoes });
  const p = await ctx.newPage();
  p.erros = [];
  p.on("pageerror", e => p.erros.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !/unpkg|peerjs|ERR_|Failed to load resource/.test(m.text())) p.erros.push(m.text()); });
  await p.goto(url);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  return p;
}

async function adicionarJogadores(p, nomes) {
  for (const n of nomes) { await p.fill("#novoNome", n); await p.press("#novoNome", "Enter"); }
}

// Revela as cartas passando o celular; devolve { ordem, impostores, palavra }
async function revelarTodos(p) {
  const ordem = [], impostores = [];
  let palavra = null;
  while (await p.$('[data-acao="revelar"]')) {
    const nome = (await p.textContent(".nome-grande")).trim();
    ordem.push(nome);
    await p.click('[data-acao="revelar"]');
    if (await p.$(".carta-segredo.impostor")) impostores.push(nome);
    else palavra = (await p.textContent(".carta-segredo .palavra")).trim();
    await p.click('[data-acao="esconder"]');
  }
  return { ordem, impostores, palavra };
}

async function falarTodos(p) {
  const falas = [];
  while (await p.$('[data-acao="prox-fala"]')) {
    falas.push((await p.textContent(".vez-de-falar .nome-grande")).trim());
    await p.click('[data-acao="prox-fala"]');
  }
  return falas;
}

// Votação secreta passando o celular. escolher(nomeEleitorIdx, opcoes) -> nome do suspeito
async function votarTodos(p, escolher) {
  while (await p.$('[data-acao="votar"]')) {
    await p.click('[data-acao="votar"]');
    const opcoes = await p.$$eval('[data-acao="sel"] .nome', e => e.map(x => x.textContent));
    const alvo = escolher(opcoes);
    await p.locator('[data-acao="sel"]', { hasText: alvo }).first().click();
    await p.click('[data-acao="confirmar-voto"]');
  }
}

async function placar(p) {
  return p.$$eval(".placar li", ls => ls.map(l => {
    const nome = l.querySelector("span[style*='flex']").childNodes[0].textContent.trim();
    return { nome, pontos: +l.querySelector(".pts").textContent };
  }));
}

module.exports = { playwright, abrirNavegador, novaPagina, adicionarJogadores, revelarTodos, falarTodos, votarTodos, placar };
