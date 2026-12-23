const $=195, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const upgrades=[
  ['VOLTAGE','Damage per pulse',8,12],
  ['FREQUENCY','Pulses per second',7,15],
  ['RADIUS','Pulse reach',6,10],
  ['ARMOR','Hull points',5,18],
  ['ARC LINK','Extra targets per hit',4,36],
  ['ORBITALS','Rotating blades',3,48]
]
const names=['DUSK','STATIC','ECLIPSE','MIRAGE','NOVA']
const fresh=()=>({cash:0,level:[0,0,0,0,0,0],unlocked:0,best:0,crt:true,sound:true,shake:true,relative:true})
let data=fresh()
try{Object.assign(data,JSON.parse(localStorage.aftercoil||'{}'))}catch{}
function save(){localStorage.aftercoil=JSON.stringify(data)}
let mode='home',sector=data.unlocked,buttons=[],back='home',time=0,audio
function beep(f=490,d=.07,type='square',vol=.035){
  if(!audio||!data.sound)return
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*.57,t+d)
  g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g);g.connect(audio.destination);o.start();o.stop(t+d)
}
function show(m){mode=m;buttons=[];drag=null}
function price(i){return Math.round(upgrades[i][3]*1.63**data.level[i])}
function buy(i){
  if(data.level[i]>=upgrades[i][2]||price(i)>data.cash){beep(115);return}
  data.cash-=price(i);data.level[i]++;save();beep(1160,.22)
}
let player,age,foes,shots,fx,spawnIn,earned,kills,boss,shake,pulseIn,drag=null
function stats(){
  const [d,f,r,h,z,b]=data.level
  return [1+d,+(2+f*.6).toFixed(1),65+r*9,3+h,z,b]
}
function launch(){
  const [damage,rate,r,hp,links,blades]=stats()
  player={x:$,y:H*.6,hp,r,damage,rate,links,blades,safe:1}
  age=earned=kills=shake=pulseIn=0;spawnIn=.5;boss=null
  shots=[];fx=[];foes=[]
  show('run');beep(790,.3,'sawtooth')
  for(let i=0;i<8;i++)spawn(i*Math.PI/4,112+i*10,0)
}
function spawn(angle=Math.random()*6.28,d=0,kind=0){
  const dx=Math.cos(angle),dy=Math.sin(angle)
  if(!d)d=Math.min(($+20)/Math.abs(dx),(H/2+20)/Math.abs(dy))
  const hp=Math.ceil([1,2,4,65][kind]*(1+sector*.85+sector**2*.25))
  const m={x:$+dx*d,y:(kind===3?topY+68:H*(d>=112&&d<=182?.6:.5)+dy*d),kind,hp,max:hp,
    r:[9,11,14,32][kind],speed:[48,65,29,30][kind]*(1+sector*.12),cool:1.3,hit:0,blade:0}
  if(kind===3)m.x=$
  foes.push(m);return m
}
function sparks(p,c,n=8){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,v=30+Math.random()*112
    fx.push({x:p.x,y:p.y,vx:v*Math.cos(a),vy:v*Math.sin(a),c,life:.34})
  }
}
function hit(m,amount){
  if(m.hp<=0)return
  m.hp-=amount;m.hit=.11
  if(m.hp<=0){
    const value=[1,2,4,38][m.kind]*(sector+1)
    kills++;earned+=value;data.cash+=value
    data.best=Math.max(data.best,kills);save()
    sparks(m,gold);sparks(m,pink,4);beep(240+Math.random()*180,.095,'triangle',.095)
  }
}
function pulse(){
  const p=player
  fx.push({x:p.x,y:p.y,r:p.r,c:ice,life:.23})
  beep(146,.08,'sine',.05)
  let from=null
  for(const m of foes)if(m.hp>0&&dist(m,p)<p.r+m.r){hit(m,p.damage);from=m}
  for(let i=0;from&&i<p.links;i++){
    const next=foes.find(m=>m.hp>0&&dist(m,p)>=p.r+m.r&&dist(from,m)<135&&!m.linked)
    if(!next)break
    fx.push({line:[from.x,from.y,(from.x+next.x)/2+12,(from.y+next.y)/2-8,next.x,next.y],life:.14,c:gold})
    next.linked=true;hit(next,p.damage);from=next
  }
}
function blades(){
  return Array.from({length:player.blades},(_,i)=>{
    const a=age*3.9+i*Math.PI*2/player.blades
    return {x:player.x+48*Math.cos(a),y:player.y+48*Math.sin(a)}
  })
}
function hurt(){
  if(player.safe>0)return
  player.hp--;player.safe=1.25;shake=.25;beep(98,.35,'sawtooth',.07);sparks(player,pink,18)
}
function finish(win){
  if(win&&sector===data.unlocked&&sector<4)data.unlocked++
  save();show(win?'win':'loss');beep(win?990:92,.5)
}
function update(dt){
  age+=dt;shake=Math.max(0,shake-dt)
  const p=player
  p.safe-=dt;spawnIn-=dt;pulseIn-=dt
  if(age>=30&&!boss){boss=spawn(0,1,3);beep(75,.6,'sawtooth')}
  if(spawnIn<=0){
    if(!boss&&foes.length<22)spawn(Math.random()*6.283,0,age>9?1:0)
    spawn(undefined,0,age>15&&Math.random()<.22?2:age>6&&Math.random()<.34?1:0)
    spawnIn=boss?1.35:Math.max(.26,.62-sector*.055-age*.009)
  }
  fx=fx.filter(f=>(f.life-=dt)>0)
  for(const f of fx)if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}
  if(pulseIn<=0){pulseIn+=1/p.rate;pulse()}
  const orbs=blades()
  for(const m of foes){
    m.hit-=dt;m.blade-=dt;m.cool-=dt;m.linked=false
    if(m.hp<=0)continue
    const angle=Math.atan2(p.y-m.y,p.x-m.x)
    if(m.kind!==2||dist(m,p)>155){
      m.x+=Math.cos(angle)*m.speed*dt;m.y+=Math.sin(angle)*m.speed*dt
    }
    if(m.kind>=2&&m.cool<=0){
      const n=m===boss?10:1
      for(let i=0;i<n;i++){
        const a=angle+i*6.283/n
        shots.push({x:m.x,y:m.y,vx:108*Math.cos(a),vy:108*Math.sin(a),life:7})
      }
      m.cool=m===boss?1.65-sector*.13:3
    }
    if(m.blade<=0&&orbs.some(o=>dist(o,m)<m.r+8)){hit(m,p.damage);m.blade=.28}
    if(m.hp>0&&dist(m,p)<m.r+8)hurt()
  }
  foes=foes.filter(m=>m.hp>0)
  shots=shots.filter(s=>{
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(dist(s,p)<12){hurt();return false}
    return (s.life-=dt)>0&&s.x>0&&s.x<W&&s.y>0&&s.y<H
  })
  if(boss&&boss.hp<=0)finish(true)
  else if(p.hp<=0)finish(false)
}
function field(){
  rect(0,0,W,H,ink)
  halo($,H*.5,410,['#2e1652','#132c52','#40153b','#113949','#3a1c36'][sector])
  for(let i=-5;i<=5;i++)rect($+i*38,0,1,H,'#986ae41f')
  for(let y=(age*9)%38;y<H;y+=38)rect(0,y,W,1,'#986ae41f')
  for(const [x,f,r] of stars)rect(x,(f*H+age*r*8)%H,r/2,r/2,'#d5bfff80')
  ctx.save()
  if(data.shake&&shake)ctx.translate(Math.sin(age*92)*shake*14,Math.cos(age*99)*shake*14)
  const p=player
  ring(p.x,p.y,p.r,'#7affed40')
  for(const f of fx){
    ctx.globalAlpha=Math.min(1,f.life*4)
    if(f.line)poly(f.line,null,f.c,3)
    else if(f.r)ring(f.x,f.y,f.r*Math.sqrt(1-f.life/.23),f.c,2)
    else rect(f.x,f.y,3,3,f.c)
  }
  ctx.globalAlpha=1
  for(const m of foes){
    const c=m.hit>0?snow:[pink,gold,violet,pink][m.kind],r=m.r
    ctx.save();ctx.translate(m.x,m.y)
    halo(0,0,r*2.4,c+'42')
    ctx.rotate(age*(m===boss?.7:1.4))
    if(m===boss){
      ring(0,0,38,'#f8739f55',3)
      ctx.beginPath();ctx.arc(0,0,38,0,6.283*m.hp/m.max);ctx.strokeStyle=gold;ctx.stroke()
    }
    const n=[4,3,6,8][m.kind],shape=[]
    for(let i=0;i<n;i++)shape.push(r*Math.cos(i*6.283/n),r*Math.sin(i*6.283/n))
    poly(shape,ink,c,2)
    rect(-r*.33,-r*.33,r*.66,r*.66,c)
    if(m===boss)for(let j=0;j<4;j++){ctx.rotate(Math.PI/2);rect(-4,18,8,7,gold)}
    ctx.restore()
  }
  for(const s of shots){ring(s.x,s.y,4,pink,3);rect(s.x-2,s.y-2,4,4,snow)}
  for(const o of blades())star(o.x,o.y,11,gold)
  if(p.safe<=0||Math.sin(age*28)>-.25)ship(p.x,p.y,2,age)
  for(let i=0;i<p.hp;i++)rect(p.x+i*5-p.hp*2.5,p.y+23,4,3,p.hp===1?pink:ice)
  ctx.restore()
}
function zone(x,y,w,h,action){buttons.push({x,y,w,h,action})}
const icons={
  play:['A.....','AAA...','AAAAA.','AAAAAA','AAAAA.','AAA...','A.....'],
  up:['...A...','..AAA..','.AAAAA.','AAAAAAA','..AAA..','..AAA..','..AAA..'],
  set:['.A.....','AAAAAAA','.A.....','.....A.','AAAAAAA','.....A.'],
  prev:['...A','..AA','.AAA','AAAA','.AAA','..AA','...A'],
  next:['A...','AA..','AAA.','AAAA','AAA.','AA..','A...']
}
function button(y,title,action,primary=false,icon=''){
  const c=primary?ink:snow,b=primary?ice:'#9278e4'
  panel(54,y-22,282,52,primary?'#238290':'#4a327b',ink,8)
  panel(54,y-26,282,51,primary?ice:'#231844',b,8)
  rect(63,y-24,264,2,primary?'#d4fffa':'#584585')
  if(icon)sprite(icons[icon],85,y,2,{A:primary?ink:violet})
  label(title,$,y,2.5,c,0,1.6)
  zone(48,y-28,294,59,action)
}
function balance(y){
  gem(340-String(data.cash).length*12,y)
  label(data.cash,362,y,2,gold,1)
}
function home(){
  sky(time)
  label('SECTOR 0'+(sector+1),28,topY,1.6,ice,-1)
  balance(topY)
  logo(H*.199,time)
  const y=H*.423+Math.sin(time*2)*4
  ship($,y,4,time)
  for(let i of [-1,1]){
    sprite(icons[i<0?'prev':'next'],$+i*107,y,2,(i<0?sector>0:sector<data.unlocked)?{A:snow}:{A:'#715595'})
    zone($+i*107-30,y-28,60,56,()=>{sector=clamp(sector+i,0,data.unlocked)})
  }
  label(names[sector],$,H*.511,1.7,snow,0,2)
  const center=H*.692,step=Math.min(73,H*.099)
  button(center-step,'LAUNCH',launch,true,'play')
  button(center,'UPGRADES',()=>show('shop'),false,'up')
  if(data.level.some((v,i)=>v<upgrades[i][2]&&price(i)<=data.cash))star(307,center,7,gold)
  button(center+step,'OPTIONS',()=>{back='home';show('options')},false,'set')
  label('HOW TO PLAY',$,bottomY-13,1.8,muted,0,1.5)
  zone(85,bottomY-42,220,60,()=>show('help'))
}
function menu(){
  rect(0,0,W,H,ink);halo($,H*.31,360,'#321659')
  for(const [x,y] of stars)rect(x,y*H,2,2,'#ae89ff55')
  const end=bottomY-29,mid=(topY+end)/2
  if(mode==='shop'){
    label('UPGRADES',26,topY+4,2.5,ice,-1);balance(topY+4)
    const h=Math.min(97,(end-topY-60)/6),start=mid-h*3
    upgrades.forEach(([title,desc,max],i)=>{
      const y=start+h*(i+.5),lvl=data.level[i],done=lvl===max,can=data.cash>=price(i)&&!done
      panel(19,y-h/2+4,352,h-8,'#21193e',can?'#5dcbbf':'#493673')
      label(title,34,y-16,1.9,snow,-1)
      label(desc.toUpperCase(),34,y+2,1.3,muted,-1)
      for(let j=0;j<max;j++)rect(34+j*18,y+15,15,5,j<lvl?ice:'#504071')
      label(stats()[i],246,y-15,1.7,ice,1)
      panel(263,y-20,94,40,can?ice:'#342859',null,4)
      if(!done)gem(278,y,1.5)
      label(done?'MAX':price(i),done?310:319,y,1.8,can?ink:done?ice:gold)
      zone(19,y-h/2,352,h,()=>buy(i))
    })
    button(end,'BACK',()=>show('home'))
  }else if(mode==='options'){
    label('OPTIONS',$,topY+38,3.4,ice)
    ;[['MOVEMENT','relative'],['CRT EFFECT','crt'],['SOUND','sound'],['IMPACT SHAKE','shake']].forEach(([title,key],i)=>{
      const y=mid-90+i*68
      panel(25,y-27,340,54,'#21193e','#695298')
      label(title,40,y,2,snow,-1)
      label(key==='relative'?(data[key]?'TRACKPAD':'DIRECT'):data[key]?'ON':'OFF',346,y,1.9,data[key]?ice:gold,1)
      zone(25,y-30,340,60,()=>{data[key]=!data[key];save()})
    })
    label(data.relative?'DRAG ANYWHERE TO STEER':'SHIP FOLLOWS YOUR FINGER',$,mid+177,1.6,muted)
    button(end,'BACK',()=>show(back))
  }else if(mode==='help'){
    label('HOW TO PLAY',$,topY+22,3,ice)
    const gap=Math.min(104,(end-topY-70)/4)
    ;[['STEER',data.relative?'DRAG ANYWHERE LIKE A TRACKPAD':'DRAG TO MOVE THE SHIP','TAP WITH TWO FINGERS TO PAUSE'],
      ['PULSE','KEEP ENEMIES INSIDE YOUR RING','IT FIRES AUTOMATICALLY'],
      ['SURVIVE','DODGE CONTACT AND PINK SHOTS','BREAK THE CORE AT 30 SECONDS'],
      ['UPGRADE','EARN CHIPS WITH EVERY KILL','SPEND THEM BETWEEN FLIGHTS']].forEach(([a,b,c],i)=>{
      const y=mid+(i-1.5)*gap
      label(a,$,y-21,2.2,gold);label(b,$,y+4,1.65,snow);label(c,$,y+24,1.65,muted)
    })
    button(end,'BACK',()=>show('home'))
  }else if(mode==='pause'){
    label('PAUSED',$,mid-144,4,ice)
    label('CHIPS EARNED  '+earned,$,mid-80,2,gold)
    button(mid,'RESUME',()=>show('run'),true)
    button(mid+70,'OPTIONS',()=>{back='pause';show('options')})
    button(mid+140,'END FLIGHT',()=>finish(false))
  }else{
    const win=mode==='win',next=win&&sector<4
    label(win?next?'SECTOR CLEAR':'NOVA CLEAR':'FLIGHT OVER',$,mid-165,3.4,win?ice:pink)
    label(names[sector]+' / '+Math.floor(age)+'S',$,mid-111,2,muted)
    label('KILLS '+kills+'   BEST '+data.best,$,mid-66,2,snow)
    label('+'+earned+' CHIPS',$,mid-22,2.4,gold)
    button(mid+55,next?'NEXT SECTOR':'RETRY',()=>{if(next)sector++;launch()},true)
    button(mid+125,'UPGRADES',()=>{if(next)sector++;show('shop')})
    button(mid+195,'MAIN MENU',()=>{if(next)sector++;show('home')})
  }
}
function move(a){
  player.x=clamp(a.x,15,W-15);player.y=clamp(a.y,topY-7,bottomY-12)
}
screenCanvas.onpointerdown=e=>{
  if(!audio&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume()
  const a=point(e,data.crt)
  if(mode==='run'){
    if(drag){show('pause');return}
    drag={...a,id:e.pointerId}
    screenCanvas.setPointerCapture(e.pointerId)
    if(!data.relative)move(a)
  }else{
    const b=buttons.find(b=>a.x>=b.x&&a.x<=b.x+b.w&&a.y>=b.y&&a.y<=b.y+b.h)
    if(b){b.action();beep()}
  }
}
screenCanvas.onpointermove=e=>{
  if(mode!=='run')return
  const a=point(e,data.crt)
  if(e.pointerType==='mouse'||!data.relative)move(a)
  else if(e.pointerId===drag?.id){
    move({x:player.x+(a.x-drag.x)*1.25,y:player.y+(a.y-drag.y)*1.25})
    Object.assign(drag,a)
  }
}
screenCanvas.onpointerup=screenCanvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
function pause(){if(mode==='run')show('pause')}
window.onblur=pause
document.onvisibilitychange=()=>{if(document.hidden)pause()}
window.onkeydown=e=>{if(e.key==='Escape')pause()}
window.onresize=()=>{resize();if(mode==='run')move(player)}
let last=0
function frame(ms){
  const dt=Math.min(.05,(ms-last)/1000);time+=dt;last=ms
  if(mode==='run')update(dt)
  buttons=[]
  if(mode==='run')field()
  else if(mode==='home')home()
  else menu()
  present(data.crt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
