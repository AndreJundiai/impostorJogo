// Servidor estático mínimo para testar o jogo (sem dependências).
// Uso direto: node tests/servidor.cjs [porta]
const http = require("http");
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png" };

function iniciar(porta = 0) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const arq = path.join(RAIZ, p);
    if (!arq.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
    fs.readFile(arq, (err, dados) => {
      if (err) { res.writeHead(404); return res.end("404"); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(arq)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(ok => srv.listen(porta, "127.0.0.1", () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/` })));
}

module.exports = { iniciar };
if (require.main === module) iniciar(+process.argv[2] || 8080).then(({ url }) => console.log("Jogo em", url));
