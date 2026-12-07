// ===== CONFIGURAÇÃO DO VÍDEO (botão "🎬 Vídeo") — edite só este arquivo =====
window.EDICAO_CFG = {
  // --- Vídeo ---
  altura: 1080,                      // 1080 (Full HD) ou 720 (mais leve para celulares fracos)
  fps: 30,
  corFundo: '#C79A4A',               // dourado do ícone do app (fundo/margem nas duas partes) — troque pela cor do canal
  corDestaque: '#0a9396',            // verde-azulado: barra do título, avisos e botão final (cor ainda não usada nos outros apps)

  // --- Título animado no começo ({n} = número do hino) ---
  titulo: ['Hino {n}', 'Piano CCB', 'por Wesley Capucho'],
  tituloSeg: 4.5,                    // quantos segundos fica na tela

  // --- CTAs (avisos) ao longo do vídeo, um de cada vez, em ciclo. Sem "icone" = aviso só de letras ---
  primeiroCtaSeg: 12,                // quando aparece o 1º aviso
  intervaloSeg: 22,                  // de quanto em quanto tempo aparece um novo
  duracaoCtaSeg: 5,                  // quanto tempo cada aviso fica
  posicaoCta: 'baixo-direita',       // 'baixo-direita' | 'baixo-esquerda' | 'topo-direita' | 'topo-esquerda'
  ctas: [
    { icone: '🔔', texto: 'Inscreva-se no canal!' },
    { icone: '👍', texto: 'Deixe seu like!' },
    { icone: '↗️', texto: 'Compartilhe com a igreja!' },
    { icone: '💬', texto: 'Peça seu hino nos comentários!' },
    { icone: '', texto: 'Para adquirir o Hinário em PDF, acesse o link da bio' }
  ],

  // --- Marca do canal em todo o vídeo (ícone do app + nome) ---
  marca: {
    ativo: true,
    icone: 'icon-192.png',
    nome1: 'DigitaHinos',
    nome2: 'Piano',
    x: 0.525, y: 0.028,              // posição (fração da largura/altura do vídeo)
    altura: 0.085,                   // tamanho do ícone (fração da altura do vídeo)
    tamanho: 1,                      // multiplicador: 0.8 menor, 1.3 maior
    mostrarNa: ['partitura', 'teclado', 'final'],
    opacidade: 1
  },

  // --- Final do hino: anúncio da venda só com texto na tela (sem áudio) ---
  audioFinal: '',                    // (opcional) caminho de um áudio, ex.: 'audio/venda.mp3'
  finalTitulo: 'Para adquirir o Hinário em PDF,',
  finalTexto: 'acesse o link da BIO',
  finalSemAudioSeg: 7                // quanto tempo a tela final fica
};
