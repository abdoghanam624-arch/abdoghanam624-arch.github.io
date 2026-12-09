/* محرر الصور — تكبير وسحب بإصبعين، دبل تيب، وعجلة الماوس */
(function(w){
  "use strict";
  var wrap, stage, hud, hudVal, canvas;
  var s = 1, tx = 0, ty = 0, MAX = 8;
  var pts = new Map(), gesture = null, lastTap = 0, lastTapXY = null;

  function C(){ var r = stage.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; }
  function apply(){
    if(!wrap) return;
    wrap.style.transform = "translate3d(" + tx + "px," + ty + "px,0) scale(" + s + ")";
    wrap.classList.toggle("zoomed", s > 1.02);
    if(hud){
      var on = s > 1.02;
      hud.classList.toggle("on", on);
      if(on && hudVal) hudVal.textContent = "×" + (Math.round(s * 10) / 10).toFixed(1);
    }
  }
  function clamp(){
    if(!canvas) return;
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var cw = canvas.offsetWidth * s, ch = canvas.offsetHeight * s;
    var mx = Math.max(0, (cw - sw) / 2) + 24, my = Math.max(0, (ch - sh) / 2) + 24;
    tx = Math.max(-mx, Math.min(mx, tx));
    ty = Math.max(-my, Math.min(my, ty));
    if(s <= 1.02){ s = 1; tx = 0; ty = 0; }
  }
  function reset(){ s = 1; tx = 0; ty = 0; apply(); }
  function zoomAt(k, px, py){
    var c = C(), ns = Math.max(1, Math.min(MAX, s * k));
    if(ns === s) return;
    var kk = ns / s;
    tx = (1 - kk) * (px - c.x) + kk * tx;
    ty = (1 - kk) * (py - c.y) + kk * ty;
    s = ns; clamp(); apply();
  }
  function enabled(){ return !stage.classList.contains("cropmode") && canvas && canvas.style.display !== "none"; }

  function down(e){
    if(!enabled()) return;
    pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if(pts.size === 2){
      var a = Array.from(pts.values());
      gesture = {
        d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1,
        m0: {x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2},
        s0: s, t0: {x: tx, y: ty}, content: null
      };
      var c = C();
      gesture.content = {
        x: (gesture.m0.x - c.x - tx) / s,
        y: (gesture.m0.y - c.y - ty) / s
      };
    } else if(pts.size === 1){
      gesture = {one: true, x0: e.clientX, y0: e.clientY, t0: {x: tx, y: ty}, moved: 0};
    }
  }
  function move(e){
    if(!pts.has(e.pointerId) || !enabled()) return;
    pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if(pts.size >= 2 && gesture && gesture.content){
      var a = Array.from(pts.values());
      var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      var m = {x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2};
      var c = C(), ns = Math.max(1, Math.min(MAX, gesture.s0 * (d / gesture.d0)));
      s = ns;
      tx = m.x - c.x - ns * gesture.content.x;
      ty = m.y - c.y - ns * gesture.content.y;
      clamp(); apply();
      if(e.cancelable) e.preventDefault();
    } else if(pts.size === 1 && gesture && gesture.one){
      var dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
      gesture.moved = Math.max(gesture.moved, Math.abs(dx) + Math.abs(dy));
      if(s > 1.02 && !stage.classList.contains("brushing")){
        tx = gesture.t0.x + dx; ty = gesture.t0.y + dy;
        clamp(); apply();
        if(e.cancelable) e.preventDefault();
      }
    }
  }
  function up(e){
    if(!pts.has(e.pointerId)) return;
    var wasOne = pts.size === 1, moved = gesture && gesture.moved;
    pts.delete(e.pointerId);
    if(pts.size === 1){
      var rest = Array.from(pts.entries())[0];
      gesture = {one: true, x0: rest[1].x, y0: rest[1].y, t0: {x: tx, y: ty}, moved: 99};
      return;
    }
    if(pts.size === 0){
      gesture = null;
      w.dispatchEvent(new CustomEvent("zoomchange", {detail: {s: s}}));
      if(wasOne && (moved || 0) < 12 && enabled() && !stage.classList.contains("brushing")){
        var now = Date.now();
        if(now - lastTap < 320 && lastTapXY && Math.hypot(e.clientX - lastTapXY.x, e.clientY - lastTapXY.y) < 30){
          lastTap = 0;
          if(s > 1.02) reset(); else zoomAt(2.6, e.clientX, e.clientY);
        } else {
          lastTap = now; lastTapXY = {x: e.clientX, y: e.clientY};
        }
      }
    }
  }
  var wtimer = null;
  function wheel(e){
    if(!enabled()) return;
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY);
    clearTimeout(wtimer);
    wtimer = setTimeout(function(){ w.dispatchEvent(new CustomEvent("zoomchange", {detail: {s: s}})); }, 180);
  }

  function init(){
    wrap = document.getElementById("zoomwrap");
    stage = document.getElementById("stage");
    canvas = document.getElementById("preview");
    hud = document.getElementById("zhud");
    hudVal = document.getElementById("zhudVal");
    if(!wrap || !stage) return;
    wrap.addEventListener("pointerdown", down);
    wrap.addEventListener("pointermove", move, {passive: false});
    wrap.addEventListener("pointerup", up);
    wrap.addEventListener("pointercancel", up);
    wrap.addEventListener("wheel", wheel, {passive: false});
    var rb = document.getElementById("zhudReset");
    if(rb) rb.addEventListener("click", function(e){
      e.stopPropagation(); reset();
      w.dispatchEvent(new CustomEvent("zoomchange", {detail: {s: 1}}));
    });
    document.addEventListener("keydown", function(e){
      var t = e.target, tg = (t && t.tagName || "").toLowerCase();
      if(tg === "input" || tg === "textarea" || tg === "select" || (t && t.isContentEditable)) return;   /* v2: متكبّرش وانت بتكتب */
      if(e.key === "0" && (e.ctrlKey || e.metaKey)){ e.preventDefault(); reset(); }
      else if(e.key === "+" || e.key === "=") zoomAt(1.25, stage.getBoundingClientRect().left + stage.clientWidth / 2, stage.getBoundingClientRect().top + stage.clientHeight / 2);
      else if(e.key === "-") zoomAt(0.8, stage.getBoundingClientRect().left + stage.clientWidth / 2, stage.getBoundingClientRect().top + stage.clientHeight / 2);
    });
  }
  w.ZOOM = {init: init, reset: reset, zoomAt: zoomAt};
})(window);
