'use strict';
// Map symbols for facility points, drawn on a Leaflet canvas so ten thousand of them stay fast:
//   school       red rounded square with a white schoolhouse
//   kindergarten purple rounded square with a white child
//   health       coloured circle with a white plus
// Far out (below GLYPH_ZOOM) every point is a small dot, as before; the symbol appears once zoomed in.
// OMGlyph.marker(latlng, {glyph, fill, renderer, ...}) returns a Leaflet layer; OMGlyph.icon(glyph, fill) a legend swatch.
(function(){
const GLYPH_ZOOM=11;
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
// s is the half-size in pixels
function draw(c,glyph,x,y,s,fill){
 c.save();c.lineJoin='round';
 if(glyph==='health'){c.beginPath();c.arc(x,y,s,0,2*Math.PI);c.fillStyle=fill;c.fill();c.lineWidth=1.5;c.strokeStyle='#fff';c.stroke();
  const a=s*.62,b=s*.2;c.fillStyle='#fff';c.fillRect(x-a,y-b,2*a,2*b);c.fillRect(x-b,y-a,2*b,2*a)}
 else{rr(c,x-s,y-s,2*s,2*s,s*.32);c.fillStyle=fill;c.fill();c.lineWidth=1.5;c.strokeStyle='#fff';c.stroke();c.fillStyle='#fff';
  if(glyph==='school'){ // roof, walls, door
   c.beginPath();c.moveTo(x-s*.68,y-s*.06);c.lineTo(x,y-s*.66);c.lineTo(x+s*.68,y-s*.06);c.closePath();c.fill();
   c.fillRect(x-s*.5,y-s*.1,s,s*.7);c.fillStyle=fill;c.fillRect(x-s*.13,y+s*.2,s*.26,s*.4);
   c.beginPath();c.arc(x,y-s*.24,s*.11,0,2*Math.PI);c.fill()}
  else{ // child: head, arms, dress
   c.beginPath();c.arc(x,y-s*.42,s*.2,0,2*Math.PI);c.fill();
   c.beginPath();c.moveTo(x,y-s*.18);c.lineTo(x+s*.4,y+s*.52);c.lineTo(x-s*.4,y+s*.52);c.closePath();c.fill();
   c.lineWidth=s*.14;c.strokeStyle='#fff';c.lineCap='round';c.beginPath();c.moveTo(x-s*.52,y-s*.02);c.lineTo(x+s*.52,y-s*.02);c.stroke()}}
 c.restore()}
function install(){
 if(!window.L||L.GlyphMarker)return;
 L.GlyphMarker=L.CircleMarker.extend({
  options:{glyph:'school',size:9,dot:4},
  _project(){L.CircleMarker.prototype._project.call(this);this._radius=this._big()?this.options.size:this.options.dot;this._updateBounds()},
  _big(){return this._map&&this._map.getZoom()>=GLYPH_ZOOM},
  _updatePath(){const r=this._renderer;
   if(!r._ctx||!this._big())return L.CircleMarker.prototype._updatePath.call(this);
   if(!r._drawing||this._empty())return;
   const p=this._point,o=this.options;draw(r._ctx,o.glyph,p.x,p.y,o.size*(o.scale||1),o.fillColor)}});
}
window.OMGlyph={
 marker(ll,o){install();return new L.GlyphMarker(ll,Object.assign({weight:1.2,color:'#fff',fillOpacity:1},o))},
 icon(glyph,fill,px=18){const c=document.createElement('canvas'),d=window.devicePixelRatio||1;c.width=c.height=px*d;c.style.width=c.style.height=px+'px';c.className='om-glyph';c.setAttribute('aria-hidden','true');
  const x=c.getContext('2d');x.scale(d,d);draw(x,glyph,px/2,px/2,px/2-1.5,fill);return c},
 GLYPH_ZOOM,draw};
})();
