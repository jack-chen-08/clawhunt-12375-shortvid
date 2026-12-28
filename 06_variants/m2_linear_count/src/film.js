/* 12375 竖屏短片引擎：时间轴 / 确定性逐帧渲染 / 探针 / 导出计划
 * 纯函数契约：compute(ms) 只依赖 storyboard 数值，同 ms 必得同结果；draw(ms) 只读 compute(ms)。
 */
(function () {
  'use strict';
  var F = window.FILM;
  var SHOTS = F.shots, TOTAL = F.total_ms, FPS = F.fps;
  var FRAMES = Math.round(TOTAL * FPS / 1000);
  var W = F.canvas.w, H = F.canvas.h;

  var EASE = {
    outCubic: function (t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - Math.pow(1 - t, 3); },
    inOutQuad: function (t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    outBack: function (t) {
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
  };

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  /* 段界归属下一镜头：ms 落在某镜头末尾（= 下镜头起点）时归下一镜头，localT=0 */
  function locate(ms) {
    ms = ms < 0 ? 0 : ms > TOTAL ? TOTAL : ms;
    var acc = 0, i;
    for (i = 0; i < SHOTS.length; i++) {
      if (ms < acc + SHOTS[i].dur) return { i: i, localT: (ms - acc) / SHOTS[i].dur, localMs: ms - acc };
      acc += SHOTS[i].dur;
    }
    var last = SHOTS.length - 1;
    return { i: last, localT: 1, localMs: SHOTS[last].dur };
  }

  function frameAt(ms) {
    var f = Math.floor(ms * FPS / 1000);
    return f < 0 ? 0 : f > FRAMES - 1 ? FRAMES - 1 : f;
  }

  /* 二维码样式块阵：三个 7x7 定位角（每角 33 个实心模块）+ 种子填充数据区 */
  var FINDER_CELLS = 33;
  function isFinder(i, j, grid) {
    var corners = [[0, 0], [grid - 7, 0], [0, grid - 7]];
    for (var c = 0; c < 3; c++) {
      var ci = corners[c][0], cj = corners[c][1];
      if (i >= ci && i < ci + 7 && j >= cj && j < cj + 7) {
        var li = i - ci, lj = j - cj;
        var ring = (li === 0 || li === 6 || lj === 0 || lj === 6);
        var core = (li >= 2 && li <= 4 && lj >= 2 && lj <= 4);
        return ring || core;
      }
    }
    return null;
  }
  function qrMatrix(q) {
    var r = q.seed, cells = [], filled = 0, j, i, f;
    for (j = 0; j < q.grid; j++) {
      for (i = 0; i < q.grid; i++) {
        f = isFinder(i, j, q.grid);
        if (f !== null) {
          if (f) { cells.push([i, j]); filled++; }
          continue;
        }
        r = (r * 48271) % 2147483647;
        if (r % 100 < q.fill_pct) { cells.push([i, j]); filled++; }
      }
    }
    return { cells: cells, filled: filled };
  }

  var QR_CACHE = null;

  /* ---- compute：唯一数值来源 ---- */
  function compute(ms) {
    var loc = locate(ms), shot = SHOTS[loc.i], lt = loc.localT, lm = loc.localMs;
    var reduced = S.reduced;
    var p = {
      ms: r2(ms), shot: shot.idx, key: shot.key, name: shot.name,
      localT: r3(lt), localMs: r2(lm), frame: frameAt(ms),
      deco: 0, sub: null, charsIn: null, cardX: null, statValues: null,
      barH: null, ctaScale: null, qrCells: null, barPct: null
    };
    if (shot.key === 's1') {
      var chars = shot.title.split(''), done = 0;
      chars.forEach(function (c, i) { if (i * shot.stagger + shot.char_dur <= lm) done++; });
      p.charsIn = done;
      p.charScale = chars.map(function (c, i) {
        return r3(EASE.outBack(clamp01((lm - i * shot.stagger) / shot.char_dur)));
      });
    } else if (shot.key === 's2') {
      p.cardX = shot.cards.map(function (c) {
        var k = EASE.outCubic(clamp01((lt - c.delay) / c.span));
        return r2(c.from_x + (c.to_x - c.from_x) * k);
      });
      p.sub = Math.min(shot.subs.length - 1, Math.floor(lt * shot.subs.length));
    } else if (shot.key === 's3') {
      var e = lt; /* MUTANT: 线性，不做缓动 */
      p.statValues = shot.stats.map(function (s) {
        return (s.target * e).toFixed(s.dec);
      });
      p.barPct = (100 * e).toFixed(1);
      p.deco = reduced ? 0 : 24;
    } else if (shot.key === 's4') {
      var e4 = EASE.outCubic(lt);
      p.barH = shot.bars.map(function (b) { return Math.round(b.h * e4); });
    } else if (shot.key === 's5') {
      var amp = reduced ? 0 : shot.pulse.amp;
      p.ctaScale = (1 + amp * Math.sin(2 * Math.PI * shot.pulse.cycles * lt)).toFixed(3);
      p.sub = Math.min(shot.subs.length - 1, Math.floor(lt * shot.subs.length));
      p.deco = reduced ? 0 : 24;
    } else if (shot.key === 's6') {
      if (!QR_CACHE) QR_CACHE = qrMatrix(shot.qr);
      p.qrCells = QR_CACHE.filled;
    }
    return p;
  }

  /* ---- 状态 ---- */
  var S = { ms: 0, playing: false, speed: 1, reduced: false, exportBusy: false };
  var canvas = null, ctx = null, raf = null, lastTs = 0, listeners = [];

  function emit() { listeners.forEach(function (fn) { fn(getState()); }); }

  function getState() {
    var p = compute(S.ms);
    return {
      ms: r2(S.ms), progress: r3(S.ms / TOTAL), playing: S.playing, speed: S.speed,
      reduced: S.reduced, motion: S.reduced ? 'reduced' : 'full', exportBusy: S.exportBusy,
      shot: p.shot, shotKey: p.key, shotName: p.name, localT: p.localT, frame: p.frame,
      frames: FRAMES, fps: FPS, totalMs: TOTAL
    };
  }

  function draw(ms) {
    if (!canvas) return null;
    if (!ctx) ctx = canvas.getContext('2d');
    var p = compute(ms), shot = SHOTS[p.shot - 1];
    if (!window.SCENES || !window.SCENES[p.key]) return p;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = shot.bg;
    ctx.fillRect(0, 0, W, H);
    window.SCENES[p.key](ctx, p, shot, F.palette, F);
    ctx.restore();
    return p;
  }

  function seek(ms) {
    ms = +ms;
    if (isNaN(ms)) ms = 0;
    S.ms = ms < 0 ? 0 : ms > TOTAL ? TOTAL : ms;
    draw(S.ms);
    emit();
    return getState();
  }

  function tick(ts) {
    if (!S.playing) return;
    if (!lastTs) lastTs = ts;
    var dt = ts - lastTs;
    lastTs = ts;
    if (dt < 0) dt = 0;
    var next = S.ms + dt * S.speed;
    if (next >= TOTAL) { S.ms = TOTAL; S.playing = false; draw(S.ms); emit(); return; }
    S.ms = next;
    draw(S.ms);
    emit();
    raf = window.requestAnimationFrame(tick);
  }

  function play() {
    if (S.playing) return getState();
    if (S.ms >= TOTAL) S.ms = 0;
    S.playing = true; lastTs = 0;
    raf = window.requestAnimationFrame(tick);
    emit();
    return getState();
  }

  function pause() {
    S.playing = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = null;
    emit();
    return getState();
  }

  function setSpeed(x) {
    S.speed = x === 2 ? 2 : 1;
    emit();
    return getState();
  }

  function setReduced(b) {
    S.reduced = !!b;
    draw(S.ms);
    emit();
    return getState();
  }

  function hash() {
    if (!canvas) return null;
    var d = canvas.toDataURL('image/png');
    var h = 2166136261, i;
    for (i = 0; i < d.length; i++) { h ^= d.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16) + ':' + d.length;
  }

  /* 导出计划：按 fps 逐帧，帧 k 的时刻 = k*1000/fps（末帧不进 total） */
  function exportPlan() {
    return {
      frames: FRAMES, fps: FPS, totalMs: TOTAL,
      firstMs: 0, lastMs: r2((FRAMES - 1) * 1000 / FPS),
      stepMs: r2(1000 / FPS), pixelRatio: 1, size: [W, H]
    };
  }

  function exportSample(k) {
    var plan = exportPlan();
    k = k < 0 ? 0 : k > plan.frames - 1 ? plan.frames - 1 : k;
    var keep = S.ms;
    S.exportBusy = true;
    draw(k * plan.stepMs);
    var url = canvas.toDataURL('image/png');
    draw(keep);
    S.exportBusy = false;
    emit();
    return url;
  }

  function init(cv, onChange) {
    canvas = cv;
    canvas.width = W; canvas.height = H;
    if (onChange) listeners.push(onChange);
    draw(S.ms);
    return getState();
  }

  window.Film = {
    EASE: EASE, init: init, compute: compute, draw: draw, seek: seek, play: play, pause: pause,
    setSpeed: setSpeed, setReduced: setReduced, getState: getState, probe: function (ms) {
      return compute(ms === undefined || ms === null ? S.ms : +ms);
    },
    subscribe: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    qrMatrix: qrMatrix, isFinder: isFinder, frameAt: frameAt, hash: hash, exportPlan: exportPlan, exportSample: exportSample,
    frames: FRAMES, fps: FPS, totalMs: TOTAL, size: [W, H]
  };
})();
