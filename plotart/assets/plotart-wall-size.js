/* PlotArt wall-size comparison. Pure centimetre geometry; no requests or storage.
   Centimetres and inches (1 Dec 2026): centimetres are the default and the only stored unit. Inches are a display and
   entry convenience. The centimetre figures are kept as entered; switching units rewrites the boxes FROM those figures
   and never reads a converted value back, so cm -> in -> cm returns exactly what was entered. Only a box the person
   edits while in inches is converted (to 0.1 cm). All rounding is whole-number half up, identical to
   plotart_gallery_pages.py and the Studio (prove-plotart-cm-in.cjs): no toFixed, no Math.round on fractions. */
(function () {
  'use strict';
  var defaults = {mode:'furniture',reference:200,room:260,width:140,height:90,theme:'chalk'};
  var limits = {reference:[30,1000],room:[100,600],width:[5,1000],height:[5,600]};
  var DIMS = ['reference','room','width','height'];
  // A plain decimal ("120.55", "55", ".5") as whole millionths (digits past the sixth dropped); null when it is not one.
  var MICRO = 1e6;
  function millionths(v) {
    var s = String(v).trim();
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) {
      var n = Number(s);                        // "1e3" and the like: use the number's own shortest decimal form
      if (s === '' || !Number.isFinite(n) || n < 0) return null;
      s = String(n);
      if (/e/.test(s)) return n < 1 ? 0 : null;
    }
    var parts = s.split('.'), i = Number(parts[0] || '0');
    if (!(i < 4 * MICRO)) return null;
    return i * MICRO + Number(((parts[1] || '') + '000000').slice(0, 6));
  }
  // a / b rounded half up, whole numbers below 2^53, checked exactly rather than trusting a floating-point quotient.
  function divHalfUp(a, b) { var num = 2 * a + b, den = 2 * b, q = Math.floor(num / den); while (q * den > num) q--; while ((q + 1) * den <= num) q++; return q; }
  // Centimetres to whole tenths of an inch, rounded once, half up (cm / 0.254): the rule of the published pages.
  function inchTenths(cm) { var m = millionths(cm); if (m === null) throw new Error('bad size'); return divHalfUp(m * 1000, 254 * MICRO); }
  function inchText(cm) { var t = inchTenths(cm); return Math.floor(t / 10) + '.' + (t % 10); }
  // Inches typed by a person to centimetres, rounded once, half up, to 0.1 cm (inches x 25.4 tenths).
  function cmFromInches(v) { var m = millionths(v); return m === null ? null : divHalfUp(m * 254, 10 * MICRO) / 10; }
  // A centimetre entry to 0.1 cm, rounded once, half up, on the decimal as written ("120.55" -> 120.6, "4.349" -> 4.3).
  function cmTenths(v) { var m = millionths(v); return m === null ? null : divHalfUp(m, MICRO / 10) / 10; }
  function cmText(v) { return String(v); }
  function limitText(v, unit) { return unit === 'in' ? inchText(v) : cmText(v); }
  // "140 × 90 cm (55.1 × 35.4 in)": the unit in use first, the other in brackets.
  function both(values, unit) {
    var cm = values.map(cmText).join(' × ') + ' cm', inch = values.map(inchText).join(' × ') + ' in';
    return unit === 'in' ? inch + ' (' + cm + ')' : cm + ' (' + inch + ')';
  }
  function one(values, unit) { return unit === 'in' ? values.map(inchText).join(' × ') + ' in' : values.map(cmText).join(' × ') + ' cm'; }
  function span(a, b, unit) {
    var cm = a + '–' + b + ' cm', inch = inchText(a) + '–' + inchText(b) + ' in';
    return unit === 'in' ? inch + ' (' + cm + ')' : cm + ' (' + inch + ')';
  }
  // Box limits in inches: rounded OUTWARDS to 0.1 in, so a box showing any valid centimetre figure is never out of range.
  function inchBound(cm, up) { var a = millionths(cm) * 1000, b = 254 * MICRO, q = Math.floor(a / b); while (q * b > a) q--; while ((q + 1) * b <= a) q++; return (up && q * b < a ? q + 1 : q) / 10; }
  function measure(raw, unit) {
    var s = {mode:raw.mode,theme:raw.theme}, errors = {};
    if (s.mode !== 'furniture' && s.mode !== 'wall') errors.mode = 'Choose a space type.';
    if (['chalk','green','clay'].indexOf(s.theme) < 0) errors.theme = 'Choose a wall colour.';
    DIMS.forEach(function(k) {
      var n = Number(raw[k]), l = limits[k], t = raw[k] === null || raw[k] === undefined ? null : cmTenths(raw[k]);
      if (String(raw[k]).trim() === '' || !Number.isFinite(n) || t === null || n < l[0] || n > l[1]) {
        errors[k] = 'Enter a value from '+limitText(l[0],unit)+' to '+limitText(l[1],unit)+(unit === 'in' ? ' in.' : ' cm.');
      } else s[k] = t;
    });
    if (Object.keys(errors).length) return {valid:false,errors:errors};
    var ww = s.mode === 'furniture' ? Math.max(300,s.reference+100,s.width+40) : s.reference;
    var y = s.mode === 'furniture' ? s.room-95-s.height : (s.room-s.height)/2;
    return {valid:true,state:s,wallWidth:ww,wallHeight:s.room,x:(ww-s.width)/2,y:y,
      fits:s.width<=ww && y>=0 && y+s.height<=s.room,
      low:Math.round(s.reference*2/3),high:Math.round(s.reference*3/4)};
  }
  function encode(s, unit) {
    var params = new URLSearchParams();
    ['mode','reference','room','width','height','theme'].forEach(function(k){params.set(k,String(s[k]));});
    if (unit === 'in') params.set('unit','in');           // links without it (all earlier links) open in centimetres
    return '#'+params.toString();
  }
  function decode(hash) {
    var p = new URLSearchParams(hash.replace(/^#/,'')), raw = Object.assign({},defaults);
    Object.keys(defaults).forEach(function(k){if(p.has(k))raw[k]=p.get(k);});
    var m = measure(raw);return m.valid ? m.state : Object.assign({},defaults);
  }
  function decodeUnit(hash) { return new URLSearchParams(hash.replace(/^#/,'')).get('unit') === 'in' ? 'in' : 'cm'; }
  var api = {measure:measure,encode:encode,decode:decode,decodeUnit:decodeUnit,defaults:defaults,limits:limits,millionths:millionths,
    inchTenths:inchTenths,inchText:inchText,cmFromInches:cmFromInches,cmTenths:cmTenths,inchBound:inchBound,both:both,span:span};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  if(typeof document==='undefined')return;
  var app=document.querySelector('[data-size-app]');if(!app)return;
  var el=function(id){return document.getElementById('size-'+id);};
  var current=decode(location.hash), lastValid=current, unit=decodeUnit(location.hash);
  // The centimetre figures behind the four boxes: what was entered in centimetres, or the conversion of what was typed
  // in inches (null when that entry is not a number). These, never the boxes, are measured.
  var cmVals={};
  var LABELS={room:'Room height',width:'Outer width',height:'Outer height'};
  function boxText(k){var v=cmVals[k];if(v===null)return el(k).value;if(unit!=='in')return cmText(v);return millionths(v)===null?String(v):inchText(v);}
  function setBoxes(){
    DIMS.forEach(function(k){
      var box=el(k),l=limits[k];
      box.value=boxText(k);
      box.setAttribute('min',unit==='in'?inchBound(l[0],false):l[0]);box.setAttribute('max',unit==='in'?inchBound(l[1],true):l[1]);
      box.setAttribute('step','any');
    });
    Object.keys(LABELS).forEach(function(k){document.querySelector('label[for="size-'+k+'"]').textContent=LABELS[k]+' ('+unit+')';});
    document.querySelectorAll('[data-size-unit]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.sizeUnit===unit?'true':'false');});
  }
  function populate(s){el('mode').value=s.mode;DIMS.forEach(function(k){cmVals[k]=s[k];});current.theme=s.theme;setBoxes();}
  function attrs(id,values){Object.keys(values).forEach(function(k){el(id).setAttribute(k,String(values[k]));});}
  function display(){
    var raw={theme:current.theme,mode:el('mode').value};DIMS.forEach(function(k){raw[k]=cmVals[k]===null?'':cmVals[k];});
    var m=measure(raw,unit),error=el('error');
    DIMS.forEach(function(k){el(k).setAttribute('aria-invalid',m.valid || !m.errors[k]?'false':'true');});
    if(!m.valid){error.hidden=false;error.textContent='Check your measurements. '+Object.keys(m.errors).map(function(k){return m.errors[k];}).filter(function(v,i,a){return a.indexOf(v)===i;}).join(' ');el('share').disabled=true;return;}
    error.hidden=true;el('share').disabled=false;current=m.state;lastValid=current;
    var s=m.state, furniture=s.mode==='furniture', ww=m.wallWidth, dims=[s.width,s.height];
    var dim=both(dims,unit), ref=both([s.reference],unit), wide=both([s.width],unit);
    el('reference-label').textContent=(furniture?'Furniture width':'Clear wall width')+' ('+unit+')';
    el('reference-help').textContent=furniture?'Measure the furniture from one outer edge to the other.':'Measure the usable wall width between obstructions.';
    document.querySelector('[data-size-scene]').setAttribute('data-theme',s.theme);
    attrs('scene',{viewBox:'-20 -20 '+(ww+40)+' '+(s.room+40)});
    attrs('wall',{width:ww,height:s.room});attrs('floor',{d:'M0 '+(s.room-10)+'H'+ww});
    el('furniture').style.display=furniture?'':'none';
    attrs('sofa',{x:(ww-s.reference)/2,y:s.room-75,width:s.reference,height:65});
    attrs('sofa-detail',{d:'M'+((ww-s.reference)/2+5)+' '+(s.room-42)+'H'+((ww+s.reference)/2-5)+' M'+(ww/2)+' '+(s.room-70)+'V'+(s.room-42)});
    attrs('furniture-caption',{x:ww/2,y:s.room-25});el('furniture-caption').textContent='Furniture · '+one([s.reference],unit);
    el('frame').style.display=m.fits?'':'none';
    attrs('frame-outer',{x:m.x,y:m.y,width:s.width,height:s.height});
    attrs('frame-paper',{x:m.x+2,y:m.y+2,width:Math.max(1,s.width-4),height:Math.max(1,s.height-4)});
    attrs('frame-caption',{x:ww/2,y:m.y+s.height/2});el('frame-caption').textContent=one(dims,unit);
    el('dimensions').textContent=dim;
    el('svg-desc').textContent=m.fits?(dim+' artwork outline '+(furniture?'above furniture '+ref+' wide.':'on a clear wall '+ref+' wide.')):'The entered size extends beyond the illustrated wall; the frame outline is hidden.';
    el('range').textContent=furniture?'Try '+span(m.low,m.high,unit)+' wide':'Compare with '+ref+' of wall';
    el('explanation').textContent=furniture?'For furniture '+ref+' wide, two-thirds to three-quarters gives a useful range to compare. Your entered artwork is '+wide+' wide.':'Your entered artwork is '+wide+' wide. Compare the breathing space around it with your actual wall and the effect you want.';
    el('warning').hidden=m.fits;
    el('warning').textContent=m.fits?'':'This size extends beyond the illustrated wall. Its outline is hidden. Reduce the artwork dimensions or check your space measurements.';
    el('assumptions').textContent=furniture?'The furniture is illustrated at '+both([75],unit)+' high with a '+both([20],unit)+' gap below the artwork. Check the actual furniture, clear wall space, ceiling and fixings before choosing or hanging a work.':'The artwork is centred on the illustrated clear wall. Doors, sockets, radiators and other obstructions are not shown. Check the actual clear space and fixings.';
    document.querySelectorAll('[data-size-theme]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.sizeTheme===s.theme?'true':'false');});
    document.querySelectorAll('[data-size-ratio]').forEach(function(b){b.setAttribute('aria-pressed',Math.abs(s.width-Math.round(s.reference*Number(b.dataset.sizeRatio)))<0.1?'true':'false');});
    el('share-status').textContent='';el('share-link').hidden=true;
  }
  function entered(k){
    var v=el(k).value;
    // Only the box being edited changes; in inches it is converted once, to 0.1 cm. An entry that is not a number is
    // kept in the box as typed and reported, never converted.
    cmVals[k]=String(v).trim()===''?null:(unit==='in'?cmFromInches(v):v);
    display();
  }
  populate(current);app.hidden=false;display();
  el('mode').addEventListener('change',display);
  DIMS.forEach(function(k){el(k).addEventListener('input',function(){entered(k);});});
  document.querySelectorAll('[data-size-unit]').forEach(function(b){b.addEventListener('click',function(){
    if(b.dataset.sizeUnit===unit)return;unit=b.dataset.sizeUnit==='in'?'in':'cm';setBoxes();display();});});
  document.querySelectorAll('[data-size-ratio]').forEach(function(b){b.addEventListener('click',function(){
    var raw={mode:el('mode').value,theme:current.theme};DIMS.forEach(function(k){raw[k]=cmVals[k]===null?'':cmVals[k];});
    var m=measure(raw,unit);if(!m.valid)return;
    cmVals.width=Math.round(m.state.reference*Number(b.dataset.sizeRatio));el('width').value=boxText('width');display();});});
  document.querySelectorAll('[data-size-theme]').forEach(function(b){b.addEventListener('click',function(){current.theme=b.dataset.sizeTheme;display();});});
  el('reset').addEventListener('click',function(){current=Object.assign({},defaults);unit='cm';populate(current);display();});
  el('share').addEventListener('click',async function(){
    var link=location.origin+location.pathname+encode(lastValid,unit);
    try{if(!navigator.clipboard)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(link);el('share-status').textContent='Comparison link copied. It includes your measurements, units and wall-colour choice.';}
    catch(e){el('share-link').value=link;el('share-link').hidden=false;el('share-link').focus();el('share-link').select();el('share-status').textContent='Copy the comparison link shown below.';}
  });
  window.addEventListener('hashchange',function(){if(!/(?:^#|&)(mode|reference|room|width|height|theme|unit)=/.test(location.hash))return;current=decode(location.hash);unit=decodeUnit(location.hash);populate(current);display();});
}());
