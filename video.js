/* video.js — baixar o hino em VÍDEO (MP4/WebM) já editado.
 * Desenha cada quadro num canvas (partitura SVG + teclado SVG), grava com o áudio do próprio violão
 * (MediaRecorder) e aplica a edição automática: título animado, CTAs, marca d'água e final de venda (só texto).
 * Vídeo contínuo: parte 1 = partitura, parte 2 = só o teclado (configurável em ⚙ Configurações).
 * Config: edicao-config.js. Depende de "cur" (app.js) e de Sheet/PianoView.
 */
(function (root) {
  'use strict';
  var C = root.EDICAO_CFG || {};
  var NS = 'http://www.w3.org/2000/svg';
  var SANS = 'MontserratCCB,Montserrat,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
  var SERIF = 'Georgia,"Times New Roman","DejaVu Serif",serif';
  var EMOJI = ',"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji"';
  var SHEET_CSS = '.col.on rect{fill:#ffd98a !important;opacity:.9}.chord.on text{fill:#a3361a}.syl.on text{fill:#a3361a}.syl.on{font-weight:bold}';
  var PANEL = { cauda: ['#3a2616', '#0d0805'], suave: ['#25303c', '#0c1218'], eletrico: ['#123533', '#06161a'] };
  var VNAME = { cauda: 'Piano de cauda', suave: 'Piano suave', eletrico: 'Piano elétrico' };
  var RED = function () { return C.corDestaque || '#0a9396'; };

  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
  function easeBack(x) { x = Math.max(0, Math.min(1, x)); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function pad3(n) { return ('00' + n).slice(-3); }

  /* ---------- SVG -> imagem ---------- */
  function rasterize(svg, w, h, o) {
    o = o || {};
    var c = svg.cloneNode(true);
    c.removeAttribute('style');
    if (o.strip) Array.prototype.forEach.call(c.querySelectorAll(o.strip), function (n) { n.parentNode.removeChild(n); });
    if (o.css) { var st = document.createElementNS(NS, 'style'); st.textContent = o.css; c.insertBefore(st, c.firstChild); }
    c.setAttribute('width', w); c.setAttribute('height', h);
    if (o.viewBox) c.setAttribute('viewBox', o.viewBox);
    if (!c.getAttribute('xmlns')) c.setAttribute('xmlns', NS);
    var url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: 'image/svg+xml;charset=utf-8' }));
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('svg')); };
      im.src = url;
    });
  }

  var st = null;      // estado da gravação em andamento

  /* ---------- vistas: partitura e violão ---------- */
  // cartão (medido no quadro de referência 1280x720: margem ~12 px, cantos de raio ~42 px)
  function card(W, H) {
    var m = Math.round(W * 0.0098), w = W - 2 * m, h = Math.round(w * 9 / 16);
    return { x: m, y: Math.round((H - h) / 2), w: w, h: h, r: Math.round(H * 0.0587) };
  }
  function drawSheet(c, W, H) {
    var cur = st.cur, page = cur.sheet.pages[cur.pageIdx], cd = card(W, H);
    var rx = cd.x, ry = cd.y, rw = cd.w, rh = cd.h, k = rw / 1920;
    if (page) {
      var key = cur.pageIdx + '|' + cur.verse + '|' + page._act;
      if (!st.sBusy && key !== st.sKey) {
        st.sBusy = true; st.sKey = key; var pi = cur.pageIdx;
        rasterize(page.svg, rw, rh, { css: SHEET_CSS, strip: '.playhead', viewBox: '0 0 1920 1080' })
          .then(function (im) { st.sImg = im; st.sPage = pi; st.sBusy = false; }, function () { st.sBusy = false; st.sKey = ''; });
      }
    }
    c.save(); rr(c, rx, ry, rw, rh, cd.r); c.clip();
    c.fillStyle = '#e8d2a6'; c.fillRect(rx, ry, rw, rh);
    if (st.sImg) c.drawImage(st.sImg, rx, ry, rw, rh);
    if (page && st.sImg && st.sPage === cur.pageIdx) {   // cabeça de reprodução (geometria lida do próprio SVG)
      var tr = /translate\(\s*([-\d.]+)/.exec(page.ph.getAttribute('transform') || ''), op = +page.ph.getAttribute('opacity');
      var rc = page.ph.querySelector('rect'), ln = page.ph.querySelector('line');
      if (tr && op > 0 && rc && ln) {
        var x = rx + (+tr[1]) * k;
        c.fillStyle = 'rgba(163,54,26,.14)'; rr(c, x + (+rc.getAttribute('x')) * k, ry + (+rc.getAttribute('y')) * k, (+rc.getAttribute('width')) * k, (+rc.getAttribute('height')) * k, 10 * k); c.fill();
        c.strokeStyle = 'rgba(163,54,26,.7)'; c.lineWidth = Math.max(2, 3 * k); c.beginPath(); c.moveTo(x, ry + (+ln.getAttribute('y1')) * k); c.lineTo(x, ry + (+ln.getAttribute('y2')) * k); c.stroke();
      }
    }
    c.restore();
  }

  function drawPiano(c, W, H) {
    var S = st.S, pal = PANEL[S.voice] || PANEL.cauda, cd = card(W, H);
    c.save(); rr(c, cd.x, cd.y, cd.w, cd.h, cd.r); c.clip();
    var g = c.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, H * 0.9); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    c.fillStyle = g; c.fillRect(cd.x, cd.y, cd.w, cd.h);
    var ps = document.querySelector('#pianoWrap svg');
    var gw = Math.round(cd.w * 0.96), gh = Math.round(gw * 470 / 1080), gx = Math.round(cd.x + (cd.w - gw) / 2), gy = Math.round(cd.y + (cd.h - gh) / 2 + H * 0.03);
    if (ps && !st.gBusy) {
      st.gBusy = true;
      rasterize(ps, gw, gh, { viewBox: '0 0 1080 470' }).then(function (im) { st.gImg = im; st.gBusy = false; }, function () { st.gBusy = false; });
    }
    if (st.gImg) c.drawImage(st.gImg, gx, gy, gw, gh);
    var h = st.cur.h, tx = cd.x + Math.round(W * 0.03); c.textBaseline = 'alphabetic';
    c.fillStyle = '#f6ecd2'; c.font = 'bold ' + Math.round(H * 0.043) + 'px ' + SERIF;
    c.fillText(h.n + ' — ' + (/^["“]/.test(h.t) ? h.t : '"' + h.t + '"'), tx, cd.y + Math.round(H * 0.075), W * 0.5);
    c.fillStyle = 'rgba(246,236,210,.7)'; c.font = 'italic ' + Math.round(H * 0.025) + 'px ' + SERIF;
    c.fillText((VNAME[S.voice] || 'Piano') + ' · Tom: ' + st.cur.arr.keyName, tx, cd.y + Math.round(H * 0.11), W * 0.5);
    c.restore();
  }

  /* ---------- edição: título, CTAs, marca, tela final ---------- */
  // texto com espaçamento entre letras (mantém o kerning da fonte)
  function spaced(c, txt, x, y, ls) {
    for (var i = 0; i < txt.length; i++) c.fillText(txt[i], x + c.measureText(txt.slice(0, i)).width + i * ls, y);
  }
  function spacedW(c, txt, ls) { return c.measureText(txt).width + Math.max(0, txt.length - 1) * ls; }

  // Medidas do quadro de referência (1280x720), escaladas por s = H/720:
  // fonte Montserrat Bold 77 px (altura da maiúscula 54 px) · faixas brancas de 91 px com passo de 100 px, 1ª em x=146, y=198 ·
  // texto a 21 px da borda esquerda e 19 px da direita · colchete vermelho x 97–257, y 148–537, traço 18 px, canto externo 20 px.
  function drawTitle(c, W, H, t) {
    var D = C.tituloSeg || 4.5; if (t > D + 0.6) return;
    var lines = (C.titulo || []).map(function (q) { return String(q).replace('{n}', pad3(st.cur.h.n)); }).filter(Boolean); if (!lines.length) return;
    var s = H / 720, fs = 77 * s, bh = 91 * s, pitch = 100 * s, bx = 146 * s, top = 198 * s, ls = -1.2 * s, n = lines.length;
    var out = ease((t - D) / 0.45), inB = ease(t / 0.3);
    c.save(); c.font = '700 ' + fs + 'px ' + SANS;
    var ws = lines.map(function (q) { return Math.min(spacedW(c, q, ls) + 40 * s, W * 0.8); });
    // colchete (retângulo vermelho fechado; as faixas brancas cobrem o meio dele)
    var sw = 18 * s, L = 97 * s + sw / 2, T = top - 50 * s + sw / 2, R = 257 * s - sw / 2, B = top + (n - 1) * pitch + bh + 48 * s - sw / 2;
    c.save(); c.globalAlpha = inB * (1 - out); c.translate(-(1 - inB) * 50 * s - out * 80 * s, 0);
    c.strokeStyle = RED(); c.lineWidth = sw; rr(c, L, T, R - L, B - T, 11 * s); c.stroke(); c.restore();
    lines.forEach(function (q, i) {
      var p = ease((t - 0.14 - i * 0.1) / 0.5) * (1 - out), w = ws[i]; if (p <= 0.001) return;
      var y = top + i * pitch;
      c.save(); c.beginPath(); c.rect(bx - 2, y - 2, w * p + 4, bh + 4); c.clip();
      c.fillStyle = '#fff'; c.fillRect(bx, y, w, bh);
      c.fillStyle = '#000'; c.textBaseline = 'alphabetic'; c.font = '700 ' + fs + 'px ' + SANS; spaced(c, q, bx + 21 * s, y + 67 * s, ls);
      c.restore();
    });
    c.restore();
  }

  function ctaAtual(t) {
    var L = C.ctas || []; if (!L.length) return null;
    var first = C.primeiroCtaSeg == null ? 12 : C.primeiroCtaSeg, every = Math.max(4, C.intervaloSeg || 22), dur = C.duracaoCtaSeg || 5;
    if (t < first) return null;
    var k = Math.floor((t - first) / every), lt = (t - first) - k * every;
    return lt > dur ? null : { cta: L[k % L.length], t: lt, dur: dur };
  }
  function drawCta(c, W, H, t) {
    var a = ctaAtual(t); if (!a) return;
    var fs = Math.round(H * 0.036), m = Math.round(H * 0.05);
    c.save(); c.font = '800 ' + fs + 'px ' + SANS;
    var tw0 = c.measureText(a.cta.texto || '').width + fs * 4; if (tw0 > W * 0.9) { fs = Math.floor(fs * W * 0.9 / tw0); c.font = '800 ' + fs + 'px ' + SANS; }
    var h = Math.round(fs * 1.9), padX = Math.round(fs * 0.8);
    var ic = a.cta.icone || '', tw = c.measureText(a.cta.texto || '').width, iw = ic ? fs * 1.5 : 0, w = Math.round(padX * 2 + iw + tw);
    var pos = C.posicaoCta || 'baixo-direita', right = pos.indexOf('direita') >= 0, bottom = pos.indexOf('baixo') >= 0;
    var pin = easeBack(a.t / 0.45), pout = ease((a.t - (a.dur - 0.4)) / 0.4), prog = Math.max(0, pin) * (1 - pout);
    var off = (1 - Math.min(prog, 1)) * (w + m + 40) * (right ? 1 : -1);
    var x = (right ? W - m - w : m) + off, y = bottom ? H - m - h : m;
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 5;
    rr(c, x, y, w, h, h / 2); c.fillStyle = 'rgba(42,26,14,.96)'; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = 3; c.strokeStyle = RED(); c.stroke();
    var pulse = 1 + 0.07 * Math.sin(a.t * 7);
    if (ic) {
      var cx = x + padX * 0.6 + fs * 0.75, cy = y + h / 2;
      c.beginPath(); c.arc(cx, cy, fs * 0.78 * pulse, 0, 7); c.fillStyle = RED(); c.fill();
      c.font = Math.round(fs * 0.95) + 'px ' + SANS + EMOJI; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(ic, cx, cy + 2);
    }
    c.font = '800 ' + fs + 'px ' + SANS; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#f7ecd0';
    c.fillText(a.cta.texto || '', x + padX * 0.6 + iw + padX * 0.4, y + h / 2 + 2);
    c.restore();
  }

  // marca do canal: ícone do app + nome. Partitura (fundo bege) = texto escuro · teclado e tela final (fundo escuro) = texto claro
  function drawMarca(c, W, H) {
    var M = C.marca; if (!M || M.ativo === false) return;
    var onde = M.mostrarNa || ['partitura', 'teclado', 'final'], tela = st.outro ? 'final' : (st.view === 'piano' ? 'teclado' : 'partitura');
    if (onde.indexOf(tela) < 0) return;
    var ih = Math.round(H * (M.altura || 0.085) * (M.tamanho || 1)), x = Math.round(W * (M.x == null ? 0.525 : M.x)), y = Math.round(H * (M.y == null ? 0.028 : M.y));
    var dark = tela !== 'partitura', fs = Math.round(ih * 0.4), gap = Math.round(ih * 0.18);
    c.save(); c.globalAlpha = M.opacidade == null ? 1 : M.opacidade;
    if (st.icon && st.icon.complete && st.icon.naturalWidth) {
      c.save(); rr(c, x, y, ih, ih, ih * 0.22); c.clip(); c.drawImage(st.icon, x, y, ih, ih); c.restore();
      c.lineWidth = Math.max(1.5, H / 540); c.strokeStyle = 'rgba(199,154,74,.9)'; rr(c, x, y, ih, ih, ih * 0.22); c.stroke();
    }
    c.textBaseline = 'alphabetic'; c.fillStyle = dark ? '#f6ecd2' : '#2a1b10';
    c.font = '700 ' + fs + 'px ' + SANS; c.fillText(M.nome1 || 'DigitaHinos', x + ih + gap, y + ih * 0.46);
    c.fillStyle = dark ? '#f0c060' : '#8a5a1c'; c.font = '700 ' + Math.round(fs * 0.9) + 'px ' + SANS; c.fillText(M.nome2 || 'Piano', x + ih + gap, y + ih * 0.46 + fs * 1.02);
    c.restore();
  }

  function drawOutro(c, W, H, t) {
    var p = ease(t / 0.6);
    if (st.snap) c.drawImage(st.snap, 0, 0, W, H);
    c.fillStyle = 'rgba(28,17,8,' + (0.88 * p) + ')'; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = p; c.textAlign = 'center';
    var cx = W / 2, cy = H / 2, fs = Math.round(H * 0.06), cw = Math.round(W * 0.78), ch = Math.round(H * 0.5), sc = 0.92 + 0.08 * ease(t / 0.7);
    c.translate(cx, cy); c.scale(sc, sc); c.translate(-cx, -cy);
    rr(c, cx - cw / 2, cy - ch / 2, cw, ch, 40); c.fillStyle = '#f4e5c4'; c.fill();
    rr(c, cx - cw / 2, cy - ch / 2, Math.round(W * 0.016), ch, 20); c.fillStyle = RED(); c.fill();
    c.fillStyle = '#3a2713'; c.textBaseline = 'middle'; c.font = '800 ' + fs + 'px ' + SANS;
    var tit = C.finalTitulo || '', words = tit.split(' '), l1 = tit, l2 = '';
    if (c.measureText(tit).width > cw * 0.86 && words.length > 1) { var hf = Math.ceil(words.length / 2); l1 = words.slice(0, hf).join(' '); l2 = words.slice(hf).join(' '); }
    c.fillText(l1, cx, cy - H * (l2 ? 0.12 : 0.08)); if (l2) c.fillText(l2, cx, cy - H * 0.045);
    var bw = Math.round(cw * 0.62), bh = Math.round(H * 0.105), by = cy + H * 0.075, bp = 1 + 0.03 * Math.sin(t * 5);
    c.save(); c.translate(cx, by + bh / 2); c.scale(bp, bp); c.translate(-cx, -(by + bh / 2));
    rr(c, cx - bw / 2, by, bw, bh, bh / 2); c.fillStyle = RED(); c.fill();
    c.fillStyle = '#fff'; c.font = '800 ' + Math.round(H * 0.046) + 'px ' + SANS + EMOJI; c.fillText('👆 ' + (C.finalTexto || ''), cx, by + bh / 2 + 2); c.restore();
    c.restore();
  }

  /* ---------- quadro ---------- */
  function frame(now) {
    var c = st.ctx, W = st.cv.width, H = st.cv.height, t = (now - st.t0) / 1000;
    c.fillStyle = C.corFundo || '#FF6EBD'; c.fillRect(0, 0, W, H);
    if (st.outro) { drawOutro(c, W, H, (now - st.outro) / 1000); drawMarca(c, W, H); return; }
    var fade = ease((now - st.passT0) / 600);
    c.save(); c.globalAlpha = Math.max(0.001, fade);
    if (st.view === 'piano') drawPiano(c, W, H); else drawSheet(c, W, H);
    c.restore();
    if (st.edit && !st.skipFx) { drawTitle(c, W, H, t); drawCta(c, W, H, t); }
    if (!st.skipFx) drawMarca(c, W, H);
    st.lastFrame = now;
  }
  function tick() {
    if (!st || st.done) return;
    st.raf = requestAnimationFrame(tick);
    var now = performance.now(); if (now - st.last < st.gap) return; st.last = now;
    try { frame(now); } catch (e) { console.warn('quadro:', e); }
    if (st.onTick) st.onTick((now - st.t0) / 1000);
  }

  var fontOk = null;
  function fontP() {
    if (fontOk) return fontOk;
    try { var f = new FontFace('MontserratCCB', 'url(montserrat-700.woff2)', { weight: '700' }); fontOk = f.load().then(function () { document.fonts.add(f); }, function () { }); }
    catch (e) { fontOk = Promise.resolve(); }
    return fontOk;
  }

  /* ---------- áudio da venda (sua voz) ---------- */
  function loadAudio(ctx) {
    var f = C.audioFinal; if (!f) return Promise.resolve(null);
    return fetch(f).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (ok, no) { var p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }); })
      .catch(function () { return null; });
  }

  /* ---------- interface durante a gravação ---------- */
  function buildUi(cv, onCancel) {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(14,9,4,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;color:#f7ecd0;font-family:' + SANS;
    var msg = document.createElement('div'); msg.style.cssText = 'font-weight:800;font-size:18px;text-align:center'; msg.textContent = 'Gravando o vídeo…';
    var sub = document.createElement('div'); sub.style.cssText = 'opacity:.75;font-size:13px;text-align:center;max-width:420px'; sub.textContent = 'Mantenha esta tela aberta até terminar. O arquivo baixa sozinho no final.';
    cv.style.cssText = 'width:min(92vw,calc((100dvh - 190px) * 16 / 9));height:auto;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5);background:#000';
    var b = document.createElement('button'); b.textContent = 'Cancelar'; b.style.cssText = 'background:#3a2616;color:#f7ecd0;border:0;border-radius:999px;padding:12px 26px;font-weight:800;font-size:15px';
    b.onclick = onCancel;
    o.appendChild(msg); o.appendChild(cv); o.appendChild(sub); o.appendChild(b); document.body.appendChild(o);
    return { el: o, msg: msg, sub: sub };
  }
  function fmt(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  function pickMime() {
    var L = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (var i = 0; i < L.length; i++) { try { if (MediaRecorder.isTypeSupported(L[i])) return L[i]; } catch (e) { } }
    return '';
  }

  /* ---------- execução ---------- */
  // cur: hino aberto; S: configurações; hooks: { restart(), play() } do app.js
  function run(cur, S, hooks) {
    if (st) return Promise.reject(new Error('já gravando'));
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return Promise.reject(new Error('Este navegador não grava vídeo (use o Chrome ou o Safari atualizado).'));
    var synth = cur.player.synth; synth.init(); var actx = synth.ctx; if (actx.state === 'suspended') actx.resume();
    var H = C.altura === 720 ? 720 : 1080, W = H * 16 / 9, fps = C.fps || 30;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var views = S.vmode === 'sheet' ? ['sheet'] : S.vmode === 'piano' ? ['piano'] : ['sheet', 'piano'];
    st = { cur: cur, S: S, cv: cv, ctx: cv.getContext('2d'), view: views[0], passT0: performance.now(), t0: performance.now(), last: 0, gap: 1000 / fps - 3, edit: S.vedit !== false, done: false, outro: 0 };
    if (C.marca && C.marca.ativo !== false) { st.icon = new Image(); st.icon.src = C.marca.icone || 'icon-192.png'; }
    var dest = actx.createMediaStreamDestination(); synth.master.connect(dest);
    var stream = cv.captureStream(fps); dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
    var mime = pickMime(), chunks = [], rec;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: H >= 1080 ? 9e6 : 5e6, audioBitsPerSecond: 160000 } : undefined); }
    catch (e) { synth.master.disconnect(dest); st = null; return Promise.reject(e); }
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    var wake = null; try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { wake = w; }, function () { }); } catch (e) { }
    var cancelled = false, S0 = st, player = cur.player, oldEnd = player.onEnd, outroBuf = null, passIdx = 0;
    var ui = buildUi(cv, function () { cancelled = true; if (S0.passEnd) { var f = S0.passEnd; S0.passEnd = null; f(); } if (S0.waitTimer) { clearTimeout(S0.waitTimer); S0.waitTimer(); } });
    player.onEnd = function () { if (oldEnd) try { oldEnd(); } catch (e) { } if (S0.passEnd) { var f = S0.passEnd; S0.passEnd = null; f(); } };
    S0.onTick = function (t) { ui.msg.textContent = (S0.outro ? 'Finalizando…' : 'Gravando · parte ' + (passIdx + 1) + ' de ' + views.length) + ' · ' + fmt(t); };

    function pass(view) {
      return new Promise(function (res) {
        S0.view = view; S0.passT0 = performance.now(); S0.passEnd = res;
        hooks.restart(); hooks.play();
      });
    }
    var done = new Promise(function (resolve) { rec.onstop = resolve; });
    var audioP = fontP().then(function () { return S0.edit ? loadAudio(actx) : null; });

    return audioP.then(function (b) { outroBuf = b; }).then(function () {
      S0.t0 = S0.passT0 = performance.now(); frame(S0.t0);
      rec.start(1000); S0.raf = requestAnimationFrame(tick);
      var seq = Promise.resolve();
      views.forEach(function (v, i) { seq = seq.then(function () { if (cancelled) return; passIdx = i; return pass(v); }); });
      return seq;
    }).then(function () {
      if (cancelled) return;
      // tela final de venda + áudio
      try { S0.skipFx = true; frame(performance.now()); S0.skipFx = false; S0.snap = document.createElement('canvas'); S0.snap.width = W; S0.snap.height = H; S0.snap.getContext('2d').drawImage(cv, 0, 0); } catch (e) { S0.skipFx = false; }
      var wait = S0.edit ? (C.finalSemAudioSeg || 6) * 1000 : 800;
      if (S0.edit) {
        S0.outro = performance.now();
        if (outroBuf) {
          try { var src = actx.createBufferSource(); src.buffer = outroBuf; var g = actx.createGain(); g.gain.value = 0.92; src.connect(g); g.connect(dest); g.connect(actx.destination); src.start(actx.currentTime + 0.5); wait = (outroBuf.duration + 1.6) * 1000; } catch (e) { console.warn('áudio final:', e); }
        }
      }
      return new Promise(function (r) { S0.waitTimer = r; setTimeout(r, wait); });
    }).then(function () {
      S0.done = true; cancelAnimationFrame(S0.raf);
      try { if (rec.state !== 'inactive') rec.stop(); } catch (e) { }
      return done;
    }).then(function () {
      var ext = /mp4/.test(rec.mimeType || mime) ? 'mp4' : 'webm', blob = new Blob(chunks, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] });
      var name = 'Hino_' + pad3(cur.h.n) + '_Piano_CCB.' + ext;
      if (!cancelled && blob.size) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
      }
      return { cancelled: cancelled, name: name, size: blob.size };
    }).then(function (r) { cleanup(r); return r; }, function (e) { cleanup(); throw e; });

    function cleanup() {
      S0.done = true; cancelAnimationFrame(S0.raf);
      try { synth.master.disconnect(dest); } catch (e) { }
      try { if (rec.state !== 'inactive') rec.stop(); } catch (e) { }
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } });
      player.onEnd = oldEnd; try { player.stop(); } catch (e) { }
      if (wake) try { wake.release(); } catch (e) { }
      ui.el.remove(); st = null;
    }
  }

  root.VideoExport = { run: run, busy: function () { return !!st; } };
})(window);
