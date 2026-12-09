/* ستيكرز وإيموجي — طبقة فوق الصورة، ونفس الرسم بالظبط في تصدير الفيديو */
(function(){
  var $ = function(s){ return document.querySelector(s); };
  var BASE = 0.22;                 // نسبة عرض الستيكر من عرض الصورة عند 100%
  var STK = [];                    // من تحت لفوق
  var selId = null, layer = null, ro = null, uidn = 0;

  var EMOJI = ["😂","😍","🥰","😎","🤩","😭","😅","🙈","🥳","😴","🔥","💯","✨","⭐","💫",
               "❤️","💖","💚","🤍","👍","👏","🙌","🤲","✌️","💪","🎉","🎊","🌹","🌸","🌙",
               "☀️","⚡","🍃","🕋","🕌","📖","👑","🦋","🎈","📸"];

  /* أشكال بسيطة مرسومة بالكود — نفس الشكل في الشاشة وفي التصدير */
  function starPath(c, s, n, r1, r2){
    for(var i=0;i<n*2;i++){
      var r = i%2 ? r2 : r1, a = -Math.PI/2 + i*Math.PI/n;
      var x = s/2 + Math.cos(a)*r*s, y = s/2 + Math.sin(a)*r*s;
      i ? c.lineTo(x,y) : c.moveTo(x,y);
    }
    c.closePath();
  }
  var SHAPES = {
    star: function(c,s){ c.beginPath(); starPath(c,s,5,0.46,0.19); c.fill(); },
    heart: function(c,s){
      c.beginPath();
      c.moveTo(s*0.5, s*0.86);
      c.bezierCurveTo(s*0.04, s*0.56, s*0.12, s*0.10, s*0.5, s*0.32);
      c.bezierCurveTo(s*0.88, s*0.10, s*0.96, s*0.56, s*0.5, s*0.86);
      c.closePath(); c.fill();
    },
    arrow: function(c,s){
      c.beginPath();
      c.moveTo(s*0.10, s*0.38); c.lineTo(s*0.55, s*0.38); c.lineTo(s*0.55, s*0.18);
      c.lineTo(s*0.92, s*0.50); c.lineTo(s*0.55, s*0.82); c.lineTo(s*0.55, s*0.62);
      c.lineTo(s*0.10, s*0.62); c.closePath(); c.fill();
    },
    bubble: function(c,s){
      c.beginPath();
      if(c.roundRect) c.roundRect(s*0.08, s*0.14, s*0.84, s*0.56, s*0.16);
      else c.rect(s*0.08, s*0.14, s*0.84, s*0.56);
      c.moveTo(s*0.30, s*0.70); c.lineTo(s*0.24, s*0.90); c.lineTo(s*0.48, s*0.70);
      c.closePath(); c.fill();
    },
    sparkle: function(c,s){
      c.beginPath(); starPath(c,s,4,0.46,0.11); c.fill();
      c.save(); c.translate(s*0.34, s*-0.34);
      c.beginPath();
      for(var i=0;i<8;i++){
        var r = i%2 ? s*0.05 : s*0.17, a = -Math.PI/2 + i*Math.PI/4;
        var x = s/2 + Math.cos(a)*r, y = s/2 + Math.sin(a)*r;
        i ? c.lineTo(x,y) : c.moveTo(x,y);
      }
      c.closePath(); c.fill(); c.restore();
    },
    ring: function(c,s){
      c.beginPath(); c.arc(s/2,s/2,s*0.40,0,Math.PI*2); c.lineWidth = s*0.13; c.strokeStyle = c.fillStyle; c.stroke();
    },
    bolt: function(c,s){
      c.beginPath();
      c.moveTo(s*0.56, s*0.08); c.lineTo(s*0.24, s*0.54); c.lineTo(s*0.46, s*0.54);
      c.lineTo(s*0.40, s*0.92); c.lineTo(s*0.76, s*0.42); c.lineTo(s*0.52, s*0.42);
      c.closePath(); c.fill();
    },
    tag: function(c,s){
      c.beginPath();
      c.moveTo(s*0.12, s*0.20); c.lineTo(s*0.62, s*0.20); c.lineTo(s*0.90, s*0.50);
      c.lineTo(s*0.62, s*0.80); c.lineTo(s*0.12, s*0.80); c.closePath(); c.fill();
      c.globalCompositeOperation = "destination-out";
      c.beginPath(); c.arc(s*0.30, s*0.50, s*0.07, 0, Math.PI*2); c.fill();
      c.globalCompositeOperation = "source-over";
    }
  };
  /* ---- باك إسلامي: كله مرسوم بالكود، مفيش أي أصل خارجي ---- */
  function poly(c, cx, cy, r, n, rot){
    for(var i = 0; i < n; i++){
      var a = (rot || 0) + i * Math.PI * 2 / n;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
  }
  var ISLAM = {
    rub8: function(c, s){
      c.beginPath(); poly(c, s*0.5, s*0.5, s*0.44, 4, -Math.PI/2); c.fill();
      c.beginPath(); poly(c, s*0.5, s*0.5, s*0.44, 4, -Math.PI/4); c.fill();
    },
    ros8: function(c, s){
      var cx = s*0.5, cy = s*0.5, R = s*0.42, r = s*0.16;
      c.beginPath();
      for(var i = 0; i < 16; i++){
        var a = -Math.PI/2 + i * Math.PI/8, rr = i % 2 ? r : R;
        var x = cx + Math.cos(a)*rr, y = cy + Math.sin(a)*rr;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath(); c.fill();
    },
    crescent: function(c, s){
      var cx = s*0.46, cy = s*0.5, R = s*0.42, r = s*0.35, ox = s*0.20;
      c.beginPath();
      c.arc(cx, cy, R, 0, Math.PI*2);
      c.moveTo(cx + ox + r, cy);
      c.arc(cx + ox, cy, r, 0, Math.PI*2, true);
      c.fill("evenodd");
    },
    dome: function(c, s){
      var cx = s*0.5, base = s*0.76, r = s*0.30;
      c.beginPath();
      c.moveTo(cx - r, base);
      c.bezierCurveTo(cx - r, base - r*1.5, cx + r, base - r*1.5, cx + r, base);
      c.closePath(); c.fill();
      c.fillRect(cx - s*0.03, s*0.13, s*0.06, s*0.14);
      c.beginPath(); c.arc(cx, s*0.13, s*0.045, 0, Math.PI*2); c.fill();
      c.fillRect(cx - r*1.18, base, r*2.36, s*0.07);
    },
    arch: function(c, s){
      var cx = s*0.5, w = s*0.30, top = s*0.16, bot = s*0.84;
      c.beginPath();
      c.moveTo(cx - w, bot);
      c.lineTo(cx - w, top + w*0.9);
      c.quadraticCurveTo(cx - w, top, cx, top - w*0.35);
      c.quadraticCurveTo(cx + w, top, cx + w, top + w*0.9);
      c.lineTo(cx + w, bot);
      c.lineTo(cx + w*0.62, bot);
      c.lineTo(cx + w*0.62, top + w*1.05);
      c.quadraticCurveTo(cx + w*0.62, top + w*0.55, cx, top + w*0.30);
      c.quadraticCurveTo(cx - w*0.62, top + w*0.55, cx - w*0.62, top + w*1.05);
      c.lineTo(cx - w*0.62, bot);
      c.closePath(); c.fill();
    },
    mash: function(c, s){
      var pad = s*0.10, n = 4, cell = (s - pad*2)/n, i, j;
      c.lineWidth = Math.max(1, s*0.022);
      c.strokeStyle = c.fillStyle;
      for(i = 0; i <= n; i++){
        c.beginPath(); c.moveTo(pad + i*cell, pad); c.lineTo(pad + i*cell, s - pad); c.stroke();
        c.beginPath(); c.moveTo(pad, pad + i*cell); c.lineTo(s - pad, pad + i*cell); c.stroke();
      }
      for(i = 0; i < n; i++){
        for(j = 0; j < n; j++){
          var cx = pad + cell*(i + 0.5), cy = pad + cell*(j + 0.5), r = cell*0.30;
          c.beginPath();
          c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy);
          c.closePath(); c.fill();
        }
      }
    }
  };
  var ISLAM_IDS = ["rub8", "ros8", "crescent", "dome", "arch", "mash"];

  /* ---- باك أشكال هندسية ---- */
  var GEO = {
    circle: function(c, s){ c.beginPath(); c.arc(s*0.5, s*0.5, s*0.42, 0, Math.PI*2); c.fill(); },
    square: function(c, s){ c.beginPath(); c.rect(s*0.12, s*0.12, s*0.76, s*0.76); c.fill(); },
    tri: function(c, s){ c.beginPath(); c.moveTo(s*0.5, s*0.10); c.lineTo(s*0.90, s*0.86); c.lineTo(s*0.10, s*0.86); c.closePath(); c.fill(); },
    hex: function(c, s){ c.beginPath(); poly(c, s*0.5, s*0.5, s*0.44, 6, -Math.PI/2); c.fill(); },
    diamond: function(c, s){ c.beginPath(); poly(c, s*0.5, s*0.5, s*0.46, 4, -Math.PI/2); c.fill(); },
    cross: function(c, s){
      var a = s*0.18, b = s*0.38;
      c.beginPath();
      c.rect(s*0.5 - a, s*0.5 - b, a*2, b*2);
      c.rect(s*0.5 - b, s*0.5 - a, b*2, a*2);
      c.fill();
    },
    wave: function(c, s){
      c.beginPath();
      c.moveTo(s*0.06, s*0.62);
      c.bezierCurveTo(s*0.28, s*0.18, s*0.42, s*0.90, s*0.62, s*0.46);
      c.bezierCurveTo(s*0.74, s*0.20, s*0.86, s*0.42, s*0.94, s*0.34);
      c.lineTo(s*0.94, s*0.72);
      c.bezierCurveTo(s*0.80, s*0.82, s*0.66, s*0.60, s*0.52, s*0.80);
      c.bezierCurveTo(s*0.34, s*1.02, s*0.20, s*0.60, s*0.06, s*0.86);
      c.closePath(); c.fill();
    },
    blob: function(c, s){
      c.beginPath();
      c.moveTo(s*0.50, s*0.08);
      c.bezierCurveTo(s*0.82, s*0.06, s*0.96, s*0.32, s*0.90, s*0.58);
      c.bezierCurveTo(s*0.84, s*0.84, s*0.60, s*0.96, s*0.38, s*0.90);
      c.bezierCurveTo(s*0.14, s*0.84, s*0.02, s*0.60, s*0.10, s*0.38);
      c.bezierCurveTo(s*0.16, s*0.20, s*0.30, s*0.10, s*0.50, s*0.08);
      c.closePath(); c.fill();
    }
  };
  var GEO_IDS = ["circle", "square", "tri", "hex", "diamond", "cross", "wave", "blob"];

  /* ---- كلمات عربية جاهزة (بتترسم بالنص، مفيش صور) ---- */
  var WORDS = ["ما شاء الله", "الحمد لله", "بسم الله", "إن شاء الله", "الله أكبر", "صباح الخير", "جمعة مباركة", "رمضان كريم"];
  var WORD_STYLES = [{bg: "#FFFFFF", fg: "#14161C"}, {bg: "#14161C", fg: "#FFFFFF"}, {bg: "#E9C87A", fg: "#241B08"}];

  var SHAPE_IDS = ["star","heart","arrow","bubble","sparkle","ring","bolt","tag"];
  var COLORS = ["#FFFFFF", "#FFC24B", "#6E8BFF", "#FF6B9A", "#2DD4B0"];

  var MCTX = document.createElement("canvas").getContext("2d");
  function txFont(it, fs){ return "700 " + Math.round(fs) + "px '" + (it.font || "Cairo") + "', Cairo, Arial, sans-serif"; }
  function txLines(it){ return String(it.text || "").split("\n"); }
  function txWidth(it, fs){
    MCTX.font = txFont(it, fs);
    var w = 0;
    txLines(it).forEach(function(l){ var x = MCTX.measureText(l).width; if(x > w) w = x; });
    return w;
  }
  function easeOut(p){ return 1 - Math.pow(1 - p, 3); }
  function easeBack(p){ var c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }

  /* ---------- رسم الستيكر في مربع size×size ---------- */
  function paint(c, it, size, hh, fsIn){
    if(it.kind === "text"){
      var h = hh || size;
      var fsp = fsIn || h * 0.62;
      c.save();
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = txFont(it, fsp);
      var lsp = txLines(it), lhp = fsp * 1.25;
      var widest = 0;
      for(var wi = 0; wi < lsp.length; wi++){ var ww = c.measureText(lsp[wi]).width; if(ww > widest) widest = ww; }
      if(widest > size * 0.94 && widest > 0){
        fsp = fsp * (size * 0.94) / widest;
        lhp = fsp * 1.25;
        c.font = txFont(it, fsp);
      }
      var cxp = size/2, cyp = h/2;
      c.fillStyle = it.color || "#fff";
      c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = h * 0.16; c.shadowOffsetY = h * 0.03;
      if(it.box){
        var bwp = 0;
        lsp.forEach(function(l){ var m = c.measureText(l).width; if(m > bwp) bwp = m; });
        var padp = fsp * 0.3, topp = cyp - (lsp.length - 1) / 2 * lhp - lhp/2;
        c.save();
        c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
        c.fillStyle = it.boxColor || "rgba(10,12,16,.62)";
        roundRect(c, cxp - bwp/2 - padp, topp - padp*0.45, bwp + padp*2, lsp.length*lhp + padp*0.9, fsp*0.24);
        c.fill();
        c.restore();
        c.fillStyle = it.color || "#fff";
      }
      if(it.shadow === 0){ c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0; }
      lsp.forEach(function(l, i){ c.fillText(l, cxp, cyp + (i - (lsp.length - 1) / 2) * lhp); });
      c.restore();
      return;
    }
    if(it.kind === "emoji"){
      c.save();
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = Math.round(size*0.80) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
      c.fillStyle = "#fff";
      c.fillText(it.ch, size/2, size*0.54);
      c.restore();
      return;
    }
    if(it.kind === "word"){
      c.save();
      c.textAlign = "center"; c.textBaseline = "middle";
      var fs = size * 0.20;
      c.font = "700 " + fs + "px Cairo,'IBM Plex Sans Arabic','Noto Naskh Arabic',sans-serif";
      var tw = c.measureText(it.text || "").width;
      var padX = fs * 0.72, bh = fs * 1.85, bw = Math.min(size * 0.98, tw + padX * 2);
      var bx = (size - bw) / 2, by = (size - bh) / 2;
      c.shadowColor = "rgba(0,0,0,.30)"; c.shadowBlur = size * 0.06; c.shadowOffsetY = size * 0.015;
      c.fillStyle = (it.style && it.style.bg) || "#FFFFFF";
      roundRect(c, bx, by, bw, bh, bh * 0.5); c.fill();
      c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.fillStyle = (it.style && it.style.fg) || "#14161C";
      c.fillText(it.text || "", size / 2, size / 2 + fs * 0.04);
      c.restore();
      return;
    }
    if(it.kind === "shape"){
      c.save();
      c.fillStyle = it.color || "#fff";
      c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = size*0.08; c.shadowOffsetY = size*0.02;
      (SHAPES[it.shape] || ISLAM[it.shape] || GEO[it.shape] || SHAPES.star)(c, size);
      c.restore();
      return;
    }
    if(it.kind === "img" && it.img && it.img.complete && it.img.naturalWidth){
      var iw = it.img.naturalWidth, ih = it.img.naturalHeight;
      var f = Math.min(size/iw, size/ih);
      c.drawImage(it.img, (size - iw*f)/2, (size - ih*f)/2, iw*f, ih*f);
    }
  }

  /* ---------- الطبقة فوق الصورة ---------- */
  function canvasEl(){ return document.getElementById("preview"); }
  function wrapEl(){ return document.getElementById("zoomwrap"); }

  function ensureLayer(){
    var cv = canvasEl(), wrap = wrapEl();
    if(!cv || !wrap || !cv.clientWidth) return null;
    if(wrap.style.position !== "relative") wrap.style.position = "relative";
    if(!layer){
      layer = document.createElement("div");
      layer.className = "stklayer";
      wrap.appendChild(layer);
      bindLayer();
    }
    layer.style.left = cv.offsetLeft + "px";
    layer.style.top = cv.offsetTop + "px";
    layer.style.width = cv.clientWidth + "px";
    layer.style.height = cv.clientHeight + "px";
    if(!ro){
      try{ ro = new ResizeObserver(function(){ sync(); }); ro.observe(cv); }catch(e){}
    }
    return layer;
  }

  function byId(id){ for(var i=0;i<STK.length;i++) if(STK[i].id === id) return STK[i]; return null; }

  function makeEl(it){
    var el = document.createElement("div");
    el.className = "stk";
    el.dataset.id = it.id;
    var c = document.createElement("canvas");
    el.appendChild(c);
    var x = document.createElement("button");
    x.type = "button"; x.className = "stk-x"; x.textContent = "✕";
    el.appendChild(x);
    it.el = el; it.cv = c;
    return el;
  }

  function sync(){
    if(!ensureLayer()) return;
    var W = layer.clientWidth, H = layer.clientHeight;
    if(!W || !H) return;
    STK.forEach(function(it){
      var el = it.el || makeEl(it);
      if(el.parentNode !== layer) layer.appendChild(el);
      var w, hgt;
      if(it.kind === "text"){
        var fs = it.sizePct/100*BASE*W*1.15;
        var nl = Math.max(1, txLines(it).length);
        var tw0 = txWidth(it, fs) + fs*0.8, maxW3 = W * 0.94;
        if(tw0 > maxW3 && tw0 > 0){ fs = fs * maxW3 / tw0; }
        w = Math.max(24, txWidth(it, fs) + fs*0.8);
        hgt = fs*1.45*nl + fs*0.25;
      } else {
        w = Math.max(14, it.sizePct/100*BASE*W);
        hgt = w;
      }
      el.style.width = w + "px";
      el.style.height = hgt + "px";
      var lx = it.nx*W - w/2, ty = it.ny*H - hgt/2;
      if(lx < 0) lx = 0;
      if(lx + w > W) lx = Math.max(0, W - w);
      if(ty < 0) ty = 0;
      if(ty + hgt > H) ty = Math.max(0, H - hgt);
      el.style.left = lx + "px";
      el.style.top  = ty + "px";
      el.style.transform = "rotate(" + it.rot + "deg)";
      el.classList.toggle("sel", it.id === selId);
      var dpr = Math.min(3, window.devicePixelRatio || 1);
      var px = Math.round(w*dpr), py = Math.round(hgt*dpr);
      if(it.cv.width !== px || it.cv.height !== py){ it.cv.width = px; it.cv.height = py; }
      var c = it.cv.getContext("2d");
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,px,py);
      paint(c, it, px, py, fs*dpr);
    });
    // شيل عناصر اتمسحت
    Array.prototype.slice.call(layer.children).forEach(function(el){
      if(!byId(el.dataset.id)) el.remove();
    });
    var sel = byId(selId);
    if(sel && sel.kind === "text") reflectTx();
    var box = $("#stkSel");
    if(box){
      box.hidden = !sel;
      if(sel){
        var sz = $("#stkSize"), rt = $("#stkRot");
        if(sz){ sz.value = Math.round(sel.sizePct); var v = $("#vstkSize"); if(v) v.textContent = Math.round(sel.sizePct) + "%"; }
        if(rt){ rt.value = Math.round(sel.rot); var v2 = $("#vstkRot"); if(v2) v2.textContent = Math.round(sel.rot) + "°"; }
      }
    }
    try{ if(window.ABDO_STK && window.ABDO_STK.onChange) window.ABDO_STK.onChange(); }catch(e){}
  }

  function select(id){ selId = id; sync(); }

  /* ---------- السحب والتكبير بإصبعين ---------- */
  var ptrs = {}, drag = null, touchMap = {};

  function normPt(r, x, y){ return {nx: clamp((x - r.left)/r.width, 0, 1), ny: clamp((y - r.top)/r.height, 0, 1)}; }
  function keys(o){ return Object.keys(o); }

  function startDrag(it){
    var ids = keys(ptrs);
    if(ids.length === 1){
      drag = {it: it, mode: "move", nx: it.nx, ny: it.ny, x: ptrs[ids[0]].x, y: ptrs[ids[0]].y};
    } else if(ids.length >= 2){
      var a = ptrs[ids[0]], b = ptrs[ids[1]];
      drag = {it: it, mode: "pinch",
              d0: Math.max(1, Math.hypot(a.x-b.x, a.y-b.y)),
              a0: Math.atan2(b.y-a.y, b.x-a.x),
              size0: it.sizePct, rot0: it.rot};
    }
  }
  function applyDrag(){
    if(!drag) return;
    var it = drag.it;
    if(drag.mode === "move"){
      var r = layer.getBoundingClientRect();
      if(!r.width || !r.height) return;
      var ids = keys(ptrs), p0 = ptrs[ids[0]];
      it.nx = clamp(drag.nx + (p0.x - drag.x)/r.width, 0, 1);
      it.ny = clamp(drag.ny + (p0.y - drag.y)/r.height, 0, 1);
    } else if(drag.mode === "pinch"){
      var k = keys(ptrs);
      if(k.length < 2) return;
      var a = ptrs[k[0]], b = ptrs[k[1]];
      var d = Math.hypot(a.x-b.x, a.y-b.y);
      var ang = Math.atan2(b.y-a.y, b.x-a.x);
      it.sizePct = clamp(drag.size0 * (d/drag.d0), 20, 400);
      it.rot = norm180(drag.rot0 + (ang - drag.a0)*180/Math.PI);
    }
    sync();
  }

  function bindLayer(){
    /* ---------- لمس: المسار الأساسي على الموبايل ---------- */
    layer.addEventListener("touchstart", function(e){
      var el = e.target.closest ? e.target.closest(".stk") : null;
      if(!el) return;
      if(e.target.closest(".stk-x")){ remove(el.dataset.id); e.preventDefault(); return; }
      var it = byId(el.dataset.id);
      if(!it) return;
      select(it.id);
      ptrs = {};
      for(var i=0;i<e.touches.length;i++){
        var t = e.touches[i];
        ptrs["t" + t.identifier] = {x: t.clientX, y: t.clientY};
      }
      startDrag(it);
      e.stopPropagation();
      e.preventDefault();
    }, {passive: false, capture: true});

    layer.addEventListener("touchmove", function(e){
      if(!drag) return;
      ptrs = {};
      for(var i=0;i<e.touches.length;i++){
        var t = e.touches[i];
        ptrs["t" + t.identifier] = {x: t.clientX, y: t.clientY};
      }
      if(keys(ptrs).length < (drag.mode === "pinch" ? 2 : 1)) return;
      applyDrag();
      e.stopPropagation();
      e.preventDefault();
    }, {passive: false, capture: true});

    layer.addEventListener("touchend", function(e){
      if(!drag) return;
      if(e.touches.length === 0){ drag = null; ptrs = {}; }
      else if(drag.mode === "pinch"){ drag = null; }
    }, {passive: true, capture: true});
    layer.addEventListener("touchcancel", function(){ drag = null; ptrs = {}; }, {passive: true, capture: true});

    /* ---------- ماوس: للسحب على الكمبيوتر ---------- */
    layer.addEventListener("pointerdown", function(e){
      if(e.pointerType === "touch") return;
      var el = e.target.closest ? e.target.closest(".stk") : null;
      if(!el) return;
      if(e.target.closest(".stk-x")){ remove(el.dataset.id); return; }
      var it = byId(el.dataset.id);
      if(!it) return;
      select(it.id);
      ptrs = {"m": {x: e.clientX, y: e.clientY}};
      startDrag(it);
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      e.preventDefault();
    });
    layer.addEventListener("pointermove", function(e){
      if(e.pointerType === "touch" || !drag) return;
      ptrs["m"] = {x: e.clientX, y: e.clientY};
      applyDrag();
    });
    ["pointerup","pointercancel"].forEach(function(k){
      layer.addEventListener(k, function(e){
        if(e.pointerType === "touch") return;
        drag = null; ptrs = {};
      });
    });
  }
  function clamp(v,a,b){ return v < a ? a : (v > b ? b : v); }
  function norm180(d){ while(d > 180) d -= 360; while(d < -180) d += 360; return d; }

  /* ---------- إضافة ومسح ---------- */
  function add(it){
    it.id = "stk" + (++uidn);
    it.nx = it.nx == null ? 0.5 : it.nx;
    it.ny = it.ny == null ? 0.5 : it.ny;
    it.sizePct = it.sizePct || 100;
    it.rot = it.rot || 0;
    // وزّع الستيكرز الجديدة بدل ما تتراكم فوق بعض
    var n = STK.length;
    if(n && it.kind !== "text"){
      var step = [[0.28,-0.20],[-0.26,0.22],[0.30,0.26],[-0.30,-0.26],[0,0.32],[0,-0.32]][(n-1)%6];
      it.nx = clamp(0.5 + step[0], 0.08, 0.92);
      it.ny = clamp(0.5 + step[1], 0.08, 0.92);
    }
    STK.push(it);
    select(it.id);
    // ورّي أدوات الستيكر المختار على طول
    setTimeout(function(){
      var box = document.getElementById("stkSel");
      if(box && !box.hidden){ try{ box.scrollIntoView({block: "nearest", behavior: "smooth"}); }catch(e){} }
    }, 60);
    return it;
  }
  function remove(id){
    STK = STK.filter(function(o){ return o.id !== id; });
    if(selId === id) selId = null;
    sync();
  }

  /* ---------- الشبكة ---------- */
  function thumbFor(it){
    var c = document.createElement("canvas");
    var dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(40*dpr);
    c.width = px; c.height = px;
    c.style.width = "40px"; c.style.height = "40px";
    paint(c.getContext("2d"), it, px);
    return c;
  }
  function buildGrid(kind){
    var g = $("#stkGrid");
    if(!g) return;
    g.innerHTML = "";
    if(kind === "emoji"){
      EMOJI.forEach(function(ch){
        var b = document.createElement("button");
        b.type = "button"; b.title = ch;
        b.appendChild(thumbFor({kind: "emoji", ch: ch}));
        b.addEventListener("click", function(){ add({kind: "emoji", ch: ch}); });
        g.appendChild(b);
      });
    } else if(kind === "shape"){
      SHAPE_IDS.forEach(function(id, i){
        COLORS.slice(0,3).forEach(function(col, j){
          var b = document.createElement("button");
          b.type = "button"; b.title = id;
          b.appendChild(thumbFor({kind: "shape", shape: id, color: col}));
          b.addEventListener("click", function(){ add({kind: "shape", shape: id, color: col}); });
          g.appendChild(b);
        });
      });
    } else if(kind === "islam" || kind === "geo"){
      var ids = kind === "islam" ? ISLAM_IDS : GEO_IDS;
      ids.forEach(function(id){
        COLORS.slice(0, 3).forEach(function(col){
          var b = document.createElement("button");
          b.type = "button"; b.title = id;
          b.appendChild(thumbFor({kind: "shape", shape: id, color: col}));
          b.addEventListener("click", function(){ add({kind: "shape", shape: id, color: col}); });
          g.appendChild(b);
        });
      });
    } else if(kind === "ar"){
      WORDS.forEach(function(w){
        WORD_STYLES.forEach(function(st){
          var b = document.createElement("button");
          b.type = "button"; b.title = w;
          b.appendChild(thumbFor({kind: "word", text: w, style: st}));
          b.addEventListener("click", function(){ add({kind: "word", text: w, style: st}); });
          g.appendChild(b);
        });
      });
    } else {
      var p = document.createElement("p");
      p.className = "hint";
      p.style.gridColumn = "1/-1";
      p.textContent = "اختار صورة PNG أو WebP من جهازك — أفضل حاجة صورة بخلفية شفافة.";
      g.appendChild(p);
    }
  }

  /* ---------- الربط ---------- */
  function bind(){
    var seg = $("#stkSeg");
    if(seg) seg.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-stk]") : null;
      if(!b) return;
      Array.prototype.slice.call(seg.children).forEach(function(x){ x.classList.toggle("on", x === b); });
      var k = b.dataset.stk;
      if(k === "up"){ var f = $("#stkFile"); if(f) f.click(); buildGrid("up"); }
      else buildGrid(k);
    });
    var file = $("#stkFile");
    if(file) file.addEventListener("change", function(){
      var f = file.files && file.files[0];
      if(!f) return;
      var fr = new FileReader();
      fr.onload = function(){
        var im = new Image();
        im.onload = function(){ add({kind: "img", img: im, src: fr.result}); };
        im.src = fr.result;
      };
      fr.readAsDataURL(f);
      file.value = "";
    });
    var sz = $("#stkSize");
    if(sz) sz.addEventListener("input", function(){
      var it = byId(selId); if(!it) return;
      it.sizePct = +sz.value;
      var v = $("#vstkSize"); if(v) v.textContent = Math.round(it.sizePct) + "%";
      sync();
    });
    var rt = $("#stkRot");
    if(rt) rt.addEventListener("input", function(){
      var it = byId(selId); if(!it) return;
      it.rot = +rt.value;
      var v = $("#vstkRot"); if(v) v.textContent = Math.round(it.rot) + "°";
      sync();
    });
    var up = $("#stkUp"), dn = $("#stkDown"), dl = $("#stkDel");
    if(up) up.addEventListener("click", function(){
      var it = byId(selId); if(!it) return;
      var i = STK.indexOf(it);
      if(i < STK.length-1){ STK.splice(i,1); STK.splice(i+1,0,it); sync(); }
    });
    if(dn) dn.addEventListener("click", function(){
      var it = byId(selId); if(!it) return;
      var i = STK.indexOf(it);
      if(i > 0){ STK.splice(i,1); STK.splice(i-1,0,it); sync(); }
    });
    if(dl) dl.addEventListener("click", function(){ if(selId) remove(selId); });

    buildGrid("emoji");
    bindTxt();

    var mb = document.getElementById("modeBtn");
    if(mb) mb.addEventListener("click", function(){ setTimeout(sync, 60); });
    window.addEventListener("resize", function(){ sync(); });
    window.addEventListener("orientationchange", function(){ setTimeout(sync, 200); });
    sync();
  }

  /* ---------- لوحة النص ---------- */
  var TX = {font: "Cairo", anim: "pop", color: "#FFFFFF", size: 60, start: 0, box: false, shadow: true};
  function toast2(m){ try{ window.ABDO.toast(m, "ok"); }catch(e){} }
  function selText(){ var it = byId(selId); return (it && it.kind === "text") ? it : null; }
  function reflectTx(){
    var it = selText();
    if(!it) return;
    var fseg = document.getElementById("txFontSeg");
    if(fseg) Array.prototype.slice.call(fseg.children).forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-f") === it.font); });
    var aseg = document.getElementById("txAnimSeg");
    if(aseg) Array.prototype.slice.call(aseg.children).forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-a") === it.anim); });
    var cbox = document.getElementById("txColors");
    if(cbox) Array.prototype.slice.call(cbox.children).forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-c").toUpperCase() === String(it.color).toUpperCase()); });
    var sz = document.getElementById("txSize");
    if(sz){ sz.value = Math.round(it.sizePct); var v = document.getElementById("vtxSize"); if(v) v.textContent = Math.round(it.sizePct) + "%"; }
    var st = document.getElementById("txStart");
    if(st){ st.value = it.start || 0; var v2 = document.getElementById("vtxStart"); if(v2) v2.textContent = (+(it.start || 0)).toFixed(1) + " ث"; }
    TX.start = it.start || 0;
    TX.font = it.font; TX.anim = it.anim; TX.color = it.color; TX.size = it.sizePct;
    TX.box = !!it.box; TX.shadow = it.shadow !== 0; syncStyle();
  }
  function roundRect(ctx, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function syncStyle(){
    var seg = document.getElementById("txStyleSeg");
    if(!seg) return;
    Array.prototype.slice.call(seg.children).forEach(function(b){
      var k = b.getAttribute("data-s");
      b.classList.toggle("on", k === "box" ? !!TX.box : !!TX.shadow);
    });
  }
  function bindTxt(){
    var addBtn = document.getElementById("txAdd");
    if(!addBtn) return;
    var inp = document.getElementById("txIn");
    function apply(patch){
      var it = selText();
      if(it){ Object.keys(patch).forEach(function(k){ it[k] = patch[k]; }); sync(); }
    }
    addBtn.addEventListener("click", function(){
      var t = (inp.value || "").trim();
      if(!t){ toast2("اكتب النص الأول"); return; }
      try{ if(window.ABDO && ABDO.ensureFont) ABDO.ensureFont(TX.font, 700).then(function(){ sync(); }); }catch(e){}
      addText({text: t, font: TX.font, color: TX.color, anim: TX.anim, sizePct: TX.size, start: TX.start, box: TX.box ? 1 : 0, shadow: TX.shadow ? 1 : 0});
      inp.value = "";
    });
    if(inp) inp.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); addBtn.click(); } });
    var fseg = document.getElementById("txFontSeg");
    if(fseg) fseg.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-f]") : null;
      if(!b) return;
      TX.font = b.getAttribute("data-f");
      Array.prototype.slice.call(fseg.children).forEach(function(x){ x.classList.toggle("on", x === b); });
      try{ if(window.ABDO && ABDO.ensureFont) ABDO.ensureFont(TX.font, 700).then(function(){ sync(); }); }catch(err){}
      apply({font: TX.font});
    });
    var sseg = document.getElementById("txStyleSeg");
    if(sseg) sseg.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-s]") : null;
      if(!b) return;
      var k = b.getAttribute("data-s");
      if(k === "box"){ TX.box = !TX.box; apply({box: TX.box ? 1 : 0}); }
      else { TX.shadow = !TX.shadow; apply({shadow: TX.shadow ? 1 : 0}); }
      syncStyle();
    });
    var aseg = document.getElementById("txAnimSeg");
    if(aseg) aseg.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-a]") : null;
      if(!b) return;
      TX.anim = b.getAttribute("data-a");
      Array.prototype.slice.call(aseg.children).forEach(function(x){ x.classList.toggle("on", x === b); });
      apply({anim: TX.anim});
    });
    var cbox = document.getElementById("txColors");
    if(cbox) cbox.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-c]") : null;
      if(!b) return;
      TX.color = b.getAttribute("data-c");
      Array.prototype.slice.call(cbox.children).forEach(function(x){ x.classList.toggle("on", x === b); });
      apply({color: TX.color});
    });
    var sz = document.getElementById("txSize");
    if(sz) sz.addEventListener("input", function(){
      TX.size = +sz.value;
      var v = document.getElementById("vtxSize"); if(v) v.textContent = sz.value + "%";
      apply({sizePct: TX.size});
    });
    var st = document.getElementById("txStart");
    if(st) st.addEventListener("input", function(){
      TX.start = +st.value;
      var v = document.getElementById("vtxStart"); if(v) v.textContent = TX.start.toFixed(1) + " ث";
      apply({start: TX.start});
    });
    var del = document.getElementById("txDel");
    if(del) del.addEventListener("click", function(){
      var it = selText();
      if(it) remove(it.id); else toast2("اختار النص من على الصورة الأول");
    });
  }

  /* ---------- للتصدير: نفس الترتيب بالظبط ---------- */
  function draw(ctx, W, H, rect, t, dur){
    if(!STK.length || !rect || !rect.w) return;
    var ti = 0;
    STK.forEach(function(it){
      var s = Math.max(2, it.sizePct/100*BASE*rect.w);
      ctx.save();
      ctx.translate(rect.x + it.nx*rect.w, rect.y + it.ny*rect.h);
      ctx.rotate(it.rot*Math.PI/180);
      if(it.kind === "text"){
        var maxW2 = rect.w * 0.94, mw2 = 0;
        ctx.font = txFont(it, s * 1.15 * 0.62);
        txLines(it).forEach(function(ln){ var w3 = ctx.measureText(ln).width; if(w3 > mw2) mw2 = w3; });
        if(mw2 > maxW2 && mw2 > 0) s = s * maxW2 / mw2;
        var start = Math.max(0, it.start || 0);
        var span = it.anim === "type" ? 1.3 : 0.55;
        var p = (dur > 0) ? Math.max(0, Math.min(1, (t - start)/span)) : 1;
        if(it.anim === "type"){
          if(p <= 0){ ctx.restore(); return; }
          var full = it.text || "";
          var nch = Math.max(1, Math.ceil(p * full.length));
          var shown = full.slice(0, nch);
          ctx.globalAlpha = 1;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = txFont(it, s*1.15*0.62);
          ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = s*0.18; ctx.shadowOffsetY = s*0.03;
          ctx.fillStyle = it.color || "#fff";
          var lh1 = s*1.15*0.62*1.25;
          shown.split("\n").forEach(function(ln, li){
            ctx.fillText(ln, 0, (li - (shown.split("\n").length - 1) / 2) * lh1);
          });
          ctx.restore();
          return;
        }
        if(it.anim === "pop"){
          var sc = Math.max(0.01, 0.55 + 0.45*easeBack(p));
          ctx.globalAlpha = Math.min(1, p*2.2);
          ctx.scale(sc, sc);
        } else if(it.anim === "slide"){
          var dir = it.nx > 0.5 ? 1 : -1;
          ctx.translate(dir * (1 - easeOut(p)) * rect.w * 0.32, 0);
          ctx.globalAlpha = p;
        }
        var fs2 = s*1.15;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = txFont(it, fs2*0.62);
        ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = fs2*0.18; ctx.shadowOffsetY = fs2*0.03;
        ctx.fillStyle = it.color || "#fff";
        var lines2 = txLines(it), lh2 = fs2*0.62*1.25;
        if(it.box){
          var bw2 = 0;
          lines2.forEach(function(ln){ var m2 = ctx.measureText(ln).width; if(m2 > bw2) bw2 = m2; });
          var pad2 = fs2*0.28, top2 = (0 - (lines2.length - 1) / 2) * lh2 - lh2/2;
          ctx.save();
          ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
          ctx.fillStyle = it.boxColor || "rgba(10,12,16,.62)";
          roundRect(ctx, -bw2/2 - pad2, top2 - pad2*0.4, bw2 + pad2*2, lines2.length*lh2 + pad2*0.8, fs2*0.22);
          ctx.fill();
          ctx.restore();
        }
        if(it.shadow === 0){ ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
        lines2.forEach(function(ln, li){ ctx.fillText(ln, 0, (li - (lines2.length - 1) / 2) * lh2); });
        ctx.restore();
        return;
      }
      ctx.translate(-s/2, -s/2);
      paint(ctx, it, s);
      ctx.restore();
    });
  }

  function addText(opts){
    var it = add({
      kind: "text",
      text: (opts && opts.text) || "نص جديد",
      font: (opts && opts.font) || "Cairo",
      color: (opts && opts.color) || "#FFFFFF",
      anim: (opts && opts.anim) || "pop",
      sizePct: (opts && opts.sizePct) || 60,
      start: (opts && opts.start) || 0,
      nx: (opts && opts.nx) || 0.5,
      ny: (opts && opts.ny) || 0.78,
      box: (opts && opts.box) ? 1 : 0,
      shadow: (opts && opts.shadow != null && !opts.shadow) ? 0 : 1
    });
    return it;
  }

  window.ABDO_STK = {
    draw: draw,
    count: function(){ return STK.length; },
    list: function(){ return STK.map(function(o){ return {kind: o.kind, nx: +o.nx.toFixed(3), ny: +o.ny.toFixed(3), sizePct: o.sizePct, rot: o.rot, ch: o.ch, shape: o.shape, text: o.text, font: o.font, color: o.color, anim: o.anim}; }); },
    add: function(it){ return add(it).id; },
    addText: function(o){ return addText(o).id; },
    sel: function(){ return byId(selId); },
    update: function(patch){ var it = byId(selId); if(!it) return false; Object.keys(patch).forEach(function(k){ it[k] = patch[k]; }); sync(); return true; },
    texts: function(){ return STK.filter(function(o){ return o.kind === "text"; }).length; },
    clear: function(){ STK = []; selId = null; sync(); },
    get: function(){ return STK.map(function(o){
      return {kind: o.kind, nx: o.nx, ny: o.ny, sizePct: o.sizePct, rot: o.rot, ch: o.ch, shape: o.shape,
              text: o.text, font: o.font, color: o.color, anim: o.anim, start: o.start || 0,
              box: o.box || 0, shadow: (o.shadow === 0 ? 0 : 1), style: o.style || null};
    }); },
    set: function(list, silent){ STK = (list || []).map(function(o){ return Object.assign({}, o, {id: "s" + (++uidn)}); }); selId = null; if(!silent) sync(); },
    sync: sync
  };

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
