/* Convite para instalar o jogo no celular (atalho na tela inicial / PWA) */
(function () {
  "use strict";
  const CHAVE = "impostor:instalar-dispensado";
  const ua = navigator.userAgent;
  const ehIOS = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const ehCelular = ehIOS || /android|mobile/i.test(ua);
  const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let pedido = null; // evento beforeinstallprompt (Android/Chrome)

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  function dispensadoRecente() {
    try { const t = +localStorage.getItem(CHAVE); return t && Date.now() - t < 3 * 24 * 3600 * 1000; } catch (e) { return false; }
  }

  function banner() {
    let b = document.getElementById("instalar");
    if (!b) { b = document.createElement("div"); b.id = "instalar"; b.className = "instalar"; document.body.appendChild(b); }
    return b;
  }

  function mostrar(forcar) {
    if (instalado()) return;
    if (!forcar && dispensadoRecente()) return;
    const b = banner();
    if (pedido) {
      b.innerHTML = `<img src="icones/icone-192.png" alt=""><div class="txt"><b>Instale o Impostor 📲</b><span>Fica na tela inicial como um app, abre em tela cheia.</span></div>
        <button class="btn primario pequeno" data-instalar="sim">Instalar</button><button class="fechar" data-instalar="nao" aria-label="Fechar">✕</button>`;
    } else if (ehIOS) {
      b.innerHTML = `<img src="icones/icone-192.png" alt=""><div class="txt"><b>Instale o Impostor 📲</b>
        <span>Toque em <svg class="ios-share" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="ícone Compartilhar"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg> <b>Compartilhar</b> e depois em <b>“Adicionar à Tela de Início”</b>.</span></div>
        <button class="fechar" data-instalar="nao" aria-label="Fechar">✕</button>`;
    } else if (forcar) {
      b.innerHTML = `<img src="icones/icone-192.png" alt=""><div class="txt"><b>Instale o Impostor 📲</b>
        <span>No menu do navegador (⋮), toque em <b>“Instalar app”</b> ou <b>“Adicionar à tela inicial”</b>.</span></div>
        <button class="fechar" data-instalar="nao" aria-label="Fechar">✕</button>`;
    } else return;
    requestAnimationFrame(() => b.classList.add("mostra"));
  }

  function esconder() { const b = document.getElementById("instalar"); if (b) b.classList.remove("mostra"); }

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    pedido = e;
    document.body.classList.add("pode-instalar");
    setTimeout(() => mostrar(false), 1500);
  });
  window.addEventListener("appinstalled", () => { pedido = null; esconder(); document.body.classList.remove("pode-instalar"); });

  document.addEventListener("click", async e => {
    const a = e.target.closest("[data-instalar]");
    if (!a) return;
    const v = a.dataset.instalar;
    if (v === "sim" && pedido) {
      pedido.prompt();
      try { await pedido.userChoice; } catch (err) { /* ignora */ }
      pedido = null; esconder();
    } else if (v === "nao") {
      try { localStorage.setItem(CHAVE, String(Date.now())); } catch (err) { /* ignora */ }
      esconder();
    } else if (v === "abrir") {
      mostrar(true);
    }
  });

  // No iPhone não existe aviso automático do navegador: mostramos as instruções
  if (ehIOS && !instalado()) setTimeout(() => mostrar(false), 1500);
  if (ehCelular && !instalado()) document.body.classList.add("pode-instalar");
  window.ImpostorInstalar = { mostrar: () => mostrar(true) };
})();
