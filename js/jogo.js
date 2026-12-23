/* =========================================================
   IMPOSTOR — jogo de festa
   Modos:
   - Local: um celular só, passando de mão em mão.
   - Online: cada um no seu celular, com vídeo e áudio (WebRTC/PeerJS).
     O celular de quem cria a sala é o "anfitrião": guarda o jogo e
     envia a cada jogador só o que ele pode ver.
   ========================================================= */
(function () {
  "use strict";

  const CHAVE = "impostor:v1";
  const CHAVE_NOME = "impostor:nome";
  const PREFIXO_SALA = "impjogo-";
  // Dentro do Claude (artifact) não há câmera, microfone nem WebRTC: só o modo de um celular só.
  const SEM_ONLINE = window.MODO_ARTEFATO === true;
  const SITE_ONLINE = "https://andrejundiai.github.io/impostorJogo/";
  const CORES = ["#ff3d6e", "#4cc9f0", "#2ee59d", "#ffd23f", "#b15cff", "#ff7a59", "#3a86ff", "#f72585",
    "#06d6a0", "#ff9f1c", "#8338ec", "#ef476f", "#118ab2", "#e76f51", "#43aa8b", "#f15bb5"];

  // Pontuação
  const PTS = {
    votoCerto: 1,        // inocente que votou num impostor (votação secreta)
    todosPegos: 1,       // bônus p/ cada inocente quando TODOS os impostores são descobertos (votação secreta)
    impostorPegoGrupo: 1,// por impostor descoberto, p/ cada inocente (votação em grupo)
    impostorEscapou: 3,  // impostor que não foi descoberto
    chuteCerto: 2        // bônus: impostor que escapou e ainda escreve a palavra certa
  };

  // ---------- Banco de palavras ----------
  const N = window.ImpostorNucleo;
  const BANCO = N.lerBanco(window.CATEGORIAS);
  const TOTAL_PALAVRAS = BANCO.reduce((s, c) => s + c.palavras.length, 0);
  const categoriaPorId = id => BANCO.find(c => c.id === id);

  // ---------- Estado ----------
  const configPadrao = () => ({
    impostores: 1, rodadas: 5, categorias: [], dicas: 1, mostrarCategoria: true,
    impostoresSeConhecem: false, tempo: 3, votacao: "secreta"
  });

  function novoEstado(jogadores, config) {
    return {
      fase: "lobby", jogadores: jogadores || [], config: config || configPadrao(), rodada: 0, fila: [], usadas: [], r: null, seq: 1, historico: [],
      timer: { rodando: false, restante: 0, fim: 0 }
    };
  }

  const FASES = ["lobby", "revelar", "discussao", "votacao", "resultado", "chute", "placar", "final"];
  const num = (v, min, max, padrao) => { v = Math.round(+v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao; };

  // Confere e conserta um estado salvo (de versões antigas ou corrompido) para nunca travar a tela.
  function validarEstado(s) {
    if (!s || typeof s !== "object" || !Array.isArray(s.jogadores)) return null;
    const ids = new Set();
    s.jogadores = s.jogadores
      .filter(j => j && typeof j.id === "string" && typeof j.nome === "string" && j.nome.trim() && !ids.has(j.id) && ids.add(j.id))
      .slice(0, 30)
      .map((j, i) => ({
        id: j.id, nome: j.nome.trim().slice(0, 20), cor: typeof j.cor === "string" ? j.cor : CORES[i % CORES.length],
        pontos: num(j.pontos, -999, 9999, 0), vezesImpostor: num(j.vezesImpostor, 0, 999, 0),
        vitoriasImpostor: num(j.vitoriasImpostor, 0, 999, 0), acertos: num(j.acertos, 0, 999, 0)
      }));
    const c = Object.assign(configPadrao(), s.config && typeof s.config === "object" ? s.config : {});
    c.impostores = num(c.impostores, 1, 14, 1); c.rodadas = num(c.rodadas, 1, 50, 5); c.dicas = num(c.dicas, 0, 3, 1); c.tempo = num(c.tempo, 0, 10, 3);
    c.categorias = Array.isArray(c.categorias) ? c.categorias.filter(id => categoriaPorId(id)) : [];
    c.votacao = c.votacao === "grupo" ? "grupo" : "secreta";
    c.mostrarCategoria = c.mostrarCategoria !== false; c.impostoresSeConhecem = c.impostoresSeConhecem === true;
    s.config = c;
    s.fila = Array.isArray(s.fila) ? s.fila.filter(id => ids.has(id)) : [];
    s.usadas = Array.isArray(s.usadas) ? s.usadas.filter(w => typeof w === "string") : [];
    s.rodada = num(s.rodada, 0, 999, 0);
    s.historico = Array.isArray(s.historico) ? s.historico.filter(h => h && typeof h.palavra === "string" && Array.isArray(h.impostores)).slice(-100) : [];
    s.seq = Math.max(num(s.seq, 1, 1e6, 1), ...s.jogadores.map(j => (+String(j.id).replace(/\D/g, "") || 0) + 1));
    s.timer = s.timer && typeof s.timer === "object" ? s.timer : { rodando: false, restante: 0, fim: 0 };
    const r = s.r;
    const rodadaOk = r && typeof r === "object" && typeof r.palavra === "string" && categoriaPorId(r.categoria) &&
      ["participantes", "ordem", "impostores"].every(k => Array.isArray(r[k])) && r.participantes.length >= 3;
    if (rodadaOk) {
      ["prontos", "pegos", "acusados", "chutadores"].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; });
      ["votos", "chutes", "acertou", "ganhos", "contagem", "dicasPorImpostor"].forEach(k => { if (!r[k] || typeof r[k] !== "object") r[k] = {}; });
      if (!Array.isArray(r.selecao)) r.selecao = [];
      r.vez = num(r.vez, 0, r.ordem.length, 0); r.volta = num(r.volta, 1, 99, 1);
      r.idxRevelar = num(r.idxRevelar, 0, r.ordem.length - 1, 0); r.idxVoto = num(r.idxVoto, 0, r.participantes.length - 1, 0);
      r.nImp = r.impostores.length || 1;
    } else s.r = null;
    const precisaRodada = s.fase !== "lobby" && s.fase !== "final";
    if (!FASES.includes(s.fase) || (precisaRodada && !s.r) || (s.fase === "final" && !s.jogadores.length)) { s.fase = "lobby"; s.r = null; }
    return s;
  }

  function carregar() {
    try { return validarEstado(JSON.parse(localStorage.getItem(CHAVE))); } catch (e) { return null; }
  }

  let estado = carregar() || novoEstado();

  // Conexão online
  const net = {
    ativo: false, anfitriao: false, peer: null, codigo: "", meuId: null, meuPeer: null, meuNome: "",
    conns: new Map(),    // (anfitrião) peerId -> conexão de dados
    ids: new Map(),      // (anfitrião) peerId -> id do jogador
    hostConn: null,      // (convidado) conexão com o anfitrião
    stream: null, chamadas: new Map(), wakeLock: null, timeout: null,
    chave: "",           // (convidado) senha secreta para voltar à sala no mesmo lugar se a conexão cair
    reconexao: null      // (convidado) { tentativa, timer } enquanto tenta voltar
  };
  const ESPERAS_RECONEXAO = [800, 1500, 2500, 4000, 5000, 6000, 8000, 8000]; // ~36 s no total
  // Estado só da tela deste aparelho (não vai para a rede)
  const ui = { tela: null, erro: "", msg: "", codigo: "", revelado: false, selecao: [], chaveTela: "" };

  function salvar() {
    if (net.ativo) { if (net.anfitriao) transmitir(); return; }
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
  }

  // ---------- Utilidades ----------
  const $ = sel => document.querySelector(sel);
  const app = $("#app");
  const { esc, embaralhar, sorteio, maxImpostores, acertouPalavra } = N;
  const jog = id => estado.jogadores.find(j => j.id === id);
  const nomeDe = id => (jog(id) ? jog(id).nome : "?");
  const vibrar = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ignora */ } };
  const nImp = r => r.nImp || (r.impostores ? r.impostores.length : 1);
  const online = () => net.ativo;
  const souAnfitriao = () => !net.ativo || net.anfitriao; // no modo local, o aparelho é o "anfitrião"
  const estaOnline = id => { const j = jog(id); return !!j && (!net.ativo || j.online !== false); };
  // Jogadores que participam de uma nova rodada
  const ativosIds = () => estado.jogadores.filter(j => !net.ativo || j.online).map(j => j.id);

  function avatar(id, grande) {
    const j = jog(id);
    if (!j) return "";
    const ini = j.nome.trim().charAt(0).toUpperCase() || "?";
    const off = net.ativo && j.online === false;
    return `<span class="avatar${grande ? " g" : ""}${off ? " off" : ""}" style="background:${esc(j.cor)}" aria-hidden="true">${esc(ini)}</span>`;
  }

  function categoriasAtivas() {
    const ids = estado.config.categorias;
    return ids.length ? BANCO.filter(c => ids.includes(c.id)) : BANCO;
  }

  // ---------- Jogadores ----------
  function adicionarJogador(nome) {
    nome = String(nome || "").trim().replace(/\s+/g, " ").slice(0, 20);
    if (!nome) return { erro: "Digite um nome." };
    if (estado.jogadores.some(j => j.nome.toLowerCase() === nome.toLowerCase())) return { erro: "Esse nome já está no jogo." };
    if (estado.jogadores.length >= 30) return { erro: "Máximo de 30 jogadores." };
    const usadas = estado.jogadores.map(j => j.cor);
    const cor = CORES.find(c => !usadas.includes(c)) || sorteio(CORES);
    const j = { id: "j" + (estado.seq++), nome, cor, pontos: 0, vezesImpostor: 0, vitoriasImpostor: 0, acertos: 0 };
    estado.jogadores.push(j);
    // Quem entra no meio do jogo também entra na fila de impostores, numa posição aleatória
    if (estado.fila.length) estado.fila.splice(Math.floor(Math.random() * (estado.fila.length + 1)), 0, j.id);
    return { jogador: j };
  }

  function removerJogador(id) {
    estado.jogadores = estado.jogadores.filter(j => j.id !== id);
    estado.fila = estado.fila.filter(x => x !== id);
    ajustarImpostores();
  }

  function ajustarImpostores() {
    estado.config.impostores = Math.min(Math.max(1, estado.config.impostores), maxImpostores(ativosIds().length));
  }

  function zerarPlacar() {
    estado.jogadores.forEach(j => Object.assign(j, { pontos: 0, vezesImpostor: 0, vitoriasImpostor: 0, acertos: 0 }));
    estado.rodada = 0; estado.fila = []; estado.r = null; estado.historico = [];
    // "usadas" é mantida: numa revanche as palavras da partida anterior não se repetem (o sorteio recomeça sozinho se esgotar)
  }

  // ---------- Rodadas ----------
  // A fila garante que o impostor muda a cada rodada: todo mundo é impostor
  // uma vez antes de alguém repetir. Quem está desconectado guarda o lugar na fila.
  function sortearImpostores(k, ativos, anteriores) {
    const res = N.proximosImpostores({ fila: estado.fila, todos: estado.jogadores.map(j => j.id), ativos, anteriores, k });
    estado.fila = res.fila;
    return res.escolhidos;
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
    const ativos = ativosIds();
    const k = Math.min(estado.config.impostores, maxImpostores(ativos.length));
    const anteriores = estado.r ? (estado.r.impostores || []) : [];
    const impostores = sortearImpostores(k, ativos, anteriores);
    impostores.forEach(id => { jog(id).vezesImpostor++; });
    const { c, p } = sortearPalavra();
    // Quem começa é sorteado; depois segue em roda, na ordem de entrada, até completar todo mundo.
    // Ex.: entraram Ana, Bruno, Carla, Davi e sorteou Carla → Carla, Davi, Ana, Bruno.
    const ordem = N.ordemEmRoda(ativos, Math.floor(Math.random() * ativos.length));
    // Dicas dinâmicas: cada impostor recebe dicas sorteadas na hora
    const dicasPorImpostor = {};
    impostores.forEach(id => { dicasPorImpostor[id] = embaralhar(p.dicas).slice(0, estado.config.dicas); });

    estado.rodada++;
    estado.r = {
      palavra: p.palavra, categoria: c.id, dicas: p.dicas, dicasPorImpostor,
      impostores, nImp: impostores.length, participantes: ativos, ordem,
      idxRevelar: 0, revelado: false, prontos: [], vez: 0, volta: 1,
      votos: {}, idxVoto: 0, votando: false, selecao: [],
      acusados: [], pegos: [], chutadores: [], empate: false, contagem: {},
      chutes: {}, acertou: {}, idxChute: 0, chuteAberto: false,
      ganhos: {}, pontuado: false
    };
    estado.fase = "revelar";
    resetarTimer();
  }

  function irParaDiscussao() {
    estado.fase = "discussao";
    estado.r.vez = -1; estado.r.volta = 1;
    avancarFala();
    resetarTimer();
    if (online() && estado.config.tempo > 0) iniciarTimer();
  }

  // Passa a vez de falar a dica para o próximo da ordem (pula quem está desconectado)
  function avancarFala() {
    const r = estado.r;
    let v = r.vez + 1;
    while (v < r.ordem.length && !estaOnline(r.ordem[v])) v++;
    r.vez = v; // r.vez === r.ordem.length => todos já falaram nesta volta
  }

  function novaVoltaDeDicas() {
    const r = estado.r;
    r.volta++; r.vez = -1;
    avancarFala();
  }

  function irParaVotacao() {
    const r = estado.r;
    estado.fase = "votacao";
    r.selecao = []; r.votando = false; r.idxVoto = 0; r.votos = {};
    if (online()) estado.config.votacao = "secreta";
  }

  function apurarVotos() {
    const r = estado.r;
    const k = r.impostores.length;
    const cont = {};
    r.participantes.forEach(id => { cont[id] = 0; });
    if (estado.config.votacao === "secreta") {
      const res = N.apurar(r.participantes, r.votos, k);
      Object.assign(cont, res.contagem);
      r.acusados = res.acusados;
      r.empate = res.empate;
    } else {
      r.acusados = r.selecao.slice();
    }
    r.contagem = cont;
    r.pegos = r.acusados.filter(id => r.impostores.includes(id));
    // Só o impostor que NÃO foi descoberto tem a chance de escrever a palavra (bônus)
    r.chutadores = r.impostores.filter(id => !r.pegos.includes(id));
    r.idxChute = 0;
    r.chuteAberto = false;
    estado.fase = "resultado";
  }

  const chutadores = r => r.chutadores || [];
  // Bônus pendente: algum impostor que escapou ainda não escreveu (a palavra fica escondida)
  const redencaoPendente = r => chutadores(r).length > 0 && chutadores(r).some(id => r.chutes[id] === undefined) && ["resultado", "chute"].includes(estado.fase);

  function registrarChute(id, texto) {
    const r = estado.r;
    texto = String(texto || "").trim().slice(0, 40);
    r.chutes[id] = texto;               // "" = preferiu não chutar
    r.acertou = r.acertou || {};
    r.acertou[id] = acertouPalavra(texto, r.palavra);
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
      if (r.pegos.includes(id)) return; // descoberto: não ganha nada
      g[id] += PTS.impostorEscapou;
      if (jog(id)) jog(id).vitoriasImpostor++;
      if (r.acertou && r.acertou[id]) g[id] += PTS.chuteCerto; // escapou E acertou a palavra
    });
    Object.keys(g).forEach(id => { if (jog(id)) jog(id).pontos += g[id]; });
    r.ganhos = g;
    r.pontuado = true;
    // Guarda o resumo da rodada (com nomes, para continuar legível se alguém sair)
    estado.historico = (estado.historico || []).concat({
      n: estado.rodada, palavra: r.palavra, categoria: r.categoria,
      impostores: r.impostores.map(id => ({ nome: jog(id) ? jog(id).nome : "?", pego: r.pegos.includes(id), acertou: !!(r.acertou && r.acertou[id]) }))
    }).slice(-100);
  }

  function irParaPlacar() {
    calcularPontos();
    estado.fase = "placar";
  }

  function ranking() {
    return estado.jogadores.slice().sort((a, b) =>
      b.pontos - a.pontos || b.vitoriasImpostor - a.vitoriasImpostor || b.acertos - a.acertos || a.nome.localeCompare(b.nome));
  }

  // Ações que cada jogador faz no próprio celular (modo online). Só o anfitrião aplica.
  function aplicarAcaoJogador(id, m) {
    const r = estado.r;
    if (!r || !r.participantes.includes(id) || !m) return;
    if (m.t === "falei" && estado.fase === "discussao") {
      if (r.ordem[r.vez] !== id) return;
      avancarFala();
    } else if (m.t === "pronto" && estado.fase === "revelar") {
      if (!r.prontos.includes(id)) r.prontos.push(id);
    } else if (m.t === "voto" && estado.fase === "votacao" && !r.votos[id]) {
      const lista = [...new Set(Array.isArray(m.lista) ? m.lista : [])].filter(x => x !== id && r.participantes.includes(x));
      if (lista.length !== nImp(r)) return;
      r.votos[id] = lista;
    } else if (m.t === "chute" && estado.fase === "chute" && chutadores(r).includes(id) && r.chutes[id] === undefined) {
      registrarChute(id, m.w);
    } else return;
    verificarAvanco();
    salvar();
    render();
  }

  // Avança sozinho quando todos que estão conectados terminaram
  function verificarAvanco() {
    const r = estado.r;
    if (!online() || !r) return;
    const conectados = r.participantes.filter(estaOnline);
    if (estado.fase === "revelar" && conectados.every(id => r.prontos.includes(id))) irParaDiscussao();
    else if (estado.fase === "votacao" && conectados.length && conectados.every(id => r.votos[id])) apurarVotos();
  }

  // ---------- Timer (compartilhado) ----------
  function resetarTimer() { estado.timer = { rodando: false, restante: estado.config.tempo * 60, fim: 0 }; }
  function iniciarTimer() { const t = estado.timer; if (t.restante <= 0) return; t.fim = Date.now() + t.restante * 1000; t.rodando = true; }
  function pausarTimer() { const t = estado.timer; t.restante = restanteTimer(); t.rodando = false; }
  function restanteTimer() {
    const t = estado.timer || {};
    return t.rodando ? Math.max(0, Math.ceil((t.fim - Date.now()) / 1000)) : Math.max(0, Math.round(t.restante || 0));
  }
  const formatar = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  let ultimoApito = 0;
  function textoBotaoTimer() {
    const t = estado.timer; const rest = restanteTimer();
    if (rest === 0) return "⏰ Tempo esgotado";
    if (t.rodando) return "⏸ Pausar";
    return rest === estado.config.tempo * 60 ? "▶ Iniciar" : "▶ Continuar";
  }
  setInterval(() => {
    if (estado.fase !== "discussao" || !estado.timer) return;
    const rest = restanteTimer();
    const el = $("#timer");
    if (el) { el.textContent = formatar(rest); el.classList.toggle("acabando", rest <= 10); }
    const bt = $("#btTimer");
    if (bt) bt.textContent = textoBotaoTimer();
    if (estado.timer.rodando && rest === 0 && ultimoApito !== estado.timer.fim) {
      ultimoApito = estado.timer.fim; bipe(); vibrar([300, 120, 300, 120, 600]);
    }
  }, 250);
  const som = nome => { try { window.ImpostorSons && window.ImpostorSons.tocar(nome); } catch (e) { /* ignora */ } };
  const bipe = () => som("alarme");

  // Sons que acompanham as mudanças de tela (vale para todos os aparelhos, inclusive no online)
  function sonsDaTela() {
    const r = estado.r;
    const marca = { fase: estado.fase, rodada: estado.rodada, vez: r ? r.vez : null, nAcertos: r && r.acertou ? Object.keys(r.acertou).length : 0 };
    const antes = ui.marcaSom;
    ui.marcaSom = marca;
    if (!antes || !r) return; // primeira tela: silêncio
    const mudouFase = marca.fase !== antes.fase || marca.rodada !== antes.rodada;
    if (mudouFase && marca.fase === "resultado") som(r.pegos && r.impostores && r.pegos.length === r.impostores.length && r.pegos.length ? "descoberto" : "escapou");
    else if (mudouFase && marca.fase === "final") som("campeao");
    if (marca.fase === "discussao" && (mudouFase || marca.vez !== antes.vez) && r.ordem && r.vez < r.ordem.length) {
      const minha = online() && r.ordem[r.vez] === net.meuId;
      som(minha ? "minhaVez" : "vez");
      if (minha) vibrar([80, 60, 80]);
    }
    if (marca.fase === "chute" && marca.nAcertos > antes.nAcertos) {
      const local = !online() && chutadores(r)[r.idxChute];
      som(local ? (r.acertou[local] ? "acerto" : "erro") : (Object.values(r.acertou).some(Boolean) ? "acerto" : "erro"));
    }
  }

  // =========================================================
  //  REDE (PeerJS) — vídeo, áudio e sincronização do jogo
  // =========================================================
  const OPCOES_PEER = {
    debug: 0,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:global.stun.twilio.com:3478" },
        { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turn:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" }
      ]
    }
  };
  // Permite usar um servidor PeerJS próprio (opcional): defina window.PEER_SERVIDOR = { host, port, path, secure }
  if (window.PEER_SERVIDOR) Object.assign(OPCOES_PEER, window.PEER_SERVIDOR);
  const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const gerarCodigo = () => Array.from({ length: 4 }, () => sorteio(LETRAS.split(""))).join("");
  const linkConvite = () => `${location.origin}${location.pathname}?sala=${net.codigo}`;

  async function iniciarOnline(anfitriao, nome, codigo) {
    nome = String(nome || "").trim().replace(/\s+/g, " ").slice(0, 20);
    codigo = String(codigo || "").trim().toUpperCase();
    if (!nome) { ui.erro = "Digite seu nome."; return render(); }
    if (!anfitriao && codigo.length < 4) { ui.erro = "Digite o código da sala (4 letras)."; return render(); }
    if (!window.Peer) { ui.erro = "Não consegui carregar o módulo de vídeo. Confira sua internet e recarregue a página."; return render(); }
    try { localStorage.setItem(CHAVE_NOME, nome); } catch (e) { /* ignora */ }
    const telaOrigem = ui.tela;
    ui.erro = ""; ui.tela = "conectando"; ui.msg = "Ligando câmera e microfone…"; render();
    net.meuNome = nome;
    net.stream = await obterMidia();
    mostrarPalco();
    adicionarTile("eu", net.stream, nome + " (você)", true);
    ui.msg = anfitriao ? "Criando a sala…" : `Entrando na sala ${codigo}…`; render();
    pedirTelaLigada();
    if (anfitriao) criarSala(nome, 0, telaOrigem);
    else entrarSala(nome, codigo, telaOrigem);
  }

  function criarSala(nome, tentativa, telaOrigem) {
    const codigo = gerarCodigo();
    const peer = new window.Peer(PREFIXO_SALA + codigo, OPCOES_PEER);
    net.peer = peer;
    peer.on("open", id => {
      const configAnterior = Object.assign({}, estado.config);
      net.ativo = true; net.anfitriao = true; net.meuPeer = id; net.codigo = codigo;
      estado = novoEstado([], configAnterior);
      estado.config.votacao = "secreta";
      const { jogador } = adicionarJogador(nome);
      jogador.peer = id; jogador.online = true;
      net.meuId = jogador.id;
      ui.tela = null;
      salvar(); render();
    });
    peer.on("connection", aoConectarJogador);
    peer.on("call", aoReceberChamada);
    peer.on("disconnected", () => { if (net.ativo && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* ignora */ } });
    peer.on("error", e => {
      if (!net.ativo) {
        if (e.type === "unavailable-id" && tentativa < 5) { peer.destroy(); criarSala(nome, tentativa + 1, telaOrigem); return; }
        falhaOnline("Não consegui criar a sala (" + (e.type || "erro") + "). Confira a internet e tente de novo.", telaOrigem);
      }
    });
  }

  function entrarSala(nome, codigo, telaOrigem) {
    const peer = new window.Peer(undefined, OPCOES_PEER);
    net.peer = peer;
    net.codigo = codigo;
    net.chave = Math.random().toString(36).slice(2) + Date.now().toString(36);
    peer.on("open", id => {
      net.meuPeer = id;
      if (net.reconexao) { conectarAoAnfitriao(telaOrigem); return; } // voltou do servidor durante a reconexão
      conectarAoAnfitriao(telaOrigem);
      net.timeout = setTimeout(() => { if (!net.ativo) falhaOnline(`Não encontrei a sala ${codigo}. Confira o código.`, telaOrigem); }, 20000);
    });
    peer.on("call", aoReceberChamada);
    peer.on("disconnected", () => { if (net.ativo && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* ignora */ } });
    peer.on("error", e => {
      if (!net.ativo) {
        falhaOnline(e.type === "peer-unavailable" ? `A sala ${codigo} não existe ou já foi encerrada. Confira o código.` : "Não consegui conectar (" + (e.type || "erro") + "). Tente de novo.", telaOrigem);
      }
    });
  }

  function conectarAoAnfitriao(telaOrigem) {
    const conn = net.peer.connect(PREFIXO_SALA + net.codigo, { reliable: true });
    net.hostConn = conn;
    conn.on("open", () => conn.send({ t: "ola", nome: net.meuNome, chave: net.chave }));
    conn.on("data", m => { if (net.hostConn === conn) aoReceberDoAnfitriao(m, telaOrigem); });
    const caiu = () => { if (net.ativo && net.hostConn === conn) tentarReconectar(); };
    conn.on("close", caiu);
    conn.on("error", caiu);
  }

  // A conexão com o anfitrião caiu (rede do celular oscilou, tela apagou…): tenta voltar sozinho.
  function tentarReconectar() {
    if (!net.ativo || net.anfitriao) return;
    if (!net.reconexao) { net.reconexao = { tentativa: 0, timer: null }; avisoRede(); }
    const rc = net.reconexao;
    clearTimeout(rc.timer);
    if (rc.tentativa >= ESPERAS_RECONEXAO.length) {
      net.reconexao = null; avisoRede();
      encerrarComAviso("Perdi a conexão com a sala. Talvez o anfitrião tenha encerrado ou a internet caiu.");
      return;
    }
    rc.timer = setTimeout(() => {
      if (!net.ativo || net.reconexao !== rc) return;
      rc.tentativa++;
      avisoRede();
      const peer = net.peer;
      if (!peer || peer.destroyed) { encerrarComAviso("A conexão com a sala caiu."); return; }
      if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* ignora */ } }
      else { try { if (net.hostConn) net.hostConn.close(); } catch (e) { /* ignora */ } conectarAoAnfitriao(); }
      tentarReconectar(); // agenda a próxima tentativa; o "bemvindo" cancela
    }, ESPERAS_RECONEXAO[rc.tentativa]);
  }

  function avisoRede() {
    let el = $("#avisoRede");
    if (!net.reconexao) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement("div");
      el.id = "avisoRede"; el.className = "aviso-rede"; el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.innerHTML = `<span class="girando-p">📡</span> Conexão instável — reconectando${net.reconexao.tentativa ? ` (tentativa ${net.reconexao.tentativa})` : ""}…`;
  }

  // --- Anfitrião ---
  function aoConectarJogador(conn) {
    conn.on("data", m => aoReceberDoJogador(conn, m));
    // só marca como desconectado se esta ainda for a conexão atual do jogador (ele pode já ter voltado)
    const saiu = () => {
      if (net.conns.get(conn.peer) !== conn) return;
      ui.remoto = true;
      try { jogadorDesconectou(conn.peer); } finally { ui.remoto = false; }
    };
    conn.on("close", saiu);
    conn.on("error", saiu);
  }

  function aoReceberDoJogador(conn, m) {
    ui.remoto = true;
    try { tratarMsgDoJogador(conn, m); } finally { ui.remoto = false; }
  }

  function tratarMsgDoJogador(conn, m) {
    if (!m || typeof m !== "object") return;
    if (m.t === "ola") {
      const nome = String(m.nome || "").trim().replace(/\s+/g, " ").slice(0, 20);
      const chave = typeof m.chave === "string" ? m.chave.slice(0, 64) : "";
      let j = estado.jogadores.find(x => x.nome.toLowerCase() === nome.toLowerCase());
      const voltando = j && chave && j.chave === chave; // mesma pessoa reconectando
      if (j && j.online && !voltando) { conn.send({ t: "erro", msg: "Já tem alguém com esse nome na sala. Use outro nome." }); return; }
      if (j && j.id === net.meuId) { conn.send({ t: "erro", msg: "Esse é o nome do anfitrião. Use outro nome." }); return; }
      if (voltando && j.peer && j.peer !== conn.peer) {
        const velha = net.conns.get(j.peer);
        net.conns.delete(j.peer); net.ids.delete(j.peer); fecharChamada(j.peer);
        try { if (velha) velha.close(); } catch (e) { /* ignora */ }
      }
      if (!j) {
        const res = adicionarJogador(nome);
        if (res.erro) { conn.send({ t: "erro", msg: res.erro }); return; }
        j = res.jogador;
      }
      // (se o nome já existia e estava desconectado, a pessoa volta com os mesmos pontos)
      j.peer = conn.peer; j.online = true;
      if (chave) j.chave = chave;
      const anterior = net.conns.get(conn.peer);
      if (anterior && anterior !== conn) { try { anterior.close(); } catch (e) { /* ignora */ } }
      net.conns.set(conn.peer, conn);
      net.ids.set(conn.peer, j.id);
      conn.send({ t: "bemvindo", id: j.id, codigo: net.codigo });
      salvar(); render();
      return;
    }
    const id = net.ids.get(conn.peer);
    if (id) aplicarAcaoJogador(id, m);
  }

  function jogadorDesconectou(peerId) {
    const id = net.ids.get(peerId);
    net.conns.delete(peerId);
    net.ids.delete(peerId);
    fecharChamada(peerId);
    const j = id && jog(id);
    if (j && j.peer === peerId) {
      j.online = false;
      verificarAvanco();
      salvar(); render();
    }
  }

  function vistaPara(id) {
    const v = JSON.parse(JSON.stringify(estado));
    v.fila = []; v.usadas = [];
    v.jogadores.forEach(j => { delete j.chave; });
    v.timer = { rodando: estado.timer.rodando, restante: estado.timer.rodando ? Math.max(0, (estado.timer.fim - Date.now()) / 1000) : estado.timer.restante, fim: 0 };
    const r = estado.r;
    if (r) {
      const aberto = ["resultado", "chute", "placar", "final"].includes(estado.fase);
      const escondePalavra = !aberto || redencaoPendente(r);
      v.r.minha = cartaDe(id);
      v.r.jaVotaram = Object.keys(r.votos);
      v.r.dicasPorImpostor = {};
      if (escondePalavra) { v.r.palavra = null; v.r.categoria = null; v.r.dicas = []; v.r.acertou = {}; }
      if (!aberto) {
        v.r.impostores = []; v.r.votos = {}; v.r.chutadores = []; v.r.pegos = []; v.r.acusados = []; v.r.contagem = {};
        // "vezesImpostor" já foi somado para quem é impostor nesta rodada: desconta, senão entregaria o impostor
        v.jogadores.forEach(j => { if (r.impostores.includes(j.id)) j.vezesImpostor = Math.max(0, j.vezesImpostor - 1); });
      }
    }
    return v;
  }

  function cartaDe(id) {
    const r = estado.r;
    if (!r.participantes.includes(id)) return { espectador: true };
    if (r.impostores.includes(id)) {
      return {
        impostor: true,
        categoria: estado.config.mostrarCategoria ? r.categoria : null,
        dicas: r.dicasPorImpostor[id] || [],
        parceiros: estado.config.impostoresSeConhecem ? r.impostores.filter(x => x !== id) : []
      };
    }
    return { impostor: false, palavra: r.palavra, categoria: r.categoria };
  }

  function transmitir() {
    net.conns.forEach((conn, peerId) => {
      const id = net.ids.get(peerId);
      if (id && conn.open) { try { conn.send({ t: "estado", v: vistaPara(id) }); } catch (e) { /* ignora */ } }
    });
    atualizarChamadas();
  }

  // --- Convidado ---
  function aoReceberDoAnfitriao(m, telaOrigem) {
    if (!m || typeof m !== "object") return;
    if (m.t === "bemvindo") {
      clearTimeout(net.timeout);
      if (net.reconexao) { clearTimeout(net.reconexao.timer); net.reconexao = null; avisoRede(); toast("✅ Reconectado!"); }
      net.ativo = true; net.anfitriao = false; net.meuId = m.id; net.codigo = m.codigo;
      ui.tela = null;
      try { history.replaceState(null, "", `${location.pathname}?sala=${net.codigo}`); } catch (e) { /* ignora */ }
    } else if (m.t === "erro") {
      falhaOnline(m.msg, telaOrigem);
    } else if (m.t === "removido") {
      encerrarComAviso("O anfitrião tirou você da sala.");
    } else if (m.t === "encerrada") {
      encerrarComAviso("O anfitrião encerrou a sala.");
    } else if (m.t === "estado" && net.ativo) {
      const antes = estado;
      estado = m.v;
      estado.timer.fim = Date.now() + (estado.timer.restante || 0) * 1000;
      if (!antes || antes.fase !== estado.fase || antes.rodada !== estado.rodada) { ui.revelado = false; ui.selecao = []; }
      ui.remoto = true;
      try { render(); } finally { ui.remoto = false; }
      atualizarChamadas();
    }
  }

  // Envia a ação do jogador deste aparelho
  function acaoJogador(m) {
    if (net.anfitriao) aplicarAcaoJogador(net.meuId, m);
    else if (net.hostConn && net.hostConn.open) net.hostConn.send(m);
  }

  function limparOnline() {
    net.ativo = false; // antes de fechar qualquer conexão: fechar de propósito não é "queda"
    clearTimeout(net.timeout);
    if (net.reconexao) { clearTimeout(net.reconexao.timer); net.reconexao = null; avisoRede(); }
    net.chamadas.forEach(c => { try { c.close(); } catch (e) { /* ignora */ } });
    net.chamadas.clear();
    net.conns.clear(); net.ids.clear();
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignora */ } }
    if (net.stream) net.stream.getTracks().forEach(t => t.stop());
    if (net.wakeLock) { try { net.wakeLock.release(); } catch (e) { /* ignora */ } }
    Object.assign(net, { ativo: false, anfitriao: false, peer: null, meuId: null, meuPeer: null, hostConn: null, stream: null, wakeLock: null });
    esconderPalco();
    ui.revelado = false; ui.selecao = [];
  }

  function falhaOnline(msg, telaOrigem) {
    limparOnline();
    estado = carregar() || novoEstado();
    ui.tela = telaOrigem || "entrar"; ui.erro = msg;
    render();
  }

  function encerrarComAviso(msg) {
    limparOnline();
    estado = carregar() || novoEstado();
    ui.tela = "encerrado"; ui.msg = msg;
    try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignora */ }
    render();
  }

  function sairDoOnline() {
    const conn = net.hostConn;
    net.ativo = false; // impede a reconexão automática ao fechar de propósito
    if (conn) { try { conn.close(); } catch (e) { /* ignora */ } }
    // anfitrião avisa todo mundo que a sala acabou (senão os convidados ficariam tentando reconectar)
    if (net.anfitriao && net.conns.size) {
      net.conns.forEach(c => { try { c.send({ t: "encerrada" }); } catch (e) { /* ignora */ } });
      const peer = net.peer; net.peer = null; // dá tempo do aviso sair antes de desligar
      setTimeout(() => { try { peer.destroy(); } catch (e) { /* ignora */ } }, 600);
    }
    limparOnline();
    estado = carregar() || novoEstado();
    ui.tela = null;
    try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignora */ }
    render();
  }

  async function pedirTelaLigada() {
    try {
      if (navigator.wakeLock && (!net.wakeLock || net.wakeLock.released)) net.wakeLock = await navigator.wakeLock.request("screen");
    } catch (e) { /* ignora */ }
  }
  // Durante a partida (também com um celular só) a tela não apaga; o navegador solta a trava ao minimizar, então pede de novo
  function manterTelaLigada() {
    const jogando = net.ativo || (estado.fase !== "lobby" && estado.fase !== "final");
    if (jogando && document.visibilityState === "visible") pedirTelaLigada();
    else if (!jogando && net.wakeLock && !net.ativo) { try { net.wakeLock.release(); } catch (e) { /* ignora */ } net.wakeLock = null; }
  }
  document.addEventListener("visibilitychange", manterTelaLigada);

  // ---------- Câmera, microfone e chamadas ----------
  async function obterMidia() {
    const md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      try {
        return await md.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 20 }, facingMode: "user" },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
      } catch (e) {
        try { return await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e2) { /* sem permissão */ }
      }
    }
    return streamVazio();
  }

  // Stream "mudo" para quem não liberou câmera/mic, para ainda receber o vídeo dos outros
  function streamVazio() {
    const cv = document.createElement("canvas"); cv.width = 160; cv.height = 120;
    const ctx = cv.getContext("2d"); ctx.fillStyle = "#1f1940"; ctx.fillRect(0, 0, 160, 120);
    ctx.font = "48px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🙈", 80, 78);
    const s = cv.captureStream ? cv.captureStream(1) : new MediaStream();
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      dest.stream.getAudioTracks().forEach(t => s.addTrack(t));
    } catch (e) { /* ignora */ }
    s.vazio = true;
    return s;
  }

  function aoReceberChamada(call) {
    if (net.chamadas.has(call.peer)) { try { net.chamadas.get(call.peer).close(); } catch (e) { /* ignora */ } }
    call.answer(net.stream || undefined);
    registrarChamada(call);
  }

  function registrarChamada(call) {
    net.chamadas.set(call.peer, call);
    call.on("stream", s => adicionarTile(call.peer, s, nomePorPeer(call.peer), false));
    const fim = () => { if (net.chamadas.get(call.peer) === call) { net.chamadas.delete(call.peer); removerTile(call.peer); } };
    call.on("close", fim);
    call.on("error", fim);
  }

  function fecharChamada(peerId) {
    const c = net.chamadas.get(peerId);
    if (c) { try { c.close(); } catch (e) { /* ignora */ } }
    net.chamadas.delete(peerId);
    removerTile(peerId);
  }

  function nomePorPeer(peerId) {
    const j = estado.jogadores.find(x => x.peer === peerId);
    return j ? j.nome : "…";
  }

  // Liga todo mundo com todo mundo (malha). Para não ligar em dobro,
  // só quem tem o id "menor" faz a chamada.
  function atualizarChamadas() {
    if (!net.ativo || !net.peer || !net.stream) return;
    const pares = estado.jogadores.filter(j => j.online && j.peer && j.peer !== net.meuPeer).map(j => j.peer);
    pares.forEach(p => {
      if (!net.chamadas.has(p) && net.meuPeer < p) {
        try { registrarChamada(net.peer.call(p, net.stream)); } catch (e) { /* ignora */ }
      }
    });
    net.chamadas.forEach((c, p) => { if (!pares.includes(p)) fecharChamada(p); });
    // atualiza nomes nos vídeos
    document.querySelectorAll("#palcoVideos .tile").forEach(t => {
      if (t.dataset.peer !== "eu") t.querySelector(".rotulo").textContent = nomePorPeer(t.dataset.peer);
    });
  }

  function mostrarPalco() {
    const p = $("#palco");
    p.classList.remove("escondido");
    document.body.classList.add("com-palco");
    atualizarBotoesMidia();
  }
  function esconderPalco() {
    const p = $("#palco");
    p.classList.add("escondido");
    document.body.classList.remove("com-palco");
    $("#palcoVideos").innerHTML = "";
    $("#btSom").hidden = true;
  }

  function adicionarTile(peerId, stream, nome, eu) {
    let t = document.querySelector(`#palcoVideos .tile[data-peer="${CSS.escape(peerId)}"]`);
    if (!t) {
      t = document.createElement("div");
      t.className = "tile" + (eu ? " eu" : "");
      t.dataset.peer = peerId;
      t.innerHTML = `<video autoplay playsinline ${eu ? "muted" : ""}></video><span class="rotulo"></span>`;
      if (eu) $("#palcoVideos").prepend(t); else $("#palcoVideos").appendChild(t);
    }
    t.querySelector(".rotulo").textContent = nome;
    const v = t.querySelector("video");
    v.muted = !!eu;
    if (v.srcObject !== stream) v.srcObject = stream;
    const p = v.play();
    if (p && p.catch) p.catch(() => { $("#btSom").hidden = false; });
  }
  function destacarQuemFala() {
    const tiles = document.querySelectorAll("#palcoVideos .tile");
    if (!tiles.length) return;
    const r = estado.r;
    const id = estado.fase === "discussao" && r && r.ordem ? r.ordem[r.vez] : null;
    const j = id && estado.jogadores.find(x => x.id === id);
    const alvo = j ? (id === net.meuId ? "eu" : j.peer) : null;
    tiles.forEach(t => t.classList.toggle("falando", !!alvo && t.dataset.peer === alvo));
  }
  function removerTile(peerId) {
    const t = document.querySelector(`#palcoVideos .tile[data-peer="${CSS.escape(peerId)}"]`);
    if (t) t.remove();
  }

  function atualizarBotoesMidia() {
    const s = net.stream;
    const mic = s && !s.vazio && s.getAudioTracks()[0];
    const cam = s && !s.vazio && s.getVideoTracks()[0];
    const bm = $("#btMic"), bc = $("#btCam");
    bm.disabled = !mic; bc.disabled = !cam;
    bm.classList.toggle("desligado", !mic || !mic.enabled);
    bc.classList.toggle("desligado", !cam || !cam.enabled);
    bm.textContent = mic && mic.enabled ? "🎤" : "🔇";
    bc.textContent = cam && cam.enabled ? "📷" : "🚫";
    bm.title = mic ? (mic.enabled ? "Desligar microfone" : "Ligar microfone") : "Microfone indisponível";
    bc.title = cam ? (cam.enabled ? "Desligar câmera" : "Ligar câmera") : "Câmera indisponível";
  }

  $("#btMic").addEventListener("click", () => {
    const tr = net.stream && net.stream.getAudioTracks()[0];
    if (tr) tr.enabled = !tr.enabled;
    atualizarBotoesMidia();
  });
  $("#btCam").addEventListener("click", () => {
    const tr = net.stream && net.stream.getVideoTracks()[0];
    if (tr) tr.enabled = !tr.enabled;
    atualizarBotoesMidia();
  });
  $("#btTam").addEventListener("click", () => { $("#palco").classList.toggle("grande"); });
  $("#btSom").addEventListener("click", () => {
    document.querySelectorAll("#palcoVideos video").forEach(v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); });
    $("#btSom").hidden = true;
  });

  // =========================================================
  //  TELAS
  // =========================================================
  function render() {
    try { renderTela(); }
    catch (err) {
      console.error("Impostor: erro ao desenhar a tela", err);
      app.innerHTML = telaErro();
    }
  }

  function telaErro() {
    return `${cabecalho("Ops! Algo deu errado 😵")}
      <section class="cartao centro">
        <h2 style="justify-content:center">🛠️ Vamos consertar</h2>
        <p>O jogo encontrou um problema para mostrar esta tela. Seus jogadores estão guardados.</p>
        <div class="acoes">
          <button class="btn primario grande" data-acao="erro-tentar">🔄 Tentar de novo</button>
          <button class="btn" data-acao="erro-recomecar">🏠 Voltar ao início (mantém os jogadores)</button>
          <button class="btn fantasma" data-acao="erro-limpar">🧹 Apagar tudo e recomeçar</button>
        </div>
      </section>`;
  }

  function renderTela() {
    let html;
    if (ui.tela && !(net.ativo)) {
      html = { criar: telaCriarSala, entrar: telaEntrarSala, conectando: telaConectando, encerrado: telaEncerrado }[ui.tela]();
    } else if (net.ativo && net.anfitriao) {
      // O anfitrião também é jogador: a tela dele só mostra o que ele pode ver
      const real = estado;
      estado = vistaPara(net.meuId);
      try { html = telaDoJogo(); } finally { estado = real; }
    } else {
      html = telaDoJogo();
    }
    const remoto = ui.remoto; // redesenho causado por mensagem da rede, não por toque neste aparelho
    if (!remoto) { app.innerHTML = html; ui.ultimoHTML = html; }
    else if (html !== ui.ultimoHTML) { // atualização da sala que não muda esta tela é ignorada (não atrapalha quem está digitando)
      // guarda o que está sendo digitado e onde está o cursor, para não perder quando chega atualização da sala
      const ativo = document.activeElement;
      const focoId = ativo && app.contains(ativo) && ativo.id ? ativo.id : null;
      const valores = {};
      app.querySelectorAll("input[id]:not([type=checkbox]):not([type=number]), textarea[id]").forEach(el => { if (el.value) valores[el.id] = el.value; });
      let selIni = null, selFim = null;
      try { if (focoId) { selIni = ativo.selectionStart; selFim = ativo.selectionEnd; } } catch (e) { /* ignora */ }
      app.innerHTML = html;
      ui.ultimoHTML = html;
      Object.keys(valores).forEach(id => { const el = document.getElementById(id); if (el && !el.value) el.value = valores[id]; });
      if (focoId) {
        const el = document.getElementById(focoId);
        if (el) { el.focus({ preventScroll: true }); try { if (selIni !== null) el.setSelectionRange(selIni, selFim); } catch (e) { /* ignora */ } }
      }
    }
    destacarQuemFala();
    const r = estado.r;
    const chave = [ui.tela, estado.fase, estado.rodada, r && r.idxRevelar, r && r.idxVoto, r && r.idxChute].join("|");
    if (chave !== ui.chaveTela) {
      ui.chaveTela = chave;
      window.scrollTo({ top: 0 });
      if (estado.fase === "final" && !matchMedia("(prefers-reduced-motion: reduce)").matches) confete();
      anunciar();
    } else if (estado.fase === "discussao") anunciar();
    sonsDaTela();
    manterTelaLigada();
    const foco = $("[data-foco]");
    if (foco && !foco.value) foco.focus();
  }

  // Lê em voz alta (leitor de tela) o essencial da tela nova, sem reler a página inteira
  let ultimoAnuncio = "";
  function anunciar() {
    const alvo = app.querySelector(".nome-grande, .resultado-titulo, .campeao, h2, .titulo");
    const txt = alvo ? alvo.textContent.replace(/\s+/g, " ").trim() : "";
    const el = $("#anuncio");
    if (el && txt && txt !== ultimoAnuncio) { ultimoAnuncio = txt; el.textContent = txt; }
  }

  function telaDoJogo() {
    const f = estado.fase;
    if (online()) {
      const t = { lobby: telaLobbyOnline, revelar: telaRevelarOnline, votacao: telaVotacaoOnline, chute: telaChuteOnline }[f];
      if (t) return t();
    }
    const telas = { lobby: telaLobby, revelar: telaRevelar, discussao: telaDiscussao, votacao: telaVotacao, resultado: telaResultado, chute: telaChute, placar: telaPlacar, final: telaFinal };
    return (telas[f] || telaLobby)();
  }

  const aguardando = (txt) => `<p class="aguarde">⏳ ${txt || "Aguardando o anfitrião…"}</p>`;

  function barraRodada() {
    const t = estado.config.rodadas;
    return `<h1 class="sr-only">Impostor — rodada ${estado.rodada} de ${t}</h1><div class="barra-rodada"><span>Rodada ${estado.rodada} de ${t}</span><span>${online() ? `Sala ${esc(net.codigo)} · ` : ""}${estado.jogadores.length} jogadores</span></div>
      <div class="progresso"><div style="width:${Math.min(100, (estado.rodada / t) * 100)}%"></div></div>`;
  }

  function listaJogadores(podeRemover) {
    if (!estado.jogadores.length) return `<p class="vazio">Ninguém entrou ainda. Adicione pelo menos 3 jogadores 👆</p>`;
    return `<ul class="jogadores">${estado.jogadores.map(j => `
      <li class="jogador">${avatar(j.id)}<span class="nome">${esc(j.nome)}${online() && j.id === net.meuId ? " (você)" : ""}</span>
        ${online() ? `<span class="extra">${j.online ? "🟢 on" : "⚪ saiu"}</span>` : ""}
        ${estado.fase !== "lobby" ? `<span class="extra">${j.pontos} pts</span>` : ""}
        ${podeRemover && !(online() && j.id === net.meuId) ? `<button class="btn icone fantasma" data-acao="remover" data-id="${j.id}" aria-label="Remover ${esc(j.nome)}">✕</button>` : ""}
      </li>`).join("")}</ul>`;
  }

  function formEntrada() {
    return `<form class="linha" data-form="entrar-local" autocomplete="off">
        <input class="cresce" type="text" id="novoNome" maxlength="20" placeholder="Nome de quem está entrando..." enterkeyhint="done" aria-label="Nome do jogador">
        <button class="btn primario" type="submit">Entrar</button>
      </form><div id="erroNome" class="ajuda erro"></div>`;
  }

  function secaoConfig() {
    const c = estado.config;
    const n = ativosIds().length;
    const maxImp = maxImpostores(n);
    const cats = BANCO.map(cat => `<button class="chip ${c.categorias.includes(cat.id) ? "ativo" : ""}" aria-pressed="${c.categorias.includes(cat.id)}" data-acao="cat" data-id="${cat.id}">${cat.icone} ${esc(cat.nome)}</button>`).join("");
    const qtdPalavras = categoriasAtivas().reduce((s, x) => s + x.palavras.length, 0);
    return `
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
            ${[0, 1, 2, 3].map(v => `<button class="${c.dicas === v ? "ativo" : ""}" aria-pressed="${c.dicas === v}" data-acao="dicas" data-v="${v}">${v === 0 ? "Nenhuma" : v === 1 ? "1 dica" : v + " dicas"}</button>`).join("")}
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
            ${[0, 1, 2, 3, 5].map(v => `<button class="${c.tempo === v ? "ativo" : ""}" aria-pressed="${c.tempo === v}" data-acao="tempo" data-v="${v}">${v === 0 ? "Livre" : v + " min"}</button>`).join("")}
          </div>
        </div>
        ${online() ? "" : `<div class="campo">
          <span class="rotulo">🗳️ Votação</span>
          <div class="segmentado">
            <button class="${c.votacao === "secreta" ? "ativo" : ""}" aria-pressed="${c.votacao === "secreta"}" data-acao="votacao" data-v="secreta">Secreta (no celular)</button>
            <button class="${c.votacao === "grupo" ? "ativo" : ""}" aria-pressed="${c.votacao === "grupo"}" data-acao="votacao" data-v="grupo">Em grupo (mãos)</button>
          </div>
        </div>`}
        <div class="campo">
          <span class="rotulo">🗂️ Temas <small class="ajuda">(${c.categorias.length ? c.categorias.length + " escolhidos" : "todos"} · ${qtdPalavras} palavras)</small></span>
          <div class="opcoes">
            <button class="chip ${c.categorias.length ? "" : "ativo"}" aria-pressed="${!c.categorias.length}" data-acao="cat-todas">🌈 Tudo misturado</button>
            ${cats}
          </div>
        </div>
      </section>`;
  }

  function resumoConfig() {
    const c = estado.config;
    const temas = c.categorias.length ? c.categorias.map(id => { const k = categoriaPorId(id); return k ? k.icone + " " + k.nome : ""; }).join(", ") : "🌈 Tudo misturado";
    return `<section class="cartao"><h2>⚙️ Regras da sala</h2>
      <div class="estatisticas">
        <div class="estat"><div class="r">🎭 Impostores</div><div class="v">${c.impostores}</div></div>
        <div class="estat"><div class="r">🔁 Rodadas</div><div class="v">${c.rodadas}</div></div>
        <div class="estat"><div class="r">💡 Dicas</div><div class="v">${c.dicas || "Nenhuma"}</div></div>
        <div class="estat"><div class="r">⏱️ Discussão</div><div class="v">${c.tempo ? c.tempo + " min" : "Livre"}</div></div>
      </div><p class="ajuda">Temas: ${esc(temas)}</p></section>`;
  }

  function cabecalho(sub) {
    return `<header class="topo">
        <div class="logo">🕵️</div>
        <h1 class="titulo">IMPOSTOR</h1>
        <p class="subtitulo">${sub || "Todo mundo sabe a palavra… menos o impostor."}</p>
      </header>`;
  }

  function telaLobby() {
    const n = estado.jogadores.length;
    const cartaoOnline = SEM_ONLINE
      ? `<section class="cartao cartao-online">
        <h2>📹 Quer jogar online com vídeo?</h2>
        <p class="ajuda" style="margin-top:0">Aqui dentro do Claude a câmera e o microfone ficam bloqueados. Para cada um jogar no seu celular, com vídeo e áudio, abra o jogo no site:</p>
        <p style="margin:0"><a class="btn verde" href="${SITE_ONLINE}" target="_blank" rel="noopener">🌐 Abrir o site do jogo</a></p>
        <p class="ajuda">${SITE_ONLINE}</p>
      </section>`
      : `<section class="cartao cartao-online">
        <h2>📹 Jogar online com vídeo</h2>
        <p class="ajuda" style="margin-top:0">Cada um no seu celular, com <b>câmera e microfone ligados</b>. Crie a sala e mande o código ou o link pra galera.</p>
        <div class="acoes duas">
          <button class="btn primario" data-acao="tela-criar">➕ Criar sala</button>
          <button class="btn verde" data-acao="tela-entrar">🔑 Entrar com código</button>
        </div>
      </section>`;
    return `${cabecalho()}
      ${cartaoOnline}

      <section class="cartao">
        <h2>📱 Ou num celular só <span class="contador">${n} ${n === 1 ? "jogador" : "jogadores"}</span></h2>
        <p class="ajuda" style="margin-top:0">Todo mundo junto, passando o celular de mão em mão.</p>
        ${formEntrada()}
        ${listaJogadores(true)}
      </section>
      ${secaoConfig()}
      ${n < 3 ? `<p class="aviso">Precisa de pelo menos 3 jogadores para começar.</p>` : ""}
      <div class="acoes">
        <button class="btn primario grande" data-acao="comecar" ${n < 3 ? "disabled" : ""}>🚀 Começar jogo</button>
      </div>
      ${rodape()}`;
  }

  function telaCriarSala() {
    let nome = ""; try { nome = localStorage.getItem(CHAVE_NOME) || ""; } catch (e) { /* ignora */ }
    return `${cabecalho("Criar sala online")}
      <section class="cartao">
        <h2>➕ Criar sala</h2>
        <form data-form="criar" autocomplete="off" class="config">
          <div class="campo"><label for="fNome">Seu nome</label><input type="text" id="fNome" maxlength="20" value="${esc(nome)}" placeholder="Como te chamam?" data-foco></div>
          <p class="ajuda">📹 Sua câmera e microfone vão ligar. O navegador vai pedir permissão: toque em <b>Permitir</b>.</p>
          ${ui.erro ? `<p class="aviso">${esc(ui.erro)}</p>` : ""}
          <button class="btn primario grande" type="submit">📹 Criar sala</button>
        </form>
      </section>
      <div class="acoes"><button class="btn fantasma" data-acao="voltar">← Voltar</button></div>`;
  }

  function telaEntrarSala() {
    let nome = ""; try { nome = localStorage.getItem(CHAVE_NOME) || ""; } catch (e) { /* ignora */ }
    return `${cabecalho("Entrar numa sala")}
      <section class="cartao">
        <h2>🔑 Entrar na sala</h2>
        <form data-form="entrar-sala" autocomplete="off" class="config">
          <div class="campo"><label for="fCodigo">Código da sala</label><input type="text" id="fCodigo" class="codigo-input" maxlength="4" value="${esc(ui.codigo)}" placeholder="ABCD" autocapitalize="characters" ${ui.codigo ? "" : "data-foco"}></div>
          <div class="campo"><label for="fNome">Seu nome</label><input type="text" id="fNome" maxlength="20" value="${esc(nome)}" placeholder="Como te chamam?" ${ui.codigo ? "data-foco" : ""}></div>
          <p class="ajuda">📹 Sua câmera e microfone vão ligar. O navegador vai pedir permissão: toque em <b>Permitir</b>.</p>
          ${ui.erro ? `<p class="aviso">${esc(ui.erro)}</p>` : ""}
          <button class="btn verde grande" type="submit">📹 Entrar com vídeo</button>
        </form>
      </section>
      <div class="acoes"><button class="btn fantasma" data-acao="voltar">← Voltar</button></div>`;
  }

  function telaConectando() {
    return `${cabecalho()}<section class="cartao centro"><div class="girando">🛰️</div><h2 style="justify-content:center">${esc(ui.msg)}</h2>
      <p class="ajuda">Se o navegador perguntar, permita o uso da câmera e do microfone.</p></section>`;
  }

  function telaEncerrado() {
    return `${cabecalho()}<section class="cartao centro"><h2 style="justify-content:center">📴 ${esc(ui.msg)}</h2>
      <div class="acoes"><button class="btn primario grande" data-acao="tela-entrar">🔑 Entrar em outra sala</button>
      <button class="btn fantasma" data-acao="voltar">🏠 Início</button></div></section>`;
  }

  function caixaConvite() {
    return `<section class="cartao convite centro">
        <p class="ajuda" style="margin:0">Código da sala</p>
        <div class="codigo">${esc(net.codigo)}</div>
        <p class="ajuda">Quem quiser entrar abre o jogo, toca em <b>Entrar com código</b> e digita esse código — ou usa o link.</p>
        <div class="acoes duas"><button class="btn" data-acao="compartilhar">📤 Enviar convite</button><button class="btn fantasma" data-acao="copiar">📋 Copiar link</button></div>
      </section>`;
  }

  function telaLobbyOnline() {
    const n = ativosIds().length;
    const host = net.anfitriao;
    return `${cabecalho(host ? "Você é o anfitrião da sala" : "Você está na sala")}
      ${caixaConvite()}
      <section class="cartao">
        <h2>👥 Na sala <span class="contador">${n} ${n === 1 ? "conectado" : "conectados"}</span></h2>
        ${listaJogadores(host)}
      </section>
      ${host ? secaoConfig() : resumoConfig()}
      ${host
        ? `${n < 3 ? `<p class="aviso">Precisa de pelo menos 3 pessoas conectadas para começar.</p>` : ""}
           <div class="acoes"><button class="btn primario grande" data-acao="comecar" ${n < 3 ? "disabled" : ""}>🚀 Começar jogo</button></div>`
        : aguardando("Aguardando o anfitrião começar o jogo…")}
      ${rodape()}`;
  }

  function rodape() {
    const sair = online() ? `<button data-acao="sair-online">${net.anfitriao ? "Encerrar sala" : "Sair da sala"}</button>`
      : (estado.fase !== "lobby" ? `<button data-acao="sair">Encerrar partida</button>` : "");
    const somLigado = !window.ImpostorSons || window.ImpostorSons.ligado();
    return `<p class="rodape"><button data-acao="ajuda">Como jogar</button> · <button data-acao="som" aria-pressed="${somLigado}">${somLigado ? "🔊 Som ligado" : "🔇 Som desligado"}</button><span class="so-instalavel"> · <button data-instalar="abrir">📲 Instalar no celular</button></span> · ${TOTAL_PALAVRAS} palavras em ${BANCO.length} temas
      ${sair ? " · " + sair : ""}</p>`;
  }

  // Carta secreta (igual para os dois modos)
  function cartaHTML(m) {
    const cat = m.categoria ? categoriaPorId(m.categoria) : null;
    if (m.impostor) {
      const dicas = m.dicas || [];
      const outros = m.parceiros || [];
      return `<div class="carta-segredo impostor">
          <div class="emoji">🎭</div>
          <div class="rotulo">Você é o</div>
          <div class="palavra">IMPOSTOR</div>
          ${cat ? `<div class="categoria">${cat.icone} Tema: ${esc(cat.nome)}</div>` : ""}
          ${dicas.length ? `<div class="rotulo" style="margin-top:10px">💡 Dica${dicas.length > 1 ? "s" : ""}</div><div class="dicas">${dicas.map(d => `<span class="dica">${esc(d)}</span>`).join("")}</div>` : ""}
          ${outros.length ? `<div class="parceiros">🤝 Parceiro${outros.length > 1 ? "s" : ""}: <b>${outros.map(x => esc(nomeDe(x))).join(", ")}</b></div>` : ""}
          <p class="ajuda" style="color:rgba(255,255,255,.8)">Disfarce! Descubra a palavra pelas pistas dos outros.</p>
        </div>`;
    }
    return `<div class="carta-segredo inocente">
        <div class="rotulo">A palavra secreta é</div>
        <div class="palavra">${esc(m.palavra)}</div>
        ${cat ? `<div class="categoria">${cat.icone} ${esc(cat.nome)}</div>` : ""}
        <p class="ajuda" style="color:rgba(255,255,255,.8)">Dê pistas sem entregar a palavra para o impostor.</p>
      </div>`;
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
    const ultimo = r.idxRevelar === r.ordem.length - 1;
    const carta = ehImp
      ? cartaHTML({ impostor: true, categoria: estado.config.mostrarCategoria ? r.categoria : null, dicas: r.dicasPorImpostor[id], parceiros: estado.config.impostoresSeConhecem ? r.impostores.filter(x => x !== id) : [] })
      : cartaHTML({ impostor: false, palavra: r.palavra, categoria: r.categoria });
    return `${barraRodada()}
      <div class="centro"><h2 style="margin-top:14px">${esc(j.nome)}</h2>${carta}
        <div class="acoes"><button class="btn grande ${ultimo ? "verde" : "primario"}" data-acao="esconder">🙈 Esconder ${ultimo ? "e começar a discussão" : "e passar"}</button></div>
      </div>`;
  }

  function listaStatus(ids, feito, txtFeito, txtFalta) {
    return `<ul class="status">${ids.map(id => `<li>${avatar(id)} <span>${esc(nomeDe(id))}</span>
      <b>${feito(id) ? txtFeito : estaOnline(id) ? txtFalta : "⚪ desconectado"}</b></li>`).join("")}</ul>`;
  }

  function avisoEspectador() {
    return `<section class="cartao centro"><h2 style="justify-content:center">👀 Você chegou no meio da rodada</h2>
      <p>Assista e participe da conversa — você entra no jogo a partir da próxima rodada.</p></section>`;
  }

  function telaRevelarOnline() {
    const r = estado.r;
    const me = r.minha || {};
    const host = net.anfitriao;
    const status = `<section class="cartao"><h2>✅ Quem já viu a carta</h2>${listaStatus(r.participantes, id => r.prontos.includes(id), "✅ pronto", "⏳ vendo…")}
        ${host ? `<div class="acoes"><button class="btn fantasma" data-acao="o-discussao">⏭ Começar a discussão agora</button></div>` : ""}</section>`;
    if (me.espectador) return `${barraRodada()}${avisoEspectador()}${status}${rodape()}`;
    const pronto = r.prontos.includes(net.meuId);
    return `${barraRodada()}
      <div class="centro">
        <h2 style="margin-top:14px">🤫 Sua carta secreta</h2>
        <p class="subtitulo">Só você está vendo. Cuidado com a câmera! 😉</p>
        ${ui.revelado ? cartaHTML(me) : `<button class="carta-virada" data-acao="o-ver"><span>🂠</span><b>Toque para ver sua carta</b></button>`}
        <div class="acoes ${ui.revelado ? "duas" : ""}">
          ${ui.revelado ? `<button class="btn fantasma" data-acao="o-ver">🙈 Esconder</button>` : ""}
          <button class="btn verde ${ui.revelado ? "" : "grande"}" data-acao="o-pronto" ${pronto ? "disabled" : ""}>${pronto ? "✅ Pronto!" : "✅ Já vi, estou pronto"}</button>
        </div>
      </div>
      ${status}${rodape()}`;
  }

  function telaDiscussao() {
    const r = estado.r;
    if (r.vez === undefined) { r.vez = 0; r.volta = 1; }
    const temTempo = estado.config.tempo > 0;
    const controla = souAnfitriao();
    const rest = restanteTimer();
    const terminou = r.vez >= r.ordem.length;
    const atual = r.ordem[r.vez];
    const proximo = (() => { for (let v = r.vez + 1; v < r.ordem.length; v++) if (estaOnline(r.ordem[v])) return r.ordem[v]; return null; })();
    const souEu = online() && atual === net.meuId;

    let vez;
    if (!terminou) {
      let botoes;
      if (!online()) {
        botoes = `<button class="btn primario grande" data-acao="prox-fala">${proximo ? `✅ Falou! Passar para ${esc(nomeDe(proximo))}` : "✅ Falou! Todos já falaram"}</button>`;
      } else if (souEu) {
        botoes = `<button class="btn verde grande" data-acao="o-falei">✅ Já falei minha dica${proximo ? ` — passar para ${esc(nomeDe(proximo))}` : ""}</button>`;
      } else {
        botoes = `${controla ? `<button class="btn fantasma" data-acao="prox-fala">⏭ Passar a vez de ${esc(nomeDe(atual))}</button>` : ""}`;
      }
      vez = `<section class="cartao vez-de-falar">
          <p class="ajuda" style="margin:0">${r.volta > 1 ? `${r.volta}ª volta de dicas · ` : ""}Vez de falar a dica</p>
          <div class="falando-agora">${avatar(atual, true)}</div>
          <div class="nome-grande">${souEu ? "É a SUA vez! 🎤" : esc(nomeDe(atual))}</div>
          <p class="subtitulo">${souEu ? "Fale uma palavra ou frase sobre a palavra secreta — sem entregar demais!" : "Fala <b>uma palavra ou frase</b> sobre a palavra secreta."}</p>
          <div class="acoes">${botoes}</div>
          ${proximo && !(!online()) && !souEu ? `<p class="ajuda" style="color:var(--suave)">Depois: ${esc(nomeDe(proximo))}</p>` : ""}
        </section>`;
    } else {
      vez = `<section class="cartao vez-de-falar">
          <div class="resultado-titulo vitoria">🗣️ Todo mundo falou!</div>
          <p>Discutam: quem deu a dica mais estranha? Quem é o impostor?</p>
          ${controla ? `<div class="acoes">
            <button class="btn primario grande" data-acao="ir-votacao">🗳️ Ir para a votação</button>
            <button class="btn fantasma" data-acao="nova-volta">🔁 Mais uma volta de dicas</button>
          </div>` : aguardando("O anfitrião vai abrir a votação…")}
        </section>`;
    }

    return `${barraRodada()}
      <div class="centro">
        ${vez}
        <section class="cartao">
          <h2 style="justify-content:center">📋 Ordem de falar</h2>
          <p class="ajuda" style="margin-top:0">🎲 Sorteado para começar: <b>${esc(nomeDe(r.ordem[0]))}</b> — depois segue a roda até o último.</p>
          <ol class="fila-fala">${r.ordem.map((id, i) => {
            let cls, st;
            if (!estaOnline(id)) { cls = "fora"; st = "⚪ Saiu"; }
            else if (i < r.vez) { cls = "feito"; st = "✅ Já falou"; }
            else if (i === r.vez) { cls = "agora"; st = "🎤 FALANDO AGORA"; }
            else if (id === proximo) { cls = "proximo"; st = "⏭ Próximo"; }
            else { cls = "espera"; st = "⏳ Aguardando"; }
            const eu = online() && id === net.meuId ? " <small>(você)</small>" : "";
            return `<li class="${cls}"><span class="num">${i + 1}º</span>${avatar(id)}<span class="nm">${esc(nomeDe(id))}${eu}</span><span class="st">${st}</span></li>`;
          }).join("")}</ol>
          <p class="ajuda">🎭 ${nImp(r)} impostor${nImp(r) > 1 ? "es" : ""} nesta rodada — e ${nImp(r) > 1 ? "eles não sabem" : "ele não sabe"} a palavra!</p>
          ${online() && r.minha && !r.minha.espectador ? `<details class="relembrar"><summary>🤫 Relembrar minha carta</summary>${cartaHTML(r.minha)}</details>` : ""}
        </section>
        ${temTempo ? `<section class="cartao">
          <div id="timer" class="timer ${rest <= 10 ? "acabando" : ""}">${formatar(rest)}</div>
          ${controla ? `<div class="acoes duas">
            <button class="btn" id="btTimer" data-acao="timer">${textoBotaoTimer()}</button>
            <button class="btn fantasma" data-acao="timer-reset">↺ Reiniciar</button>
          </div>` : ""}</section>` : ""}
        ${controla && !terminou ? `<div class="acoes"><button class="btn fantasma" data-acao="ir-votacao">🗳️ Pular para a votação</button></div>` : ""}
      </div>${rodape()}`;
  }

  function telaVotacao() {
    const r = estado.r;
    const k = nImp(r);
    if (estado.config.votacao === "grupo") {
      return `${barraRodada()}
        <section class="cartao centro">
          <h2 style="justify-content:center">🗳️ Votação em grupo</h2>
          <p>Contem as mãos levantadas e toquem em quem ${k > 1 ? `os ${k} mais votados` : "foi o mais votado"}. Sem consenso? Não marque ninguém.</p>
          <div class="grade-votos">${r.participantes.map(id => `
            <button class="voto ${r.selecao.includes(id) ? "ativo" : ""}" aria-pressed="${r.selecao.includes(id)}" data-acao="sel" data-id="${id}">${avatar(id)}<span class="nome">${esc(nomeDe(id))}</span></button>`).join("")}</div>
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
          <button class="voto ${r.selecao.includes(id) ? "ativo" : ""}" aria-pressed="${r.selecao.includes(id)}" data-acao="sel" data-id="${id}">${avatar(id)}<span class="nome">${esc(nomeDe(id))}</span></button>`).join("")}</div>
        <div class="acoes"><button class="btn primario grande" data-acao="confirmar-voto" ${r.selecao.length !== k ? "disabled" : ""}>✅ Confirmar voto</button></div>
      </section>`;
  }

  function telaVotacaoOnline() {
    const r = estado.r;
    const k = nImp(r);
    const host = net.anfitriao;
    const votou = id => (r.jaVotaram || []).includes(id);
    const status = `<section class="cartao"><h2>🗳️ Quem já votou</h2>${listaStatus(r.participantes, votou, "✅ votou", "⏳ pensando…")}
      ${host ? `<div class="acoes"><button class="btn fantasma" data-acao="apurar">🔎 Apurar agora</button></div>` : ""}</section>`;
    if (r.minha && r.minha.espectador) return `${barraRodada()}${avisoEspectador()}${status}${rodape()}`;
    if (votou(net.meuId)) {
      return `${barraRodada()}<section class="cartao centro"><div class="resultado-titulo vitoria">✅ Voto enviado!</div>
        <p>O resultado aparece quando todo mundo votar.</p></section>${status}${rodape()}`;
    }
    return `${barraRodada()}
      <section class="cartao centro">
        <h2 style="justify-content:center">🕵️ Quem é o impostor?</h2>
        <p class="subtitulo">Escolha ${k > 1 ? `${k} suspeitos` : "1 suspeito"}. Seu voto é secreto.</p>
        <div class="grade-votos">${r.participantes.filter(id => id !== net.meuId).map(id => `
          <button class="voto ${ui.selecao.includes(id) ? "ativo" : ""}" aria-pressed="${ui.selecao.includes(id)}" data-acao="o-sel" data-id="${id}">${avatar(id)}<span class="nome">${esc(nomeDe(id))}</span></button>`).join("")}</div>
        <div class="acoes"><button class="btn primario grande" data-acao="o-votar" ${ui.selecao.length !== k ? "disabled" : ""}>✅ Confirmar voto</button></div>
      </section>${status}${rodape()}`;
  }

  function telaResultado() {
    const r = estado.r;
    const cat = r.categoria ? categoriaPorId(r.categoria) : null;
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
        ${chutadores(r).length
          ? `<p class="aviso">🤫 A palavra ainda não será revelada — o impostor que escapou pode tentar escrevê-la para ganhar um bônus!</p>`
          : `<p>A palavra era <b style="font-size:22px">${esc(r.palavra)}</b> ${cat ? `<span class="ajuda">(${cat.icone} ${esc(cat.nome)})</span>` : ""}</p>`}
        <p>🎭 Impostor${r.impostores.length > 1 ? "es" : ""}: ${r.impostores.map(id => `<b>${esc(nomeDe(id))}</b>`).join(", ")}</p>
        ${r.empate ? `<p class="aviso">Deu empate na votação — ninguém empatado foi eliminado.</p>` : ""}
        ${!r.acusados.length && !r.empate ? `<p class="aviso">Ninguém foi acusado.</p>` : ""}
        <table class="tabela-votos">${linhas}</table>
        ${souAnfitriao() ? `<div class="acoes">
          ${chutadores(r).length
            ? `<button class="btn primario grande" data-acao="ir-chute">🎯 Bônus do impostor: escrever a palavra</button>`
            : `<button class="btn primario grande" data-acao="placar">📊 Ver placar</button>`}
        </div>` : aguardando()}
      </section>${online() ? rodape() : ""}`;
  }

  function telaChute() {
    const r = estado.r;
    const id = chutadores(r)[r.idxChute];
    if (!r.chuteAberto) {
      return `${barraRodada()}
        <div class="centro passe">
          <h2>😈 O impostor escapou!</h2>
          <p class="subtitulo">${esc(nomeDe(id))} já ganhou <b>+${PTS.impostorEscapou}</b> e pode ganhar mais <b>+${PTS.chuteCerto} de bônus</b> se <b>escrever a palavra secreta</b>.</p>
          <div>${avatar(id, true)}</div>
          <div class="nome-grande">${esc(nomeDe(id))}</div>
          <p class="subtitulo">Passe o celular só para ${esc(nomeDe(id))}.</p>
          <div class="acoes"><button class="btn primario grande" data-acao="abrir-chute">✍️ Sou ${esc(nomeDe(id))} — escrever a palavra</button></div>
        </div>`;
    }
    const escrito = r.chutes[id];
    if (escrito !== undefined) {
      const certo = r.acertou && r.acertou[id];
      return `${barraRodada()}
        <section class="cartao centro">
          <div class="resultado-titulo ${certo ? "vitoria" : "derrota"}">${escrito === "" ? "Preferiu não arriscar 🤐" : certo ? "Acertou! 🎯 +" + PTS.chuteCerto : "Errou! ❌"}</div>
          ${escrito !== "" ? `<p>${esc(nomeDe(id))} escreveu <b>"${esc(escrito)}"</b>.</p>` : ""}
          <p>A palavra era <b style="font-size:22px">${esc(r.palavra)}</b>.</p>
          <div class="acoes"><button class="btn primario grande" data-acao="prox-chute">${r.idxChute < chutadores(r).length - 1 ? "Próximo impostor" : "📊 Ver placar"}</button></div>
        </section>`;
    }
    return `${barraRodada()}${formChute(id, "chute", "pular-chute")}`;
  }

  function formChute(id, form, acaoPular) {
    return `<section class="cartao centro">
        <h2 style="justify-content:center">✍️ ${esc(nomeDe(id))}, qual é a palavra secreta?</h2>
        <p class="subtitulo">Você escapou! 😈 Escreva a palavra: acertando, ganha <b>+${PTS.chuteCerto} de bônus</b>. Não precisa de acento nem maiúscula.</p>
        <form data-form="${form}" autocomplete="off" class="config" style="margin-top:12px">
          <input type="text" id="fChute" maxlength="40" aria-label="Palavra secreta" placeholder="Digite a palavra..." data-foco autocapitalize="off" autocorrect="off" spellcheck="false">
          <button class="btn primario grande" type="submit">🎯 Confirmar palavra</button>
        </form>
        <div class="acoes"><button class="btn fantasma" data-acao="${acaoPular}">🤐 Não sei — prefiro não arriscar</button></div>
      </section>`;
  }

  function telaChuteOnline() {
    const r = estado.r;
    const eu = net.meuId;
    const todosChutaram = chutadores(r).every(id => r.chutes[id] !== undefined);
    const minha = chutadores(r).includes(eu) && r.chutes[eu] === undefined ? formChute(eu, "chute-online", "o-pular-chute") : "";
    const lista = chutadores(r).map(id => {
      const c = r.chutes[id];
      const res = c === undefined ? (estaOnline(id) ? "✍️ escrevendo…" : "⚪ desconectado")
        : !todosChutaram ? "✅ já respondeu"
        : c === "" ? "🤐 não arriscou"
        : `escreveu <b>"${esc(c)}"</b> ${r.acertou && r.acertou[id] ? "🎯 acertou!" : "❌ errou"}`;
      return `<li>${avatar(id)} <span>${esc(nomeDe(id))}</span> <b>${res}</b></li>`;
    }).join("");
    return `${barraRodada()}${minha}
      <section class="cartao centro">
        <h2 style="justify-content:center">🎯 Bônus do impostor que escapou</h2>
        ${todosChutaram && r.palavra
          ? `<p>A palavra era <b style="font-size:22px">${esc(r.palavra)}</b></p>`
          : `<p>O impostor que escapou pode <b>escrever a palavra secreta</b> para ganhar +${PTS.chuteCerto} de bônus. 🤫 Ela aparece aqui quando ele responder.</p>`}
        <ul class="status">${lista}</ul>
        ${net.anfitriao ? `<div class="acoes"><button class="btn ${todosChutaram ? "primario grande" : "fantasma"}" data-acao="placar">${todosChutaram ? "📊 Ver placar" : "⏭ Pular e ver placar"}</button></div>` : aguardando()}
      </section>${rodape()}`;
  }

  function historicoHTML(aberto) {
    const h = estado.historico || [];
    if (!h.length) return "";
    const linhas = h.slice().reverse().map(x => {
      const cat = categoriaPorId(x.categoria);
      const imp = x.impostores.map(i => `<b>${esc(i.nome)}</b> ${i.pego ? "🚨 pego" : "😈 escapou" + (i.acertou ? " e acertou a palavra" : "")}`).join(" · ");
      return `<li><span class="h-n">${x.n}</span><span class="cresce"><span class="h-palavra">${cat ? cat.icone + " " : ""}${esc(x.palavra)}</span><span class="h-imp">${imp}</span></span></li>`;
    }).join("");
    return `<details class="cartao historico"${aberto ? " open" : ""}><summary><h2>📜 Histórico das rodadas (${h.length})</h2></summary><ol>${linhas}</ol></details>`;
  }

  function telaPlacar() {
    const r = estado.r;
    const fim = estado.rodada >= estado.config.rodadas;
    const rk = ranking();
    const lider = rk[0] ? rk[0].pontos : 0;
    const controla = souAnfitriao();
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
      ${controla ? `<div class="acoes">
        ${fim
          ? `<button class="btn primario grande" data-acao="final">🏆 Revelar o campeão</button>
             <button class="btn fantasma" data-acao="mais-rodada">➕ Jogar mais uma rodada</button>`
          : `<button class="btn primario grande" data-acao="proxima">▶ Próxima rodada (${estado.rodada + 1}/${estado.config.rodadas})</button>`}
      </div>` : aguardando(fim ? "O anfitrião vai revelar o campeão…" : "O anfitrião vai começar a próxima rodada…")}
      ${online()
        ? `${caixaConvite()}${net.anfitriao ? `<details class="cartao"><summary class="ajuda" style="cursor:pointer">Alguém saiu? Remover jogador</summary>${listaJogadores(true)}</details>` : ""}`
        : `<section class="cartao">
        <h2>🚪 Chegou alguém?</h2>
        <p class="ajuda" style="margin-top:0">Quem entrar agora joga a partir da próxima rodada e também vai ser impostor.</p>
        ${formEntrada()}
        <details style="margin-top:8px"><summary class="ajuda" style="cursor:pointer">Alguém saiu? Remover jogador</summary>${listaJogadores(estado.jogadores.length > 3)}</details>
      </section>`}
      ${historicoHTML(false)}
      ${!fim && controla ? `<div class="acoes"><button class="btn fantasma" data-acao="final">🏁 Encerrar agora e ver campeão</button></div>` : ""}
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
      ${historicoHTML(true)}
      ${souAnfitriao() ? `<div class="acoes">
        <button class="btn primario grande" data-acao="revanche">🔁 Revanche (mesmos jogadores)</button>
        ${online() ? "" : `<button class="btn fantasma" data-acao="inicio">🏠 Voltar ao início</button>`}
      </div>` : aguardando("O anfitrião pode começar uma revanche…")}
      ${online() ? rodape() : ""}`;
  }

  function abrirAjuda() {
    const m = $("#modal");
    m.setAttribute("aria-labelledby", "modalTitulo");
    m.innerHTML = `<div class="caixa">
      <h2 id="modalTitulo">🕵️ Como jogar</h2>
      <ol>
        <li><b>Online com vídeo:</b> alguém cria a sala e manda o código ou o link. Cada um entra pelo seu celular, já com câmera e microfone ligados.</li>
        <li><b>Num celular só:</b> cada pessoa digita o nome e vocês passam o celular. Dá para entrar mais gente entre as rodadas.</li>
        <li><b>Configurem</b> quantos impostores, quantas rodadas, temas e dicas.</li>
        <li><b>Cartas:</b> todo mundo recebe a mesma palavra secreta, menos o impostor, que <b>não sabe a palavra</b> (só o tema e, se quiserem, uma dica vaga).</li>
        <li><b>Ordem:</b> a cada rodada é sorteado quem começa; depois segue em roda, na ordem de entrada, até completar todo mundo. Essa é a ordem para ver a carta e para falar a dica.</li>
        <li><b>Pistas:</b> na ordem, cada um fala uma palavra relacionada. Nada muito óbvio, senão o impostor descobre!</li>
        <li><b>Votação:</b> secreta (no celular) ou em grupo levantando as mãos.</li>
        <li><b>Bônus do impostor:</b> só o impostor que <b>não foi descoberto</b> pode <b>escrever a palavra</b> para ganhar pontos extras (ou preferir não arriscar). Quem foi descoberto não tem essa chance. A palavra só é revelada depois disso.</li>
        <li>A cada rodada o impostor muda. No fim, <b>quem tiver mais pontos é o campeão</b>! 🏆</li>
      </ol>
      <h3>Pontuação</h3>
      <ul>
        <li>Inocente que votou num impostor: <b>+${PTS.votoCerto}</b></li>
        <li>Todos os impostores descobertos: <b>+${PTS.todosPegos}</b> para cada inocente</li>
        <li>Votação em grupo: <b>+${PTS.impostorPegoGrupo}</b> por impostor descoberto, para cada inocente</li>
        <li>Impostor que escapou: <b>+${PTS.impostorEscapou}</b></li>
        <li>Impostor que escapou e ainda escreveu a palavra certa: <b>+${PTS.chuteCerto} de bônus</b> (acento e maiúscula não importam)</li>
        <li>Impostor descoberto: <b>0</b></li>
        <li>Empate na votação: ninguém empatado é eliminado.</li>
      </ul>
      <div class="acoes"><button class="btn primario grande" data-acao="fechar-modal">Bora jogar!</button></div>
    </div>`;
    m.classList.remove("escondido");
  }

  let confirmarCallback = null;
  function confirmar(texto, ok) {
    const m = $("#modal");
    m.setAttribute("aria-labelledby", "modalTitulo");
    m.innerHTML = `<div class="caixa centro"><h2 id="modalTitulo">${texto}</h2>
      <div class="acoes duas"><button class="btn fantasma" data-acao="fechar-modal">Cancelar</button><button class="btn primario" data-acao="confirmar-ok">Sim</button></div></div>`;
    m.classList.remove("escondido");
    confirmarCallback = ok;
  }
  function fecharModal() { $("#modal").classList.add("escondido"); confirmarCallback = null; }

  function toast(txt) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.textContent = txt; t.className = "mostra";
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.className = ""; }, 2200);
  }

  async function compartilhar(soCopiar) {
    const url = linkConvite();
    const texto = `Bora jogar IMPOSTOR comigo! 🕵️ Sala ${net.codigo}`;
    if (!soCopiar && navigator.share) { try { await navigator.share({ title: "Impostor", text: texto, url }); return; } catch (e) { /* cancelou */ return; } }
    try { await navigator.clipboard.writeText(url); toast("Link copiado! 📋"); }
    catch (e) { prompt("Copie o link do convite:", url); }
  }

  // ---------- Eventos ----------
  document.addEventListener("submit", e => {
    const form = e.target.closest("[data-form]");
    if (!form) return;
    e.preventDefault();
    const tipo = form.dataset.form;
    if (tipo === "entrar-local") {
      const input = $("#novoNome");
      const res = adicionarJogador(input.value);
      if (res.erro) { $("#erroNome").textContent = res.erro; vibrar(80); return; }
      ajustarImpostores();
      salvar(); render();
      const novo = $("#novoNome");
      if (novo) novo.focus();
    } else if (tipo === "chute" || tipo === "chute-online") {
      const texto = $("#fChute").value.trim();
      if (!texto) { $("#fChute").focus(); vibrar(80); return; }
      vibrar(60);
      if (tipo === "chute-online") { if (online()) acaoJogador({ t: "chute", w: texto }); return; }
      if (online() || estado.fase !== "chute") return;
      registrarChute(chutadores(estado.r)[estado.r.idxChute], texto);
      salvar(); render();
    } else if (tipo === "criar") {
      iniciarOnline(true, $("#fNome").value);
    } else if (tipo === "entrar-sala") {
      ui.codigo = $("#fCodigo").value.trim().toUpperCase();
      iniciarOnline(false, $("#fNome").value, ui.codigo);
    }
  });

  document.addEventListener("input", e => {
    if (e.target.id === "fCodigo") e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  });

  document.addEventListener("change", e => {
    const a = e.target.dataset.acao;
    if ((a === "mostrarCategoria" || a === "impostoresSeConhecem") && souAnfitriao()) { estado.config[a] = e.target.checked; salvar(); render(); }
  });

  // Ações que um convidado (online) pode fazer no próprio aparelho
  const ACOES_CONVIDADO = new Set(["o-ver", "o-pronto", "o-falei", "som", "o-sel", "o-votar", "o-pular-chute", "ajuda", "fechar-modal", "confirmar-ok",
    "compartilhar", "copiar", "sair-online", "tela-criar", "tela-entrar", "voltar"]);

  document.addEventListener("click", e => {
    try { aoClicar(e); }
    catch (err) {
      console.error("Impostor: erro ao tratar o clique", err);
      toast("Ops! Algo falhou — tente de novo.");
      render();
    }
  });

  function aoClicar(e) {
    const el = e.target.closest("[data-acao]");
    if (!el || el.disabled) return;
    const a = el.dataset.acao;
    // Recuperação de erro: funciona em qualquer modo
    if (a === "erro-tentar") { render(); return; }
    if (a === "erro-recomecar" || a === "erro-limpar") {
      if (net.ativo) { sairDoOnline(); return; }
      const jogadores = a === "erro-recomecar" ? (validarEstado({ jogadores: estado.jogadores }) || { jogadores: [] }).jogadores : [];
      estado = validarEstado(novoEstado(jogadores, a === "erro-recomecar" ? (validarEstado({ jogadores: [], config: estado.config }) || {}).config : undefined));
      zerarPlacar();
      salvar(); render(); return;
    }
    if (a === "mostrarCategoria" || a === "impostoresSeConhecem") return; // tratado no change
    if (online() && !net.anfitriao && !ACOES_CONVIDADO.has(a)) return;
    const c = estado.config;
    const r = estado.r;
    const k = r ? nImp(r) : 0;

    switch (a) {
      // --- telas de entrada online ---
      case "tela-criar": ui.tela = "criar"; ui.erro = ""; render(); return;
      case "tela-entrar": ui.tela = "entrar"; ui.erro = ""; render(); return;
      case "voltar": ui.tela = null; ui.erro = ""; render(); return;
      case "compartilhar": compartilhar(false); return;
      case "copiar": compartilhar(true); return;
      case "sair-online":
        confirmar(net.anfitriao ? "Encerrar a sala para todo mundo?" : "Sair da sala?", sairDoOnline);
        return;

      // --- ações do jogador no próprio celular (online) ---
      case "o-ver":
        ui.revelado = !ui.revelado; vibrar(30);
        if (ui.revelado && estado.r && estado.r.minha) som(estado.r.minha.impostor ? "impostor" : "revelar");
        render(); return;
      case "som": window.ImpostorSons && window.ImpostorSons.alternar(); render(); return;
      case "o-pronto": ui.revelado = false; acaoJogador({ t: "pronto" }); render(); return;
      case "o-sel": {
        const id = el.dataset.id;
        if (ui.selecao.includes(id)) ui.selecao = ui.selecao.filter(x => x !== id);
        else { ui.selecao.push(id); if (ui.selecao.length > k) ui.selecao.shift(); }
        render(); return;
      }
      case "o-votar":
        if (ui.selecao.length !== k) return;
        acaoJogador({ t: "voto", lista: ui.selecao.slice() }); ui.selecao = []; vibrar(60); som("clique");
        if (!net.anfitriao) { // mostra "voto enviado" na hora
          estado.r.jaVotaram = (estado.r.jaVotaram || []).concat(net.meuId); render();
        }
        return;
      case "o-pular-chute": acaoJogador({ t: "chute", w: "" }); return;

      // --- configuração (anfitrião / modo local) ---
      case "remover": {
        const id = el.dataset.id;
        if (online()) {
          if (id === net.meuId) return;
          const j = jog(id);
          if (j && j.peer && net.conns.get(j.peer)) {
            const conn = net.conns.get(j.peer);
            try { conn.send({ t: "removido" }); } catch (err) { /* ignora */ }
            setTimeout(() => { try { conn.close(); } catch (err) { /* ignora */ } }, 300);
            net.conns.delete(j.peer); net.ids.delete(j.peer); fecharChamada(j.peer);
          }
        }
        removerJogador(id);
        verificarAvanco(); // se a rodada esperava por quem saiu, segue em frente
        break;
      }
      case "imp-": c.impostores = Math.max(1, c.impostores - 1); break;
      case "imp+": c.impostores = Math.min(maxImpostores(ativosIds().length), c.impostores + 1); break;
      case "rod-": c.rodadas = Math.max(1, c.rodadas - 1); break;
      case "rod+": c.rodadas = Math.min(50, c.rodadas + 1); break;
      case "rod=": c.rodadas = Math.max(1, ativosIds().length); break;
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
        if (ativosIds().length < 3) return;
        ajustarImpostores();
        zerarPlacar();
        novaRodada();
        break;

      // --- modo local: passar o celular ---
      case "revelar": r.revelado = true; vibrar(40); som(r.impostores.includes(r.ordem[r.idxRevelar]) ? "impostor" : "revelar"); break;
      case "esconder":
        r.revelado = false;
        if (r.idxRevelar < r.ordem.length - 1) r.idxRevelar++;
        else irParaDiscussao();
        break;
      case "votar": r.votando = true; r.selecao = []; break;
      case "sel": {
        const id = el.dataset.id;
        if (r.selecao.includes(id)) r.selecao = r.selecao.filter(x => x !== id);
        else { r.selecao.push(id); if (r.selecao.length > k) r.selecao.shift(); }
        break;
      }
      case "confirmar-voto":
        som("clique");
        r.votos[r.participantes[r.idxVoto]] = r.selecao.slice();
        r.selecao = []; r.votando = false;
        if (r.idxVoto < r.participantes.length - 1) r.idxVoto++;
        else apurarVotos();
        break;
      case "abrir-chute": r.chuteAberto = true; break;
      case "pular-chute": registrarChute(chutadores(r)[r.idxChute], ""); break;
      case "prox-chute":
        if (r.idxChute < chutadores(r).length - 1) { r.idxChute++; r.chuteAberto = false; }
        else irParaPlacar();
        break;

      // --- fluxo da rodada (anfitrião / modo local) ---
      case "o-discussao": if (estado.fase === "revelar") irParaDiscussao(); break;
      case "o-falei": acaoJogador({ t: "falei" }); vibrar(30); return;
      case "prox-fala": if (estado.fase === "discussao") avancarFala(); break;
      case "nova-volta": if (estado.fase === "discussao") novaVoltaDeDicas(); break;
      case "timer":
        if (estado.timer.rodando) pausarTimer(); else iniciarTimer();
        break;
      case "timer-reset": resetarTimer(); break;
      case "ir-votacao": irParaVotacao(); break;
      case "apurar": apurarVotos(); break;
      case "ir-chute": estado.fase = "chute"; r.idxChute = 0; r.chuteAberto = false; break;
      case "placar": irParaPlacar(); break;
      case "proxima": novaRodada(); break;
      case "mais-rodada": c.rodadas++; novaRodada(); break;
      case "final": estado.fase = "final"; break;
      case "revanche": zerarPlacar(); estado.fase = "lobby"; break;
      case "inicio": zerarPlacar(); estado.fase = "lobby"; break;
      case "sair": confirmar("Encerrar a partida e voltar ao início?", () => { zerarPlacar(); estado.fase = "lobby"; salvar(); render(); }); return;
      case "ajuda": abrirAjuda(); return;
      case "fechar-modal": fecharModal(); return;
      case "confirmar-ok": { const cb = confirmarCallback; fecharModal(); if (cb) cb(); return; }
      default: return;
    }
    salvar();
    render();
  }

  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") fecharModal(); });
  window.addEventListener("beforeunload", e => {
    if (net.ativo && net.anfitriao && net.conns.size) { e.preventDefault(); e.returnValue = ""; }
  });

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

  // Gancho para testes automatizados (desligado no uso normal)
  if (window.IMPOSTOR_TESTE === true) window.__impostor = { estado: () => estado, vistaPara: id => vistaPara(id), render: () => render(),
    derrubarConexao: () => { if (net.hostConn) net.hostConn.close(); } };

  // ---------- Início ----------
  // Link de convite: ?sala=ABCD abre direto a tela de entrar
  const salaUrl = new URLSearchParams(location.search).get("sala");
  if (salaUrl && !SEM_ONLINE) { ui.tela = "entrar"; ui.codigo = salaUrl.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); }
  render();
})();
