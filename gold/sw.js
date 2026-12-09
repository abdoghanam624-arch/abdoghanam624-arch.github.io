/* محرر الصور — service worker: تشغيل أوفلاين وتحميل سريع */
var V = "editor-v42-gold";
var SHELL = ["./", "./index.html", "./editor.css?v=31", "./editor.css",
             "assets_app.css", "./pipeline.js", "./app-io.js",
             "./app-zoom.js", "./video.js", "./stickers.js", "./render-worker.js", "./vendor/jszip.min.js", "./manifest.webmanifest",
             ];

/* المطابقة تتجاهل ?v=.. عشان الملف يتلاقى في الكاش مهما كان رقم الإصدار */
function matchReq(req){
  return caches.match(req).then(function(hit){
    if(hit) return hit;
    var u = new URL(req.url);
    if(!u.search) return undefined;
    u.search = "";
    return caches.match(u.href, {ignoreSearch: true}).then(function(r){
      return r || caches.match(u.href);
    });
  });
}
function putReq(req, res){
  if(!res) return;
  try{ caches.open(V).then(function(c){ c.put(req, res); }); }catch(e){}
}

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(V).then(function(c){
    return Promise.all(SHELL.map(function(u){
      return c.add(new Request(u, {cache: "reload"})).catch(function(){});
    }));
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== V; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);
  if(req.mode === "navigate"){
    e.respondWith(
      fetch(req).then(function(res){
        putReq(req, res.clone());
        return res;
      }).catch(function(){
        return matchReq(req).then(function(r){
          return r || caches.match("./index.html", {ignoreSearch: true}) || caches.match("index.html");
        });
      })
    );
    return;
  }
  var sameOrigin = url.origin === location.origin;
  var isFont = /fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if(!sameOrigin && !isFont) return;
  e.respondWith(
    matchReq(req).then(function(hit){
      if(hit){
        fetch(req).then(function(res){
          if(res && res.status === 200) putReq(req, res.clone());
        }).catch(function(){});
        return hit;
      }
      return fetch(req).then(function(res){
        if(res && (res.status === 200 || res.type === "opaque")) putReq(req, res.clone());
        return res;
      }).catch(function(){
        if(req.destination === "document" || req.mode === "navigate"){
          return caches.match("./index.html", {ignoreSearch: true});
        }
        return new Response("", {status: 504});
      });
    })
  );
});
