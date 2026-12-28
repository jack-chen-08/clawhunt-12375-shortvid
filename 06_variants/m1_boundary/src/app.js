/* 12375 UI 接线：读 Film 状态 → 更新读数；只在 seek/暂停时算画布哈希，避免播放期抖动 */
(function () {
  'use strict';
  var F = window.FILM, Film = window.Film;
  function q(sel) { return document.querySelector('[data-testid="' + sel + '"]'); }
  var $tc = q('timecode'), $shot = q('shot-label'), $frame = q('frame-readout'),
      $hash = q('hash-readout'), $play = q('btn-play'), $prev = q('btn-prev'), $next = q('btn-next'),
      $s1 = q('btn-speed-1'), $s2 = q('btn-speed-2'), $scrub = q('scrub'), $red = q('chk-reduced'),
      $exp = q('btn-export'), $reset = q('btn-reset'), $list = q('shot-list'),
      $plan = q('export-plan'), $probe = q('probe-json');

  function pad(n, w) { n = String(Math.floor(n)); while (n.length < w) n = '0' + n; return n; }
  function tc(ms) {
    var s = ms / 1000;
    return pad(s / 60, 2) + ':' + pad(s % 60, 2) + '.' + pad(Math.floor(ms % 1000 / 10), 2);
  }

  var starts = [], acc = 0;
  F.shots.forEach(function (s) { starts.push(acc); acc += s.dur; });

  F.shots.forEach(function (s, i) {
    var li = document.createElement('li');
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-testid', 'shot-chip-' + s.idx);
    b.innerHTML = '<span>0' + s.idx + ' ' + s.name + '</span><span class="dur">' +
      (starts[i] / 1000).toFixed(1) + 's · ' + s.dur + 'ms</span>';
    b.addEventListener('click', function () { Film.seek(starts[i]); });
    li.appendChild(b);
    $list.appendChild(li);
  });
  var chips = F.shots.map(function (s) { return q('shot-chip-' + s.idx); });

  function render(st, withHash) {
    $tc.textContent = tc(st.ms) + ' / ' + tc(st.totalMs);
    $shot.textContent = '0' + st.shot + ' / ' + st.shotName;
    $frame.textContent = 'f ' + st.frame + ' / ' + st.frames;
    $play.textContent = st.playing ? '暂停' : '播放';
    $play.setAttribute('aria-pressed', st.playing ? 'true' : 'false');
    $scrub.value = String(st.frame);
    $s1.setAttribute('aria-pressed', st.speed === 1 ? 'true' : 'false');
    $s2.setAttribute('aria-pressed', st.speed === 2 ? 'true' : 'false');
    chips.forEach(function (c, i) {
      if (i === st.shot - 1) c.setAttribute('aria-current', 'true');
      else c.removeAttribute('aria-current');
    });
    var p = Film.probe(st.ms);
    $probe.textContent = JSON.stringify(p);
    if (withHash) $hash.textContent = 'sha ' + Film.hash();
  }

  Film.init(document.getElementById('film'));
  var plan = Film.exportPlan();
  $plan.textContent = JSON.stringify(plan);
  render(Film.getState(), true);

  $play.addEventListener('click', function () {
    var st = Film.getState();
    if (st.playing) Film.pause(); else Film.play();
  });
  $prev.addEventListener('click', function () {
    Film.pause(); Film.seek((Film.getState().frame - 1) * 1000 / F.fps);
  });
  $next.addEventListener('click', function () {
    Film.pause(); Film.seek((Film.getState().frame + 1) * 1000 / F.fps);
  });
  $s1.addEventListener('click', function () { Film.setSpeed(1); });
  $s2.addEventListener('click', function () { Film.setSpeed(2); });
  $scrub.addEventListener('input', function () {
    var v = parseFloat($scrub.value); Film.pause(); Film.seek(v * 1000 / F.fps);
  });
  $red.addEventListener('change', function () { Film.setReduced($red.checked); });
  $reset.addEventListener('click', function () { Film.pause(); Film.seek(0); });
  $exp.addEventListener('click', function () {
    var url = Film.exportSample(Film.getState().frame);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'halfslope-frame-' + pad(Film.getState().frame, 3) + '.png';
    a.setAttribute('data-testid', 'export-link');
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); $play.click(); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); $next.click(); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); $prev.click(); }
  });

  Film.subscribe(function (st) { render(st, !st.playing); });
})();
