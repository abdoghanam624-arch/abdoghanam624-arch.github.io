/* محرر الصور — يرسم الصورة ويعالج البكسلات بعيد عن الخيط الرئيسي */
importScripts("pipeline.js");

self.onmessage = function(e){
  var m = e.data, P = self.PIPELINE;
  try{
    var c = new OffscreenCanvas(m.w, m.h);
    var ctx = c.getContext("2d", {willReadFrequently: true});
    if(m.fill){ ctx.fillStyle = m.fill; ctx.fillRect(0, 0, m.w, m.h); }
    ctx.imageSmoothingQuality = "high";
    if(m.blur) ctx.filter = "blur(" + m.blur + "px)";
    ctx.drawImage(m.bmp, m.sx, m.sy, m.sw, m.sh, 0, 0, m.w, m.h);
    ctx.filter = "none";
    if(m.adj){
      var img = ctx.getImageData(0, 0, m.w, m.h);
      P.adjustPixels(img, m.w, m.h, m.adj, m.tone || null);
      if(m.look) P.grade(img, m.w, m.h, m.look);
      ctx.putImageData(img, 0, 0);
      P.detailPass(ctx, m.w, m.h, m.adj);
      if(m.look && m.look.fx && P.fxPass) P.fxPass(ctx, m.w, m.h, m.look.fx);
    }
    if(m.up && m.up.factor > 1) c = P.upscaleApply(c, m.up);
    if(m.mask && m.mask.bmp){
      var cx = c.getContext("2d");
      var kx = m.mask.bmp.width / m.mask.sw, ky = m.mask.bmp.height / m.mask.sh;
      cx.globalCompositeOperation = "destination-in";
      cx.imageSmoothingQuality = "high";
      cx.drawImage(m.mask.bmp, m.sx*kx, m.sy*ky, m.sw*kx, m.sh*ky, 0, 0, m.w, m.h);
      cx.globalCompositeOperation = "source-over";
    }
    var out = c.transferToImageBitmap();
    self.postMessage({id: m.id, bmp: out}, [out]);
  }catch(err){
    self.postMessage({id: m.id, err: String((err && err.message) || err)});
  }
};
