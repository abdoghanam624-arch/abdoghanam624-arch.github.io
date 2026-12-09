/* محرر الصور — فك ترميز الصور (مع اتجاه EXIF) + المشاركة + PWA */
(function(w){
  "use strict";

  function parseHead(buf){
    var out = {orientation: 1, rawW: 0, rawH: 0};
    try{
      var v = new DataView(buf), len = v.byteLength, i = 2;
      if(v.getUint16(0) !== 0xFFD8) return out;
      while(i < len - 4){
        var marker = v.getUint16(i);
        if((marker & 0xFF00) !== 0xFF00) break;
        var size = v.getUint16(i + 2);
        var isSOF = marker >= 0xFFC0 && marker <= 0xFFCF && marker !== 0xFFC4 && marker !== 0xFFC8 && marker !== 0xFFCC;
        if(isSOF){
          out.rawH = v.getUint16(i + 5); out.rawW = v.getUint16(i + 7);
          break;
        }
        if(marker === 0xFFE1 && v.getUint32(i + 4) === 0x45786966){
          var tiff = i + 10;
          var little = v.getUint16(tiff) === 0x4949;
          var ifd = tiff + v.getUint32(tiff + 4, little);
          var n = v.getUint16(ifd, little);
          for(var k = 0; k < n; k++){
            var e = ifd + 2 + k * 12;
            if(v.getUint16(e, little) === 0x0112){ out.orientation = v.getUint16(e + 8, little) || 1; break; }
          }
        }
        if(marker === 0xFFDA) break;
        i += 2 + size;
      }
    }catch(err){}
    return out;
  }

  function exifOrientation(buf){ return parseHead(buf).orientation; }

  function loadImage(url){
    return new Promise(function(res, rej){
      var im = new Image();
      im.onload = function(){ res(im); };
      im.onerror = function(){ rej(new Error("decode")); };
      im.src = url;
    });
  }

  /* هل المتصفح طبّق اتجاه EXIF بنفسه؟ لو آه منعملش المصفوفة تاني */
  function needsMatrix(info, w, h){
    var o = info.orientation;
    if(!o || o === 1) return 1;
    if(o >= 5 && o <= 8){
      if(info.rawW && info.rawH && w === info.rawH && h === info.rawW) return 1; /* اتصلحت */
      if(info.rawW && info.rawH && w === info.rawW && h === info.rawH) return o; /* لسه محتاجة */
      return 1;
    }
    return 1;
  }

  async function decode(file){
    var head = await file.slice(0, 131072).arrayBuffer();
    var info = parseHead(head);
    var bmp = null;
    if(typeof createImageBitmap === "function"){
      try{
        bmp = await createImageBitmap(file, {imageOrientation: "from-image"});
        return {img: bmp, w: bmp.width, h: bmp.height, exif: needsMatrix(info, bmp.width, bmp.height), bitmap: true};
      }catch(e1){
        try{
          bmp = await createImageBitmap(file);
          return {img: bmp, w: bmp.width, h: bmp.height, exif: needsMatrix(info, bmp.width, bmp.height), bitmap: true};
        }catch(e2){}
      }
    }
    var url = URL.createObjectURL(file);
    try{
      var im = await loadImage(url);
      var iw = im.naturalWidth, ih = im.naturalHeight;
      return {img: im, w: iw, h: ih, exif: needsMatrix(info, iw, ih), url: url, bitmap: false};
    }catch(e){
      URL.revokeObjectURL(url);
      throw new Error("decode");
    }
  }

  function makeThumb(item, size){
    var c = document.createElement("canvas");
    var sw = item.iw, sh = item.ih;
    var side = Math.min(sw, sh);
    c.width = c.height = size;
    var x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    var m = Math.min(1, 2400 / Math.max(sw, sh));
    x.drawImage(item.img, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, size, size);
    return c.toDataURL("image/jpeg", 0.7);
  }

  var shareFile = null;
  function canShare(blob, name){
    try{
      if(!navigator.canShare || !w.File) return false;
      shareFile = new File([blob], name, {type: blob.type || "image/jpeg"});
      return navigator.canShare({files: [shareFile]});
    }catch(e){ return false; }
  }
  async function share(blob, name){
    try{
      var f = new File([blob], name, {type: blob.type || "image/jpeg"});
      await navigator.share({files: [f]});
      return "shared";
    }catch(err){
      if(err && err.name === "AbortError") return "abort";
      return "fail";
    }
  }
  function isStandalone(){
    return (w.matchMedia && w.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  }
  function registerSW(){
    if(!("serviceWorker" in navigator) || location.protocol === "file:") return;
    navigator.serviceWorker.register("sw.js", {scope: "./"}).catch(function(){});
  }
  w.IMGIO = {decode: decode, makeThumb: makeThumb, canShare: canShare, share: share,
             isStandalone: isStandalone, registerSW: registerSW, exifOrientation: exifOrientation};
})(window);
