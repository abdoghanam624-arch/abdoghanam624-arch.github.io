/* محرر الصور — service worker: تشغيل أوفلاين وتحميل سريع (v2) */
var V = "editor-v2-gh1";
var SHELL = ["./", "index.html", "editor.css", "v2.css", "../assets/app.css", "pipeline.js", "app-io.js",
             "app-zoom.js", "video.js", "stickers.js", "render-worker.js", "vendor/jszip.min.js", "manifest.webmanifest",
             "licenses.html",
             "fonts/fonts.css", ];
/* بتتحمّل بعد الأساسيات: خطوط العلامة المائية ومكتبات تصدير الفيديو */
var EXTRA = ["vendor/mediabunny.min.mjs", "vendor/aac/aac-encode.js", "vendor/aac/src/aac.wasm.js"];

function put(c, u){ return c.add(new Request(u, {cache: "reload"})).catch(function(){}); }

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(V).then(function(c){
    return Promise.all(SHELL.map(function(u){ return put(c, u); })).then(function(){
      return Promise.all(EXTRA.map(function(u){ return put(c, u); }));
    });
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== V && /^editor-/.test(k); }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

/* ?v=5 وغيرها بتتجاهل: الملف هو هو */
function match(req){ return caches.match(req, {ignoreSearch: true}); }

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;          /* الصوت من المكتبات الخارجية مش بيتخزّن هنا */
  if(req.mode === "navigate"){
    e.respondWith(
      fetch(req).then(function(res){
        if(res && res.ok){ var copy = res.clone(); caches.open(V).then(function(c){ c.put(req, copy); }); }
        return res;
      }).catch(function(){
        /* الرجوع لـ index.html للتنقّل بس */
        return match(req).then(function(r){ return r || caches.match("index.html"); });
      })
    );
    return;
  }
  e.respondWith(
    match(req).then(function(hit){
      var net = fetch(req).then(function(res){
        if(res && res.status === 200){ var copy = res.clone(); caches.open(V).then(function(c){ c.put(req, copy); }); }
        return res;
      });
      if(hit){ net.catch(function(){}); return hit; }
      return net.catch(function(){ return new Response("", {status: 504, statusText: "offline"}); });
    })
  );
});
