/* محرر الصور — خط معالجة البكسل. يشتغل في الصفحة وفي الـ worker. */
(function(root){
  "use strict";
  function makeCanvas(w, h){
    if(typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    var c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  }
  function adjustPixels(data, w, h, a, tn){
    var d = data.data;
    var exp = Math.pow(2, a.exposure/50);
    var br = a.brightness * 1.2;
    var ct = a.contrast/100;
    var sh = a.shadows/100, hi = a.highlights/100;
    var tp = a.temp, tnt = a.tint;
    var vib = a.vibrance/100, sat = a.saturation/100;
    var fade = a.fade/100, vig = a.vignette/100, grain = a.grain/100;
    if(exp === 1 && !br && !ct && !sh && !hi && !tp && !tnt && !vib && !sat && !fade && !vig && !grain && !tn) return;
    var cx = (w-1)/2, cy = (h-1)/2, maxR = Math.sqrt(cx*cx + cy*cy) || 1;
    var xf = new Float32Array(w), x;
    for(x=0; x<w; x++){ var dx = x - cx; xf[x] = dx*dx; }
    for(var y=0; y<h; y++){
      var dy = y - cy, dy2 = dy*dy, row = y*w;
      for(x=0; x<w; x++){
        var i = (row + x) * 4;
        var r = d[i], g = d[i+1], b = d[i+2];
        if(exp !== 1){ r *= exp; g *= exp; b *= exp; }
        if(br){ r += br; g += br; b += br; }
        if(ct){ var f = 1 + ct; r = (r-128)*f + 128; g = (g-128)*f + 128; b = (b-128)*f + 128; }
        if(sh || hi){
          var l = 0.299*r + 0.587*g + 0.114*b;
          if(sh){ var m = 1 - Math.min(1, Math.max(0, l/110)); var add = sh*70*m; r += add; g += add; b += add; }
          if(hi){ var m2 = Math.min(1, Math.max(0, (l-120)/115)); var add2 = hi*75*m2; r += add2; g += add2; b += add2; }
        }
        if(tp){ r += tp*0.55; b -= tp*0.55; }
        if(tnt){ r += tnt*0.3; b += tnt*0.3; g -= tnt*0.4; }
        if(vib || sat){
          var l2 = 0.299*r + 0.587*g + 0.114*b;
          var mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
          var mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
          var s = mx > 0 ? (mx - mn)/mx : 0;
          var amt = sat + vib*(1-s);
          if(amt){ r = l2 + (r-l2)*(1+amt); g = l2 + (g-l2)*(1+amt); b = l2 + (b-l2)*(1+amt); }
        }
        if(fade){ r += (255-r)*fade*0.18; g += (255-g)*fade*0.18; b += (255-b)*fade*0.18; }
        if(tn){
          var lt = (0.299*r + 0.587*g + 0.114*b)/255; if(lt < 0) lt = 0; else if(lt > 1) lt = 1;
          var wsd = (1-lt)*tn.amt, whl = lt*tn.amt;
          r += (tn.s[0]-r)*wsd + (tn.h[0]-r)*whl;
          g += (tn.s[1]-g)*wsd + (tn.h[1]-g)*whl;
          b += (tn.s[2]-b)*wsd + (tn.h[2]-b)*whl;
        }
        if(vig){
          var dist = Math.sqrt(xf[x] + dy2)/maxR;
          var v = 1 - vig*0.9*Math.pow(Math.max(0, (dist-0.45))/0.55, 2);
          r *= v; g *= v; b *= v;
        }
        if(grain){ var n = (Math.random()-0.5)*grain*46; r += n; g += n; b += n; }
        d[i] = r; d[i+1] = g; d[i+2] = b;
      }
    }
  }

  function boxBlur(src, w, h, r){
    var tmp = new Uint8ClampedArray(src.length);
    var out = new Uint8ClampedArray(src.length);
    var i, x, y, k, xx, yy, sumR, sumG, sumB, c, n = 2*r + 1;
    for(y=0; y<h; y++){
      for(x=0; x<w; x++){
        sumR = sumG = sumB = 0;
        for(k=-r; k<=r; k++){
          xx = x + k; if(xx < 0) xx = 0; else if(xx >= w) xx = w-1;
          i = (y*w + xx)*4;
          sumR += src[i]; sumG += src[i+1]; sumB += src[i+2];
        }
        i = (y*w + x)*4;
        tmp[i] = sumR/n; tmp[i+1] = sumG/n; tmp[i+2] = sumB/n; tmp[i+3] = 255;
      }
    }
    for(y=0; y<h; y++){
      for(x=0; x<w; x++){
        sumR = sumG = sumB = 0;
        for(k=-r; k<=r; k++){
          yy = y + k; if(yy < 0) yy = 0; else if(yy >= h) yy = h-1;
          i = (yy*w + x)*4;
          sumR += tmp[i]; sumG += tmp[i+1]; sumB += tmp[i+2];
        }
        i = (y*w + x)*4;
        out[i] = sumR/n; out[i+1] = sumG/n; out[i+2] = sumB/n; out[i+3] = 255;
      }
    }
    return out;
  }

  function detailPass(ctx, w, h, a){
    if(!a.clarity && !a.smooth && !a.sharpen) return;
    var img = ctx.getImageData(0, 0, w, h), d = img.data, i;
    if(a.clarity){
      var bl = boxBlur(d, w, h, 2), k = a.clarity/100*1.1;
      for(i=0; i<d.length; i+=4){
        d[i]   = d[i]   + (d[i]  -bl[i]  )*k;
        d[i+1] = d[i+1] + (d[i+1]-bl[i+1])*k;
        d[i+2] = d[i+2] + (d[i+2]-bl[i+2])*k;
      }
    }
    if(a.sharpen){
      var bl3 = boxBlur(d, w, h, 1), k3 = a.sharpen/100*1.6;
      for(i=0; i<d.length; i+=4){
        d[i]   = d[i]   + (d[i]  -bl3[i]  )*k3;
        d[i+1] = d[i+1] + (d[i+1]-bl3[i+1])*k3;
        d[i+2] = d[i+2] + (d[i+2]-bl3[i+2])*k3;
      }
    }
    if(a.smooth){
      var bl2 = boxBlur(d, w, h, 3), m = Math.min(1, a.smooth/100)*0.75;
      for(i=0; i<d.length; i+=4){
        d[i]   = d[i]  *(1-m) + bl2[i]  *m;
        d[i+1] = d[i+1]*(1-m) + bl2[i+1]*m;
        d[i+2] = d[i+2]*(1-m) + bl2[i+2]*m;
      }
    }
    ctx.putImageData(img, 0, 0);
  }


  /* ---- منحنى درجات (LUT) + مناطق الصبغة + دمج سوفت-لايت، في مروور واحد ---- */
  function buildLUT(pts){
    var lut = new Uint8ClampedArray(256), i, k, a, b, t, o;
    if(!pts || !pts.length) return null;
    pts = pts.slice().sort(function(p, q){ return p[0] - q[0]; });
    for(i = 0; i < 256; i++){
      if(i <= pts[0][0]){ o = pts[0][1] + (i - pts[0][0]) * ((pts[0][1] - 0) / Math.max(1, pts[0][0])) * 0; o = pts[0][1] + (i - pts[0][0]) * 0.6; }
      else if(i >= pts[pts.length-1][0]) o = pts[pts.length-1][1];
      else {
        for(k = 0; k < pts.length - 1; k++){
          a = pts[k]; b = pts[k+1];
          if(i >= a[0] && i <= b[0]){ t = (i - a[0]) / Math.max(1, b[0] - a[0]); o = a[1] + (b[1] - a[1]) * t; break; }
        }
      }
      lut[i] = o < 0 ? 0 : o > 255 ? 255 : o;
    }
    return lut;
  }

  function grade(data, w, h, g){
    if(!g) return;
    var d = data.data, i, n = w * h * 4;
    var lut = g.tone ? buildLUT(g.tone) : null;
    var hue = g.hue && g.hue.length ? g.hue : null;
    var soft = g.soft || null;
    var sc = soft ? soft.c : null, sa = soft ? soft.a : 0;
    var lift = g.lift || null, gain = g.gain || null;
    for(i = 0; i < n; i += 4){
      var r = d[i], gg = d[i+1], b = d[i+2];
      if(lut){ r = lut[r|0]; gg = lut[gg|0]; b = lut[b|0]; }
      if(hue){
        var mx = r > gg ? (r > b ? r : b) : (gg > b ? gg : b);
        var mn = r < gg ? (r < b ? r : b) : (gg < b ? gg : b);
        var dl = mx - mn;
        if(dl > 4){
          var hv;
          if(mx === r) hv = 60 * (((gg - b) / dl) % 6);
          else if(mx === gg) hv = 60 * ((b - r) / dl + 2);
          else hv = 60 * ((r - gg) / dl + 4);
          if(hv < 0) hv += 360;
          for(var k = 0; k < hue.length; k++){
            var bd = hue[k], dist = Math.abs(hv - bd.h);
            if(dist > 180) dist = 360 - dist;
            if(dist < bd.w){
              var f = (1 - dist / bd.w) * bd.amt * Math.min(1, dl / 60);
              if(f > 0){
                var sAmt = bd.sat || 0;
                var lum = 0.299*r + 0.587*gg + 0.114*b;
                r = lum + (r - lum) * (1 + sAmt * f);
                gg = lum + (gg - lum) * (1 + sAmt * f);
                b = lum + (b - lum) * (1 + sAmt * f);
                var sh = bd.lum || 0;
                r += sh * f * 255 * 0.35; gg += sh * f * 255 * 0.35; b += sh * f * 255 * 0.35;
                if(bd.shift){
                  var hx = bd.shift * f, cs = Math.cos(hx * Math.PI/180), sn = Math.sin(hx * Math.PI/180);
                  var rr = r - lum, gg2 = gg - lum, bb = b - lum;
                  r = lum + rr*cs - gg2*sn*0.5; gg = lum + gg2*cs + rr*sn*0.5; b = bb + lum;
                }
              }
            }
          }
        }
      }
      if(lift){ r += lift[0] * (1 - r/255) * 0.6; gg += lift[1] * (1 - gg/255) * 0.6; b += lift[2] * (1 - b/255) * 0.6; }
      if(gain){ r += gain[0] * (r/255) * 0.6; gg += gain[1] * (gg/255) * 0.6; b += gain[2] * (b/255) * 0.6; }
      if(sa){
        var sr = r/255, sg = gg/255, sb = b/255;
        var lr = sc[0]/255, lg = sc[1]/255, lb = sc[2]/255;
        sr = sr + sa * ((1 - 2*lr) * sr * sr + 2 * lr * sr);
        sg = sg + sa * ((1 - 2*lg) * sg * sg + 2 * lg * sg);
        sb = sb + sa * ((1 - 2*lb) * sb * sb + 2 * lb * sb);
        r = sr*255; gg = sg*255; b = sb*255;
      }
      d[i] = r; d[i+1] = gg; d[i+2] = b;
    }
  }

  /* ---- رفع الجودة: تكبير متدرّج بخطوتين + تحسين تفاصيل ---- */
  function upscaleCanvas(src, factor){
    var cur = src, f = factor;
    while(f > 1.001){
      var step = f >= 2 ? 2 : f;
      var nw = Math.round(cur.width * step), nh = Math.round(cur.height * step);
      var n = makeCanvas(nw, nh), nc = n.getContext("2d");
      nc.imageSmoothingEnabled = true;
      nc.imageSmoothingQuality = "high";
      nc.drawImage(cur, 0, 0, nw, nh);
      cur = n;
      f = f / step;
    }
    return cur;
  }

  function upscaleDetail(img, w, h, p){
    var d = img.data, i, n = d.length;
    var dn = Math.min(100, Math.max(0, p.denoise || 0)) / 100;
    if(dn > 0){
      var bl = boxBlur(d, w, h, 1), thr = 24;
      for(i = 0; i < n; i += 4){
        var dr = d[i] - bl[i], dg = d[i+1] - bl[i+1], db = d[i+2] - bl[i+2];
        var diff = (dr < 0 ? -dr : dr) + (dg < 0 ? -dg : dg) + (db < 0 ? -db : db);
        var k = dn * (diff < thr ? 1 : Math.max(0, 1 - (diff - thr) / 42));
        if(k > 0){
          d[i]   = d[i]   * (1 - k) + bl[i]   * k;
          d[i+1] = d[i+1] * (1 - k) + bl[i+1] * k;
          d[i+2] = d[i+2] * (1 - k) + bl[i+2] * k;
        }
      }
    }
    var ct = Math.min(100, Math.max(0, p.contrast || 0)) / 100;
    if(ct > 0){
      var f2 = 1 + ct * 0.5;
      for(i = 0; i < n; i += 4){
        var r0 = (d[i] - 128) * f2 + 128, g0 = (d[i+1] - 128) * f2 + 128, b0 = (d[i+2] - 128) * f2 + 128;
        d[i] = r0 < 0 ? 0 : r0 > 255 ? 255 : r0;
        d[i+1] = g0 < 0 ? 0 : g0 > 255 ? 255 : g0;
        d[i+2] = b0 < 0 ? 0 : b0 > 255 ? 255 : b0;
      }
    }
    var amt = Math.min(100, Math.max(0, p.detail || 0)) / 100;
    if(amt > 0){
      var rad = Math.max(1, Math.round(Math.min(w, h) / 800));
      var bl2 = boxBlur(d, w, h, rad), k2 = amt * 1.45;
      for(i = 0; i < n; i += 4){
        var r1 = d[i]   + (d[i]   - bl2[i]  ) * k2;
        var g1 = d[i+1] + (d[i+1] - bl2[i+1]) * k2;
        var b1 = d[i+2] + (d[i+2] - bl2[i+2]) * k2;
        d[i] = r1 < 0 ? 0 : r1 > 255 ? 255 : r1;
        d[i+1] = g1 < 0 ? 0 : g1 > 255 ? 255 : g1;
        d[i+2] = b1 < 0 ? 0 : b1 > 255 ? 255 : b1;
      }
    }
  }

  function upscaleApply(srcCanvas, p){
    var f = p.factor > 1 ? p.factor : 1;
    var up = f > 1 ? upscaleCanvas(srcCanvas, f) : srcCanvas;
    var ctx = up.getContext("2d", {willReadFrequently: true});
    var img = ctx.getImageData(0, 0, up.width, up.height);
    upscaleDetail(img, up.width, up.height, p);
    ctx.putImageData(img, 0, 0);
    return up;
  }

  /* ---- مؤثرات إضافية للفلاتر الجديدة (v2): توهّج، تسريب ضوء، فصل ألوان، خطوط VHS، إطار ---- */
  /* fx = {glow, dream, leak:{x,y,c:[r,g,b],a}, chroma, scan, vig2:{a, c:[r,g,b]}}  — كل القيم من 0 لـ 1 تقريبًا */
  function fxPass(ctx, w, h, fx){
    if(!fx) return;
    var c = ctx.canvas, m = Math.min(w, h);
    if(fx.glow || fx.dream){
      var amt = (fx.glow || 0) + (fx.dream || 0);
      var g = makeCanvas(w, h), gx = g.getContext("2d");
      gx.filter = "blur(" + Math.max(1, m * (fx.dream ? 0.03 : 0.018)).toFixed(1) + "px) brightness(1.08)";
      gx.drawImage(c, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = fx.dream ? "soft-light" : "screen";
      ctx.globalAlpha = Math.min(0.85, amt * 0.6);
      ctx.drawImage(g, 0, 0);
      if(fx.dream){ ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = Math.min(0.5, fx.dream * 0.32); ctx.drawImage(g, 0, 0); }
      ctx.restore();
    }
    if(fx.leak && fx.leak.a){
      var L = fx.leak, lc = L.c || [255, 140, 60];
      var gr = ctx.createRadialGradient(w * L.x, h * L.y, 0, w * L.x, h * L.y, Math.max(w, h) * (L.r || 0.75));
      gr.addColorStop(0, "rgba(" + lc[0] + "," + lc[1] + "," + lc[2] + "," + Math.min(1, L.a).toFixed(3) + ")");
      gr.addColorStop(0.5, "rgba(" + lc[0] + "," + lc[1] + "," + lc[2] + "," + Math.min(1, L.a * 0.35).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
    if(fx.chroma){
      var off = Math.max(1, Math.round(m * 0.004 * fx.chroma * 2));
      var src = makeCanvas(w, h); src.getContext("2d").drawImage(c, 0, 0);
      var r = makeCanvas(w, h), rx = r.getContext("2d");
      rx.drawImage(src, -off, 0); rx.globalCompositeOperation = "multiply"; rx.fillStyle = "#ff0000"; rx.fillRect(0, 0, w, h);
      var b = makeCanvas(w, h), bx = b.getContext("2d");
      bx.drawImage(src, off, 0); bx.globalCompositeOperation = "multiply"; bx.fillStyle = "#00ffff"; bx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(r, 0, 0); ctx.drawImage(b, 0, 0);
      ctx.restore();
    }
    if(fx.scan){
      var step = Math.max(2, Math.round(h / 320));
      ctx.save(); ctx.globalAlpha = Math.min(0.5, fx.scan * 0.22); ctx.fillStyle = "#000";
      for(var y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, step);
      ctx.restore();
    }
    if(fx.vig2 && fx.vig2.a){
      var vc = fx.vig2.c || [0, 0, 0];
      var vg = ctx.createRadialGradient(w / 2, h / 2, m * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.55);
      vg.addColorStop(0, "rgba(" + vc + ",0)");
      vg.addColorStop(1, "rgba(" + vc + "," + Math.min(1, fx.vig2.a).toFixed(3) + ")");
      ctx.save(); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
  }
  function scaleFx(fx, k){
    if(!fx) return null;
    var o = {};
    Object.keys(fx).forEach(function(key){
      var v = fx[key];
      if(typeof v === "number") o[key] = v * k;
      else if(v && typeof v === "object"){ o[key] = Object.assign({}, v); if(typeof v.a === "number") o[key].a = v.a * k; }
    });
    return o;
  }

  root.PIPELINE = {adjustPixels: adjustPixels, boxBlur: boxBlur, detailPass: detailPass, grade: grade, makeCanvas: makeCanvas, fxPass: fxPass, scaleFx: scaleFx,
    upscaleCanvas: upscaleCanvas, upscaleDetail: upscaleDetail, upscaleApply: upscaleApply};
})(typeof self !== "undefined" ? self : this);
