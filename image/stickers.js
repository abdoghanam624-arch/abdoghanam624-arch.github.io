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
  var SHAPE_IDS = ["star","heart","arrow","bubble","sparkle","ring","bolt","tag"];
  var COLORS = ["#FFFFFF", "#FFC24B", "#6E8BFF", "#FF6B9A", "#2DD4B0"];

  var MCTX = document.createElement("canvas").getContext("2d");
  function txFont(it, fs){ return "700 " + Math.round(fs) + "px '" + (it.font || "Cairo") + "', Cairo, Arial, sans-serif"; }
  function txWidth(it, fs){ MCTX.font = txFont(it, fs); return MCTX.measureText(it.text || "").width; }
  function easeOut(p){ return 1 - Math.pow(1 - p, 3); }
  function easeBack(p){ var c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }

  /* ---------- رسم الستيكر في مربع size×size ---------- */
  function paint(c, it, size, hh){
    if(it.kind === "text"){
      var h = hh || size;
      c.save();
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = txFont(it, h * 0.62);
      c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = h * 0.16; c.shadowOffsetY = h * 0.03;
      c.fillStyle = it.color || "#fff";
      c.fillText(it.text || "", size/2, h/2);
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
    if(it.kind === "shape"){
      c.save();
      c.fillStyle = it.color || "#fff";
      c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = size*0.08; c.shadowOffsetY = size*0.02;
      (SHAPES[it.shape] || SHAPES.star)(c, size);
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
        w = Math.max(24, txWidth(it, fs) + fs*0.45);
        hgt = fs*1.45;
      } else {
        w = Math.max(14, it.sizePct/100*BASE*W);
        hgt = w;
      }
      el.style.width = w + "px";
      el.style.height = hgt + "px";
      el.style.left = (it.nx*W - w/2) + "px";
      el.style.top  = (it.ny*H - hgt/2) + "px";
      el.style.transform = "rotate(" + it.rot + "deg)";
      el.classList.toggle("sel", it.id === selId);
      var dpr = Math.min(3, window.devicePixelRatio || 1);
      var px = Math.round(w*dpr), py = Math.round(hgt*dpr);
      if(it.cv.width !== px || it.cv.height !== py){ it.cv.width = px; it.cv.height = py; }
      var c = it.cv.getContext("2d");
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,px,py);
      paint(c, it, px, py);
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
      if(e.touches.length === 0){ drag = null; ptrs = {}; changed(); }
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
        if(drag) changed();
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
    if(n){
      var step = [[0.28,-0.20],[-0.26,0.22],[0.30,0.26],[-0.30,-0.26],[0,0.32],[0,-0.32]][(n-1)%6];
      it.nx = clamp(0.5 + step[0], 0.08, 0.92);
      it.ny = clamp(0.5 + step[1], 0.08, 0.92);
    }
    STK.push(it);
    select(it.id);
    changed();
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
    sync(); changed();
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
    if(sz) sz.addEventListener("change", changed);
    if($("#stkRot")) $("#stkRot").addEventListener("change", changed);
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
      if(i < STK.length-1){ STK.splice(i,1); STK.splice(i+1,0,it); sync(); changed(); }
    });
    if(dn) dn.addEventListener("click", function(){
      var it = byId(selId); if(!it) return;
      var i = STK.indexOf(it);
      if(i > 0){ STK.splice(i,1); STK.splice(i-1,0,it); sync(); changed(); }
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
  var TX = {font: "Cairo", anim: "pop", color: "#FFFFFF", size: 60, start: 0};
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
  }
  function bindTxt(){
    var addBtn = document.getElementById("txAdd");
    if(!addBtn) return;
    var inp = document.getElementById("txIn");
    function apply(patch){
      var it = selText();
      if(it){ Object.keys(patch).forEach(function(k){ it[k] = patch[k]; }); sync(); changed(); }
    }
    addBtn.addEventListener("click", function(){
      var t = (inp.value || "").trim();
      if(!t){ toast2("اكتب النص الأول"); return; }
      try{ if(window.ABDO && ABDO.ensureFont) ABDO.ensureFont(TX.font, 700).then(function(){ sync(); }); }catch(e){}
      addText({text: t, font: TX.font, color: TX.color, anim: TX.anim, sizePct: TX.size, start: TX.start});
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
  function changed(){ try{ document.dispatchEvent(new Event("stkchange")); }catch(e){} }
  function draw(ctx, W, H, rect, t, dur){ drawList(STK, ctx, W, H, rect, t, dur); }
  function drawList(list, ctx, W, H, rect, t, dur){
    if(!list || !list.length || !rect || !rect.w) return;
    var ti = 0;
    list.forEach(function(it){
      var s = Math.max(2, it.sizePct/100*BASE*rect.w);
      ctx.save();
      ctx.translate(rect.x + it.nx*rect.w, rect.y + it.ny*rect.h);
      ctx.rotate(it.rot*Math.PI/180);
      if(it.kind === "text"){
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
          ctx.fillText(shown, 0, 0);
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
        ctx.fillText(it.text || "", 0, 0);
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
      ny: (opts && opts.ny) || 0.78
    });
    return it;
  }

  /* v2: ستيكرز لكل صورة لوحدها — get بيرجّع نسخة، set بيحط قائمة صورة تانية */
  var COPY_SKIP = {el: 1, cv: 1};
  function snapshot(){
    return STK.map(function(o){ var c = {}; Object.keys(o).forEach(function(k){ if(!COPY_SKIP[k]) c[k] = o[k]; }); return c; });
  }
  function restoreList(list){
    if(layer) Array.prototype.slice.call(layer.children).forEach(function(el){ el.remove(); });
    STK = (list || []).map(function(o){
      var c = {}; Object.keys(o).forEach(function(k){ if(!COPY_SKIP[k]) c[k] = o[k]; });
      if(c.kind === "img" && !(c.img && c.img.naturalWidth !== undefined) && c.src){
        var im = new Image(); im.onload = function(){ sync(); }; im.src = c.src; c.img = im;
      }
      var n = +String(c.id || "").replace(/\D/g, "") || 0; if(n > uidn) uidn = n;
      if(!c.id) c.id = "stk" + (++uidn);
      return c;
    });
    selId = null;
    sync();
  }
  window.ABDO_STK = {
    draw: draw,
    drawList: drawList,
    get: snapshot,
    set: restoreList,
    count: function(){ return STK.length; },
    list: function(){ return STK.map(function(o){ return {kind: o.kind, nx: +o.nx.toFixed(3), ny: +o.ny.toFixed(3), sizePct: o.sizePct, rot: o.rot, ch: o.ch, shape: o.shape, text: o.text, font: o.font, color: o.color, anim: o.anim}; }); },
    add: function(it){ return add(it).id; },
    addText: function(o){ return addText(o).id; },
    sel: function(){ return byId(selId); },
    update: function(patch){ var it = byId(selId); if(!it) return false; Object.keys(patch).forEach(function(k){ it[k] = patch[k]; }); sync(); return true; },
    texts: function(){ return STK.filter(function(o){ return o.kind === "text"; }).length; },
    clear: function(){ STK = []; selId = null; sync(); },
    sync: sync
  };

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
