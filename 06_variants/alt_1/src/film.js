/* 12375 变体 alt_1 —— 同一契约、另一套内部实现（二分定位 / 逐镜头构造器表 / 多项式缓动）
 * 契约（对外名字与语义）与 03_reference 一致：compute/draw/seek/probe/getState/hash/exportPlan/exportSample/qrMatrix。
 */
(function () {
  'use strict';
  var F = window.FILM, W = F.canvas.w, H = F.canvas.h;
  var N = Math.round(F.total_ms * F.fps / 1000);
  var SH = F.shots;

  /* 前缀终值表：[2400,5400,8400,11000,13500,15000]，二分定位 */
  var ENDS = (function () { var a = [], t = 0; SH.forEach(function (s) { t += s.dur; a.push(t); }); return a; })();

  function locate(ms) {
    var lo = 0, hi = ENDS.length - 1;
    ms = ms < 0 ? 0 : ms > F.total_ms ? F.total_ms : ms;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (ms < ENDS[mid]) hi = mid; else lo = mid + 1; }
    var start = lo === 0 ? 0 : ENDS[lo - 1];
    if (ms >= F.total_ms) return { i: SH.length - 1, localT: 1, localMs: SH[SH.length - 1].dur };
    return { i: lo, localT: (ms - start) / SH[lo].dur, localMs: ms - start };
  }

  /* 多项式写法：1-(1-t)^3 = t(3-3t+t^2)；outBack 同定义 */
  function easeOutCubic(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * (3 - 3 * t + t * t); }
  function easeOutBack(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var p = t - 1, c1 = 1.70158;
    return 1 + (c1 + 1) * p * p * p + c1 * p * p;
  }
  function q2(v) { return Number(v.toFixed(2)); }
  function q3(v) { return Number(v.toFixed(3)); }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function frameAt(ms) {
    var f = Math.floor(ms * F.fps / 1000);
    return f < 0 ? 0 : f > N - 1 ? N - 1 : f;
  }

  /* 二维码块阵：与 03_reference 同算法（三定位角 33 模块 + 种子填充数据区），只是写法不同 */
  function finderOf(i, j, grid) {
    var spots = [[0, 0], [grid - 7, 0], [0, grid - 7]];
    for (var s = 0; s < spots.length; s++) {
      var di = i - spots[s][0], dj = j - spots[s][1];
      if (di >= 0 && di < 7 && dj >= 0 && dj < 7) {
        var edge = di === 0 || di === 6 || dj === 0 || dj === 6;
        var core = di > 1 && di < 5 && dj > 1 && dj < 5;
        return edge || core;
      }
    }
    return null;
  }

  var QR_MEMO = {};
  function qrMatrix(q) {
    var key = q.grid + '|' + q.seed + '|' + q.fill_pct;
    if (QR_MEMO[key]) return QR_MEMO[key];
    var cells = [], filled = 0, st = q.seed, i, j;
    for (j = 0; j < q.grid; j++) {
      for (i = 0; i < q.grid; i++) {
        var f = finderOf(i, j, q.grid);
        var on;
        if (f !== null) on = f;
        else { st = (st * 48271) % 2147483647; on = (st % 100) < q.fill_pct; }
        if (on) { cells.push([i, j]); filled++; }
      }
    }
    QR_MEMO[key] = { cells: cells, filled: filled };
    return QR_MEMO[key];
  }

  /* 逐镜头探针构造器表（替代 if/else 链） */
  var BUILD = {
    s1: function (p, shot, lt, lm) {
      var ch = shot.title.split(''), done = 0;
      p.charScale = ch.map(function (_c, i) {
        if (i * shot.stagger + shot.char_dur <= lm) done++;
        return q3(easeOutBack(clamp01((lm - i * shot.stagger) / shot.char_dur)));
      });
      p.charsIn = done;
    },
    s2: function (p, shot, lt) {
      p.cardX = shot.cards.map(function (c) {
        return q2(c.from_x + (c.to_x - c.from_x) * easeOutCubic(clamp01((lt - c.delay) / c.span)));
      });
      p.sub = Math.min(shot.subs.length - 1, Math.floor(lt * shot.subs.length));
    },
    s3: function (p, shot, lt, lm, reduced) {
      var e = easeOutCubic(lt);
      p.statValues = shot.stats.map(function (s) { return (s.target * e).toFixed(s.dec); });
      p.barPct = (100 * e).toFixed(1);
      p.deco = reduced ? 0 : 24;
    },
    s4: function (p, shot, lt) {
      var e = easeOutCubic(lt);
      p.barH = shot.bars.map(function (b) { return Math.round(b.h * e); });
    },
    s5: function (p, shot, lt, lm, reduced) {
      var amp = reduced ? 0 : shot.pulse.amp;
      p.ctaScale = (1 + amp * Math.sin(2 * Math.PI * shot.pulse.cycles * lt)).toFixed(3);
      p.sub = Math.min(shot.subs.length - 1, Math.floor(lt * shot.subs.length));
      p.deco = reduced ? 0 : 24;
    },
    s6: function (p, shot) { p.qrCells = qrMatrix(shot.qr).filled; }
  };

  var st = { ms: 0, playing: false, speed: 1, reduced: false, exportBusy: false };
  var cv = null, g2d = null, subs = [], rafId = null, prevTs = 0;

  function compute(ms) {
    var L = locate(ms), shot = SH[L.i];
    var p = {
      ms: q2(ms), shot: shot.idx, key: shot.key, name: shot.name,
      localT: q3(L.localT), localMs: q2(L.localMs), frame: frameAt(ms),
      deco: 0, sub: null, charsIn: null, cardX: null, statValues: null,
      barH: null, ctaScale: null, qrCells: null, barPct: null
    };
    if (BUILD[shot.key]) BUILD[shot.key](p, shot, L.localT, L.localMs, st.reduced);
    return p;
  }

  function getState() {
    var p = compute(st.ms);
    return {
      ms: q2(st.ms), progress: q3(st.ms / F.total_ms), playing: st.playing, speed: st.speed,
      reduced: st.reduced, motion: st.reduced ? 'reduced' : 'full', exportBusy: st.exportBusy,
      shot: p.shot, shotKey: p.key, shotName: p.name, localT: p.localT, frame: p.frame,
      frames: N, fps: F.fps, totalMs: F.total_ms
    };
  }

  function notify() { var s = getState(); for (var i = 0; i < subs.length; i++) subs[i](s); }

  function draw(ms) {
    var p = compute(ms), shot = SH[p.shot - 1];
    if (!g2d) g2d = cv.getContext('2d');
    g2d.save();
    g2d.setTransform(1, 0, 0, 1, 0, 0);
    g2d.clearRect(0, 0, W, H);
    g2d.fillStyle = shot.bg;
    g2d.fillRect(0, 0, W, H);
    if (window.SCENES && window.SCENES[p.key]) window.SCENES[p.key](g2d, p, shot, F.palette, F);
    g2d.restore();
    return p;
  }

  function seek(ms) {
    ms = Number(ms);
    if (isNaN(ms)) ms = 0;
    st.ms = ms < 0 ? 0 : ms > F.total_ms ? F.total_ms : ms;
    draw(st.ms);
    notify();
    return getState();
  }

  function loop(ts) {
    if (!st.playing) return;
    if (!prevTs) prevTs = ts;
    var d = Math.max(0, ts - prevTs);
    prevTs = ts;
    st.ms += d * st.speed;
    if (st.ms >= F.total_ms) { st.ms = F.total_ms; st.playing = false; draw(st.ms); notify(); return; }
    draw(st.ms);
    notify();
    rafId = window.requestAnimationFrame(loop);
  }

  function play() {
    if (st.playing) return getState();
    if (st.ms >= F.total_ms) st.ms = 0;
    st.playing = true; prevTs = 0;
    rafId = window.requestAnimationFrame(loop);
    notify();
    return getState();
  }

  function pause() {
    st.playing = false;
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    rafId = null;
    notify();
    return getState();
  }

  function setSpeed(x) { st.speed = x === 2 ? 2 : 1; notify(); return getState(); }
  function setReduced(b) { st.reduced = !!b; draw(st.ms); notify(); return getState(); }

  /* FNV-1a 变体：对 dataURL 取 64 位折叠哈希（与 reference 的哈希值不同，但同样稳定） */
  function hash() {
    if (!cv) return null;
    var d = cv.toDataURL('image/png'), a = 0xcbf29ce4, b = 0x84222325, i;
    for (i = 0; i < d.length; i++) {
      a ^= d.charCodeAt(i); a = Math.imul(a, 16777619) >>> 0;
      b = (b + a) >>> 0;
    }
    return (a >>> 0).toString(16) + (b >>> 0).toString(16) + ':' + d.length;
  }

  function exportPlan() {
    return {
      frames: N, fps: F.fps, totalMs: F.total_ms,
      firstMs: 0, lastMs: q2((N - 1) * 1000 / F.fps),
      stepMs: q2(1000 / F.fps), pixelRatio: 1, size: [W, H]
    };
  }

  function exportSample(k) {
    var plan = exportPlan();
    k = Math.max(0, Math.min(plan.frames - 1, k));
    var keep = st.ms, wasBusy = st.exportBusy;
    st.exportBusy = true;
    draw(k * plan.stepMs);
    var url = cv.toDataURL('image/png');
    draw(keep);
    st.exportBusy = wasBusy;
    notify();
    return url;
  }

  window.Film = {
    EASE: { outCubic: easeOutCubic, outBack: easeOutBack },
    init: function (el, onCh) {
      cv = el; cv.width = W; cv.height = H;
      if (onCh) subs.push(onCh);
      draw(st.ms);
      return getState();
    },
    compute: compute, draw: draw, seek: seek, play: play, pause: pause,
    setSpeed: setSpeed, setReduced: setReduced, getState: getState,
    probe: function (ms) { return compute(ms === undefined || ms === null ? st.ms : Number(ms)); },
    subscribe: function (fn) { subs.push(fn); return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
    qrMatrix: qrMatrix, isFinder: finderOf, frameAt: frameAt, hash: hash,
    exportPlan: exportPlan, exportSample: exportSample,
    frames: N, fps: F.fps, totalMs: F.total_ms, size: [W, H]
  };
})();
