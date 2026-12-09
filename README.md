# 🕵️ Impostor

Jogo de festa para jogar com os amigos **passando um único celular**. Todo mundo recebe a palavra secreta, menos o **impostor**, que só recebe o tema e uma dica vaga e precisa disfarçar.

## Como jogar
1. **Entrada:** cada pessoa digita o nome ao entrar. Dá para entrar mais gente entre as rodadas, e quem entra também vai ser impostor.
2. **Configurações:** quantidade de impostores, número de rodadas, temas, quantidade de dicas (0 a 3), tempo de discussão e tipo de votação (secreta no celular ou em grupo).
3. **Revelação:** o celular passa de mão em mão e cada um vê a sua carta em segredo.
4. **Pistas:** na ordem sorteada, cada um fala uma palavra relacionada.
5. **Votação** e **redenção:** o impostor descoberto pode chutar a palavra para ganhar pontos.
6. **Cada rodada tem um impostor diferente.** Todos passam pela vez antes de alguém repetir.
7. No fim, quem tiver mais pontos é o **🏆 campeão**.

## Pontuação
| Situação | Pontos |
|---|---|
| Inocente que votou num impostor | +1 |
| Todos os impostores descobertos (cada inocente) | +1 |
| Impostor que escapou | +3 |
| Impostor descoberto que acertou a palavra | +2 |

## Conteúdo
São mais de 500 palavras em 18 temas: Lugares, Alimentos, Animais, Profissões, Objetos, Esportes, Países e Cidades, Transportes, Música, Corpo Humano, Natureza, Festas, Roupas, Bebidas, Tecnologia, Brincadeiras, Folclore e Casa.
Cada palavra tem várias dicas, e elas são sorteadas a cada rodada.
Para adicionar palavras, edite `js/palavras.js` no formato `"Palavra: dica1, dica2, dica3"`.

## Publicar no GitHub Pages
1. Coloque os arquivos na branch `main`.
2. No repositório, abra **Settings → Pages**.
3. Em **Source**, escolha **Deploy from a branch**, selecione `main` e a pasta `/ (root)` e salve.
4. Em 1 ou 2 minutos o jogo fica disponível em `https://<seu-usuario>.github.io/<repositorio>/`.

O jogo é HTML, CSS e JavaScript puro: não precisa de build nem de servidor. O progresso fica salvo no navegador, então recarregar a página não perde a partida.
