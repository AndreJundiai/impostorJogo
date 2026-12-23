/* =========================================================
   IMPOSTOR — núcleo: regras puras do jogo, sem tela e sem rede.
   Funciona no navegador (window.ImpostorNucleo) e no Node (require),
   para poder ser testado com testes unitários.
   ========================================================= */
(function (raiz, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica();
  else raiz.ImpostorNucleo = fabrica();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function embaralhar(arr, aleatorio = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const sorteio = (arr, aleatorio = Math.random) => arr[Math.floor(aleatorio() * arr.length)];

  // Com n jogadores, os impostores precisam ser minoria clara
  const maxImpostores = n => Math.max(1, Math.floor((n - 1) / 2));

  // "Palavra: dica1, dica2" -> { palavra, dicas }
  function lerBanco(categorias) {
    return categorias.map(c => ({
      id: c.id, nome: c.nome, icone: c.icone,
      palavras: c.palavras.map(linha => {
        const i = linha.indexOf(":");
        return { palavra: linha.slice(0, i).trim(), dicas: linha.slice(i + 1).split(",").map(s => s.trim()).filter(Boolean) };
      })
    }));
  }

  // Quem começa é sorteado; depois segue em roda pela ordem de entrada.
  const ordemEmRoda = (ativos, inicio) => ativos.slice(inicio).concat(ativos.slice(0, inicio));

  /* Rodízio de impostores: todo mundo é impostor uma vez antes de alguém repetir.
     - fila: ordem atual (quem ainda não foi neste ciclo); quem está desconectado guarda o lugar
     - todos: ids de todos os jogadores; ativos: quem joga esta rodada
     - anteriores: impostores da rodada passada (vão para o fim quando a fila recomeça)
     Devolve { escolhidos, fila } sem alterar os argumentos. */
  function proximosImpostores({ fila, todos, ativos, anteriores = [], k, aleatorio = Math.random }) {
    let f = fila.filter(id => todos.includes(id));
    const escolhidos = [];
    for (let tentativa = 0; escolhidos.length < k && tentativa < 5; tentativa++) {
      for (let i = 0; i < f.length && escolhidos.length < k;) {
        const id = f[i];
        if (ativos.includes(id) && !escolhidos.includes(id)) { escolhidos.push(id); f.splice(i, 1); } else i++;
      }
      if (escolhidos.length < k) {
        // novo ciclo com todo mundo: quem já foi escolhido nesta rodada entra no fim (não perde a vez no ciclo novo)
        const nova = embaralhar(todos.filter(id => !f.includes(id) && !escolhidos.includes(id)), aleatorio);
        f = f.concat(nova.filter(id => !anteriores.includes(id)), nova.filter(id => anteriores.includes(id)),
          escolhidos.filter(id => !f.includes(id)));
      }
    }
    return { escolhidos, fila: f };
  }

  // Conferência da palavra escrita: ignora maiúsculas, acentos, espaços e hífens,
  // aceita plural e perdoa 1 letra errada em palavras com 5 letras ou mais.
  const normalizar = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function acertouPalavra(chute, palavra) {
    const a = normalizar(chute), b = normalizar(palavra);
    if (!a) return false;
    if (a === b || a === b + "s" || a + "s" === b) return true;
    return b.length >= 5 && distancia(a, b) <= 1;
  }

  /* Apuração da votação secreta. votos: { eleitor: [suspeitos] }; k = nº de impostores.
     Os k mais votados são acusados; empate na fronteira protege todos os empatados. */
  function apurar(participantes, votos, k) {
    const contagem = {};
    participantes.forEach(id => { contagem[id] = 0; });
    Object.values(votos).forEach(lista => lista.forEach(id => { if (id in contagem) contagem[id]++; }));
    const ordenados = participantes.slice().sort((a, b) => contagem[b] - contagem[a]).filter(id => contagem[id] > 0);
    let acusados = ordenados.slice(0, k);
    let empate = false;
    if (ordenados.length > k && contagem[ordenados[k]] === contagem[ordenados[k - 1]]) {
      const limite = contagem[ordenados[k - 1]];
      acusados = acusados.filter(id => contagem[id] > limite);
      empate = true;
    }
    return { contagem, acusados, empate };
  }

  return { esc, embaralhar, sorteio, maxImpostores, lerBanco, ordemEmRoda, proximosImpostores, normalizar, distancia, acertouPalavra, apurar };
});
