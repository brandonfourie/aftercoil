// Draw in logical points, then sample the frame through a shallow barrel lens.
const screenCanvas=document.querySelector('canvas'), buffer=document.createElement('canvas')
const ctx=buffer.getContext('2d',{alpha:false})
let gl=screenCanvas.getContext('webgl',{alpha:false,antialias:false}), present
let W,H,topY,bottomY,scale,wide,edge
function resize(){
  wide=innerWidth>innerHeight
  const ratio=innerWidth/innerHeight
  W=wide?Math.max(780,Math.round(390*ratio)):390
  H=Math.max(wide?390:620,Math.round(W/ratio))
  scale=Math.min(2,Math.max(1,devicePixelRatio*innerHeight/H))
  buffer.width=screenCanvas.width=Math.round(W*scale)
  buffer.height=screenCanvas.height=Math.round(H*scale)
  ctx.setTransform(scale,0,0,scale,0,0)
  const css=getComputedStyle(document.getElementById('insets'))
  edge=wide?Math.max(26,parseFloat(css.paddingLeft)*W/innerWidth+10,parseFloat(css.paddingRight)*W/innerWidth+10):0
  topY=Math.max(32,parseFloat(css.paddingTop)*H/innerHeight+16)
  bottomY=H-Math.max(29,parseFloat(css.paddingBottom)*H/innerHeight+10)
  if(gl)gl.viewport(0,0,buffer.width,buffer.height)
}
resize()
function setupDisplay(){
  if(!gl){
    const flat=screenCanvas.getContext('2d')
    present=()=>flat.drawImage(buffer,0,0)
    return
  }
  const p=gl.createProgram()
  function add(kind,source){
    const s=gl.createShader(kind)
    gl.shaderSource(s,source);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s)
  }
  add(gl.VERTEX_SHADER,`attribute vec2 pos;
    varying vec2 uv;
    void main(){uv=pos*vec2(.5,-.5)+.5;gl_Position=vec4(pos,0.,1.);}`)
  add(gl.FRAGMENT_SHADER,`precision highp float;
    varying vec2 uv;
    uniform sampler2D frame;
    uniform float crt;
    uniform float rows;
    void main(){
      vec2 d=uv*2.-1.;
      vec2 q=uv+crt*.014*d*d.yx*d.yx;
      vec3 c=texture2D(frame,q).rgb;
      if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))c=vec3(.02);
      float scan=.95+.05*cos(q.y*rows*3.141593);
      float edge=1.-.115*dot(d,d);
      gl_FragColor=vec4(c*mix(1.,scan*edge,crt),1.);
    }`)
  gl.linkProgram(p);gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const a=gl.getAttribLocation(p,'pos')
  gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  const lens=gl.getUniformLocation(p,'crt'),rows=gl.getUniformLocation(p,'rows')
  present=on=>{
    gl.uniform1f(lens,+on);gl.uniform1f(rows,H)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
setupDisplay()
screenCanvas.addEventListener('webglcontextlost',e=>e.preventDefault())
screenCanvas.addEventListener('webglcontextrestored',setupDisplay)
function point(e,crt){
  let x=e.clientX/innerWidth,y=e.clientY/innerHeight
  const a=x*2-1,b=y*2-1
  if(gl&&crt){x+=.014*a*b*b;y+=.014*b*a*a}
  return {x:x*W,y:y*H}
}
const blue='#459aff'
const ink='#050505',accent='#ff3744',snow='#e3e3e3',red='#ff3547',silver='#dddddd',violet='#bc70ff',muted='#939393'
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function poly(points,c,stroke,width=1){
  ctx.beginPath();ctx.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  if(c){ctx.closePath();ctx.fillStyle=c;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function panel(x,y,w,h,c,b,r=6){
  poly([x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r],c,b,2)
}
function ring(x,y,r,c,w=1){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
}
function halo(x,y,r,c){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,g)
}
function star(x,y,s,c){
  poly([x,y-s,x+s*.23,y-s*.22,x+s*.85,y,x+s*.23,y+s*.22,x,y+s,x-s*.23,y+s*.22,x-s*.85,y,x-s*.23,y-s*.22],c)
}
// Five-bit rows for a deliberately square arcade face.
const glyphs={}
'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-./:!?<>'.split('').forEach((k,i)=>{
  glyphs[k]=[
  'ehhhvhh','uhhuhhu','fgggggf','uhhhhhu','vgguggv','vgguggg','fggnhhf','hhhvhhh',
  'v44444v','72222ic','hikokih','ggggggv','hrllhhh','hppljjh','ehhhhhe','uhhuggg','ehhhlib',
  'uhhukih','fgge11u','v444444','hhhhhhe','hhhhha4','hhhlllh','hha4ahh','hha4444','v1248gv',
  'ehjlphe','4c4444e','eh1248v','u11e11u','26aiv22','vggu11u','egguhhe','v124888','ehhehhe','ehhf11e',
  '044v440','000v000','0000066','11248gg','0660660','4444404','eh12404','248g842','8421248'
  ][i].split('').map(v=>parseInt(v,32))
})
function label(str,x,y,s=2,c=snow,align=0,gap=1){
  str=String(str)
  x=Math.round(x-(str.length*(5+gap)-gap)*s*(align+1)/2)
  y=Math.round(y-3.5*s)
  ctx.fillStyle=c
  for(const ch of str){
    const rows=glyphs[ch]
    if(rows)for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(rows[j]&(16>>i))
      ctx.fillRect(Math.round(x+i*s),Math.round(y+j*s),Math.ceil(s),Math.ceil(s))
    x+=(5+gap)*s
  }
}
function sprite(rows,x,y,s,palette){
  rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if(palette[ch])rect(Math.round(x+(i-row.length/2)*s),Math.round(y+(j-rows.length/2)*s),s,s,palette[ch])
  }))
}
const stars=Array.from({length:100},(_,i)=>[(i*379.71)%390,(i*.618)%1,1+i%3])
function grid(t){
  rect(0,0,W,H,ink)
  for(let i=-Math.ceil(W/40);i<=W/40;i++)for(let y=(t*3)%20;y<H;y+=20)
    rect($+i*20,Math.floor(y),2,2,'#1c1818')
  for(const [x,f,r] of stars)
    rect(Math.floor(x*W/390),Math.floor((f*H+t*r*4)%H),r,r,'#b9b1b133')
}
function block(x,y,s){
  x=Math.round(x);y=Math.round(y)
  rect(x-s,y-s,s*2,s*2,'#d9d9d9')
  sprite(['..a..','.aaa.','aa.aa'],x,y,Math.floor(s/4),{a:ink})
}
function gem(x,y,s=2){
  sprite(['..aaa..','.abbba.','abwwwba','abbbbba','.abbba.','..aaa..'],x,y,s,{a:'#888888',b:silver,w:snow})
}
function corners(x,y,r){
  for(const dx of [-1,1])for(const dy of [-1,1]){
    const a=Math.round(x+dx*r),b=Math.round(y+dy*r)
    rect(a-(dx>0?10:0),b-(dy>0?2:0),10,2,snow)
    rect(a-(dx>0?2:0),b-(dy>0?10:0),2,10,snow)
  }
}
// Each silhouette keeps its outline. Only the interior drains, from the top.
function enemy(x,y,k,fraction=1,flash=false){
  const r=[7,13,18,32][k],c=[red,blue,violet,red][k]
  x=Math.round(x);y=Math.round(y)
  halo(x,y,2.7*r,c+'35')
  if(k===0){
    rect(x-7,y-7,14,14,flash?snow:c)
    rect(x-5,y-5,10,10,ink)
    rect(x-5,y+5-10*fraction,10,10*fraction,c)
    return
  }
  ctx.save();ctx.translate(x,y)
  const path=k===1?[-13,12,-13,9,-10,9,-10,4,-7,4,-7,-2,-4,-2,-4,-8,-1,-8,-1,-12,1,-12,1,-8,4,-8,4,-2,7,-2,7,4,10,4,10,9,13,9,13,12]:
    k===2?[-8,-17,8,-17,8,-14,14,-14,14,-8,17,-8,17,8,14,8,14,14,8,14,8,17,-8,17,-8,14,-14,14,-14,8,-17,8,-17,-8,-14,-8,-14,-14,-8,-14]:
    [-30,-15,-15,-30,15,-30,30,-15,30,15,15,30,-15,30,-30,15]
  poly(path,ink,flash?snow:c,2)
  ctx.clip()
  rect(-r,r-2-(2*r-4)*fraction,2*r,(2*r-4)*fraction,c)
  if(k===2)square(0,0,7,ink,7)
  if(k===3){
    square(0,0,16,ink,4)
    rect(-6,-6,12,12,ink)
  }
  ctx.restore()
}
function square(x,y,r,c,w=2){
  r=Math.round(r)
  x=Math.round(x)-r;y=Math.round(y)-r
  rect(x,y,2*r,w,c);rect(x,y+2*r-w,2*r,w,c)
  rect(x,y+w,w,2*r-2*w,c);rect(x+2*r-w,y+w,w,2*r-2*w,c)
}
function logo(y,x){
  ctx.save();ctx.translate(x,Math.round(y));ctx.scale(wide?.85:1,wide?1:1.28)
  label('AFTERCOIL',0,4,6,'#441117')
  label('AFTER',-159,0,6,snow,-1)
  label('COIL',21,0,6,accent,-1)
  ctx.restore()
}
