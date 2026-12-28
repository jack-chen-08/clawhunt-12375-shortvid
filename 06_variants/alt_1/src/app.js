/* 12375 变体 alt_1 UI 接线：document 事件委托 + rAF 轮询渲染（reference 用的是逐控件监听 + subscribe） */
(function () {
  'use strict';
  var F = window.FILM, Film = window.Film;
  var $ = function (id) { return document.querySelector('[data-testid="' + id + '"]'); };

  function pad(n, w) { n = String(Math.floor(n)); while (n.length < w) n = '0' + n; return n; }
  function tc(ms) {
    var s = ms / 1000;
    return pad(s / 60, 2) + ':' + pad(s % 60, 2) + '.' + pad(Math.floor(ms % 1000 / 10), 2);
  }

  var starts = [], acc = 0;
  F.shots.forEach(function (s) { starts.push(acc); acc += s.dur; });

  var list = $('shot-list');
  F.shots.forEach(function (s, i) {
    var li = document.createElement('li');
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-testid', 'shot-chip-' + s.idx);
    b.innerHTML = '<span>0' + s.idx + ' ' + s.name + '</span><span class="dur">' +
      (starts[i] / 1000).toFixed(1) + 's · ' + s.dur + 'ms</span>';
    li.appendChild(b);
    list.appendChild(li);
  });

  Film.init(document.getElementById('film'));
  $('export-plan').textContent = JSON.stringify(Film.exportPlan());

  function paint(st) {
    $('timecode').textContent = tc(st.ms) + ' / ' + tc(st.totalMs);
    $('shot-label').textContent = '0' + st.shot + ' / ' + st.shotName;
    $('frame-readout').textContent = 'f ' + st.frame + ' / ' + st.frames;
    var pb = $('btn-play');
    pb.textContent = st.playing ? '暂停' : '播放';
    pb.setAttribute('aria-pressed', st.playing ? 'true' : 'false');
    $('scrub').value = String(st.frame);
    $('btn-speed-1').setAttribute('aria-pressed', st.speed === 1 ? 'true' : 'false');
    $('btn-speed-2').setAttribute('aria-pressed', st.speed === 2 ? 'true' : 'false');
    F.shots.forEach(function (s) {
      var c = $('shot-chip-' + s.idx);
      if (s.idx === st.shot) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    $('probe-json').textContent = JSON.stringify(Film.probe(st.ms));
    if (!st.playing) $('hash-readout').textContent = 'sha ' + Film.hash();
  }

  Film.subscribe(function (st) { paint(st); });  /* 状态变化同步刷新，不等到下一帧 */
  paint(Film.getState());
  function tick() { if (Film.getState().playing) paint(Film.getState()); window.requestAnimationFrame(tick); }
  window.requestAnimationFrame(tick);

  function act(id) {
    var st = Film.getState(), fr = st.frame;
    if (id === 'btn-play') { st.playing ? Film.pause() : Film.play(); }
    else if (id === 'btn-prev') { Film.pause(); Film.seek(Math.max(0, fr - 1) * 1000 / F.fps); }
    else if (id === 'btn-next') { Film.pause(); Film.seek((fr + 1) * 1000 / F.fps); }
    else if (id === 'btn-reset') { Film.pause(); Film.seek(0); }
    else if (id === 'btn-speed-1') Film.setSpeed(1);
    else if (id === 'btn-speed-2') Film.setSpeed(2);
    else if (id === 'btn-export') {
      var url = Film.exportSample(fr);
      var a = document.createElement('a');
      a.href = url; a.download = 'halfslope-frame-' + pad(fr, 3) + '.png';
      a.setAttribute('data-testid', 'export-link');
      document.body.appendChild(a); a.click(); a.remove();
    } else if (id.indexOf('shot-chip-') === 0) {
      var idx = parseInt(id.slice(10), 10);
      Film.seek(starts[idx - 1] || 0);
    }
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-testid]') : null;
    if (!t) return;
    var id = t.getAttribute('data-testid');
    if (id === 'scrub' || id === 'chk-reduced') return;
    act(id);
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-testid') === 'scrub') {
      var v = parseFloat(t.value);
      Film.pause(); Film.seek(v * 1000 / F.fps);
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-testid') === 'chk-reduced') Film.setReduced(t.checked);
  });

  document.addEventListener('keydown', function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); act('btn-play'); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); act('btn-next'); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); act('btn-prev'); }
  });
})();
