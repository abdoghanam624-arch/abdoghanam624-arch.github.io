/* ================= وضع الفيديو: صوت + تصدير ================= */
(function(){
  "use strict";
  var $ = function(s){ return document.querySelector(s); };
  var $$ = function(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function toast(m, k){ try{ window.ABDO.toast(m, k); }catch(e){} }

  var AU = {
    track: null, buffer: null, dur: 0, start: 0, end: 0,
    vol: 100, fi: 0.5, fo: 0.5, loop: true, ctx: null, node: null, playing: false, use: true, showNC: false
  };
  function hasAu(){ return !!(AU.buffer && AU.use); }
  var SRC = "quran", results = [], reciters = null, surahNames = null, AUD_HOST = null;

  /* ---------- كاش الملفات (IndexedDB مع بديل في الذاكرة) ---------- */
  var memCache = {};
  var dbP = null;
  function db(){
    if(dbP) return dbP;
    dbP = new Promise(function(res){
      try{
        var rq = indexedDB.open("abdoVideo", 1);
        rq.onupgradeneeded = function(){ rq.result.createObjectStore("audio"); };
        rq.onsuccess = function(){ res(rq.result); };
        rq.onerror = function(){ res(null); };
      }catch(e){ res(null); }
    });
    return dbP;
  }
  function cacheGet(url){
    return db().then(function(d){
      if(!d) return memCache[url] || null;
      return new Promise(function(res){
        try{
          var t = d.transaction("audio", "readonly").objectStore("audio").get(url);
          t.onsuccess = function(){ res(t.result || memCache[url] || null); };
          t.onerror = function(){ res(memCache[url] || null); };
        }catch(e){ res(memCache[url] || null); }
      });
    });
  }
  function cachePut(url, blob){
    memCache[url] = blob;
    return db().then(function(d){
      if(!d) return;
      try{ d.transaction("audio", "readwrite").objectStore("audio").put(blob, url); }catch(e){}
    });
  }

  /* ---------- جلب وتفكيك الصوت ---------- */
  function actx(){
    if(!AU.ctx || AU.ctx.state === "closed") AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if(AU.ctx.state === "suspended") AU.ctx.resume();
    return AU.ctx;
  }
  function loadAudio(url, onProgress){
    return cacheGet(url).then(function(hit){
      if(hit){
        if(onProgress) onProgress(1, true);
        return hit;
      }
      return fetch(url, {mode: "cors"}).then(function(r){
        if(!r.ok) throw new Error("HTTP " + r.status);
        var total = +(r.headers.get("content-length") || 0);
        if(!r.body || !total) return r.blob();
        var reader = r.body.getReader(), chunks = [], got = 0;
        return new Promise(function(res, rej){
          (function pump(){
            reader.read().then(function(step){
              if(step.done){
                if(onProgress) onProgress(1, false);
                return res(new Blob(chunks, {type: r.headers.get("content-type") || "audio/mpeg"}));
              }
              chunks.push(step.value); got += step.value.length;
              if(onProgress) onProgress(Math.min(0.99, got / total), false);
              pump();
            }).catch(rej);
          })();
        });
      });
    });
  }
  function decodeBlob(blob){
    return blob.arrayBuffer().then(function(ab){
      return new Promise(function(res, rej){
        var ac = actx();
        var p = ac.decodeAudioData(ab, res, function(e){ rej(e || new Error("decode")); });
        if(p && p.then) p.then(res, rej);
      });
    });
  }

  /* ---------- البحث ---------- */
  function esc(s){ return String(s == null ? "" : s).replace(/[<>&"]/g, function(c){ return ({"<":"&lt;",">":"&gt;","&":"&amp;","\"":"&quot;"})[c]; }); }
  function stripTags(s){ return String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); }

  /* ---------- Audius: أغاني كاملة، من غير مفتاح ---------- */
  function audiusHost(){
    if(AUD_HOST) return Promise.resolve(AUD_HOST);
    return fetch("https://api.audius.co", {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      AUD_HOST = (j.data && j.data[0]) || "https://api.audius.co";
      return AUD_HOST;
    });
  }
  function searchAudius(term){
    return audiusHost().then(function(host){
      var u = host + "/v1/tracks/search?query=" + encodeURIComponent(term) + "&app_name=abdoedit&limit=20";
      return fetch(u, {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
        return (j.data || []).filter(function(t){ return t && t.id && t.is_streamable !== false; }).map(function(t){
          return {
            kind: "audius", id: t.id,
            title: t.title || "بدون اسم",
            sub: ((t.user && t.user.name) ? t.user.name : "Audius") + " · " + fmtT(t.duration || 0),
            dur: t.duration || 0,
            art: (t.artwork && (t.artwork["150x150"] || t.artwork["480x480"])) || "",
            lic: ""
          };
        });
      });
    });
  }
  /* ---------- مؤثرات صوتية: Openverse (Freesound وجيرها) ---------- */
  function searchSfx(term){
    var u = "https://api.openverse.org/v1/audio/?q=" + encodeURIComponent(term || "sound effect") + "&page_size=20" + (AU.showNC ? "" : "&license_type=commercial");
    return fetch(u, {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      return (j.results || []).map(function(a){
        return {
          kind: "sfx", id: a.id,
          title: a.title || "مؤثر",
          sub: (a.provider || "Openverse") + (a.duration ? " · " + fmtT(a.duration/1000) : ""),
          url: a.url, lic: a.license || "", creator: a.creator || ""
        };
      }).filter(function(x){ return !!x.url; });
    });
  }

  function searchArchive(term){
    var q = "mediatype:(audio) AND (licenseurl:(*creativecommons*) OR licenseurl:(*publicdomain*)) AND (title:(" + term + ") OR creator:(" + term + "))";
    var url = "https://archive.org/advancedsearch.php?q=" + encodeURIComponent(q) +
      "&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&fl%5B%5D=licenseurl&rows=10&page=1&output=json&sort%5B%5D=downloads+desc";
    return fetch(url, {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      var docs = (j.response && j.response.docs) || [];
      return docs.map(function(d){
        return {kind: "archive", id: d.identifier, title: String(d.title || d.identifier), sub: String(d.creator || "أرشيف الإنترنت"), lic: String(d.licenseurl || ""), url: null};
      });
    }).catch(function(){ return []; });
  }
  function searchCommons(term){
    var url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=" +
      encodeURIComponent("filetype:audio " + term) + "&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=LicenseShortName|Artist";
    return fetch(url, {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      var pages = j.query ? Object.keys(j.query.pages).map(function(k){ return j.query.pages[k]; }) : [];
      return pages.filter(function(p){ return p.imageinfo && p.imageinfo[0]; }).map(function(p){
        var ii = p.imageinfo[0], em = ii.extmetadata || {};
        return {kind: "commons", id: p.title, title: p.title.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""),
          sub: stripTags(em.Artist && em.Artist.value) || "ويكيميديا كومنز",
          lic: (em.LicenseShortName && em.LicenseShortName.value) || "", url: ii.url};
      });
    }).catch(function(){ return []; });
  }
  function loadReciters(){
    if(reciters) return Promise.resolve(reciters);
    return fetch("https://mp3quran.net/api/v3/reciters?language=ar", {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      reciters = (j.reciters || []).map(function(rc){
        var m = (rc.moshaf || [])[0] || {};
        return {id: rc.id, name: rc.name, server: m.server || "", moshaf: m.name || "", total: m.surah_total || 114};
      }).filter(function(x){ return x.server; });
      return reciters;
    }).catch(function(){ return []; });
  }
  function loadSurahNames(){
    if(surahNames) return Promise.resolve(surahNames);
    return fetch("https://api.alquran.cloud/v1/surah", {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      surahNames = (j.data || []).map(function(s){ return {n: s.number, name: s.name}; });
      return surahNames;
    }).catch(function(){
      surahNames = [];
      for(var i = 1; i <= 114; i++) surahNames.push({n: i, name: "سورة " + i});
      return surahNames;
    });
  }

  /* ---------- الرخص: NC (غير تجاري) بتستخبى افتراضيًا لأن الصفحة هدفها الربح ---------- */
  function isNC(l){ return /(^|[^a-z])nc([^a-z]|$)|by-nc|noncommercial|non-commercial/i.test(String(l || "")); }
  function licOK(r){ return r.kind === "quran" || r.kind === "local" || AU.showNC || !isNC(r.lic); }
  /* ---------- عرض النتائج ---------- */
  function renderResults(){
    var box = $("#auResults");
    if(!box) return;
    if(!results.length){ box.innerHTML = ""; return; }
    box.innerHTML = results.map(function(r, i){
      return '<button type="button" class="aurow" data-i="' + i + '">' +
        '<span class="aumain"><b>' + esc(r.title) + '</b><i>' + esc(r.sub) + '</i></span>' +
        '<span class="aubadge">' + ({quran: "قرآن", commons: "ويكيميديا", sfx: "مؤثر", archive: "أرشيف"}[r.kind] || "أرشيف") + '</span>' +
        (r.kind === "quran" ? "" : '<span class="aulic' + (isNC(r.lic) ? ' nc' : '') + '">' + esc(r.lic ? shortLic(r.lic) : "رخصة مش واضحة") + '</span>') +
        '</button>';
    }).join("");
  }
  function shortLic(l){
    var s = String(l);
    if(/by-nc-nd/i.test(s)) return "CC BY-NC-ND";
    if(/by-nc/i.test(s)) return "CC BY-NC";
    if(/by-sa/i.test(s)) return "CC BY-SA";
    if(/by/i.test(s)) return "CC BY";
    if(/publicdomain|zero|pd/i.test(s)) return "ملكية عامة";
    return s.length > 22 ? s.slice(0, 22) + "…" : s;
  }
  function licLine(r){
    var SRCNAME = {quran: "مكتبة mp3quran", commons: "ويكيميديا كومنز", audius: "Audius", sfx: "Openverse / " + (r.creator || "Freesound"), archive: "أرشيف الإنترنت"};
    var base = "المصدر: " + (SRCNAME[r.kind] || "أرشيف الإنترنت");
    var lic = r.lic ? " · الترخيص: " + shortLic(r.lic) : "";
    var need = /by|cc/i.test(r.lic || "") ? " · لازم تذكر اسم صاحب العمل في البوست" : "";
    if(isNC(r.lic)) need += " · ممنوع في محتوى بيكسب فلوس (NC)";
    if(r.kind === "quran") need = " · اذكر اسم القارئ في البوست";
    if(r.kind === "local") return "المصدر: ملف من موبايلك (" + (r.sub || "") + "). لو أغنية أو صوت تيك توك عليه حقوق، المنصة ممكن تكتم الفيديو أو توقف الربح.";
    return base + lic + need;
  }

  /* ---------- اختيار مقطع ---------- */
  function pickResult(r){
    var box = $("#auNow");
    $("#auName").textContent = r.title + " — " + r.sub;
    $("#auLic").textContent = licLine(r);
    box.hidden = false;
    var status = $("#auGo");
    status.disabled = true; status.textContent = "بيحمّل…";
    var urlP = r.kind === "audius"
      ? audiusHost().then(function(h){ return h + "/v1/tracks/" + encodeURIComponent(r.id) + "/stream?app_name=abdoedit"; })
      : (r.url ? Promise.resolve(r.url) : resolveArchiveUrl(r.id));
    urlP.then(function(url){
      if(!url) throw new Error("nofile");
      r.url = url;
      return loadAudio(url, function(p){ status.textContent = "بيحمّل " + Math.round(p * 100) + "%"; }).then(function(blob){
        cachePut(url, blob);
        return decodeBlob(blob).then(function(buf){
          AU.buffer = buf; AU.dur = buf.duration; AU.track = r;
          AU.start = 0; AU.end = buf.duration;
          syncTrimUI();
          drawWave();
          toast("الصوت جاهز · " + fmtT(buf.duration), "ok");
        });
      });
    }).catch(function(e){
      toast("مش قادر أحمّل الملف ده — جرّب نتيجة تانية", "err");
    }).then(function(){
      status.disabled = false; status.textContent = "دوّر";
    });
  }
  function resolveArchiveUrl(id){
    return fetch("https://archive.org/metadata/" + encodeURIComponent(id), {mode: "cors"}).then(function(r){ return r.json(); }).then(function(j){
      var files = (j.files || []).filter(function(f){ return /\.(mp3|m4a|ogg|wav)$/i.test(f.name) && (+f.size || 0) < 12000000; });
      files.sort(function(a, b){ return (/\.mp3$/i.test(b.name) ? 1 : 0) - (/\.mp3$/i.test(a.name) ? 1 : 0) || (+a.size || 0) - (+b.size || 0); });
      if(!files.length) return null;
      return "https://archive.org/download/" + encodeURIComponent(id) + "/" + encodeURIComponent(files[0].name);
    }).catch(function(){ return null; });
  }

  function fmtT(s){
    s = Math.max(0, s || 0);
    var m = Math.floor(s / 60), r = Math.round(s - m * 60);
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function syncTrimUI(){
    $("#vauA").textContent = fmtT(AU.start);
    $("#vauB").textContent = fmtT(AU.end);
    $("#auStart").value = AU.dur ? Math.round(AU.start / AU.dur * 1000) : 0;
    $("#auEnd").value = AU.dur ? Math.round(AU.end / AU.dur * 1000) : 1000;
    $("#vauVol").textContent = AU.vol + "%";
    drawWave();
  }
  function drawWave(){
    var c = $("#auWave");
    if(!c) return;
    var w = Math.max(120, c.clientWidth || 260);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round(64 * dpr);
    c.style.height = "64px";
    var g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "rgba(255,255,255,.06)";
    g.fillRect(0, 0, c.width, c.height);
    if(!AU.buffer) return;
    var data = AU.buffer.getChannelData(0), n = c.width, step = Math.max(1, Math.floor(data.length / n));
    var mid = c.height / 2;
    for(var x = 0; x < n; x++){
      var peak = 0;
      for(var i = 0; i < step; i += 8){ var v = Math.abs(data[x * step + i] || 0); if(v > peak) peak = v; }
      var h = Math.max(1, peak * mid * 0.95);
      var t = x / n;
      g.fillStyle = (t >= AU.start / AU.dur && t <= AU.end / AU.dur) ? "#6E8BFF" : "rgba(255,255,255,.18)";
      g.fillRect(x, mid - h, 1, h * 2);
    }
  }

  /* ---------- تشغيل تجريبي ---------- */
  function stopPreview(){
    try{ if(AU.node){ AU.node.stop(); } }catch(e){}
    AU.node = null; AU.playing = false;
  }
  function playPreview(){
    if(!AU.buffer) return;
    stopPreview();
    var ac = actx();
    var s = ac.createBufferSource();
    s.buffer = AU.buffer;
    var g = ac.createGain();
    g.gain.value = AU.vol / 100;
    s.connect(g); g.connect(ac.destination);
    s.start(0, AU.start, Math.max(0.2, Math.min(AU.end - AU.start, 20)));
    AU.node = s; AU.playing = true;
    s.onended = function(){ AU.playing = false; };
  }

  /* ---------- ربط عناصر الصوت ---------- */
  function bindAudio(){
    if(!$("#auGo")) return;
    $$("#auSrcSeg button").forEach(function(b){
      b.addEventListener("click", function(){
        $$("#auSrcSeg button").forEach(function(x){ x.classList.toggle("on", x === b); });
        SRC = b.getAttribute("data-src");
        results = []; renderResults();
        var ph = {quran: "اكتب اسم القارئ…", sfx: "اكتب نوع المؤثر بالإنجليزي (rain, wind…)", music: "اكتب نوع الموسيقى بالإنجليزي (calm, piano…)"}[SRC] || "اكتب كلمة البحث…";
        $("#auQ").placeholder = ph;
        var ch = $("#sfxChips"); if(ch) ch.hidden = SRC !== "sfx";
        var nw = $("#ncWrap"); if(nw) nw.hidden = SRC === "quran";
        var hn = $("#auSrcHint");
        if(hn) hn.textContent = SRC === "sfx" ? "مؤثرات من Openverse (Freesound وغيره). الرخصة مكتوبة جنب كل نتيجة، واللي «غير تجاري» مستخبي."
          : SRC === "quran" ? "تلاوات من مكتبة mp3quran. اذكر اسم القارئ في البوست."
          : "موسيقى برخص حرة من أرشيف الإنترنت وويكيميديا. الرخصة مكتوبة جنب كل نتيجة — لو CC BY اذكر اسم صاحبها.";
        doSearch();
      });
    });
    var chips = $("#sfxChips");
    if(chips) chips.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-q]") : null;
      if(!b) return;
      $("#auQ").value = b.getAttribute("data-q");
      Array.prototype.slice.call(chips.children).forEach(function(x){ x.classList.toggle("on", x === b); });
      doSearch();
    });
    $("#auGo").addEventListener("click", doSearch);
    if($("#auNC")) $("#auNC").addEventListener("change", function(){ AU.showNC = this.checked; doSearch(); });
    if($("#auVidFile")) $("#auVidFile").addEventListener("change", function(){ var f = this.files && this.files[0]; this.value = ""; if(f) importMedia(f, true); });
    if($("#auFile")) $("#auFile").addEventListener("change", function(){ var f = this.files && this.files[0]; this.value = ""; if(f) importMedia(f, false); });
    if($("#auUse")) $("#auUse").addEventListener("change", function(){ AU.use = this.checked; updateInfo(); toast(AU.use ? "الصوت هيتحط في الفيديو" : "الصوت متكتوم — الفيديو هيطلع من غير صوت", "ok"); });
    $("#auQ").addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); doSearch(); } });
    $("#auResults").addEventListener("click", function(e){
      var row = e.target.closest(".aurow");
      if(!row) return;
      var r = results[+row.getAttribute("data-i")];
      if(r && r.kind === "quran"){ showSurahs(r); return; }
      if(r) pickResult(r);
    });
    $("#auStart").addEventListener("input", function(){
      var v = +this.value / 1000 * AU.dur;
      AU.start = Math.min(v, AU.end - 0.5);
      syncTrimUI();
    });
    $("#auEnd").addEventListener("input", function(){
      var v = +this.value / 1000 * AU.dur;
      AU.end = Math.max(v, AU.start + 0.5);
      syncTrimUI();
    });
    $("#auVol").addEventListener("input", function(){ AU.vol = +this.value; $("#vauVol").textContent = this.value + "%"; });
    $("#auFi").addEventListener("input", function(){ AU.fi = +this.value / 10; if($("#vauFi")) $("#vauFi").textContent = AU.fi.toFixed(1) + "ث"; });
    $("#auFo").addEventListener("input", function(){ AU.fo = +this.value / 10; if($("#vauFo")) $("#vauFo").textContent = AU.fo.toFixed(1) + "ث"; });
    $("#auLoop").addEventListener("change", function(){ AU.loop = this.checked; });
    $("#auTry").addEventListener("click", playPreview);
    $("#auClear").addEventListener("click", function(){
      stopPreview();
      AU.buffer = null; AU.track = null; AU.dur = 0; AU.start = 0; AU.end = 0;
      $("#auNow").hidden = true; updateInfo();
      toast("اتشال الصوت", "ok");
    });
    doSearch();
  }

  function doSearch(){
    var term = ($("#auQ").value || "").trim();
    var box = $("#auResults");
    if(SRC === "quran"){
      loadReciters().then(function(list){
        var q = term.toLowerCase();
        var hits = list.filter(function(r){ return !q || r.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 10);
        results = hits.map(function(r){ return {kind: "quran", id: r.id, title: r.name, sub: r.moshaf, server: r.server, lic: ""}; });
        if(!results.length){ box.innerHTML = '<p class="hint">مفيش قارئ بالاسم ده.</p>'; return; }
        renderResults();
      });
      return;
    }
    if(SRC === "sfx"){
      box.innerHTML = '<p class="hint">بيدوّر…</p>';
      searchSfx(term).then(function(list){
        results = list.filter(licOK).slice(0, 20);
        if(!results.length){ box.innerHTML = '<p class="hint">مفيش نتايج. جرّب كلمة تانية أو بالإنجليزي.</p>'; return; }
        renderResults();
      }).catch(function(){
        box.innerHTML = '<p class="hint">المصدر مش راضي يرد دلوقتي — جرّب تاني بعد شوية.</p>';
      });
      return;
    }
    box.innerHTML = '<p class="hint">بيدوّر…</p>';
    Promise.all([searchArchive(term || "music"), searchCommons(term || "music")]).then(function(arr){
      var all = arr[0].concat(arr[1]), hidden = all.filter(function(r){ return !licOK(r); }).length;
      results = all.filter(licOK).slice(0, 16);
      if(!results.length){ box.innerHTML = '<p class="hint">مفيش نتايج برخصة تنفع للربح' + (hidden ? " (فيه " + hidden + " نتيجة NC مستخبية)" : "") + '. جرّب كلمة تانية بالإنجليزي.</p>'; return; }
      renderResults();
    });
  }

  /* ---------- v2: استيراد صوت من الموبايل / استخراج صوت من فيديو ---------- */
  var MAX_SEC = 300;                 /* أقصى 5 دقايق صوت (عشان ذاكرة الموبايل) */
  var MAX_DECODE_BYTES = 220e6;      /* فك الملف كله مرة واحدة بس لو أصغر من كده */
  var MBP = null;
  function loadMB(){
    if(!MBP){ MBP = import("./vendor/mediabunny.min.mjs"); MBP.catch(function(){ MBP = null; }); }
    return MBP;
  }
  function vidHint(t){ var h = $("#auVidHint"); if(h) h.textContent = t; }
  function E(code, extra){ var e = new Error(code); e.code = code; if(extra) Object.assign(e, extra); return e; }
  /* بيطلّع الصوت بالقطع من غير ما يحمّل الفيديو كله في الذاكرة (mediabunny + WebCodecs) */
  function extractMB(file, onP){
    return loadMB().then(function(mb){
      var input = new mb.Input({source: new mb.BlobSource(file), formats: mb.ALL_FORMATS});
      return input.getPrimaryAudioTrack().then(function(track){
        if(!track) throw E("noaudio");
        return Promise.resolve(track.canDecode ? track.canDecode() : true).then(function(ok){
          if(!ok) throw E("nodecode");
          return input.computeDuration().catch(function(){ return 0; });
        }).then(function(total){
          var end = total ? Math.min(total, MAX_SEC) : MAX_SEC;
          var sink = new mb.AudioBufferSink(track), parts = [], it = sink.buffers(0, end);
          var sr = 0, ch = 0, len = 0;
          function step(){
            return it.next().then(function(r){
              if(r.done) return;
              var b = r.value.buffer;
              if(!sr){ sr = b.sampleRate; ch = Math.min(2, b.numberOfChannels); }
              parts.push(b); len += b.length;
              if(onP && total) onP(Math.min(0.99, (r.value.timestamp + r.value.duration) / end));
              if(len / sr >= end) return;
              return step();
            });
          }
          return step().then(function(){
            if(!len) throw E("noaudio");
            var out = actx().createBuffer(ch, len, sr), off = 0;
            parts.forEach(function(b){
              for(var c = 0; c < ch; c++) out.getChannelData(c).set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), off);
              off += b.length;
            });
            return {buf: out, cut: total > MAX_SEC};
          });
        });
      });
    });
  }
  function extractDecode(file){
    if(file.size > MAX_DECODE_BYTES) return Promise.reject(E("big"));
    return decodeBlob(file).then(function(buf){
      if(buf.duration > MAX_SEC + 1){
        var sr = buf.sampleRate, n = Math.floor(MAX_SEC * sr), ch = Math.min(2, buf.numberOfChannels);
        var o = actx().createBuffer(ch, n, sr);
        for(var c = 0; c < ch; c++) o.getChannelData(c).set(buf.getChannelData(c).subarray(0, n));
        return {buf: o, cut: true};
      }
      return {buf: buf, cut: false};
    });
  }
  function importMedia(file, isVideo){
    var mb = (file.size / 1048576).toFixed(file.size > 1e8 ? 0 : 1);
    if(file.size > 2.5e9){ toast("الملف كبير قوي (" + mb + " ميجا) — اختار فيديو أقصر", "err"); return Promise.resolve(false); }
    stopPreview();
    var btn = $("#auFromVideo");
    if(btn) btn.classList.add("busy");
    vidHint(isVideo ? "بيطلّع الصوت من الفيديو…" : "بيجهّز الصوت…");
    toast(isVideo ? "بيطلّع الصوت من الفيديو…" : "بيجهّز الصوت…", "busy");
    var tryMB = isVideo || !/audio\/(mpeg|mp3|wav|x-wav|ogg)/i.test(file.type || "");
    var p = tryMB
      ? extractMB(file, function(x){ vidHint("بيطلّع الصوت… " + Math.round(x * 100) + "%"); }).catch(function(e){
          if(e && e.code === "noaudio") throw e;
          return extractDecode(file);
        })
      : extractDecode(file).catch(function(e){ if(e && e.code === "big") throw e; return extractMB(file); });
    return p.then(function(r){
      var buf = r.buf;
      var peak = 0, d = buf.getChannelData(0);
      for(var i = 0; i < d.length; i += 64){ var v = Math.abs(d[i]); if(v > peak) peak = v; }
      AU.buffer = buf; AU.dur = buf.duration; AU.start = 0; AU.end = buf.duration; AU.use = true;
      if($("#auUse")) $("#auUse").checked = true;
      AU.track = {kind: "local", title: (file.name || (isVideo ? "فيديو" : "صوت")).replace(/\.[a-z0-9]+$/i, ""), sub: (isVideo ? "صوت فيديو" : "ملف صوت") + " · " + fmtT(buf.duration), lic: ""};
      $("#auName").textContent = AU.track.title + " — " + AU.track.sub;
      $("#auLic").textContent = licLine(AU.track);
      $("#auNow").hidden = false;
      syncTrimUI(); updateInfo();
      vidHint("اختار فيديو من موبايلك (تيك توك أو ريل محفوظ) وهنطلّع صوته");
      if(peak < 0.002) toast("الصوت طالع ساكت تقريبًا — اتأكد إن الفيديو فيه صوت", "err");
      else toast("الصوت جاهز · " + fmtT(buf.duration) + (r.cut ? " (أخدنا أول 5 دقايق بس)" : ""), "ok");
      try{ $("#auNow").scrollIntoView({block: "nearest", behavior: "smooth"}); }catch(e){}
      return true;
    }).catch(function(e){
      if(!(e && /^(noaudio|big|toolong)$/.test((e.code || e.message)))) console.warn("import audio", e);
      var code = e && e.code;
      var msg = code === "noaudio" ? "الفيديو ده مفيهوش صوت خالص — اختار فيديو تاني فيه صوت."
        : code === "big" ? "الملف كبير (" + mb + " ميجا) والمتصفح ده مش قادر يقرأ صوته. قصّ الفيديو الأول أو اختار ملف أصغر."
        : (isVideo ? "مش قادر أطلّع الصوت من الفيديو ده على المتصفح ده. جرّب تحفظه MP4 أو اختار ملف صوت." : "مش قادر أقرأ ملف الصوت ده. جرّب MP3 أو M4A.");
      vidHint(msg);
      toast(msg, "err");
      return false;
    }).then(function(ok){ if(btn) btn.classList.remove("busy"); return ok; });
  }

  /* ---------- اختيار سورة ---------- */
  function showSurahs(r){
    loadSurahNames().then(function(list){
      var box = $("#auResults");
      box.innerHTML = '<div class="auhead"><button type="button" class="chip" id="auBack">رجوع</button><b>' + esc(r.title) + '</b></div>' +
        list.map(function(s){
          return '<button type="button" class="aurow q" data-s="' + s.n + '"><span class="aumain"><b>' + esc(s.name) + '</b><i>سورة ' + s.n + '</i></span></button>';
        }).join("");
      box.querySelector("#auBack").addEventListener("click", renderResults);
      Array.prototype.forEach.call(box.querySelectorAll(".aurow.q"), function(b){
        b.addEventListener("click", function(){
          var n = +b.getAttribute("data-s");
          var nm = (list.filter(function(x){ return x.n === n; })[0] || {name: ""}).name;
          pickResult({kind: "quran", id: r.id, title: r.title, sub: nm, lic: "", url: r.server + ("00" + n).slice(-3) + ".mp3"});
        });
      });
    });
  }

  /* ---------- تصدير الفيديو ---------- */
  var ASPECTS = {"9:16": {w: 720, h: 1280}, "1:1": {w: 1080, h: 1080}, "4:5": {w: 864, h: 1080}};
  var ASPECTS_HD = {"9:16": {w: 1080, h: 1920}, "1:1": {w: 1080, h: 1080}, "4:5": {w: 1080, h: 1350}};
  var curQ = "sd", curBR = "med";
  var BRF = {low: 0.55, med: 1, high: 2};
  function videoBitrate(W, H){ return Math.round(4000000 * (W*H) / (720*1280) * BRF[curBR]); }
  function aspSize(a){ return (curQ === "hd" ? ASPECTS_HD : ASPECTS)[a] || ASPECTS[a]; }
  var curAsp = "9:16", exporting = false, cancelled = false, lastBlob = null, lastExt = "mp4";
  var MOT = {kind: "none", amt: 60};

  function pickMime(forceWebm){
    var list = forceWebm
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      : ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    for(var i = 0; i < list.length; i++){
      try{ if(window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; }catch(e){}
    }
    return "";
  }
  function probeTracks(blob){
    return blob.slice(0, 300000).arrayBuffer().then(function(ab){
      var s = "";
      var u8 = new Uint8Array(ab);
      for(var i = 0; i < u8.length; i += 8192){ s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + 8192, u8.length))); }
      return {audio: /soun|A_OPUS|A_VORBIS|OpusHead|mp4a/.test(s), video: /vide|V_VP8|V_VP9|avc1/.test(s), opus: /Opus|A_OPUS/.test(s), aac: /mp4a/.test(s)};
    });
  }
  function motionFor(t, dur){
    var k = MOT.kind, a = MOT.amt/100;
    var p = dur > 0 ? Math.max(0, Math.min(1, t/dur)) : 0;
    var o = {s: 1, dx: 0, dy: 0, post: null};
    if(k === "none") return o;
    if(k === "zoomIn"){ o.s = 1 + 0.22*a*p; return o; }
    if(k === "zoomOut"){ o.s = 1 + 0.22*a*(1 - p); return o; }
    if(k === "panR" || k === "panL"){
      o.s = 1 + 0.12*a;
      o.dx = (k === "panR" ? 1 : -1) * 0.055*a*(2*p - 1);
      return o;
    }
    if(k === "panUp" || k === "panDown"){
      o.s = 1 + 0.12*a;
      o.dy = (k === "panDown" ? 1 : -1) * 0.05*a*(2*p - 1);
      return o;
    }
    if(k === "shake"){
      o.s = 1.04;
      o.dx = 0.010*a*Math.sin(t*34);
      o.dy = 0.009*a*Math.cos(t*27);
      return o;
    }
    if(k === "pulse"){
      o.s = 1.03 + 0.045*a*(0.5 + 0.5*Math.sin(t*Math.PI*2*0.7));
      return o;
    }
    if(k === "glow"){ o.s = 1.02; o.post = "glow"; return o; }
    if(k === "vhs"){ o.s = 1.03; o.post = "vhs"; return o; }
    return o;
  }

  function drawFrame(ctx, W, H, still, t, dur){
    ctx.save();
    ctx.filter = "none";
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#08090D";
    ctx.fillRect(0, 0, W, H);
    if(still){
      // خلفية معمّاة تملأ الإطار
      var cover = Math.max(W / still.width, H / still.height);
      ctx.filter = "blur(" + Math.round(Math.min(W, H) * 0.045) + "px)";
      ctx.globalAlpha = 0.85;
      ctx.drawImage(still, (W - still.width * cover) / 2, (H - still.height * cover) / 2, still.width * cover, still.height * cover);
      ctx.filter = "none";
      ctx.globalAlpha = 1;
      // الصورة نفسها جوه الإطار
      var fit = Math.min(W / still.width, H / still.height);
      var dw = still.width * fit, dh = still.height * fit;
      var rx = (W - dw) / 2, ry = (H - dh) / 2;
      var mo = motionFor(t, dur);
      ctx.save();
      if(mo.s !== 1 || mo.dx || mo.dy){
        var cx = rx + dw/2, cy = ry + dh/2;
        ctx.translate(cx + mo.dx*dw, cy + mo.dy*dh);
        ctx.scale(mo.s, mo.s);
        ctx.translate(-cx, -cy);
      }
      ctx.drawImage(still, rx, ry, dw, dh);
      ctx.restore();
      if(mo.post === "glow"){
        var a = MOT.amt/100;
        var pulse = 0.5 + 0.5*Math.sin(t*Math.PI*2*0.6);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var gr = ctx.createRadialGradient(W*0.5, H*0.35, 0, W*0.5, H*0.35, Math.max(W,H)*0.7);
        gr.addColorStop(0, "rgba(255,240,200," + (0.10 + 0.16*a*pulse).toFixed(3) + ")");
        gr.addColorStop(0.55, "rgba(255,200,140," + (0.03 + 0.06*a*pulse).toFixed(3) + ")");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      } else if(mo.post === "vhs"){
        var a2 = MOT.amt/100;
        var off = W*0.006*(0.6 + 0.4*Math.sin(t*9));
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.16*a2;
        ctx.drawImage(still, rx - off, ry, dw, dh);
        ctx.drawImage(still, rx + off, ry, dw, dh);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.10 + 0.06*a2;
        ctx.fillStyle = "#000";
        for(var yy = 0; yy < H; yy += 3) ctx.fillRect(0, yy, W, 1);
        ctx.restore();
      }
    }
    try{
      if(window.ABDO_STK && window.ABDO_STK.count()){
        var pr = still ? {x: (W - dw)/2, y: (H - dh)/2, w: dw, h: dh} : {x: 0, y: 0, w: W, h: H};
        window.ABDO_STK.draw(ctx, W, H, pr, t, dur);
      }
    }catch(e){}
    try{ window.ABDO.watermark(ctx, W, H); }catch(e){}
    ctx.restore();
  }
  function scheduleAudio(ac, dest, dur){
    if(!hasAu()) return null;
    var buf = AU.buffer;
    var clipLen = Math.max(0.2, Math.min(AU.end - AU.start, buf.duration - AU.start));
    var gain = ac.createGain();
    gain.connect(dest);
    var t0 = ac.currentTime + 0.1;
    var lvl = Math.max(0.0001, AU.vol / 100);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(lvl, t0 + Math.max(0.02, Math.min(AU.fi, dur / 3)));
    var played = 0, guard = 0;
    while(played < dur - 0.05 && guard++ < 200){
      var len = Math.min(clipLen, dur - played);
      var s = ac.createBufferSource();
      s.buffer = buf;
      s.connect(gain);
      s.start(t0 + played, AU.start, len);
      played += len;
      if(!AU.loop) break;
    }
    var endT = t0 + dur;
    var fo = Math.max(0.02, Math.min(AU.fo, dur / 3));
    gain.gain.setValueAtTime(lvl, Math.max(t0 + 0.02, endT - fo));
    gain.gain.linearRampToValueAtTime(0.0001, endT);
    return gain;
  }

  function setStatus(txt){ if($("#vdStatus")) $("#vdStatus").textContent = txt; }
  function updateInfo(){
    var asp = aspSize(curAsp), dur = +$("#vdDur").value;
    $("#vdDurT").textContent = dur + " ثانية";
    var mime = pickMime(false);
    var kind = mime.indexOf("mp4") > -1 ? "MP4" : (mime ? "WebM" : "غير مدعوم");
    setStatus("هيتصدّر " + kind + " · " + asp.w + "×" + asp.h + " · 30 إطار/ثانية · " + dur + " ثانية" + (hasAu() ? " · مع الصوت" : (AU.buffer ? " · الصوت متكتوم" : " · من غير صوت")) + (curQ === "hd" ? " · التصدير أبطأ شوية" : ""));
  }

  /* ---------- محرّك التصدير (WebCodecs + mediabunny + AAC) ---------- */
  var LIBP = null;
  function loadLibs(){
    if(!LIBP){
      LIBP = Promise.all([
        import("./vendor/mediabunny.min.mjs"),
        import("./vendor/aac/aac-encode.js")
      ]).then(function(a){ return {mb: a[0], aac: a[1].default}; });
      LIBP.catch(function(){ LIBP = null; });
    }
    return LIBP;
  }
  function aacConfig(sr, ch){
    var freqs = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    var fi = freqs.indexOf(sr); if(fi < 0) fi = 4;
    return new Uint8Array([(1 << 3) | (fi >> 1), ((fi & 1) << 7) | (ch << 3)]);
  }
  function parseAdts(u8){
    var out = [], i = 0, guard = 0;
    while(i + 7 <= u8.length && guard++ < 400000){
      if(u8[i] !== 0xFF || (u8[i + 1] & 0xF0) !== 0xF0){ i++; continue; }
      var hdr = (u8[i + 1] & 0x01) ? 7 : 9;
      var len = ((u8[i + 3] & 0x03) << 11) | (u8[i + 4] << 3) | (u8[i + 5] >> 5);
      if(len < hdr){ i++; continue; }
      out.push(u8.subarray(i + hdr, i + len));
      i += len;
    }
    return out;
  }
  function renderPCM(dur){
    var sr = 44100;
    var ac = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
    if(hasAu()){
      var buf = AU.buffer;
      var clipLen = Math.max(0.2, Math.min(AU.end - AU.start, buf.duration - AU.start));
      var gain = ac.createGain();
      gain.connect(ac.destination);
      var lvl = Math.max(0.0001, AU.vol / 100);
      gain.gain.setValueAtTime(0.0001, 0);
      gain.gain.linearRampToValueAtTime(lvl, Math.max(0.02, Math.min(AU.fi, dur / 3)));
      var played = 0, guard = 0;
      while(played < dur - 0.02 && guard++ < 300){
        var len = Math.min(clipLen, dur - played);
        var s = ac.createBufferSource();
        s.buffer = buf;
        s.connect(gain);
        s.start(played, AU.start, len);
        played += len;
        if(!AU.loop) break;
      }
      var fo = Math.max(0.02, Math.min(AU.fo, dur / 3));
      gain.gain.setValueAtTime(lvl, Math.max(0.02, dur - fo));
      gain.gain.linearRampToValueAtTime(0.0001, dur);
    }
    return ac.startRendering();
  }

  function exportVideo(){
    if(exporting) return;
    if(!window.ABDO.hasImage()){ toast("اختار صورة الأول", "err"); return; }
    var dur = +$("#vdDur").value, asp = aspSize(curAsp);
    exporting = true; cancelled = false;
    $("#vdGo").hidden = true; $("#vdCancel").hidden = false;
    $("#vdProg").hidden = false; $("#vdOut").hidden = true;
    $("#vdBar").style.width = "0%"; $("#vdPct").textContent = "0%";
    $("#vdNote").hidden = true;
    setStatus("بنجهّز محرك التصدير…");
    loadLibs().then(function(L){ return runMuxed(L, dur, asp); }).catch(function(err){
      console.warn("muxed export failed", err);
      setStatus("الطريقة الجديدة مشتغلتش — بنسجّل بالطريقة القديمة…");
      return exportRealtime(false, false, dur, asp);
    });
  }

  function runMuxed(L, dur, asp){
    var mb = L.mb, aac = L.aac;
    var W = asp.w, H = asp.h, FPS = 30;
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    var still = window.ABDO.frame(1800, {noWm: true});
    drawFrame(ctx, W, H, still, 0, dur);

    var output;
    try{ output = new mb.Output({format: new mb.Mp4OutputFormat({fastStart: true}), target: new mb.BufferTarget()}); }
    catch(e){ output = new mb.Output({format: new mb.Mp4OutputFormat(), target: new mb.BufferTarget()}); }
    var vs = new mb.CanvasSource(canvas, {codec: "avc", bitrate: videoBitrate(W, H)});
    output.addVideoTrack(vs, {frameRate: FPS});
    var asrc = null;
    if(hasAu()){
      asrc = new mb.EncodedAudioPacketSource("aac");
      output.addAudioTrack(asrc);
    }
    setStatus("بنجهّز الصوت…");
    var pcmP = hasAu() ? renderPCM(dur) : Promise.resolve(null);
    return pcmP.then(function(pcm){
      return output.start().then(function(){
        if(!asrc || !pcm) return;
        return aac({sampleRate: pcm.sampleRate, channels: pcm.numberOfChannels, bitrate: 128}).then(function(enc){
          var chans = [];
          for(var c = 0; c < pcm.numberOfChannels; c++) chans.push(pcm.getChannelData(c));
          var frameDur = 1024 / pcm.sampleRate;
          var ts = 0, first = true, chain = Promise.resolve();
          var feed = function(bytes){
            if(!bytes || !bytes.length) return Promise.resolve();
            var frames = parseAdts(bytes);
            frames.forEach(function(fr){
              chain = chain.then(function(){
                var pkt = new mb.EncodedPacket(fr, "key", ts, frameDur);
                var meta = first ? {decoderConfig: {codec: "mp4a.40.2", sampleRate: pcm.sampleRate, numberOfChannels: pcm.numberOfChannels, description: aacConfig(pcm.sampleRate, pcm.numberOfChannels)}} : undefined;
                first = false;
                ts += frameDur;
                return asrc.add(pkt, meta);
              });
            });
          };
          var step = 1024 * 20;
          for(var off = 0; off < pcm.length; off += step){
            (function(o){
              chain = chain.then(function(){
                var part = chans.map(function(ch){ return ch.subarray(o, Math.min(pcm.length, o + step)); });
                return Promise.resolve(enc.encode(part)).then(feed);
              });
            })(off);
          }
          return chain.then(function(){ return Promise.resolve(enc.flush()).then(feed); });
        });
      }).then(function(){
        setStatus("بيسجّل الفريمات…");
        var total = Math.round(dur * FPS);
        var chain2 = Promise.resolve();
        for(var i = 0; i < total; i++){
          (function(i){
            chain2 = chain2.then(function(){
              if(cancelled) return Promise.reject(new Error("cancelled"));
              var t = i / FPS;
              drawFrame(ctx, W, H, still, t, dur);
              var p = Math.round((i + 1) / total * 100);
              $("#vdBar").style.width = p + "%";
              $("#vdPct").textContent = p + "%";
              return vs.add(t, 1 / FPS);
            });
          })(i);
        }
        return chain2;
      }).then(function(){
        setStatus("بيكتب الملف…");
        return output.finalize();
      }).then(function(){
        var buf = output.target.buffer;
        if(!buf) throw new Error("no-buffer");
        finishExport(new Blob([buf], {type: "video/mp4"}), "mp4", hasAu() ? "AAC" : "");
      });
    }).catch(function(err){
      if(cancelled || String(err && err.message) === "cancelled"){
        try{ output.cancel(); }catch(e){}
        exporting = false;
        $("#vdCancel").hidden = true; $("#vdGo").hidden = false; $("#vdProg").hidden = true;
        setStatus("اتلغى التصدير."); updateInfo();
        return;
      }
      throw err;
    });
  }

  function finishExport(blob, ext, codecLabel){
    exporting = false;
    lastBlob = blob; lastExt = ext;
    $("#vdCancel").hidden = true;
    $("#vdGo").hidden = false;
    var v = $("#vdPreview");
    v.src = URL.createObjectURL(blob);
    $("#vdOut").hidden = false;
    $("#vdProg").hidden = true;
    setStatus("خلص · " + ext.toUpperCase() + " · " + blob.type.replace("video/", "") + " · " + fmtSize(blob.size) + (codecLabel ? " · صوت " + codecLabel : " · من غير صوت"));
    toast("الفيديو جاهز", "ok");
  }

  /* ---------- الطريقة القديمة (MediaRecorder) كخطة بديلة ---------- */
  function exportRealtime(forceWebm, retried, durIn, aspIn){
    exporting = true;
    var dur = durIn || +$("#vdDur").value, asp = aspIn || aspSize(curAsp);
    var mime = pickMime(forceWebm);
    if(!mime || !window.MediaRecorder){ exporting = false; toast("المتصفح ده مش بيدعم تصدير الفيديو", "err"); return; }
    $("#vdGo").hidden = true; $("#vdCancel").hidden = false;
    $("#vdProg").hidden = false; $("#vdOut").hidden = true;
    var W = asp.w, H = asp.h;
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    var still = window.ABDO.frame(1800, {noWm: true});
    drawFrame(ctx, W, H, still, 0, dur);
    var stream = canvas.captureStream(30);
    var ac = null, dest = null;
    if(hasAu()){
      try{
        ac = new (window.AudioContext || window.webkitAudioContext)();
        dest = ac.createMediaStreamDestination();
        scheduleAudio(ac, dest, dur);
        dest.stream.getAudioTracks().forEach(function(tr){ stream.addTrack(tr); });
      }catch(e){ ac = null; }
    }
    var chunks = [];
    var rec;
    try{ rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: videoBitrate(W, H), audioBitsPerSecond: 128000}); }
    catch(e){
      try{ rec = new MediaRecorder(stream, {mimeType: mime}); }
      catch(e2){ exporting = false; $("#vdGo").hidden = false; $("#vdCancel").hidden = true; $("#vdProg").hidden = true; toast("مش قادر أبدأ التسجيل", "err"); return; }
    }
    rec.ondataavailable = function(e){ if(e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function(){
      var blob = new Blob(chunks, {type: (mime.split(";")[0] || "video/mp4")});
      try{ if(ac) ac.close(); }catch(e){}
      exporting = false;
      $("#vdCancel").hidden = true;
      if(cancelled){
        $("#vdGo").hidden = false; $("#vdProg").hidden = true;
        setStatus("اتلغى التصدير."); updateInfo();
        return;
      }
      probeTracks(blob).then(function(tr){
        var wantedAudio = hasAu();
        var mp4 = mime.indexOf("mp4") > -1;
        if(mp4 && wantedAudio && !tr.audio && !retried){
          setStatus("MP4 هنا بيطلع من غير صوت — بجرّب WebM…");
          chunks = [];
          return exportRealtime(true, true, dur, asp);
        }
        var codec = tr.aac ? "AAC" : (tr.opus ? "Opus" : "");
        lastBlob = blob;
        lastExt = mp4 ? "mp4" : "webm";
        var v = $("#vdPreview");
        v.src = URL.createObjectURL(blob);
        $("#vdOut").hidden = false;
        $("#vdProg").hidden = true;
        $("#vdGo").hidden = false;
        setStatus("خلص · " + (mp4 ? "MP4" : "WebM") + " · " + W + "×" + H + " · " + fmtSize(blob.size) + (tr.audio ? " · فيه صوت " + codec : " · من غير صوت"));
        if(mp4 && tr.opus && $("#vdNote")) $("#vdNote").hidden = false;
        if(wantedAudio && !tr.audio) toast("الفيديو طلع من غير صوت على المتصفح ده", "err");
        else toast("الفيديو جاهز", "ok");
      });
    };
    var t0 = performance.now();
    rec.start(250);
    setStatus("بيسجّل… سيب الشاشة مفتوحة");
    (function loop(){
      if(!exporting) return;
      var t = (performance.now() - t0) / 1000;
      drawFrame(ctx, W, H, still, t, dur);
      var p = Math.min(100, Math.round(t / dur * 100));
      $("#vdBar").style.width = p + "%";
      $("#vdPct").textContent = p + "%";
      if(t < dur) requestAnimationFrame(loop);
      else if(rec.state !== "inactive") rec.stop();
    })();
  }

  function fmtSize(b){
    if(b > 1048576) return (b / 1048576).toFixed(1) + " ميجا";
    return Math.max(1, Math.round(b / 1024)) + " كيلو";
  }

  /* ---------- ربط عناصر الفيديو ---------- */
  function bindVideo(){
    if(!$("#vdGo")) return;
    $("#vdDur").addEventListener("input", function(){ updateInfo(); paintRange(this); });
    $$("#vdAspSeg button").forEach(function(b){
      b.addEventListener("click", function(){
        $$("#vdAspSeg button").forEach(function(x){ x.classList.toggle("on", x === b); });
        curAsp = b.getAttribute("data-asp");
        updateInfo();
      });
    });
    $$("#vdBrSeg button").forEach(function(b){
      b.addEventListener("click", function(){
        $$("#vdBrSeg button").forEach(function(x){ x.classList.toggle("on", x === b); });
        curBR = b.getAttribute("data-br");
        updateInfo();
      });
    });
    $$("#vdQSeg button").forEach(function(b){
      b.addEventListener("click", function(){
        $$("#vdQSeg button").forEach(function(x){ x.classList.toggle("on", x === b); });
        curQ = b.getAttribute("data-q");
        updateInfo();
      });
    });
    $("#vdGo").addEventListener("click", function(){ exportVideo(); });
    $("#vdCancel").addEventListener("click", function(){
      cancelled = true;
      toast("بيوقف…", "busy");
    });
    $("#vdSave").addEventListener("click", function(){
      if(!lastBlob) return;
      var a = document.createElement("a");
      a.href = URL.createObjectURL(lastBlob);
      a.download = "abdo-video." + lastExt;
      document.body.appendChild(a); a.click(); a.remove();
    });
    $("#vdAgain").addEventListener("click", function(){
      $("#vdOut").hidden = true; lastBlob = null; updateInfo();
    });
    updateInfo();
  }
  function bindMotion(){
    var g = $("#motGrid");
    if(g) g.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("button[data-mot]") : null;
      if(!b) return;
      MOT.kind = b.getAttribute("data-mot");
      Array.prototype.slice.call(g.querySelectorAll("button")).forEach(function(x){
        x.classList.toggle("on", x === b);
      });
    });
    var a = $("#motAmt");
    if(a) a.addEventListener("input", function(){
      MOT.amt = +a.value;
      var t = $("#vmot"); if(t) t.textContent = a.value + "%";
    });
  }

  function paintRange(el){
    try{ if(window.ABDO && window.ABDO.paintRange) window.ABDO.paintRange(el); }catch(e){}
  }

  window.addEventListener("resize", function(){ if(!$("#auNow").hidden) drawWave(); });
  bindAudio();
  bindVideo();
  bindMotion();

  window.ABDO_VIDEO = {
    export: function(){ exportVideo(); },
    state: function(){ return {hasAudio: !!AU.buffer, dur: AU.dur, asp: curAsp, mime: pickMime(false), mot: MOT.kind, motAmt: MOT.amt, stickers: (window.ABDO_STK ? window.ABDO_STK.count() : 0)}; },
    setAudio: function(url, label){ return loadAudio(url).then(function(b){ cachePut(url, b); return decodeBlob(b); }).then(function(buf){ AU.buffer = buf; AU.dur = buf.duration; AU.start = 0; AU.end = buf.duration; AU.track = {kind: "test", title: label || "test"}; $("#auNow").hidden = false; syncTrimUI(); return buf.duration; }); },
    blob: function(){ return lastBlob; },
    importFile: function(f, isVideo){ return importMedia(f, isVideo); },
    audio: function(){ return {has: !!AU.buffer, use: AU.use, dur: AU.dur, start: AU.start, end: AU.end, vol: AU.vol, fi: AU.fi, fo: AU.fo, ch: AU.buffer ? AU.buffer.numberOfChannels : 0, sr: AU.buffer ? AU.buffer.sampleRate : 0, title: AU.track && AU.track.title}; }
  };
})();
