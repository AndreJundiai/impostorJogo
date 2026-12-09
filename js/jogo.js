/* =========================================================
   IMPOSTOR — jogo de festa para jogar passando o celular
   ========================================================= */
(function () {
  "use strict";

  const CHAVE = "impostor:v1";
  const CORES = ["#ff3d6e", "#4cc9f0", "#2ee59d", "#ffd23f", "#b15cff", "#ff7a59", "#3a86ff", "#f72585",
    "#06d6a0", "#ff9f1c", "#8338ec", "#ef476f", "#118ab2", "#e76f51", "#43aa8b", "#f15bb5"];

  // Pontuação
  const PTS = {
    votoCerto: 1,        // inocente que votou num impostor (votação secreta)
    todosPegos: 1,       // bônus p/ cada inocente quando TODOS os impostores são descobertos (votação secreta)
    impostorPegoGrupo: 1,// por impostor descoberto, p/ cada inocente (votação em grupo)
    impostorEscapou: 3,  // impostor que não foi descoberto
    chuteCerto: 2        // impostor descoberto que acerta a palavra
  };

  // ---------- Banco de palavras ----------
  const BANCO = window.CATEGORIAS.map(c => ({
    id: c.id, nome: c.nome, icone: c.icone,
    palavras: c.palavras.map(linha => {
      const i = linha.indexOf(":");
      return { palavra: linha.slice(0, i).trim(), dicas: linha.slice(i + 1).split(",").map(s => s.trim()).filter(Boolean) };
    })
  }));
  const TOTAL_PALAVRAS = BANCO.reduce((s, c) => s + c.palavras.length, 0);
  const categoriaPorId = id => BANCO.find(c => c.id === id);

  // ---------- Estado ----------
  const configPadrao = () => ({
    impostores: 1, rodadas: 5, categorias: [], dicas: 1, mostrarCategoria: true,
    impostoresSeConhecem: false, tempo: 3, votacao: "secreta"
  });

  let estado = carregar() || novoEstado();

  function novoEstado(jogadores) {
    return { fase: "lobby", jogadores: jogadores || [], config: configPadrao(), rodada: 0, fila: [], usadas: [], r: null, seq: 1 };
  }

  function carregar() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE));
      if (s && Array.isArray(s.jogadores)) { s.config = Object.assign(configPadrao(), s.config); return s; }
    } catch (e) { /* ignora */ }
    return null;
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ } }

  // ---------- Utilidades ----------
  const $ = sel => document.querySelector(sel);
  const app = $("#app");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const embaralhar = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sorteio = arr => arr[Math.floor(Math.random() * arr.length)];
  const jog = id => estado.jogadores.find(j => j.id === id);
  const nomeDe = id => (jog(id) ? jog(id).nome : "?");
  const maxImpostores = n => Math.max(1, Math.floor((n - 1) / 2));
  const vibrar = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ignora */ } };

  function avatar(id, grande) {
    const j = jog(id);
    if (!j) return "";
    const ini = j.nome.trim().charAt(0).toUpperCase() || "?";
    return `<span class="avatar${grande ? " g" : ""}" style="background:${j.cor}">${esc(ini)}</span>`;
  }

  function categoriasAtivas() {
    const ids = estado.config.categorias;
    return ids.length ? BANCO.filter(c => ids.includes(c.id)) : BANCO;
  }

  // ---------- Jogadores ----------
  function adicionarJogador(nome) {
    nome = nome.trim().replace(/\s+/g, " ").slice(0, 20);
    if (!nome) return "Digite um nome.";
    if (estado.jogadores.some(j => j.nome.toLowerCase() === nome.toLowerCase())) return "Esse nome já está no jogo.";
    if (estado.jogadores.length >= 30) return "Máximo de 30 jogadores.";
    const usadas = estado.jogadores.map(j => j.cor);
    const cor = CORES.find(c => !usadas.includes(c)) || sorteio(CORES);
    const j = { id: "j" + (estado.seq++), nome, cor, pontos: 0, vezesImpostor: 0, vitoriasImpostor: 0, acertos: 0 };
    estado.jogadores.push(j);
    // Quem entra no meio do jogo também entra na fila de impostores, numa posição aleatória
    if (estado.fila.length) estado.fila.splice(Math.floor(Math.random() * (estado.fila.length + 1)), 0, j.id);
    ajustarImpostores();
    salvar();
    return null;
  }

  function removerJogador(id) {
    estado.jogadores = estado.jogadores.filter(j => j.id !== id);
    estado.fila = estado.fila.filter(x => x !== id);
    ajustarImpostores();
    salvar();
  }

  function ajustarImpostores() {
    const n = estado.jogadores.length;
    estado.config.impostores = Math.min(Math.max(1, estado.config.impostores), maxImpostores(n));
  }

  // ---------- Rodadas ----------
  // A fila garante que o impostor muda a cada rodada: todo mundo é impostor
  // uma vez antes de alguém repetir.
  function sortearImpostores(k, ativos, anteriores) {
    estado.fila = estado.fila.filter(id => ativos.includes(id));
    const escolhidos = [];
    let guarda = 0;
    while (escolhidos.length < k && guarda++ < 200) {
      if (!estado.fila.length) {
        const nova = embaralhar(ativos.filter(id => !escolhidos.includes(id)));
        // quem acabou de ser impostor vai para o fim da nova fila
        estado.fila = nova.filter(id => !anteriores.includes(id)).concat(nova.filter(id => anteriores.includes(id)));
      }
      const id = estado.fila.shift();
      if (id && !escolhidos.includes(id)) escolhidos.push(id);
    }
    return escolhidos;
  }

  function sortearPalavra() {
    const cats = categoriasAtivas();
    let candidatos = [];
    cats.forEach(c => c.palavras.forEach(p => { if (!estado.usadas.includes(p.palavra)) candidatos.push({ c, p }); }));
    if (!candidatos.length) { // acabaram as palavras: libera de novo
      estado.usadas = [];
      cats.forEach(c => c.palavras.forEach(p => candidatos.push({ c, p })));
    }
    // sorteia primeiro a categoria (para variar mais) e depois a palavra
    const catEscolhida = sorteio([...new Set(candidatos.map(x => x.c.id))]);
    const escolha = sorteio(candidatos.filter(x => x.c.id === catEscolhida));
    estado.usadas.push(escolha.p.palavra);
    return escolha;
  }

  function novaRodada() {
    const ativos = estado.jogadores.map(j => j.id);
    const k = Math.min(estado.config.impostores, maxImpostores(ativos.length));
    const anteriores = estado.r ? estado.r.impostores : [];
    const impostores = sortearImpostores(k, ativos, anteriores);
    impostores.forEach(id => { jog(id).vezesImpostor++; });
    const { c, p } = sortearPalavra();
    const inicio = Math.floor(Math.random() * ativos.length);
    const ordem = ativos.slice(inicio).concat(ativos.slice(0, inicio));
    // Dicas dinâmicas: cada impostor recebe dicas sorteadas na hora
    const dicasPorImpostor = {};
    impostores.forEach(id => { dicasPorImpostor[id] = embaralhar(p.dicas).slice(0, estado.config.dicas); });

    estado.rodada++;
    estado.r = {
      palavra: p.palavra, categoria: c.id, dicas: p.dicas, dicasPorImpostor,
      impostores, participantes: ativos, ordem,
      idxRevelar: 0, revelado: false,
      votos: {}, idxVoto: 0, votando: false, selecao: [],
      acusados: [], pegos: [], empate: false, contagem: {},
      chutes: {}, idxChute: 0, opcoesChute: {}, chuteAberto: false,
      ganhos: {}, pontuado: false
    };
    estado.fase = "revelar";
    salvar();
  }

  function apurarVotos() {
    const r = estado.r;
    const k = r.impostores.length;
    const cont = {};
    r.participantes.forEach(id => { cont[id] = 0; });
    if (estado.config.votacao === "secreta") {
      Object.values(r.votos).forEach(lista => lista.forEach(id => { cont[id] = (cont[id] || 0) + 1; }));
      const ordenados = r.participantes.slice().sort((a, b) => cont[b] - cont[a]).filter(id => cont[id] > 0);
      let acusados = ordenados.slice(0, k);
      r.empate = false;
      if (ordenados.length > k && cont[ordenados[k]] === cont[ordenados[k - 1]]) {
        // empate na fronteira: ninguém empatado é eliminado
        const limite = cont[ordenados[k - 1]];
        acusados = acusados.filter(id => cont[id] > limite);
        r.empate = true;
      }
      r.acusados = acusados;
    } else {
      r.acusados = r.selecao.slice();
    }
    r.contagem = cont;
    r.pegos = r.acusados.filter(id => r.impostores.includes(id));
    // Prepara opções do chute para os impostores descobertos
    r.pegos.forEach(id => { r.opcoesChute[id] = opcoesDeChute(); });
    r.idxChute = 0;
    r.chuteAberto = false;
    estado.fase = "resultado";
    salvar();
  }

  function opcoesDeChute() {
    const r = estado.r;
    const cat = categoriaPorId(r.categoria);
    let outras = embaralhar(cat.palavras.map(p => p.palavra).filter(w => w !== r.palavra)).slice(0, 7);
    return embaralhar(outras.concat(r.palavra));
  }

  function calcularPontos() {
    const r = estado.r;
    if (r.pontuado) return;
    const g = {};
    r.participantes.forEach(id => { g[id] = 0; });
    const inocentes = r.participantes.filter(id => !r.impostores.includes(id));
    const todosPegos = r.pegos.length === r.impostores.length;

    if (estado.config.votacao === "secreta") {
      inocentes.forEach(id => {
        const v = r.votos[id] || [];
        const certos = v.filter(x => r.impostores.includes(x)).length;
        g[id] += certos * PTS.votoCerto;
        if (certos && jog(id)) jog(id).acertos += certos;
        if (todosPegos) g[id] += PTS.todosPegos;
      });
    } else {
      inocentes.forEach(id => { g[id] += r.pegos.length * PTS.impostorPegoGrupo; });
    }
    r.impostores.forEach(id => {
      if (!r.pegos.includes(id)) { g[id] += PTS.impostorEscapou; if (jog(id)) jog(id).vitoriasImpostor++; }
      else if (r.chutes[id] === r.palavra) { g[id] += PTS.chuteCerto; if (jog(id)) jog(id).vitoriasImpostor++; }
    });
    Object.keys(g).forEach(id => { if (jog(id)) jog(id).pontos += g[id]; });
    r.ganhos = g;
    r.pontuado = true;
  }

  function irParaPlacar() {
    calcularPontos();
    estado.fase = "placar";
    salvar();
  }

  function ranking() {
    return estado.jogadores.slice().sort((a, b) =>
      b.pontos - a.pontos || b.vitoriasImpostor - a.vitoriasImpostor || b.acertos - a.acertos || a.nome.localeCompare(b.nome));
  }

  // ---------- Timer ----------
  let timer = { restante: 0, total: 0, rodando: false, intervalo: null };
  function pararTimer() { clearInterval(timer.intervalo); timer.intervalo = null; timer.rodando = false; }
  function resetarTimer() { pararTimer(); timer.total = estado.config.tempo * 60; timer.restante = timer.total; }
  function tickTimer() {
    timer.restante--;
    if (timer.restante <= 0) { timer.restante = 0; pararTimer(); bipe(); vibrar([300, 120, 300, 120, 600]); }
    atualizarTimerUI();
  }
  function atualizarTimerUI() {
    const el = $("#timer");
    if (el) { el.textContent = formatar(timer.restante); el.classList.toggle("acabando", timer.restante <= 10); }
    const bt = $("#btTimer");
    if (bt) bt.textContent = timer.rodando ? "⏸ Pausar" : (timer.restante === 0 ? "⏰ Tempo esgotado" : "▶ Continuar");
  }
  const formatar = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function bipe() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, .25, .5].forEach((t, i) => {
        const o = ctx.createOscillator(), gn = ctx.createGain();
        o.frequency.value = i === 2 ? 880 : 660; o.type = "square";
        gn.gain.setValueAtTime(.15, ctx.currentTime + t); gn.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .22);
        o.connect(gn).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .23);
      });
    } catch (e) { /* ignora */ }
  }

  // ---------- Renderização ----------
  function render() {
    const f = estado.fase;
    if (f !== "discussao") pararTimer();
    const telas = { lobby: telaLobby, revelar: telaRevelar, discussao: telaDiscussao, votacao: telaVotacao, resultado: telaResultado, chute: telaChute, placar: telaPlacar, final: telaFinal };
    app.innerHTML = (telas[f] || telaLobby)();
    window.scrollTo({ top: 0 });
    if (f === "final") confete();
  }

  function barraRodada() {
    const t = estado.config.rodadas;
    return `<div class="barra-rodada"><span>Rodada ${estado.rodada} de ${t}</span><span>${estado.jogadores.length} jogadores</span></div>
      <div class="progresso"><div style="width:${Math.min(100, (estado.rodada / t) * 100)}%"></div></div>`;
  }

  function listaJogadores(podeRemover) {
    if (!estado.jogadores.length) return `<p class="vazio">Ninguém entrou ainda. Adicione pelo menos 3 jogadores 👆</p>`;
    return `<ul class="jogadores">${estado.jogadores.map(j => `
      <li class="jogador">${avatar(j.id)}<span class="nome">${esc(j.nome)}</span>
        ${estado.fase !== "lobby" ? `<span class="extra">${j.pontos} pts</span>` : ""}
        ${podeRemover ? `<button class="btn icone fantasma" data-acao="remover" data-id="${j.id}" aria-label="Remover ${esc(j.nome)}">✕</button>` : ""}
      </li>`).join("")}</ul>`;
  }

  function formEntrada() {
    return `<form class="linha" data-form="entrar" autocomplete="off">
        <input class="cresce" type="text" id="novoNome" maxlength="20" placeholder="Nome de quem está entrando..." enterkeyhint="done">
        <button class="btn primario" type="submit">Entrar</button>
      </form><div id="erroNome" class="ajuda" style="color:#ff8fa8;min-height:18px;margin-top:6px"></div>`;
  }

  function telaLobby() {
    const c = estado.config;
    const n = estado.jogadores.length;
    const maxImp = maxImpostores(n);
    const cats = BANCO.map(cat => `<button class="chip ${c.categorias.includes(cat.id) ? "ativo" : ""}" data-acao="cat" data-id="${cat.id}">${cat.icone} ${esc(cat.nome)}</button>`).join("");
    const qtdPalavras = categoriasAtivas().reduce((s, x) => s + x.palavras.length, 0);
    return `
      <header class="topo">
        <div class="logo">🕵️</div>
        <h1 class="titulo">IMPOSTOR</h1>
        <p class="subtitulo">Todo mundo sabe a palavra… menos o impostor.</p>
      </header>

      <section class="cartao">
        <h2>👥 Quem vai jogar? <span class="contador">${n} ${n === 1 ? "jogador" : "jogadores"}</span></h2>
        ${formEntrada()}
        ${listaJogadores(true)}
      </section>

      <section class="cartao config">
        <h2>⚙️ Configurações</h2>
        <div class="campo">
          <span class="rotulo">🎭 Impostores por rodada</span>
          <div class="stepper">
            <button class="btn" data-acao="imp-" ${c.impostores <= 1 ? "disabled" : ""}>−</button>
            <span class="valor">${c.impostores}</span>
            <button class="btn" data-acao="imp+" ${c.impostores >= maxImp ? "disabled" : ""}>+</button>
          </div>
          <p class="ajuda">Máximo com ${n} jogadores: ${maxImp}. A cada rodada o impostor muda — todos serão impostor antes de alguém repetir.</p>
        </div>
        <div class="campo">
          <span class="rotulo">🔁 Número de rodadas</span>
          <div class="stepper">
            <button class="btn" data-acao="rod-" ${c.rodadas <= 1 ? "disabled" : ""}>−</button>
            <span class="valor">${c.rodadas}</span>
            <button class="btn" data-acao="rod+" ${c.rodadas >= 50 ? "disabled" : ""}>+</button>
            ${n >= 3 ? `<button class="chip" data-acao="rod=">= nº de jogadores (${n})</button>` : ""}
          </div>
          <p class="ajuda">Quem tiver mais pontos no fim é o campeão 🏆</p>
        </div>
        <div class="campo">
          <span class="rotulo">💡 Dicas para o impostor</span>
          <div class="segmentado">
            ${[0, 1, 2, 3].map(v => `<button class="${c.dicas === v ? "ativo" : ""}" data-acao="dicas" data-v="${v}">${v === 0 ? "Nenhuma" : v === 1 ? "1 dica" : v + " dicas"}</button>`).join("")}
          </div>
          <p class="ajuda">As dicas são sorteadas na hora, diferentes a cada rodada.</p>
        </div>
        <label class="alternar"><span><b>Mostrar categoria ao impostor</b></span>
          <input type="checkbox" data-acao="mostrarCategoria" ${c.mostrarCategoria ? "checked" : ""}><span class="trilho"></span></label>
        <label class="alternar"><span><b>Impostores se conhecem</b><br><small class="ajuda">Só vale com 2+ impostores</small></span>
          <input type="checkbox" data-acao="impostoresSeConhecem" ${c.impostoresSeConhecem ? "checked" : ""}><span class="trilho"></span></label>
        <div class="campo">
          <span class="rotulo">⏱️ Tempo de discussão</span>
          <div class="segmentado">
            ${[0, 1, 2, 3, 5].map(v => `<button class="${c.tempo === v ? "ativo" : ""}" data-acao="tempo" data-v="${v}">${v === 0 ? "Livre" : v + " min"}</button>`).join("")}
          </div>
        </div>
        <div class="campo">
          <span class="rotulo">🗳️ Votação</span>
          <div class="segmentado">
            <button class="${c.votacao === "secreta" ? "ativo" : ""}" data-acao="votacao" data-v="secreta">Secreta (no celular)</button>
            <button class="${c.votacao === "grupo" ? "ativo" : ""}" data-acao="votacao" data-v="grupo">Em grupo (mãos)</button>
          </div>
        </div>
        <div class="campo">
          <span class="rotulo">🗂️ Temas <small class="ajuda">(${c.categorias.length ? c.categorias.length + " escolhidos" : "todos"} · ${qtdPalavras} palavras)</small></span>
          <div class="opcoes">
            <button class="chip ${c.categorias.length ? "" : "ativo"}" data-acao="cat-todas">🌈 Tudo misturado</button>
            ${cats}
          </div>
        </div>
      </section>

      ${n < 3 ? `<p class="aviso">Precisa de pelo menos 3 jogadores para começar.</p>` : ""}
      <div class="acoes">
        <button class="btn primario grande" data-acao="comecar" ${n < 3 ? "disabled" : ""}>🚀 Começar jogo</button>
      </div>
      ${rodape()}`;
  }

  function rodape() {
    return `<p class="rodape"><button data-acao="ajuda">Como jogar</button> · ${TOTAL_PALAVRAS} palavras em ${BANCO.length} temas
      ${estado.fase !== "lobby" ? ` · <button data-acao="sair">Encerrar partida</button>` : ""}</p>`;
  }

  function telaRevelar() {
    const r = estado.r;
    const id = r.ordem[r.idxRevelar];
    const j = jog(id);
    if (!r.revelado) {
      return `${barraRodada()}
        <div class="centro passe">
          <h2>📱 Passe o celular para</h2>
          <div>${avatar(id, true)}</div>
          <div class="nome-grande">${esc(j.nome)}</div>
          <p class="subtitulo">Não deixe ninguém ver a tela!</p>
          <div class="acoes"><button class="btn primario grande" data-acao="revelar">👀 Sou ${esc(j.nome)} — ver minha palavra</button></div>
          <p class="ajuda">${r.idxRevelar + 1} de ${r.ordem.length}</p>
        </div>${rodape()}`;
    }
    const ehImp = r.impostores.includes(id);
    const cat = categoriaPorId(r.categoria);
    const ultimo = r.idxRevelar === r.ordem.length - 1;
    let carta;
    if (ehImp) {
      const dicas = r.dicasPorImpostor[id] || [];
      const outros = r.impostores.filter(x => x !== id);
      carta = `<div class="carta-segredo impostor">
          <div class="emoji">🎭</div>
          <div class="rotulo">Você é o</div>
          <div class="palavra">IMPOSTOR</div>
          ${estado.config.mostrarCategoria ? `<div class="categoria">${cat.icone} Tema: ${esc(cat.nome)}</div>` : ""}
          ${dicas.length ? `<div class="rotulo" style="margin-top:10px">💡 Dica${dicas.length > 1 ? "s" : ""}</div><div class="dicas">${dicas.map(d => `<span class="dica">${esc(d)}</span>`).join("")}</div>` : ""}
          ${estado.config.impostoresSeConhecem && outros.length ? `<div class="parceiros">🤝 Parceiro${outros.length > 1 ? "s" : ""}: <b>${outros.map(x => esc(nomeDe(x))).join(", ")}</b></div>` : ""}
          <p class="ajuda" style="color:rgba(255,255,255,.8)">Disfarce! Descubra a palavra pelas pistas dos outros.</p>
        </div>`;
    } else {
      carta = `<div class="carta-segredo inocente">
          <div class="rotulo">A palavra secreta é</div>
          <div class="palavra">${esc(r.palavra)}</div>
          <div class="categoria">${cat.icone} ${esc(cat.nome)}</div>
          <p class="ajuda" style="color:rgba(255,255,255,.8)">Dê pistas sem entregar a palavra para o impostor.</p>
        </div>`;
    }
    return `${barraRodada()}
      <div class="centro"><h2 style="margin-top:14px">${esc(j.nome)}</h2>${carta}
        <div class="acoes"><button class="btn grande ${ultimo ? "verde" : "primario"}" data-acao="esconder">🙈 Esconder ${ultimo ? "e começar a discussão" : "e passar"}</button></div>
      </div>`;
  }

  function telaDiscussao() {
    const r = estado.r;
    const primeiro = r.ordem[0];
    const temTempo = estado.config.tempo > 0;
    return `${barraRodada()}
      <div class="centro">
        <section class="cartao">
          <h2 style="justify-content:center">🗣️ Hora das pistas!</h2>
          <p>Cada um fala <b>uma palavra ou frase</b> relacionada à palavra secreta, na ordem abaixo. Depois discutam quem é o impostor.</p>
          <div class="destaque">${avatar(primeiro)} ${esc(nomeDe(primeiro))} começa</div>
          <div class="ordem">${r.ordem.map((id, i) => `<span class="${i === 0 ? "primeiro" : ""}">${i + 1}. ${esc(nomeDe(id))}</span>`).join("")}</div>
          <p class="ajuda">🎭 ${r.impostores.length} impostor${r.impostores.length > 1 ? "es" : ""} nesta rodada</p>
        </section>
        ${temTempo ? `<section class="cartao">
          <div id="timer" class="timer ${timer.restante <= 10 ? "acabando" : ""}">${formatar(timer.restante)}</div>
          <div class="acoes duas">
            <button class="btn" id="btTimer" data-acao="timer">${timer.rodando ? "⏸ Pausar" : timer.restante === timer.total ? "▶ Iniciar" : timer.restante === 0 ? "⏰ Tempo esgotado" : "▶ Continuar"}</button>
            <button class="btn fantasma" data-acao="timer-reset">↺ Reiniciar</button>
          </div></section>` : ""}
        <div class="acoes"><button class="btn primario grande" data-acao="ir-votacao">🗳️ Ir para a votação</button></div>
      </div>${rodape()}`;
  }

  function telaVotacao() {
    const r = estado.r;
    const k = r.impostores.length;
    if (estado.config.votacao === "grupo") {
      return `${barraRodada()}
        <section class="cartao centro">
          <h2 style="justify-content:center">🗳️ Votação em grupo</h2>
          <p>Contem as mãos levantadas e toquem em quem ${k > 1 ? `os ${k} mais votados` : "foi o mais votado"}. Sem consenso? Não marque ninguém.</p>
          <div class="grade-votos">${r.participantes.map(id => `
            <button class="voto ${r.selecao.includes(id) ? "ativo" : ""}" data-acao="sel" data-id="${id}">${avatar(id)}<span class="nome">${esc(nomeDe(id))}</span></button>`).join("")}</div>
          <div class="acoes"><button class="btn primario grande" data-acao="apurar">🔎 Revelar (${r.selecao.length}/${k})</button></div>
        </section>${rodape()}`;
    }
    const eleitor = r.participantes[r.idxVoto];
    if (!r.votando) {
      return `${barraRodada()}
        <div class="centro passe">
          <h2>🗳️ Votação secreta</h2>
          <p class="subtitulo">Passe o celular para</p>
          <div>${avatar(eleitor, true)}</div>
          <div class="nome-grande">${esc(nomeDe(eleitor))}</div>
          <div class="acoes"><button class="btn primario grande" data-acao="votar">Sou ${esc(nomeDe(eleitor))} — votar</button></div>
          <p class="ajuda">Voto ${r.idxVoto + 1} de ${r.participantes.length}</p>
        </div>${rodape()}`;
    }
    return `${barraRodada()}
      <section class="cartao centro">
        <h2 style="justify-content:center">${avatar(eleitor)} ${esc(nomeDe(eleitor))}, quem é o impostor?</h2>
        <p class="subtitulo">Escolha ${k > 1 ? `${k} suspeitos` : "1 suspeito"}.</p>
        <div class="grade-votos">${r.participantes.filter(id => id !== eleitor).map(id => `
          <button class="voto ${r.selecao.includes(id) ? "ativo" : ""}" data-acao="sel" data-id="${id}">${avatar(id)}<span class="nome">${esc(nomeDe(id))}</span></button>`).join("")}</div>
        <div class="acoes"><button class="btn primario grande" data-acao="confirmar-voto" ${r.selecao.length !== k ? "disabled" : ""}>✅ Confirmar voto</button></div>
      </section>`;
  }

  function telaResultado() {
    const r = estado.r;
    const cat = categoriaPorId(r.categoria);
    const todos = r.pegos.length === r.impostores.length;
    const nenhum = r.pegos.length === 0;
    const titulo = todos ? "Impostor descoberto! 🎉" : nenhum ? "O impostor escapou! 😈" : "Pegaram só parte dos impostores!";
    const linhas = r.participantes.slice().sort((a, b) => (r.contagem[b] || 0) - (r.contagem[a] || 0)).map(id => `
      <tr><td>${avatar(id)} ${esc(nomeDe(id))}
        ${r.impostores.includes(id) ? `<span class="tag imp">impostor</span>` : ""}
        ${r.acusados.includes(id) ? `<span class="tag ${r.impostores.includes(id) ? "pego" : ""}" style="${r.impostores.includes(id) ? "" : "background:#5a4f8f"}">acusado</span>` : ""}
      </td><td>${estado.config.votacao === "secreta" ? (r.contagem[id] || 0) + " voto" + ((r.contagem[id] || 0) === 1 ? "" : "s") : ""}</td></tr>`).join("");
    return `${barraRodada()}
      <section class="cartao centro">
        <div class="resultado-titulo ${todos ? "vitoria" : "derrota"}">${titulo}</div>
        <p>A palavra era <b style="font-size:22px">${esc(r.palavra)}</b> <span class="ajuda">(${cat.icone} ${esc(cat.nome)})</span></p>
        <p>🎭 Impostor${r.impostores.length > 1 ? "es" : ""}: ${r.impostores.map(id => `<b>${esc(nomeDe(id))}</b>`).join(", ")}</p>
        ${r.empate ? `<p class="aviso">Deu empate na votação — ninguém empatado foi eliminado.</p>` : ""}
        ${!r.acusados.length && !r.empate ? `<p class="aviso">Ninguém foi acusado.</p>` : ""}
        <table class="tabela-votos">${linhas}</table>
        <div class="acoes">
          ${r.pegos.length
            ? `<button class="btn primario grande" data-acao="ir-chute">🎯 Chance de redenção do impostor</button>`
            : `<button class="btn primario grande" data-acao="placar">📊 Ver placar</button>`}
        </div>
      </section>`;
  }

  function telaChute() {
    const r = estado.r;
    const id = r.pegos[r.idxChute];
    if (!r.chuteAberto) {
      return `${barraRodada()}
        <div class="centro passe">
          <h2>🎯 Redenção!</h2>
          <p class="subtitulo">${esc(nomeDe(id))} foi descoberto(a), mas pode ganhar <b>+${PTS.chuteCerto} pontos</b> se acertar a palavra secreta.</p>
          <div>${avatar(id, true)}</div>
          <div class="nome-grande">${esc(nomeDe(id))}</div>
          <div class="acoes"><button class="btn primario grande" data-acao="abrir-chute">Chutar a palavra</button></div>
        </div>`;
    }
    const opcoes = r.opcoesChute[id] || [];
    const escolhido = r.chutes[id];
    if (escolhido !== undefined) {
      const certo = escolhido === r.palavra;
      return `${barraRodada()}
        <section class="cartao centro">
          <div class="resultado-titulo ${certo ? "vitoria" : "derrota"}">${certo ? "Acertou! 🎯" : "Errou! ❌"}</div>
          <p>${esc(nomeDe(id))} chutou <b>${esc(escolhido)}</b>. A palavra era <b>${esc(r.palavra)}</b>.</p>
          <div class="acoes"><button class="btn primario grande" data-acao="prox-chute">${r.idxChute < r.pegos.length - 1 ? "Próximo impostor" : "📊 Ver placar"}</button></div>
        </section>`;
    }
    return `${barraRodada()}
      <section class="cartao centro">
        <h2 style="justify-content:center">${avatar(id)} ${esc(nomeDe(id))}, qual era a palavra?</h2>
        <div class="grade-votos">${opcoes.map(w => `<button class="voto" data-acao="chutar" data-w="${esc(w)}"><span class="nome" style="white-space:normal">${esc(w)}</span></button>`).join("")}</div>
      </section>`;
  }

  function telaPlacar() {
    const r = estado.r;
    const fim = estado.rodada >= estado.config.rodadas;
    const rk = ranking();
    const lider = rk[0] ? rk[0].pontos : 0;
    return `${barraRodada()}
      <section class="cartao">
        <h2>📊 Placar ${fim ? "final" : "parcial"}</h2>
        <ol class="placar">${rk.map((j, i) => `
          <li class="${j.pontos === lider && lider > 0 ? "lider" : ""}"><span class="pos">${j.pontos === lider && lider > 0 ? "👑" : i + 1}</span>${avatar(j.id)}
            <span class="cresce" style="flex:1;font-weight:700">${esc(j.nome)}
              ${r && r.ganhos[j.id] ? `<span class="pontos-mais"> +${r.ganhos[j.id]}</span>` : ""}
              ${r && !r.participantes.includes(j.id) ? `<span class="tag ok">novo</span>` : ""}</span>
            <span class="pts">${j.pontos}</span></li>`).join("")}</ol>
      </section>
      <div class="acoes">
        ${fim
          ? `<button class="btn primario grande" data-acao="final">🏆 Revelar o campeão</button>
             <button class="btn fantasma" data-acao="mais-rodada">➕ Jogar mais uma rodada</button>`
          : `<button class="btn primario grande" data-acao="proxima">▶ Próxima rodada (${estado.rodada + 1}/${estado.config.rodadas})</button>`}
      </div>
      <section class="cartao">
        <h2>🚪 Chegou alguém?</h2>
        <p class="ajuda" style="margin-top:0">Quem entrar agora joga a partir da próxima rodada e também vai ser impostor.</p>
        ${formEntrada()}
        <details style="margin-top:8px"><summary class="ajuda" style="cursor:pointer">Alguém saiu? Remover jogador</summary>${listaJogadores(estado.jogadores.length > 3)}</details>
      </section>
      ${!fim ? `<div class="acoes"><button class="btn fantasma" data-acao="final">🏁 Encerrar agora e ver campeão</button></div>` : ""}
      ${rodape()}`;
  }

  function telaFinal() {
    const rk = ranking();
    const top = rk[0];
    const campeoes = rk.filter(j => j.pontos === top.pontos);
    const pod = [rk[1], rk[0], rk[2]];
    const degrau = (j, p) => j ? `<div class="degrau p${p}">${p === 1 ? `<div class="coroa">👑</div>` : ""}${avatar(j.id, p === 1)}
        <div class="nome">${esc(j.nome)}</div><div class="pts">${j.pontos} pts</div><div class="bloco">${p}º</div></div>` : `<div class="degrau"></div>`;
    const melhor = (campo) => { const m = Math.max(...rk.map(j => j[campo])); return m > 0 ? rk.filter(j => j[campo] === m).map(j => esc(j.nome)).join(", ") + ` (${m})` : "—"; };
    return `
      <header class="topo"><div class="logo">🏆</div><h1 class="titulo">FIM DE JOGO</h1>
        <p class="subtitulo">${estado.rodada} rodada${estado.rodada > 1 ? "s" : ""} jogada${estado.rodada > 1 ? "s" : ""}</p></header>
      <div class="podio">${degrau(pod[0], 2)}${degrau(pod[1], 1)}${degrau(pod[2], 3)}</div>
      <p class="centro campeao">${campeoes.length > 1 ? "Empate! Campeões: " : "Campeão: "}${campeoes.map(j => esc(j.nome)).join(" & ")}</p>
      <section class="cartao">
        <h2>🏅 Destaques</h2>
        <div class="estatisticas">
          <div class="estat"><div class="r">😈 Melhor impostor</div><div class="v">${melhor("vitoriasImpostor")}</div></div>
          <div class="estat"><div class="r">🔎 Detetive</div><div class="v">${melhor("acertos")}</div></div>
          <div class="estat"><div class="r">🎭 Mais vezes impostor</div><div class="v">${melhor("vezesImpostor")}</div></div>
          <div class="estat"><div class="r">👥 Jogadores</div><div class="v">${rk.length}</div></div>
        </div>
      </section>
      <section class="cartao"><h2>📊 Classificação</h2>
        <ol class="placar">${rk.map((j, i) => `<li><span class="pos">${i + 1}</span>${avatar(j.id)}<span style="flex:1;font-weight:700">${esc(j.nome)}</span><span class="pts">${j.pontos}</span></li>`).join("")}</ol>
      </section>
      <div class="acoes">
        <button class="btn primario grande" data-acao="revanche">🔁 Revanche (mesmos jogadores)</button>
        <button class="btn fantasma" data-acao="inicio">🏠 Voltar ao início</button>
      </div>`;
  }

  function abrirAjuda() {
    const m = $("#modal");
    m.innerHTML = `<div class="caixa">
      <h2>🕵️ Como jogar</h2>
      <ol>
        <li><b>Entrem no jogo:</b> cada pessoa digita o nome. Dá para entrar mais gente entre as rodadas.</li>
        <li><b>Configurem</b> quantos impostores, quantas rodadas, temas e dicas.</li>
        <li><b>Passem o celular:</b> cada um vê sua palavra secreta em segredo. O impostor só vê o tema e uma dica vaga.</li>
        <li><b>Pistas:</b> na ordem, cada um fala uma palavra relacionada. Nada muito óbvio, senão o impostor descobre!</li>
        <li><b>Votação:</b> secreta no celular ou em grupo levantando as mãos.</li>
        <li><b>Redenção:</b> impostor descoberto pode chutar a palavra para ganhar pontos.</li>
        <li>A cada rodada o impostor muda. No fim, <b>quem tiver mais pontos é o campeão</b>! 🏆</li>
      </ol>
      <h3>Pontuação</h3>
      <ul>
        <li>Inocente que votou num impostor: <b>+${PTS.votoCerto}</b></li>
        <li>Todos os impostores descobertos: <b>+${PTS.todosPegos}</b> para cada inocente</li>
        <li>Votação em grupo: <b>+${PTS.impostorPegoGrupo}</b> por impostor descoberto, para cada inocente</li>
        <li>Impostor que escapou: <b>+${PTS.impostorEscapou}</b></li>
        <li>Impostor descoberto que acertou a palavra: <b>+${PTS.chuteCerto}</b></li>
        <li>Empate na votação: ninguém empatado é eliminado.</li>
      </ul>
      <div class="acoes"><button class="btn primario grande" data-acao="fechar-modal">Bora jogar!</button></div>
    </div>`;
    m.classList.remove("escondido");
  }

  function confirmar(texto, ok) {
    const m = $("#modal");
    m.innerHTML = `<div class="caixa centro"><h2>${texto}</h2>
      <div class="acoes duas"><button class="btn fantasma" data-acao="fechar-modal">Cancelar</button><button class="btn primario" data-acao="confirmar-ok">Sim</button></div></div>`;
    m.classList.remove("escondido");
    confirmarCallback = ok;
  }
  let confirmarCallback = null;
  function fecharModal() { $("#modal").classList.add("escondido"); confirmarCallback = null; }

  // ---------- Eventos ----------
  document.addEventListener("submit", e => {
    const form = e.target.closest("[data-form=entrar]");
    if (!form) return;
    e.preventDefault();
    const input = $("#novoNome");
    const erro = adicionarJogador(input.value);
    if (erro) { $("#erroNome").textContent = erro; vibrar(80); return; }
    render();
    const novo = $("#novoNome");
    if (novo) novo.focus();
  });

  document.addEventListener("change", e => {
    const a = e.target.dataset.acao;
    if (a === "mostrarCategoria" || a === "impostoresSeConhecem") { estado.config[a] = e.target.checked; salvar(); }
  });

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-acao]");
    if (!el || el.disabled) return;
    const a = el.dataset.acao;
    if (a === "mostrarCategoria" || a === "impostoresSeConhecem") return; // tratado no change
    const c = estado.config;
    const r = estado.r;
    const k = r ? r.impostores.length : 0;

    switch (a) {
      case "remover": removerJogador(el.dataset.id); break;
      case "imp-": c.impostores = Math.max(1, c.impostores - 1); break;
      case "imp+": c.impostores = Math.min(maxImpostores(estado.jogadores.length), c.impostores + 1); break;
      case "rod-": c.rodadas = Math.max(1, c.rodadas - 1); break;
      case "rod+": c.rodadas = Math.min(50, c.rodadas + 1); break;
      case "rod=": c.rodadas = Math.max(1, estado.jogadores.length); break;
      case "dicas": c.dicas = +el.dataset.v; break;
      case "tempo": c.tempo = +el.dataset.v; break;
      case "votacao": c.votacao = el.dataset.v; break;
      case "cat": {
        const id = el.dataset.id;
        c.categorias = c.categorias.includes(id) ? c.categorias.filter(x => x !== id) : c.categorias.concat(id);
        if (c.categorias.length === BANCO.length) c.categorias = [];
        break;
      }
      case "cat-todas": c.categorias = []; break;
      case "comecar":
        if (estado.jogadores.length < 3) return;
        estado.rodada = 0; estado.fila = []; estado.r = null;
        estado.jogadores.forEach(j => Object.assign(j, { pontos: 0, vezesImpostor: 0, vitoriasImpostor: 0, acertos: 0 }));
        novaRodada();
        break;
      case "revelar": r.revelado = true; vibrar(40); break;
      case "esconder":
        r.revelado = false;
        if (r.idxRevelar < r.ordem.length - 1) r.idxRevelar++;
        else { estado.fase = "discussao"; resetarTimer(); }
        break;
      case "timer":
        if (timer.rodando) pararTimer();
        else if (timer.restante > 0) { timer.rodando = true; timer.intervalo = setInterval(tickTimer, 1000); }
        atualizarTimerUI();
        return;
      case "timer-reset": resetarTimer(); break;
      case "ir-votacao": estado.fase = "votacao"; r.selecao = []; r.votando = false; r.idxVoto = 0; r.votos = {}; break;
      case "votar": r.votando = true; r.selecao = []; break;
      case "sel": {
        const id = el.dataset.id;
        if (r.selecao.includes(id)) r.selecao = r.selecao.filter(x => x !== id);
        else { r.selecao.push(id); if (r.selecao.length > k) r.selecao.shift(); }
        break;
      }
      case "confirmar-voto":
        r.votos[r.participantes[r.idxVoto]] = r.selecao.slice();
        r.selecao = []; r.votando = false;
        if (r.idxVoto < r.participantes.length - 1) r.idxVoto++;
        else { apurarVotos(); }
        break;
      case "apurar": apurarVotos(); break;
      case "ir-chute": estado.fase = "chute"; r.idxChute = 0; r.chuteAberto = false; break;
      case "abrir-chute": r.chuteAberto = true; break;
      case "chutar": r.chutes[r.pegos[r.idxChute]] = el.dataset.w; vibrar(60); break;
      case "prox-chute":
        if (r.idxChute < r.pegos.length - 1) { r.idxChute++; r.chuteAberto = false; }
        else irParaPlacar();
        break;
      case "placar": irParaPlacar(); break;
      case "proxima": novaRodada(); break;
      case "mais-rodada": c.rodadas++; novaRodada(); break;
      case "final": estado.fase = "final"; break;
      case "revanche":
        estado.jogadores.forEach(j => Object.assign(j, { pontos: 0, vezesImpostor: 0, vitoriasImpostor: 0, acertos: 0 }));
        estado.rodada = 0; estado.fila = []; estado.r = null; estado.fase = "lobby";
        break;
      case "inicio": estado.fase = "lobby"; estado.rodada = 0; estado.r = null; estado.fila = []; break;
      case "sair": confirmar("Encerrar a partida e voltar ao início?", () => { estado.fase = "lobby"; estado.rodada = 0; estado.r = null; estado.fila = []; }); return;
      case "ajuda": abrirAjuda(); return;
      case "fechar-modal": fecharModal(); return;
      case "confirmar-ok": { const cb = confirmarCallback; fecharModal(); if (cb) cb(); salvar(); render(); return; }
      default: return;
    }
    salvar();
    render();
  });

  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") fecharModal(); });

  // ---------- Confete ----------
  function confete() {
    const cv = $("#confete");
    const ctx = cv.getContext("2d");
    const W = cv.width = innerWidth, H = cv.height = innerHeight;
    const pecas = Array.from({ length: 160 }, () => ({
      x: Math.random() * W, y: -20 - Math.random() * H, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, rot: Math.random() * 6, vr: -.2 + Math.random() * .4, cor: sorteio(CORES)
    }));
    const inicio = performance.now();
    (function quadro(t) {
      ctx.clearRect(0, 0, W, H);
      pecas.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.cor; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (t - inicio < 5000) requestAnimationFrame(quadro); else ctx.clearRect(0, 0, W, H);
    })(inicio);
  }

  // Se recarregar a página no meio da discussão, o timer volta ao início
  if (estado.fase === "discussao") resetarTimer();
  render();
})();
