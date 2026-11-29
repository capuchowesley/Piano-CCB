# Piano dos Hinos — DigitaHinos (PWA)

Aplicativo instalável (PWA) para **executar os 480 hinos do Hinário nº 5 ao piano e teclado**.

- **Tela principal** → ⚙ **Configurações** → **Biblioteca de hinos (480)** → escolher um hino → **área de execução**.
- **Área de execução**
  - Em cima, a **partitura 16:9** (ideal para YouTube), fundo sépia: pauta dupla (clave de sol + clave de fá), **cifras**, **letra**, **digitação 1-5** (vermelho = mão direita, azul = mão esquerda) e **diagramas de acorde** em miniatura de teclado.
  - Embaixo, o **teclado animado**: as teclas acendem com o número do dedo de cada mão; mostra o acorde atual e o pedal.
- **Sem contralto**: a mão direita toca só o **soprano** (melodia) e a mão esquerda faz o acompanhamento.

## Opções de acompanhamento (mão esquerda)
1. **Acordes** — baixo na 1ª pulsação e acordes em bloco nas demais (mais simples).
2. **Arpejo simples** — raiz · 5ª · 10ª · 5ª (dedos 5-3-1-3).
3. **Arpejo avançado** — arpejo rolante de 4 notas, subindo e descendo (dedos 5-3-2-1-2-3).
Dá para trocar no próprio player (Acomp.) sem sair do hino.

## Adornos no soprano
- **Moderados**: apojatura (notinha por baixo) em começos de frase; mordente, grupeto ou trinado em finais de frase e notas longas (o trinado sempre na fermata e na última nota).
- **Ricos**: tudo isso com mais frequência, mordentes em notas prolongadas e "escadinha" de ligação até a próxima frase.
- Nenhum: só a melodia.
Aparecem na partitura (nota pequena, tr, mordente, grupeto) e no teclado.

## Sons (sintetizados no aparelho, sem arquivos de áudio)
**Piano de cauda** (brilhante) · **Piano suave** (macio, reverb de igreja) · **Piano elétrico** (tipo Rhodes). Opção de pedal de sustain.

## Como publicar no GitHub Pages (pelo celular)
1. Crie um repositório novo (ex.: `piano-hinos`).
2. **Add file → Upload files** e envie **todos os arquivos desta pasta** (tudo na raiz, sem subpastas).
3. **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save.**
4. Abra `https://SEU-USUARIO.github.io/piano-hinos/` e use **Instalar app / Adicionar à tela inicial**.

> Ao atualizar qualquer arquivo, mude `VERSION` em `sw.js` (ex.: `v2`) para o app instalado baixar a nova versão.

## Arquivos
| Arquivo | Função |
|---|---|
| `index.html`, `app.css`, `app.js` | telas, biblioteca, configurações e controles |
| `arranger.js` | arranjo: acordes → mão esquerda, soprano com adornos, digitação 1-5, escolha do tom |
| `sheet.js` | partitura 16:9: pauta dupla, letra, cifras, dedos e diagramas |
| `piano.js` | teclado animado (3 aparências) |
| `audio.js` | síntese do piano e reprodução sincronizada |
| `vexflow.js` | notação musical (VexFlow 4.2.5, MIT) |
| `hinos.json` | os 480 hinos (melodia, letra, acordes, repetições) |
| `manifest.webmanifest`, `sw.js` | PWA instalável e offline |
| `icon-*.png`, `apple-touch-icon.png`, `favicon-32.png`, `icon.svg` | ícones |
