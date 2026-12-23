# 🕵️ Impostor

Jogo de festa com dois modos:
- **📹 Online com vídeo:** cada um joga no próprio celular, com **câmera e microfone ligados** para todos se verem e conversarem. Alguém cria a sala e manda o código (ou link `?sala=CODIGO`).
- **📱 Num celular só:** todo mundo junto, passando o celular de mão em mão.

 Todo mundo recebe a palavra secreta, menos o **impostor**, que só recebe o tema e uma dica vaga e precisa disfarçar.

## Como jogar
1. **Entrada:** cada pessoa digita o nome ao entrar. Dá para entrar mais gente entre as rodadas, e quem entra também vai ser impostor.
2. **Configurações:** quantidade de impostores, número de rodadas, temas, quantidade de dicas (0 a 3), tempo de discussão e tipo de votação (secreta no celular ou em grupo).
3. **Revelação:** o celular passa de mão em mão e cada um vê a sua carta em segredo.
4. **Pistas:** na ordem sorteada, cada um fala uma palavra relacionada.
5. **Votação** e **bônus:** só o impostor que **não foi descoberto** pode **escrever a palavra** para ganhar pontos extras. Quem foi descoberto não tem essa chance. A palavra só é revelada depois disso.
6. **Cada rodada tem um impostor diferente.** Todos passam pela vez antes de alguém repetir.
7. No fim, quem tiver mais pontos é o **🏆 campeão**.

## Pontuação
| Situação | Pontos |
|---|---|
| Inocente que votou num impostor | +1 |
| Todos os impostores descobertos (cada inocente) | +1 |
| Impostor que escapou | +3 |
| Impostor que escapou e ainda escreveu a palavra certa (acento e maiúscula não importam) | +2 de bônus |
| Impostor descoberto | 0 |

## Conteúdo
São 560 palavras em 20 temas: Lugares, Alimentos, Animais, Profissões, Objetos, Esportes, Países e Cidades, Transportes, Música, Corpo Humano, Natureza, Festas, Roupas, Bebidas, Tecnologia, Brincadeiras, Folclore, Casa, Escola e Escritório, Hobbies e Lazer.
Cada palavra tem várias dicas, e elas são sorteadas a cada rodada.
Para adicionar palavras, edite `js/palavras.js` no formato `"Palavra: dica1, dica2, dica3"`.

## Instalar no celular (como app)
Ao abrir o site no celular aparece o convite **“Instale o Impostor 📲”**:
- **Android (Chrome):** toque em **Instalar**. O ícone vai para a tela inicial e o jogo abre em tela cheia.
- **iPhone (Safari):** toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

Também tem o link **📲 Instalar no celular** no rodapé. Depois de instalado, o modo “num celular só” funciona até sem internet.

## Publicar no GitHub Pages
1. Coloque os arquivos na branch `main`.
2. No repositório, abra **Settings → Pages**.
3. Em **Source**, escolha **Deploy from a branch**, selecione `main` e a pasta `/ (root)` e salve.
4. Em 1 ou 2 minutos o jogo fica disponível em `https://<seu-usuario>.github.io/<repositorio>/`.

## Modo online — como funciona
- Vídeo, áudio e dados vão **direto entre os celulares** (WebRTC, via [PeerJS](https://peerjs.com)); o servidor público gratuito do PeerJS só serve para os aparelhos se encontrarem. Nada de servidor próprio.
- O celular de quem cria a sala é o **anfitrião**: guarda o jogo e manda para cada jogador **só a carta dele** — ninguém recebe a palavra dos outros.
- Cada um vê a carta, vota e (se for o impostor que escapou) escreve a palavra no próprio celular. O cronômetro é sincronizado.
- Quem chega no meio assiste a rodada e joga a partir da próxima; quem cai e volta com o mesmo nome mantém os pontos.
- Botões 🎤 / 📷 ligam e desligam microfone e câmera; ⤢ aumenta os vídeos.
- Funciona melhor com até ~8 pessoas (cada celular envia vídeo para todos). Em algumas redes móveis muito fechadas a conexão de vídeo pode falhar — no Wi-Fi costuma ir bem.
- Precisa de HTTPS (o GitHub Pages já é).

O jogo é HTML, CSS e JavaScript puro: não precisa de build nem de servidor. O progresso fica salvo no navegador, então recarregar a página não perde a partida.

## Estrutura do código

| Arquivo | O que faz |
|---|---|
| `js/nucleo.js` | Regras puras (rodízio de impostores, ordem em roda, apuração de votos, conferência da palavra) — testáveis sem navegador |
| `js/jogo.js` | Telas, fluxo da partida, modo online (PeerJS/WebRTC) e recuperação de erros |
| `js/palavras.js` | Banco de palavras: `"Palavra: dica, dica, dica"` por tema |
| `js/sons.js` | Efeitos sonoros sintetizados (Web Audio), com botão para desligar |
| `js/instalar.js`, `sw.js`, `manifest.webmanifest` | Instalação no celular e funcionamento offline |

## Testes automatizados

Requer Node 20+ e Playwright (com Chromium). Tudo gratuito e open source.

```bash
npm install
npx playwright install chromium   # só na primeira vez
npm test
```

| Suíte | O que verifica |
|---|---|
| `tests/nucleo.test.cjs` | Rodízio justo (ninguém repete antes de todos), ordem em roda, votação e empate, palavra com/sem acento e erro de digitação |
| `tests/dados.test.cjs` | Banco de palavras: formato, sem palavras repetidas, nenhuma dica que entrega a palavra |
| `tests/local.test.cjs` | Partida completa num celular só: 5 rodadas, ordem de fala, bônus do impostor, recarregar a página, quem entra no meio, sons, histórico |
| `tests/online.test.cjs` | 4 navegadores com vídeo falso e servidor PeerJS local: vídeo em malha, rodada completa, segredo não vaza para convidados, reconexão automática, encerrar sala |
| `tests/estabilidade.test.cjs` | Estado salvo corrompido ou antigo não trava o jogo; tela de recuperação |
| `tests/acessibilidade.test.cjs` | Auditoria axe-core sem violações moderadas, sérias ou críticas |

Os testes também rodam no GitHub Actions a cada envio (`.github/workflows/testes.yml`).
