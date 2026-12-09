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
    var gb = 1 + Math.round(((a.grainSize || 0) / 100) * Math.min(w, h) / 300);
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
        if(grain){
          var gx0 = (x / gb) | 0, gy0 = (y / gb) | 0;
          var hsh = (gx0 * 374761393 + gy0 * 668265263 + (y & 3)) | 0;
          hsh = ((hsh ^ (hsh >> 13)) * 1274126177) | 0;
          var nz = ((hsh & 2047) / 2047) - 0.5;
          var lum0 = 0.299*r + 0.587*g + 0.114*b;
          var lw = 0.35 + 0.65 * (1 - Math.min(1, Math.max(0, lum0 / 255)));
          var n = nz * grain * 70 * lw;
          r += n; g += n; b += n;
        }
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

  /* ---------- منحنيات الدرجات (RGB + كل قناة) ---------- */
  function cvTable(pts){
    if(!pts || pts.length < 2) return null;
    var p = pts.slice().sort(function(a, b){ return a[0] - b[0]; });
    var n = p.length, t = new Uint8Array(256), i, k;
    for(i = 0; i < 256; i++){
      var v;
      if(i <= p[0][0]) v = p[0][1];
      else if(i >= p[n - 1][0]) v = p[n - 1][1];
      else {
        for(k = 0; k < n - 1; k++){ if(i >= p[k][0] && i <= p[k + 1][0]) break; }
        var x0 = p[k][0], x1 = p[k + 1][0], y0 = p[k][1], y1 = p[k + 1][1];
        var h = x1 - x0, f = h ? (i - x0) / h : 0;
        var m0 = k > 0 ? (y1 - p[k - 1][1]) / Math.max(1, x1 - p[k - 1][0]) : (y1 - y0) / Math.max(1, h);
        var m1 = k + 2 < n ? (p[k + 2][1] - y0) / Math.max(1, p[k + 2][0] - x0) : (y1 - y0) / Math.max(1, h);
        var f2 = f * f, f3 = f2 * f;
        v = (2 * f3 - 3 * f2 + 1) * y0 + (f3 - 2 * f2 + f) * h * m0 + (-2 * f3 + 3 * f2) * y1 + (f3 - f2) * h * m1;
      }
      t[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return t;
  }
  function cvCompose(master, ch){
    if(!master) return ch;
    if(!ch) return master;
    var t = new Uint8Array(256);
    for(var i = 0; i < 256; i++) t[i] = ch[master[i]];
    return t;
  }
  function cvBuild(g){
    if(!g) return null;
    var m = cvTable(g.m);
    var r = cvCompose(m, cvTable(g.r)), gg = cvCompose(m, cvTable(g.g)), b = cvCompose(m, cvTable(g.b));
    if(!r && !gg && !b) return null;
    return {r: r, g: gg, b: b};
  }

  /* ---------- LUT ثلاثي الأبعاد: درجات سينمائية/فيلم مولّدة هنا ---------- */
  var L3N = 33, L3CACHE = {};
  function l3clamp(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }
  function l3sat(r, g, b, k){
    var l = 0.299 * r + 0.587 * g + 0.114 * b;
    return [l + (r - l) * k, l + (g - l) * k, l + (b - l) * k];
  }
  function l3curve(x, a){ x = l3clamp(x); return x < 0.5 ? 0.5 * Math.pow(x * 2, a) : 1 - 0.5 * Math.pow((1 - x) * 2, a); }
  var L3DEF = {
    film_warm: function(r, g, b){
      var o = l3sat(r, g, b, 0.92);
      o[0] = l3curve(o[0], 1.08) * 1.03 + 0.012;
      o[1] = l3curve(o[1], 1.05) + 0.006;
      o[2] = l3curve(o[2], 0.98) * 0.985 + 0.018;
      o[0] += 0.035 * (1 - l3clamp(o[2])); o[2] += 0.02 * (1 - l3clamp(o[0]));
      return [l3clamp(o[0]), l3clamp(o[1]), l3clamp(o[2])];
    },
    cine_teal: function(r, g, b){
      var l = 0.299 * r + 0.587 * g + 0.114 * b;
      var sh = Math.max(0, 1 - l * 1.7), hi = Math.max(0, l * 1.35 - 0.35);
      var o = l3sat(r, g, b, 1.06);
      o[0] = o[0] + 0.10 * hi - 0.03 * sh;
      o[1] = o[1] + 0.03 * hi + 0.02 * sh;
      o[2] = o[2] - 0.06 * hi + 0.11 * sh;
      return [l3clamp(l3curve(o[0], 1.1)), l3clamp(l3curve(o[1], 1.06)), l3clamp(l3curve(o[2], 1.02))];
    },
    bleach: function(r, g, b){
      var o = l3sat(r, g, b, 0.45), c = 1.35;
      o[0] = (o[0] - 0.5) * c + 0.5 + 0.01;
      o[1] = (o[1] - 0.5) * c + 0.5;
      o[2] = (o[2] - 0.5) * c + 0.5 + 0.02;
      return [l3clamp(o[0]), l3clamp(o[1]), l3clamp(o[2])];
    },
    matte_fade: function(r, g, b){
      var o = l3sat(r, g, b, 0.88), lift = 0.055, gain = 0.955;
      o[0] = o[0] * gain + lift + 0.012;
      o[1] = o[1] * gain + lift + 0.008;
      o[2] = o[2] * gain + lift + 0.028;
      return [l3clamp(o[0]), l3clamp(o[1]), l3clamp(o[2])];
    },
    golden: function(r, g, b){
      var o = l3sat(r, g, b, 1.02);
      o[0] = l3curve(o[0] * 1.07, 1.02) + 0.015;
      o[1] = l3curve(o[1] * 1.02, 1.0) + 0.006;
      o[2] = l3curve(o[2] * 0.9, 1.06);
      return [l3clamp(o[0]), l3clamp(o[1]), l3clamp(o[2])];
    },
    night_blue: function(r, g, b){
      var o = l3sat(r, g, b, 0.9);
      var l = 0.299 * r + 0.587 * g + 0.114 * b;
      var sh = Math.max(0, 1 - l * 2);
      o[0] = o[0] * 0.94;
      o[1] = o[1] * 0.98 + 0.01 * sh;
      o[2] = o[2] * 1.06 + 0.05 * sh;
      return [l3clamp(l3curve(o[0], 1.12)), l3clamp(l3curve(o[1], 1.08)), l3clamp(l3curve(o[2], 1.0))];
    },
    noir: function(r, g, b){
      var l = 0.299 * r + 0.587 * g + 0.114 * b, v = l3curve(l, 1.25);
      return [l3clamp(v * 1.01), l3clamp(v), l3clamp(v * 1.03)];
    },
    portra: function(r, g, b){
      var o = l3sat(r, g, b, 0.94);
      var l = 0.299 * r + 0.587 * g + 0.114 * b;
      var skin = Math.max(0, Math.min(1, (r - b) * 2.2)) * Math.max(0, 1 - Math.abs(l - 0.62) * 1.6);
      o[0] = l3curve(o[0], 1.02) + 0.02 * skin;
      o[1] = l3curve(o[1], 1.0) + 0.008 * skin;
      o[2] = l3curve(o[2], 1.03) + 0.03 * (1 - skin) * 0.5;
      return [l3clamp(o[0]), l3clamp(o[1]), l3clamp(o[2])];
    }
  };
  function l3table(id){
    if(L3CACHE[id]) return L3CACHE[id];
    var fn = L3DEF[id];
    if(!fn) return null;
    var N = L3N, t = new Uint8Array(N * N * N * 3), i = 0;
    for(var bi = 0; bi < N; bi++) for(var gi = 0; gi < N; gi++) for(var ri = 0; ri < N; ri++){
      var o = fn(ri / (N - 1), gi / (N - 1), bi / (N - 1));
      t[i++] = o[0] * 255 + 0.5;
      t[i++] = o[1] * 255 + 0.5;
      t[i++] = o[2] * 255 + 0.5;
    }
    L3CACHE[id] = t;
    return t;
  }

  /* ---------- تحديد جزئي: تدرّج خطي / دائري / فرشاة ---------- */
  function maskBuild(g, w, h){
    var m = new Uint8Array(w * h), x, y, i;
    if(!g) return m;
    var f = (g.feather == null ? 40 : g.feather) / 100;
    if(g.type === "lin" && g.a && g.b){
      var ax = g.a.x * w, ay = g.a.y * h, bx = g.b.x * w, by = g.b.y * h;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      if(L2 > 1){
        for(y = 0; y < h; y++){
          for(x = 0; x < w; x++){
            var p = ((x - ax) * dx + (y - ay) * dy) / L2;
            var v = f < 0.01 ? (p < 0.5 ? 0 : 1) : (p - 0.5) / (f * 0.5) + 0.5;
            v = v < 0 ? 0 : v > 1 ? 1 : v;
            v = v * v * (3 - 2 * v);
            m[y * w + x] = (v * 255) | 0;
          }
        }
      }
    } else if(g.type === "rad" && g.c){
      var cx = g.c.x * w, cy = g.c.y * h, R = Math.max(2, (g.r || 0.3) * Math.min(w, h));
      var soft = Math.max(1, f * R);
      for(y = 0; y < h; y++){
        for(x = 0; x < w; x++){
          var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
          var v2 = (R - d) / soft + 1;
          v2 = v2 < 0 ? 0 : v2 > 1 ? 1 : v2;
          v2 = v2 * v2 * (3 - 2 * v2);
          m[y * w + x] = (v2 * 255) | 0;
        }
      }
    } else if(g.type === "brush" && g.strokes && g.strokes.length){
      for(i = 0; i < g.strokes.length; i++){
        var s = g.strokes[i];
        var sx = s[0] * w, sy = s[1] * h, sr = Math.max(1, s[2] * Math.min(w, h));
        var x0 = Math.max(0, Math.floor(sx - sr)), x1 = Math.min(w - 1, Math.ceil(sx + sr));
        var y0 = Math.max(0, Math.floor(sy - sr)), y1 = Math.min(h - 1, Math.ceil(sy + sr));
        for(y = y0; y <= y1; y++){
          for(x = x0; x <= x1; x++){
            var dd = Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy));
            if(dd <= sr){
              var vv = 1 - dd / sr;
              vv = vv * vv * (3 - 2 * vv);
              var idx = y * w + x, val = (vv * 255) | 0;
              if(m[idx] < val) m[idx] = val;
            }
          }
        }
      }
    }
    if(g.invert){ for(i = 0; i < m.length; i++) m[i] = 255 - m[i]; }
    return m;
  }

  function grade(data, w, h, g){
    if(!g) return;
    var d = data.data, i, n = w * h * 4;
    var lut = g.tone ? buildLUT(g.tone) : null;
    var hue = g.hue && g.hue.length ? g.hue : null;
    var soft = g.soft || null;
    var sc = soft ? soft.c : null, sa = soft ? soft.a : 0;
    var lift = g.lift || null, gain = g.gain || null;
    var cvt = g.cv ? cvBuild(g.cv) : null;
    var l3 = g.lut3 ? l3table(g.lut3) : null;
    var l3a = (g.lutAmt == null ? 1 : Math.max(0, Math.min(1, g.lutAmt)));
    var N3 = L3N - 1;
    for(i = 0; i < n; i += 4){
      var r = d[i], gg = d[i+1], b = d[i+2];
      if(cvt){ r = cvt.r[r|0]; gg = cvt.g[gg|0]; b = cvt.b[b|0]; }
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
      if(l3){
        var rf = (r < 0 ? 0 : r > 255 ? 255 : r) / 255 * N3;
        var gf = (gg < 0 ? 0 : gg > 255 ? 255 : gg) / 255 * N3;
        var bf = (b < 0 ? 0 : b > 255 ? 255 : b) / 255 * N3;
        var r0 = rf | 0, g0 = gf | 0, b0 = bf | 0;
        var r1 = r0 < N3 ? r0 + 1 : r0, g1 = g0 < N3 ? g0 + 1 : g0, b1 = b0 < N3 ? b0 + 1 : b0;
        var fr = rf - r0, fg2 = gf - g0, fb = bf - b0;
        var i000 = ((b0 * L3N + g0) * L3N + r0) * 3, i100 = i000 + 3;
        var i010 = ((b0 * L3N + g1) * L3N + r0) * 3, i110 = i010 + 3;
        var i001 = ((b1 * L3N + g0) * L3N + r0) * 3, i101 = i001 + 3;
        var i011 = ((b1 * L3N + g1) * L3N + r0) * 3, i111 = i011 + 3;
        for(var ch = 0; ch < 3; ch++){
          var q00 = l3[i000 + ch] + (l3[i100 + ch] - l3[i000 + ch]) * fr;
          var q10 = l3[i010 + ch] + (l3[i110 + ch] - l3[i010 + ch]) * fr;
          var q01 = l3[i001 + ch] + (l3[i101 + ch] - l3[i001 + ch]) * fr;
          var q11 = l3[i011 + ch] + (l3[i111 + ch] - l3[i011 + ch]) * fr;
          var q0 = q00 + (q10 - q00) * fg2;
          var q1 = q01 + (q11 - q01) * fg2;
          var v = q0 + (q1 - q0) * fb;
          if(ch === 0) r = r + (v - r) * l3a;
          else if(ch === 1) gg = gg + (v - gg) * l3a;
          else b = b + (v - b) * l3a;
        }
      }
      d[i] = r; d[i+1] = gg; d[i+2] = b;
    }
    if(g.mask && g.maskAdj && g.mask.type && g.mask.type !== "off"){
      var mk = maskBuild(g.mask, w, h), A = g.maskAdj;
      var ex = Math.pow(2, (A.exposure || 0) / 100);
      var ct = 1 + (A.contrast || 0) / 100, st = 1 + (A.sat || 0) / 100, tp = (A.temp || 0) * 0.24;
      for(i = 0; i < n; i += 4){
        var kk = mk[i >> 2];
        if(!kk) continue;
        kk /= 255;
        var r0 = d[i], g0 = d[i+1], b0 = d[i+2];
        var lr = r0 * ex, lg = g0 * ex, lb = b0 * ex;
        lr = (lr - 128) * ct + 128; lg = (lg - 128) * ct + 128; lb = (lb - 128) * ct + 128;
        var lm = 0.299 * lr + 0.587 * lg + 0.114 * lb;
        lr = lm + (lr - lm) * st; lg = lm + (lg - lm) * st; lb = lm + (lb - lm) * st;
        lr += tp; lb -= tp;
        d[i] = r0 + (lr - r0) * kk;
        d[i+1] = g0 + (lg - g0) * kk;
        d[i+2] = b0 + (lb - b0) * kk;
      }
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

  root.PIPELINE = {cvTable: cvTable, maskBuild: maskBuild, adjustPixels: adjustPixels, boxBlur: boxBlur, detailPass: detailPass, grade: grade, makeCanvas: makeCanvas,
    upscaleCanvas: upscaleCanvas, upscaleDetail: upscaleDetail, upscaleApply: upscaleApply};
})(typeof self !== "undefined" ? self : this);
