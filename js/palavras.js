// Banco de palavras do jogo.
// Formato: "Palavra: dica1, dica2, dica3"
// As dicas são entregues ao IMPOSTOR (sorteadas a cada rodada) — devem ser vagas,
// para ele conseguir disfarçar sem saber exatamente a palavra.
window.CATEGORIAS = [
  {
    id: "lugares", nome: "Lugares", icone: "📍",
    palavras: [
      "Praia: areia, férias, verão", "Hospital: saúde, branco, espera", "Escola: aprendizado, sinal, recreio",
      "Aeroporto: viagem, malas, embarque", "Cinema: escuro, pipoca, tela", "Supermercado: carrinho, compras, fila",
      "Biblioteca: silêncio, livros, empréstimo", "Academia: suor, peso, espelho", "Igreja: fé, sino, casamento",
      "Shopping: lojas, escada rolante, praça", "Restaurante: garçom, cardápio, conta", "Zoológico: jaula, visita, bichos",
      "Estádio: torcida, grito, arquibancada", "Farmácia: remédio, receita, balcão", "Padaria: manhã, cheiro, forno",
      "Delegacia: polícia, ocorrência, cela", "Parque de diversões: fila, adrenalina, ingresso", "Museu: história, quadro, guia",
      "Cemitério: silêncio, flores, saudade", "Circo: lona, palhaço, picadeiro", "Fazenda: campo, galinha, trator",
      "Prisão: grade, pena, uniforme", "Banco: dinheiro, gerente, cofre", "Posto de gasolina: tanque, cheiro, bomba",
      "Hotel: recepção, chave, hóspede", "Teatro: palco, cortina, aplauso", "Piscina: cloro, mergulho, boia",
      "Rodoviária: ônibus, passagem, plataforma", "Feira livre: barraca, pastel, gritaria", "Salão de beleza: secador, cadeira, fofoca",
      "Estação espacial: gravidade, órbita, astronauta", "Navio pirata: tesouro, mar, bandeira", "Castelo: rei, muralha, torre",
      "Cassino: aposta, ficha, sorte", "Submarino: fundo, pressão, periscópio", "Acampamento: barraca, fogueira, mato",
      "Lavanderia: máquina, sabão, roupa", "Correios: carta, selo, pacote", "Balada: música, luz, dança", "Elevador: botão, andar, espelho"
    ]
  },
  {
    id: "alimentos", nome: "Alimentos", icone: "🍔",
    palavras: [
      "Pizza: forno, fatia, queijo", "Feijoada: sábado, preto, panela", "Brigadeiro: festa, doce, granulado",
      "Pão de queijo: Minas, café, redondo", "Coxinha: salgado, frango, lanchonete", "Hambúrguer: pão, carne, lanche",
      "Sushi: Japão, arroz, peixe", "Lasanha: camadas, molho, domingo", "Pastel: feira, crocante, recheio",
      "Açaí: roxo, tigela, energia", "Churrasco: brasa, domingo, espeto", "Pipoca: estouro, milho, filme",
      "Sorvete: gelado, casquinha, verão", "Macarrão: italiano, molho, garfo", "Ovo frito: gema, frigideira, café da manhã",
      "Tapioca: goma, Nordeste, recheio", "Batata frita: crocante, sal, palito", "Bolo de cenoura: laranja, cobertura, café da tarde",
      "Acarajé: Bahia, dendê, feijão", "Pamonha: milho, festa junina, palha", "Strogonoff: creme, batata palha, almoço",
      "Cachorro-quente: salsicha, rua, molho", "Panqueca: enrolada, massa, recheio", "Chocolate: cacau, Páscoa, derrete",
      "Salada: verde, saudável, folha", "Moqueca: peixe, panela de barro, coco", "Miojo: rápido, três minutos, tempero",
      "Torrada: crocante, manteiga, café", "Arroz: branco, grão, todo dia", "Banana: amarela, macaco, casca",
      "Melancia: verde, vermelha, sementes", "Morango: vermelho, chantilly, pequeno", "Abacaxi: espinho, coroa, azedinho",
      "Pudim: calda, sobremesa, furinho", "Paçoca: amendoim, esfarela, festa junina", "Esfirra: árabe, aberta, carne",
      "Waffle: quadradinhos, calda, café", "Cuscuz: milho, Nordeste, vapor", "Empada: massa, forminha, salgado", "Quindim: amarelo, coco, brilhante"
    ]
  },
  {
    id: "animais", nome: "Animais", icone: "🦁",
    palavras: [
      "Cachorro: fiel, latido, passeio", "Gato: independente, miado, bigode", "Elefante: grande, memória, tromba",
      "Girafa: alta, pescoço, manchas", "Leão: rei, juba, savana", "Pinguim: gelo, smoking, desajeitado",
      "Tubarão: mar, dentes, medo", "Macaco: árvore, banana, esperto", "Cobra: veneno, rasteja, pele",
      "Coruja: noite, sábia, olhos", "Papagaio: fala, colorido, pirata", "Tartaruga: lenta, casco, longevidade",
      "Canguru: pulo, bolsa, Austrália", "Vaca: leite, pasto, mancha", "Galinha: ovo, quintal, cacarejo",
      "Abelha: mel, ferrão, colmeia", "Formiga: trabalho, fila, açúcar", "Borboleta: asas, casulo, jardim",
      "Golfinho: inteligente, mar, salto", "Baleia: gigante, oceano, canto", "Jacaré: rio, dentes, pântano",
      "Cavalo: corrida, crina, sela", "Urso: hibernação, mel, abraço", "Panda: bambu, China, preto e branco",
      "Polvo: tentáculos, tinta, mar", "Camaleão: cor, disfarce, língua", "Morcego: noite, caverna, cego",
      "Lobo: uivo, lua, matilha", "Coelho: orelhas, cenoura, Páscoa", "Tatu: bola, casca, buraco",
      "Preguiça: lenta, galho, dorme", "Flamingo: rosa, uma perna, lago", "Onça-pintada: manchas, floresta, felino",
      "Capivara: tranquila, rio, roedor", "Tucano: bico, colorido, floresta", "Caranguejo: lado, praia, pinça",
      "Escorpião: deserto, cauda, veneno", "Pavão: penas, vaidoso, leque", "Rato: queijo, esgoto, pequeno", "Camelo: deserto, corcova, sede"
    ]
  },
  {
    id: "profissoes", nome: "Profissões", icone: "👷",
    palavras: [
      "Médico: jaleco, consulta, receita", "Professor: quadro, prova, aula", "Bombeiro: fogo, sirene, coragem",
      "Policial: farda, ordem, viatura", "Cozinheiro: panela, avental, tempero", "Dentista: sorriso, broca, cadeira",
      "Piloto: céu, cabine, decolagem", "Astronauta: espaço, foguete, capacete", "Advogado: tribunal, terno, processo",
      "Pedreiro: tijolo, cimento, obra", "Cabeleireiro: tesoura, corte, espelho", "Motorista de ônibus: rota, ponto, volante",
      "Palhaço: nariz, risada, maquiagem", "Jornalista: notícia, microfone, entrevista", "Veterinário: bichos, vacina, clínica",
      "Mecânico: graxa, motor, ferramenta", "Fotógrafo: clique, lente, flash", "Garçom: bandeja, gorjeta, pedido",
      "Carteiro: entrega, bicicleta, envelope", "Programador: código, café, bug", "Jardineiro: plantas, regador, poda",
      "Mágico: truque, cartola, varinha", "Detetive: pista, lupa, mistério", "Eletricista: fio, choque, tomada",
      "Juiz de futebol: apito, cartão, polêmica", "Salva-vidas: praia, apito, resgate", "Padeiro: madrugada, farinha, forno",
      "Psicólogo: divã, escuta, sentimentos", "Ator: personagem, palco, roteiro", "Cantor: voz, show, microfone",
      "Agricultor: terra, colheita, sol", "Enfermeiro: plantão, injeção, cuidado", "Arquiteto: projeto, planta, régua",
      "Pescador: barco, rede, paciência", "Youtuber: vídeo, inscritos, câmera", "Costureira: linha, agulha, máquina",
      "Faxineiro: limpeza, vassoura, balde", "Taxista: corrida, taxímetro, cidade", "Segurança: portaria, crachá, ronda", "Cientista: laboratório, experimento, jaleco"
    ]
  },
  {
    id: "objetos", nome: "Objetos", icone: "🧸",
    palavras: [
      "Guarda-chuva: molhado, abre, fecha", "Celular: tela, toque, bateria", "Escova de dentes: manhã, cerdas, pia",
      "Espelho: reflexo, vaidade, quebrar", "Relógio: tempo, ponteiro, pulso", "Óculos: lentes, rosto, enxergar",
      "Tesoura: corte, lâmina, papel", "Vela: chama, aniversário, cera", "Chave: porta, segredo, fechadura",
      "Travesseiro: cama, sonho, macio", "Mochila: costas, escola, alça", "Garrafa: tampa, líquido, vidro",
      "Lanterna: escuro, pilha, feixe", "Martelo: prego, bater, ferramenta", "Vassoura: chão, bruxa, cabo",
      "Controle remoto: sofá, botão, sumiço", "Caneta: tinta, escrever, tampa", "Cadeira: sentar, pernas, mesa",
      "Ventilador: calor, hélice, vento", "Geladeira: frio, cozinha, porta", "Panela de pressão: chiado, feijão, válvula",
      "Fone de ouvido: música, fio, orelha", "Mala: viagem, rodinha, zíper", "Bola: redonda, chute, quica",
      "Pente: cabelo, dentes, bolso", "Carteira: dinheiro, documento, bolso", "Imã: atração, metal, geladeira",
      "Cofrinho: moedas, porco, economia", "Dado: sorte, seis lados, jogo", "Balão: ar, festa, estoura",
      "Cobertor: inverno, quente, cama", "Prato: comida, louça, mesa", "Sabonete: banho, espuma, escorrega",
      "Lixeira: tampa, sujeira, pedal", "Calculadora: números, conta, botões", "Bússola: norte, agulha, direção",
      "Telescópio: estrelas, lente, longe", "Apito: som, juiz, sopro", "Lupa: aumento, detalhe, vidro", "Ampulheta: areia, tempo, vira"
    ]
  },
  {
    id: "esportes", nome: "Esportes", icone: "⚽",
    palavras: [
      "Futebol: gol, chuteira, torcida", "Vôlei: rede, saque, bloqueio", "Basquete: cesta, alto, quadra",
      "Natação: piscina, braçada, touca", "Tênis: raquete, saque, set", "Skate: manobra, rampa, rodinhas",
      "Surfe: onda, prancha, praia", "Boxe: luva, ringue, nocaute", "Judô: faixa, quimono, queda",
      "Fórmula 1: velocidade, pit stop, circuito", "Ciclismo: pedal, capacete, pelotão", "Xadrez: tabuleiro, rei, estratégia",
      "Golfe: buraco, taco, grama", "Atletismo: pista, corrida, salto", "Capoeira: berimbau, roda, ginga",
      "Handebol: arremesso, goleiro, quadra", "Ginástica artística: flexibilidade, salto, aparelho", "Escalada: parede, corda, altura",
      "Hipismo: cavalo, obstáculo, sela", "Esgrima: espada, máscara, toque", "Beisebol: taco, luva, estados unidos",
      "Pingue-pongue: mesa, bolinha, raquete", "Maratona: 42, resistência, rua", "Paraquedismo: avião, queda, céu",
      "Futevôlei: praia, pé, rede", "Boliche: pino, strike, pista", "Sinuca: taco, caçapa, bolas",
      "Patinação no gelo: frio, giro, lâmina", "Rúgbi: oval, trombada, try", "Arco e flecha: alvo, mira, corda",
      "Remo: barco, braço, água", "Snowboard: neve, prancha, montanha", "MMA: octógono, luta, finalização",
      "Queimada: escola, bola, eliminar", "Polo aquático: piscina, bola, gol", "Corrida de kart: capacete, curva, pista"
    ]
  },
  {
    id: "paises", nome: "Países e Cidades", icone: "🌍",
    palavras: [
      "Brasil: samba, verde, amarelo", "Japão: sol nascente, tecnologia, tradição", "Itália: bota, massa, história",
      "França: torre, vinho, romance", "Egito: pirâmide, deserto, faraó", "Estados Unidos: estrelas, dólar, Hollywood",
      "China: muralha, populoso, dragão", "Argentina: tango, vizinho, rival", "México: pimenta, sombrero, mariachi",
      "Austrália: canguru, distante, praia", "Rússia: frio, enorme, inverno", "Índia: especiarias, cores, populoso",
      "Portugal: bacalhau, fado, colonização", "Alemanha: cerveja, salsicha, carros", "Inglaterra: chá, rainha, chuva",
      "Grécia: deuses, ruínas, ilhas", "Canadá: bordo, frio, educado", "Rio de Janeiro: Cristo, praia, carnaval",
      "São Paulo: trânsito, prédios, garoa", "Salvador: axé, Pelourinho, acarajé", "Nova York: arranha-céu, táxi amarelo, estátua",
      "Paris: luz, museu, croissant", "Londres: relógio, ônibus vermelho, neblina", "Veneza: canais, gôndola, máscara",
      "Las Vegas: cassino, luzes, deserto", "Manaus: floresta, rio, calor", "Antártida: gelo, pinguim, pesquisa",
      "Havaí: ilha, flores, vulcão", "Holanda: tulipas, bicicleta, moinho", "Peru: Machu Picchu, lhama, montanha",
      "Jamaica: reggae, ilha, velocistas", "Suíça: relógio, chocolate, Alpes", "Coreia do Sul: K-pop, tecnologia, kimchi",
      "Gramado: frio, chocolate, Natal", "Fernando de Noronha: ilha, mergulho, paraíso"
    ]
  },
  {
    id: "transportes", nome: "Transportes", icone: "🚗",
    palavras: [
      "Avião: asas, céu, turbina", "Bicicleta: pedal, corrente, equilíbrio", "Ônibus: ponto, lotado, catraca",
      "Metrô: subterrâneo, estação, trilho", "Navio: oceano, âncora, cruzeiro", "Helicóptero: hélice, resgate, pairar",
      "Moto: capacete, duas rodas, ronco", "Trem: trilhos, vagão, apito", "Foguete: lançamento, espaço, contagem",
      "Carro: volante, garagem, gasolina", "Táxi: amarelo, bandeirada, corrida", "Balão de ar quente: fogo, cesto, flutuar",
      "Bonde: trilho, elétrico, ladeira", "Patinete: elétrico, calçada, aluguel", "Caminhão: carga, estrada, pesado",
      "Ambulância: sirene, urgência, maca", "Teleférico: cabo, montanha, vista", "Jet ski: água, velocidade, guidão",
      "Canoa: remo, rio, estreita", "Trator: campo, lento, arado", "Carroça: cavalo, madeira, antiga",
      "Motor home: casa, viagem, estrada", "Limusine: longa, luxo, motorista", "Tanque de guerra: canhão, esteira, exército",
      "Disco voador: alienígena, luz, mistério", "Gôndola: Veneza, remador, canal", "Jangada: Nordeste, vela, pescador"
    ]
  },
  {
    id: "musica", nome: "Música e Instrumentos", icone: "🎸",
    palavras: [
      "Violão: cordas, roda, acústico", "Bateria: baquetas, ritmo, barulho", "Piano: teclas, preto e branco, cauda",
      "Flauta: sopro, furinhos, escola", "Saxofone: jazz, dourado, sopro", "Pandeiro: samba, platinelas, bater",
      "Violino: arco, orquestra, queixo", "Sanfona: forró, fole, nordeste", "Guitarra: rock, distorção, amplificador",
      "Microfone: voz, palco, karaokê", "Berimbau: capoeira, cabaça, arco", "Trompete: metal, fanfarra, sopro",
      "Harpa: anjo, cordas, grande", "Cavaquinho: pagode, pequeno, cordas", "Tambor: pele, batida, desfile",
      "Karaokê: desafinado, letra, diversão", "Samba: carnaval, pandeiro, Brasil", "Rock: guitarra, rebeldia, show",
      "Funk: baile, batidão, dança", "Sertanejo: modão, viola, saudade", "Forró: sanfona, casal, São João",
      "Ópera: drama, voz potente, teatro", "Orquestra: maestro, sinfonia, muitos", "Rap: rima, batida, letra",
      "MPB: Brasil, poesia, violão", "Gaita: boca, blues, pequena", "Triângulo: forró, metal, ferrinho"
    ]
  },
  {
    id: "corpo", nome: "Corpo Humano", icone: "🫀",
    palavras: [
      "Coração: batida, amor, sangue", "Cérebro: pensamento, cabeça, inteligência", "Olho: visão, piscar, cor",
      "Nariz: cheiro, espirro, rosto", "Dente: sorriso, escova, morder", "Mão: dedos, aceno, segurar",
      "Pé: chulé, sapato, caminhar", "Cabelo: corte, pente, fio", "Unha: lixa, esmalte, ponta",
      "Pulmão: respirar, ar, peito", "Estômago: fome, digestão, ronco", "Orelha: ouvir, brinco, lateral",
      "Joelho: dobrar, ralado, perna", "Umbigo: barriga, buraco, centro", "Língua: gosto, saliva, boca",
      "Esqueleto: ossos, Halloween, estrutura", "Sobrancelha: olho, expressão, pelos", "Cotovelo: braço, dobra, batida",
      "Bochecha: rosto, rosada, apertar", "Pescoço: cabeça, colar, girar", "Barriga: umbigo, comida, tanquinho"
    ]
  },
  {
    id: "natureza", nome: "Natureza e Clima", icone: "🌋",
    palavras: [
      "Vulcão: lava, erupção, montanha", "Arco-íris: cores, chuva, sol", "Cachoeira: queda, água, trilha",
      "Deserto: areia, calor, sede", "Floresta: árvores, bichos, sombra", "Tempestade: raio, vento, escuro",
      "Neve: branco, frio, boneco", "Lua: noite, fases, astronauta", "Sol: calor, estrela, dia",
      "Terremoto: tremor, chão, escala", "Tornado: vento, giro, destruição", "Oceano: azul, profundo, ondas",
      "Montanha: alto, pico, escalada", "Caverna: escuro, eco, morcego", "Ilha: isolada, mar, náufrago",
      "Eclipse: sombra, raro, alinhamento", "Aurora boreal: céu, cores, polo", "Estrela cadente: pedido, noite, rápido",
      "Rio: correnteza, margem, peixe", "Flor: pétala, perfume, jardim", "Cacto: espinho, seco, resistente",
      "Neblina: visão, manhã, cinza", "Granizo: gelo, chuva, telhado", "Relâmpago: clarão, céu, rápido",
      "Pôr do sol: laranja, fim de tarde, foto", "Furacão: nome, Caribe, vento"
    ]
  },
  {
    id: "festas", nome: "Festas e Eventos", icone: "🎉",
    palavras: [
      "Carnaval: fantasia, bloco, fevereiro", "Natal: presente, árvore, dezembro", "Festa junina: quadrilha, fogueira, caipira",
      "Casamento: noiva, aliança, igreja", "Aniversário: bolo, velas, parabéns", "Ano Novo: fogos, branco, contagem",
      "Halloween: fantasia, doce, abóbora", "Páscoa: ovo, coelho, chocolate", "Formatura: diploma, beca, discurso",
      "Chá de bebê: fralda, presente, barriga", "Churrasco de domingo: família, carne, piscina", "Show de rock: palco, guitarra, multidão",
      "Copa do Mundo: seleção, quatro anos, figurinha", "Olimpíadas: medalha, tocha, aros", "Velório: luto, tristeza, flores",
      "Festa do pijama: travesseiro, amigos, madrugada", "Baile de formatura: vestido, dança, gala", "Réveillon na praia: branco, ondas, fogos",
      "Chá revelação: rosa, azul, surpresa", "Amigo secreto: sorteio, presente, revelação", "Oktoberfest: cerveja, alemão, chopp",
      "Rodeio: peão, boi, chapéu", "Festa à fantasia: disfarce, personagem, máscara", "Bodas de ouro: casal, cinquenta, celebração"
    ]
  },
  {
    id: "roupas", nome: "Roupas e Acessórios", icone: "👕",
    palavras: [
      "Chinelo: dedo, praia, borracha", "Gravata: pescoço, nó, terno", "Biquíni: praia, duas peças, verão",
      "Chapéu: cabeça, sol, aba", "Meia: pé, par, sumiço", "Pijama: dormir, confortável, noite",
      "Vestido de noiva: branco, véu, casamento", "Capacete: proteção, cabeça, moto", "Luva: mão, frio, dedos",
      "Cachecol: pescoço, inverno, lã", "Óculos de sol: proteção, estilo, lentes escuras", "Salto alto: elegante, dor, altura",
      "Boné: aba, cabeça, sol", "Jaqueta de couro: rock, moto, estilo", "Uniforme escolar: escola, igual, camiseta",
      "Avental: cozinha, frente, sujeira", "Gorro: cabeça, inverno, lã", "Coroa: rei, ouro, joias",
      "Fantasia: carnaval, personagem, disfarce", "Bota: cano, chuva, couro", "Anel: dedo, joia, compromisso",
      "Cinto: fivela, calça, cintura", "Peruca: cabelo falso, disfarce, cor", "Sunga: praia, piscina, pequena"
    ]
  },
  {
    id: "bebidas", nome: "Bebidas", icone: "🥤",
    palavras: [
      "Café: manhã, acordar, xícara", "Caipirinha: limão, Brasil, açúcar", "Chá: folhas, quente, calmante",
      "Refrigerante: gás, gelado, lata", "Suco de laranja: vitamina, fruta, café da manhã", "Água de coco: praia, natural, canudo",
      "Chocolate quente: inverno, cremoso, caneca", "Vinho: uva, taça, adega", "Cerveja: espuma, gelada, bar",
      "Leite: vaca, branco, criança", "Chimarrão: Sul, cuia, erva", "Milkshake: canudo, sorvete, lanchonete",
      "Vitamina de banana: liquidificador, fruta, leite", "Energético: madrugada, lata, acordado", "Champanhe: brinde, borbulha, comemoração",
      "Caldo de cana: feira, garapa, moenda", "Água com gás: bolhas, sem sabor, garrafa", "Limonada: azedo, refrescante, verão"
    ]
  },
  {
    id: "tecnologia", nome: "Tecnologia e Internet", icone: "💻",
    palavras: [
      "Wi-Fi: senha, sinal, sem fio", "Videogame: controle, fase, jogador", "Robô: metal, máquina, programação",
      "Selfie: celular, pose, rosto", "Drone: voa, câmera, controle", "Inteligência artificial: máquina, aprender, futuro",
      "Impressora: papel, tinta, trava", "Emoji: carinha, mensagem, expressão", "Senha: segredo, segurança, esquecer",
      "Notebook: portátil, teclado, bateria", "Podcast: áudio, episódio, conversa", "Meme: engraçado, internet, viral",
      "Carregador: tomada, bateria, cabo", "Realidade virtual: óculos, imersão, mundo", "Satélite: órbita, sinal, espaço",
      "Pen drive: arquivos, USB, pequeno", "Influenciador: seguidores, publi, stories", "Live: ao vivo, transmissão, chat",
      "Vírus de computador: ameaça, hacker, invasão", "Figurinha de WhatsApp: mensagem, engraçado, grupo", "GPS: rota, mapa, satélite"
    ]
  },
  {
    id: "brincadeiras", nome: "Brincadeiras e Jogos", icone: "🎲",
    palavras: [
      "Esconde-esconde: contar, procurar, achar", "Pega-pega: correr, tocar, fugir", "Amarelinha: giz, pular, céu",
      "Pipa: vento, linha, céu", "Dominó: peças, pontos, mesa", "Baralho: cartas, naipe, embaralhar",
      "Quebra-cabeça: peças, montar, paciência", "Bingo: números, cartela, sorteio", "Pião: girar, corda, chão",
      "Bolinha de gude: vidro, buraco, colecionar", "Cabo de guerra: corda, força, times", "Batata quente: passar, música, queimar",
      "Mímica: gestos, silêncio, adivinhar", "Dama: tabuleiro, peças, comer", "Pega-varetas: palitos, cores, mão firme",
      "Pular corda: pulo, ritmo, cantiga", "Stop: letra, categorias, rápido", "Verdade ou desafio: segredo, coragem, garrafa",
      "Caça ao tesouro: mapa, pistas, prêmio", "Cadeira musical: música, sentar, eliminação", "Jogo da velha: X, bolinha, três"
    ]
  },
  {
    id: "folclore", nome: "Folclore e Fantasia", icone: "🧚",
    palavras: [
      "Saci: gorro vermelho, uma perna, redemoinho", "Curupira: pés virados, floresta, protetor", "Mula sem cabeça: fogo, assombração, galope",
      "Iara: rio, canto, sereia", "Boto cor-de-rosa: rio, festa, encanto", "Lobisomem: lua cheia, uivo, transformação",
      "Dragão: fogo, asas, escamas", "Unicórnio: chifre, arco-íris, mágico", "Vampiro: sangue, noite, caixão",
      "Fada: asas, varinha, pequena", "Bruxa: vassoura, caldeirão, feitiço", "Fantasma: lençol, assombração, invisível",
      "Zumbi: morto-vivo, cérebro, lento", "Sereia: mar, cauda, canto", "Gênio da lâmpada: desejos, esfregar, três",
      "Papai Noel: trenó, presentes, barba", "Fada do dente: banguela, moeda, travesseiro", "Coelho da Páscoa: ovos, orelhas, chocolate",
      "Duende: pequeno, travesso, floresta", "Alienígena: espaço, verde, nave", "Múmia: faixas, Egito, sarcófago", "Cuca: jacaré, cantiga, sono"
    ]
  },
  {
    id: "casa", nome: "Casa e Cômodos", icone: "🏠",
    palavras: [
      "Cozinha: fogão, panelas, cheiro", "Banheiro: chuveiro, privada, espelho", "Quarto: cama, guarda-roupa, descanso",
      "Sala: sofá, televisão, visita", "Varanda: vista, ar livre, rede", "Garagem: carro, portão, bagunça",
      "Sótão: poeira, escada, guardados", "Porão: escuro, subterrâneo, medo", "Quintal: grama, cachorro, varal",
      "Hall de entrada: porta, tapete, chegada", "Escritório: mesa, computador, trabalho", "Banheira: espuma, relaxar, água quente",
      "Jardim: flores, terra, regador", "Lareira: fogo, inverno, lenha", "Closet: roupas, organização, cabides",
      "Churrasqueira: carvão, fumaça, domingo", "Casa na árvore: tábuas, criança, galho", "Despensa: mantimentos, prateleira, estoque"
    ]
  },
  {
    id: "escola", nome: "Escola e Escritório", icone: "✏️",
    palavras: [
      "Lápis: grafite, apontar, madeira", "Borracha: apagar, erro, macia", "Caderno: folhas, pauta, espiral",
      "Apontador: ponta, lâmina, lixinho", "Estojo: zíper, canetas, organizar", "Régua: centímetros, reta, medir",
      "Clipe: metal, prender, folhas", "Prova: nota, nervoso, questões", "Recreio: intervalo, lanche, pátio",
      "Quadro-negro: giz, apagador, sala", "Globo terrestre: mapa, girar, países", "Boletim: notas, bimestre, pais",
      "Reunião: chefe, pauta, atrasado", "Crachá: nome, empresa, pescoço", "Calendário: dias, meses, feriado",
      "Lembrete adesivo: amarelo, colar, recado", "Cola na prova: escondido, resposta, risco", "Excursão: ônibus, passeio, turma",
      "Merenda: lanche, cantina, fila", "Grampeador: metal, papel, prender"
    ]
  },
  {
    id: "hobbies", nome: "Hobbies e Lazer", icone: "🎨",
    palavras: [
      "Pescaria: anzol, isca, paciência", "Jardinagem: vaso, terra, regar", "Crochê: agulha, linha, vovó",
      "Tricô: lã, agulhas, cachecol", "Leitura: livro, sofá, páginas", "Pintura em tela: pincel, tinta, cavalete",
      "Origami: papel, dobrar, Japão", "Trilha: mato, mochila, caminhada", "Palavras cruzadas: jornal, letras, dicas",
      "Ioga: tapete, respiração, alongar", "Meditação: silêncio, calma, olhos fechados", "Dança de salão: par, passos, ritmo",
      "Maratona de séries: sofá, episódio, pipoca", "Piquenique: toalha, cesta, parque", "Mergulho: máscara, cilindro, peixes",
      "Bordado: agulha, linha, desenho", "Aeromodelismo: avião, controle, miniatura", "Blocos de montar: peças, construir, criança",
      "Sudoku: números, grade, lógica", "Observar estrelas: telescópio, noite, céu"
    ]
  }
];
