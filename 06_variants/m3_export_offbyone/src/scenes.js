/* 12375 六个镜头的绘制函数：只读 film.js 传来的 probe（p），不自行算时间。 */
(function () {
  'use strict';
  var SANS = 'system-ui, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';

  function font(ctx, size, weight) { ctx.font = (weight || 'bold') + ' ' + size + 'px ' + SANS; }
  function rr(ctx, x, y, w, h, r) {
    var m = Math.min(w, h) / 2;
    r = Math.min(r, m);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function tag(ctx, txt, x, y, color, size) {
    font(ctx, size || 30, '600');
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(txt, x, y);
  }
  function deco(ctx, p, col) {
    if (!p.deco) return;
    for (var i = 0; i < p.deco; i++) {
      var ax = 60 + ((i * 137) % 600);
      var ay = 120 + ((i * 211) % 1040);
      var r = 6 + (i % 3) * 4;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ax, ay, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var SCENES = {
    s1: function (ctx, p, shot, P, F) {
      var W = F.canvas.w;
      /* 斜切珊瑚色带 */
      ctx.fillStyle = shot.accent;
      ctx.beginPath();
      ctx.moveTo(0, shot.band.y0 + 40);
      ctx.lineTo(W, shot.band.y0 - 40);
      ctx.lineTo(W, shot.band.y0 + shot.band.h - 40);
      ctx.lineTo(0, shot.band.y0 + shot.band.h + 40);
      ctx.closePath();
      ctx.fill();

      tag(ctx, '01 / 开场钩子', 60, 150, P.mute, 32);
      ctx.fillStyle = shot.accent;
      rr(ctx, 60, 168, 130, 10, 5); ctx.fill();

      var chars = shot.title.split('');
      var l1 = chars.slice(0, 6), l2 = chars.slice(6).join('').trim();
      var size = 100;
      font(ctx, size, 'bold');
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var y1 = 420, y2 = 590;
      for (var i = 0; i < l1.length; i++) {
        var s = p.charScale[i];
        if (s <= 0.001) continue;
        var cx = 60 + size * 0.52 + i * size * 0.98;
        ctx.save(); ctx.translate(cx, y1); ctx.scale(s, s);
        ctx.fillText(l1[i], 0, 0); ctx.restore();
      }
      font(ctx, 132, 'bold');
      ctx.fillStyle = P.coral;
      for (var k = 0; k < l2.length; k++) {
        var gi = 6 + k, sc = p.charScale[gi];
        if (sc <= 0.001) continue;
        var cx2 = 150 + k * 112;
        ctx.save(); ctx.translate(cx2, y2); ctx.scale(sc, sc);
        ctx.fillText(l2[k], 0, 0); ctx.restore();
      }

      ctx.textAlign = 'left';
      shot.bars.forEach(function (b, j) {
        var grow = Math.min(1, p.localT / 0.6);
        ctx.fillStyle = 'rgba(46,42,36,0.10)';
        rr(ctx, 60, b.y, Math.max(12, b.w * grow), b.h, 11); ctx.fill();
        ctx.fillStyle = shot.accent;
        rr(ctx, 60 + Math.max(12, b.w * grow) - 26, b.y + 4, 22, b.h - 8, 11); ctx.fill();
      });
      tag(ctx, '半坡滑板 · ' + F.brand.city, 60, 1210, P.mute, 30);
    },

    s2: function (ctx, p, shot, P, F) {
      tag(ctx, '02 / 三个卖点', 60, 150, P.mute, 32);
      font(ctx, 68, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.fillText('一块板，三件事', 60, 250);
      shot.cards.forEach(function (c, j) {
        var x = p.cardX[j];
        ctx.fillStyle = P.white;
        rr(ctx, x, c.y, c.w, c.h, 30); ctx.fill();
        ctx.fillStyle = ['#F2825B', '#F6B93B', '#6FA88C'][j % 3];
        rr(ctx, x, c.y, 22, c.h, 11); ctx.fill();
        font(ctx, 66, 'bold'); ctx.fillStyle = P.ink;
        ctx.fillText(c.label, x + 70, c.y + 88);
        font(ctx, 38, '600'); ctx.fillStyle = P.mute;
        ctx.fillText(c.sub, x + 70, c.y + 150);
        font(ctx, 34, '600'); ctx.fillStyle = '#F6B93B';
        ctx.textAlign = 'right';
        ctx.fillText('0' + (j + 1), x + c.w - 40, c.y + 78);
        ctx.textAlign = 'left';
      });
      /* 卡拉 OK 字幕条 */
      ctx.fillStyle = 'rgba(46,42,36,0.86)';
      rr(ctx, 60, 1090, 600, 110, 26); ctx.fill();
      font(ctx, 44, '600'); ctx.fillStyle = P.white; ctx.textAlign = 'center';
      ctx.fillText(shot.subs[p.sub], 360, 1158);
      ctx.textAlign = 'left';
      font(ctx, 26, '600'); ctx.fillStyle = P.amber;
      ctx.fillText('字幕 ' + (p.sub + 1) + '/' + shot.subs.length, 76, 1078);
    },

    s3: function (ctx, p, shot, P, F) {
      deco(ctx, p, P.amber);
      tag(ctx, '03 / 数据滚动', 60, 150, P.mute, 32);
      shot.stats.forEach(function (st, j) {
        font(ctx, 150, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'left';
        ctx.fillText(p.statValues[j], 60, st.y + 90);
        font(ctx, 42, '600'); ctx.fillStyle = P.mute;
        ctx.fillText(st.label, 66, st.y + 150);
        ctx.fillStyle = shot.accent;
        rr(ctx, 60, st.y + 172, 160, 8, 4); ctx.fill();
      });
      ctx.fillStyle = 'rgba(46,42,36,0.12)';
      rr(ctx, shot.bar.w === 600 ? 60 : 60, shot.bar.y, shot.bar.w, shot.bar.h, 9); ctx.fill();
      ctx.fillStyle = shot.accent;
      rr(ctx, 60, shot.bar.y, Math.max(10, shot.bar.w * parseFloat(p.barPct) / 100), shot.bar.h, 9); ctx.fill();
      tag(ctx, p.barPct + '%', 60 + shot.bar.w - 110, shot.bar.y - 16, P.ink, 30);
    },

    s4: function (ctx, p, shot, P, F) {
      tag(ctx, '04 / 前后对比', 60, 150, P.mute, 32);
      font(ctx, 62, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.fillText('多久学会 ollie', 60, 250);
      font(ctx, 40, '600'); ctx.fillStyle = P.mute;
      ctx.fillText(shot.caption, 62, 320);
      var by = shot.baseline_y;
      var gl, gy;
      for (gl = 0; gl < 4; gl++) {
        gy = by - 420 + gl * 105;
        ctx.fillStyle = 'rgba(46,42,36,0.06)';
        rr(ctx, 60, gy, 600, 2, 1); ctx.fill();
      }
      tag(ctx, '小时', 612, by - 404, P.mute, 30);
      ctx.fillStyle = 'rgba(46,42,36,0.25)';
      ctx.fillRect(60, by, 600, 3);
      shot.bars.forEach(function (b, j) {
        var h = p.barH[j];
        ctx.fillStyle = j === 0 ? '#E0B58C' : shot.accent;
        rr(ctx, b.x, by - h, b.w, h, 14); ctx.fill();
        font(ctx, 54, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(b.hours + 'h', b.x + b.w / 2, by - h - 26);
        font(ctx, 38, '600'); ctx.fillStyle = P.mute;
        ctx.fillText(b.label, b.x + b.w / 2, by + 60);
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = P.white;
      rr(ctx, 60, by + 120, 360, 90, 26); ctx.fill();
      font(ctx, 46, 'bold'); ctx.fillStyle = shot.accent;
      ctx.fillText('12h → 3h，少 9 小时', 84, by + 180);
    },

    s5: function (ctx, p, shot, P, F) {
      deco(ctx, p, P.coral);
      tag(ctx, '05 / 报价卡', 60, 150, P.mute, 32);
      ctx.fillStyle = P.white;
      rr(ctx, 70, 240, 580, 520, 44); ctx.fill();
      ctx.fillStyle = shot.accent;
      rr(ctx, 70, 240, 580, 18, 9); ctx.fill();
      font(ctx, 44, '600'); ctx.fillStyle = P.mute; ctx.textAlign = 'left';
      ctx.fillText('首月体验价', 120, 330);
      var ps = 150;
      font(ctx, ps, 'bold');
      while (ps > 60 && ctx.measureText(shot.price).width > 460) { ps -= 2; font(ctx, ps, 'bold'); }
      ctx.fillStyle = P.ink;
      ctx.fillText(shot.price, 120, 520);
      font(ctx, 38, '600'); ctx.fillStyle = P.mute;
      ctx.fillText('含护具租借 · 2 次私教', 120, 570);
      /* 脉冲按钮 */
      var s = parseFloat(p.ctaScale);
      ctx.save();
      ctx.translate(360, 900); ctx.scale(s, s);
      ctx.fillStyle = shot.accent;
      rr(ctx, -230, -62, 460, 124, 62); ctx.fill();
      font(ctx, 46, 'bold'); ctx.fillStyle = P.white; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(shot.cta, 0, 2);
      ctx.restore();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(46,42,36,0.86)';
      rr(ctx, 60, 1090, 600, 110, 26); ctx.fill();
      font(ctx, 44, '600'); ctx.fillStyle = P.white; ctx.textAlign = 'center';
      ctx.fillText(shot.subs[p.sub], 360, 1158);
      ctx.textAlign = 'left';
      font(ctx, 26, '600'); ctx.fillStyle = P.amber;
      ctx.fillText('字幕 ' + (p.sub + 1) + '/' + shot.subs.length, 76, 1078);
    },

    s6: function (ctx, p, shot, P, F) {
      tag(ctx, '06 / 结尾字标', 60, 150, P.mute, 32);
      font(ctx, 104, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.fillText(F.brand.zh, 60, 300);
      font(ctx, 40, '600'); ctx.fillStyle = P.mute;
      ctx.fillText(F.brand.en, 62, 368);
      var q = shot.qr;
      ctx.fillStyle = P.white;
      rr(ctx, q.x - 44, q.y - 44, q.grid * q.pitch + 88, q.grid * q.pitch + 88, 32); ctx.fill();
      ctx.fillStyle = shot.accent;
      var cells = window.Film.qrMatrix(q).cells;
      cells.forEach(function (c) {
        ctx.fillRect(q.x + c[0] * q.pitch, q.y + c[1] * q.pitch, q.cell, q.cell);
      });
      font(ctx, 44, 'bold'); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(shot.cta, 360, 1210);
      ctx.textAlign = 'left';
    }
  };

  window.SCENES = SCENES;
})();
