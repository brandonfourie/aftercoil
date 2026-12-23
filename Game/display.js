// Draw in logical points, then sample the frame through a shallow barrel lens.
const screenCanvas=document.querySelector('canvas'), buffer=document.createElement('canvas')
const ctx=buffer.getContext('2d',{alpha:false})
let gl=screenCanvas.getContext('webgl',{alpha:false,antialias:false}), present
let W,H,topY,bottomY,scale
function resize(){
  W=390; H=Math.max(620,Math.round(W*innerHeight/innerWidth))
  scale=Math.min(2,Math.max(1,devicePixelRatio*innerHeight/H))
  buffer.width=screenCanvas.width=Math.round(W*scale)
  buffer.height=screenCanvas.height=Math.round(H*scale)
  ctx.setTransform(scale,0,0,scale,0,0)
  const css=getComputedStyle(document.getElementById('insets'))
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
const ink='#0b0822',ice='#72ffef',snow='#fffbff',pink='#ff518d',gold='#ffcd66',violet='#a68aff',muted='#b6acd9'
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
const shipArt=[
'.......w.......','......wcw......','......wcw......','.....wcccw.....',
'.....wdddw.....','....wdbbbdw....','..w.wdbpbdw.w..','..wwcdbbbdcww..',
'.wwcccvvvcccww.','.wccvwwwwwvccw.','wcvvddcccddvvcw','cvd..vdddv..dvc','v....c...c....v']
function ship(x,y,s,t){
  halo(x,y,16*s,'#287aff66')
  for(let dir of [-1,1]){
    let a=x+dir*s*2
    rect(a-s,y+6*s,2*s,(3+Math.sin(t*37))*s,'#7557ff')
    rect(a-s/2,y+6*s,s,(2+Math.sin(t*24))*s,ice)
  }
  sprite(shipArt,x,y,s,{w:snow,c:ice,d:'#332583',b:'#13132c',v:'#8184ff',p:pink})
}
function gem(x,y,s=2){
  sprite(['..aaa..','.abbba.','abwwwba','abbbbba','.abbba.','..aaa..'],x,y,s,{a:'#f58254',b:gold,w:snow})
}
const stars=Array.from({length:114},(_,i)=>[(i*379.71)%390,(i*.618)%1,1+i%3])
function sky(t){
  rect(0,0,W,H,ink)
  const y=H*.429
  halo(195,y,342,'#592095')
  halo(195,y,182,'#e42c8277')
  for(const [x,f,r] of stars){
    let a=f*H
    if(a>y||a<10)continue
    ctx.globalAlpha=.68+.32*Math.sin(x+t*2)
    if(r===3&&x%5<1)star(x,a,5,snow)
    else rect(x,a,r*.7,r*.7,r===1?ice:muted)
  }
  ctx.globalAlpha=1
  const sun=ctx.createLinearGradient(0,y-112,0,y)
  sun.addColorStop(0,'#ffe783');sun.addColorStop(.48,'#ff7c69');sun.addColorStop(1,'#fa2a92')
  ctx.save();ctx.beginPath();ctx.arc(195,y-40,72,0,7);ctx.clip()
  rect(119,y-114,152,36,sun)
  for(let i=0;i<8;i++)rect(119,y-77+i*11,152,10-i,sun)
  ctx.restore()
  for(let j=0;j<2;j++){
    let path=[-4,y]
    for(let x=-4;x<=396;x+=8){
      const h=Math.abs(x-195)/195
      const peak=(.55+.19*Math.sin(x*.094+j*5)+.12*Math.cos(x*.37+j)+.14*Math.cos(x*.06))*h
      let v=y-Math.round((peak*(120-j*28)+11-j*13)/3)*3
      path.push(x,v)
    }
    path.push(396,y)
    poly(path,j?'#170f37':'#39125b',j?'#9255eb':'#fa549b',1.6)
    for(let i=2;i<path.length-3;i+=2){
      let x=path[i],v=path[i+1]
      poly([x,v,x+(195-x)*.18,y],null,j?'#47307c':'#842f96')
    }
  }
  rect(0,y,W,H-y,'#130c30')
  for(let x=-15;x<=15;x++)poly([195+x*15,y,195+x*174,H],null,'#6132a4',1.1)
  for(let i=0;i<18;i++)rect(0,y+4*Math.pow(1.34,i+(t*.36)%1),W,1.2,'#6535ba')
  let fade=ctx.createLinearGradient(0,y,0,H)
  fade.addColorStop(0,'#ed37b263');fade.addColorStop(.17,'#1c134039');fade.addColorStop(.8,'#09071adc')
  rect(0,y,W,H-y,fade);rect(0,y,W,2,'#ff79cd')
}
function logo(y,t){
  ctx.save();ctx.translate(194,y);ctx.transform(1,0,-.21,1,0,0)
  const grad=ctx.createLinearGradient(0,-23,0,24)
  for(const [i,c] of [[0,snow],[.46,'#b9ebff'],[.47,'#987aff'],[.56,'#6641da'],[1,'#ff9dde']])grad.addColorStop(i,c)
  function letters(c,dy,grow){
    for(const [n,ch] of [...'AFTERCOIL'].entries()){
      glyphs[ch].forEach((bits,j)=>{
        for(let i=0;i<5;i++)if(bits&(16>>i))
          rect(-168+n*38+i*6-grow,j*7-24+dy-grow,9+2*grow,7+2*grow,c)
      })
    }
  }
  letters('#130726',7,4);letters('#d34bb5',6,2);letters('#140726',2,2);letters(grad,0,0)
  ctx.restore()
  star(53,y-22,8+Math.sin(t*3)*3,snow);star(319,y+19,7+Math.sin(t*4)*3,snow)
}
