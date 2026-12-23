/* =========================================================
   IMPOSTOR — efeitos sonoros sintetizados na hora (Web Audio),
   sem arquivos de áudio. Pode ser desligado pelo jogador.
   ========================================================= */
(function () {
  "use strict";
  const CHAVE = "impostor:som";
  let ligado = true;
  try { ligado = localStorage.getItem(CHAVE) !== "0"; } catch (e) { /* ignora */ }
  let ctx = null;

  function contexto() {
    try {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
    } catch (e) { return null; }
    return ctx;
  }
  // iPhone e Chrome só liberam áudio depois de um toque na tela
  document.addEventListener("pointerdown", contexto, { once: true, capture: true });

  // [frequência, início (s), duração (s), opções]
  const SONS = {
    clique: [[660, 0, .06, { tipo: "triangle", vol: .07 }]],
    revelar: [[523, 0, .12], [784, .08, .2]],
    impostor: [[196, 0, .4, { tipo: "sawtooth", vol: .07, ate: 147 }], [98, .15, .5, { tipo: "sine", vol: .12 }]],
    vez: [[880, 0, .1, { tipo: "triangle", vol: .09 }], [1175, .09, .16, { tipo: "triangle", vol: .09 }]],
    minhaVez: [[659, 0, .12, { tipo: "triangle" }], [880, .1, .12, { tipo: "triangle" }], [1319, .2, .3, { tipo: "triangle" }]],
    descoberto: [[523, 0, .14], [659, .12, .14], [784, .24, .14], [1047, .36, .4]],
    escapou: [[392, 0, .25, { tipo: "square", vol: .05 }], [330, .24, .25, { tipo: "square", vol: .05 }], [262, .48, .6, { tipo: "square", vol: .05, ate: 220 }]],
    acerto: [[784, 0, .1], [1047, .1, .3]],
    erro: [[220, 0, .35, { tipo: "square", vol: .05, ate: 150 }]],
    campeao: [[523, 0, .12], [523, .14, .12], [523, .28, .12], [698, .42, .5], [880, .62, .2], [1047, .8, .7]],
    alarme: [[660, 0, .22, { tipo: "square" }], [660, .25, .22, { tipo: "square" }], [880, .5, .3, { tipo: "square" }]]
  };

  function tocar(nome) {
    if (!ligado || !SONS[nome]) return;
    const c = contexto();
    if (!c) return;
    const t0 = c.currentTime + .01;
    for (const [freq, ini, dur, op = {}] of SONS[nome]) {
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = op.tipo || "sine";
        o.frequency.setValueAtTime(freq, t0 + ini);
        if (op.ate) o.frequency.exponentialRampToValueAtTime(op.ate, t0 + ini + dur);
        const vol = op.vol || .14;
        g.gain.setValueAtTime(0.0001, t0 + ini);
        g.gain.exponentialRampToValueAtTime(vol, t0 + ini + .015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
        o.connect(g).connect(c.destination);
        o.start(t0 + ini); o.stop(t0 + ini + dur + .02);
      } catch (e) { /* ignora */ }
    }
  }

  window.ImpostorSons = {
    tocar,
    ligado: () => ligado,
    alternar() {
      ligado = !ligado;
      try { localStorage.setItem(CHAVE, ligado ? "1" : "0"); } catch (e) { /* ignora */ }
      if (ligado) tocar("clique");
      return ligado;
    }
  };
})();
