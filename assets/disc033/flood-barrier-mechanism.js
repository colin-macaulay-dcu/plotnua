/* DISC-033 · Mechanism: one coded SVG driven through three stages by a native range.
   Continuous while dragging; settles to the nearest stage on release (not under reduced motion).
   Stage text is announced once per stage change. No autoplay. */
(function(){
  var fig = document.getElementById('fbMech');
  if (!fig) return;
  fig.classList.add('is-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var range = document.getElementById('fbMechRange');
  var cap = document.getElementById('fbMechCap');
  var live = document.getElementById('fbMechLive');
  var btns = fig.querySelectorAll('.ns-jump button');
  var flap = document.getElementById('fbFlap');
  var wS = document.getElementById('fbWaterStreet');
  var wB = document.getElementById('fbWaterBasin');
  var flow = document.getElementById('fbFlow');
  var lblWater = document.getElementById('fbLblWater');
  var lblSeal = document.getElementById('fbLblSeal');
  var lblFlap = document.getElementById('fbLblFlap');
  var STAGES = [
    { at: 0,   max: 24,  text: 'Dry. On a normal day the barrier lies flat in its basin. You can drive over it.' },
    { at: 50,  max: 74,  text: 'Water arrives. Floodwater reaches the inlet and fills the basin. The buoyant barrier starts to float up.' },
    { at: 100, max: 100, text: 'Barrier rises. The barrier stands upright against its stop, held on its seals, holding back water up to its own height.' }
  ];
  function stageOf(v){ return v <= 24 ? 0 : (v <= 74 ? 1 : 2); }
  function clamp(x){ return Math.max(0, Math.min(1, x)); }
  var PX = 590, PY = 260, L = 240, BASIN_TOP = 262, BASIN_FLOOR = 380;
  function draw(v){
    var t = v / 100;
    if (reduce) t = [0, 0.5, 1][stageOf(v)];
    var b = clamp((t - 0.12) / 0.2);                       // basin fill
    var a = 90 * Math.pow(clamp((t - 0.2) / 0.6), 0.7);     // flap angle, degrees
    var s = 150 * clamp((t - 0.3) / 0.7);                   // street water above ground, px
    var film = (t > 0.08) ? 3 : 0;                          // thin film reaching the inlet
    flap.setAttribute('transform', 'rotate(' + a.toFixed(2) + ' ' + PX + ' ' + PY + ')');
    var bh = b * (BASIN_FLOOR - BASIN_TOP);
    wB.setAttribute('y', (BASIN_FLOOR - bh).toFixed(1));
    wB.setAttribute('height', bh.toFixed(1));
    var level = Math.max(s, film), yw = PY - level;
    if (level <= 0){ wS.setAttribute('points', '0,262 0,262 0,262'); }
    else {
      var rad = a * Math.PI / 180, sinA = Math.sin(rad), cosA = Math.cos(rad);
      var xi;
      if (s <= 0 || sinA < 0.01) xi = 350;                   // film stops at the basin edge
      else xi = PX - Math.min(1, level / (L * sinA)) * L * cosA;
      var xe = (s > 0) ? PX : 350;                           /* water edge follows the ground: road dip, kerb, footpath */
      wS.setAttribute('points', [0 + ',' + yw, xi.toFixed(1) + ',' + yw, xe + ',' + PY, '122,' + PY, '122,276', '0,276'].join(' '));
    }
    flow.setAttribute('opacity', '0');
    lblWater.setAttribute('opacity', s > 8 ? '1' : '0');
    lblSeal.setAttribute('opacity', a > 80 ? '1' : '0');
    /* the panel's label travels with it: above the flat panel, beside the risen one */
    if (a < 40){ lblFlap.setAttribute('x', 362); lblFlap.setAttribute('y', 236); }
    else { lblFlap.setAttribute('x', 614); lblFlap.setAttribute('y', 92); }
  }
  var current = -1;
  function set(v, announce){
    v = Math.max(0, Math.min(100, v));
    range.value = v;
    var st = stageOf(v);
    range.setAttribute('aria-valuetext', STAGES[st].text);
    cap.textContent = STAGES[st].text;
    btns.forEach(function(btn, i){ btn.setAttribute('aria-pressed', String(i === st)); });
    if (st !== current){ if (announce && current !== -1) live.textContent = STAGES[st].text; current = st; }
    draw(v);
  }
  /* Settle to the nearest stage only when a pointer drag ends; keyboard steps are left exactly where the reader puts them. */
  function settle(){ if (reduce) return; set(STAGES[stageOf(parseFloat(range.value))].at, false); }
  range.addEventListener('input', function(){ set(parseFloat(range.value), true); });
  ['pointerup','touchend'].forEach(function(t){ range.addEventListener(t, function(){ setTimeout(settle, 0); }); });
  btns.forEach(function(btn){ btn.addEventListener('click', function(){ set(Number(btn.dataset.to), true); }); });
  set(0, false);
})();
