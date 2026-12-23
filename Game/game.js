let $=W/2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const upgrades=[
  ['POWER',-1,6,12],
  ['SPEED',6,7,15],
  ['RANGE',7,6,10],
  ['HULL',6,5,18],
  ['CHAIN',7,4,36],
  ['ORBIT',4,3,48],
  ['PIERCE',0,1,16],
  ['PHASE',0,1,22]
]
const names=['DUSK','STATIC','ECLIPSE','MIRAGE','NOVA']
const fresh=()=>({cash:0,level:upgrades.map(()=>0),unlocked:0,best:0,crt:true,sound:true,shake:true,relative:true})
let data=fresh()
try{Object.assign(data,JSON.parse(localStorage.aftercoil||'{}'))}catch{}
data.level=upgrades.map((_,i)=>data.level[i]||0)
function save(){
  try{localStorage.aftercoil=JSON.stringify(data)}
  catch{ /* Keep the current session playable when storage is unavailable. */ }
}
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
let selected=0
function available(i){return i===0||data.level[upgrades[i][1]]>0}
function buy(i){
  if(!available(i))return
  if(data.level[i]>=upgrades[i][2]||price(i)>data.cash){beep(115);return}
  data.cash-=price(i);data.level[i]++;save();beep(1160,.22)
}
let player,age,foes,shots,fx,spawnIn,earned,kills,boss,shake,pulseIn,drag=null
function stats(level=data.level){
  const [d,f,r,h,z,b]=level
  return [3+d,+(2+f*.6).toFixed(1),32+r*6,3+h,z,b,level[6],level[7]]
}
function launch(){
  const [damage,rate,r,hp,links,blades]=stats()
  player={x:$,y:H*.6,hp,r,damage,rate,links,blades,safe:1}
  age=earned=kills=shake=pulseIn=0;spawnIn=.5;boss=null
  shots=[];fx=[];foes=[]
  show('run');beep(790,.3,'sawtooth')
  for(let i=0;i<8;i++)spawn(i*Math.PI/4)
}
function spawn(angle=Math.random()*Math.PI*2,kind=0){
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const r=[7,13,18,32][kind]
  const d=Math.min(($+r+1)/Math.abs(dx),(H/2+r+1)/Math.abs(dy))
  const hp=Math.ceil([10,18,28,160][kind]*(1+sector*.28+sector**2*.025))
  const m={x:$+dx*d,y:H/2+dy*d,kind,hp,max:hp,r,
    speed:[29,35,27,23][kind]*(1+sector*.09),cool:1.3,hit:0,blade:0}
  foes.push(m);return m
}
function sparks(p,c,n=8){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,v=30+Math.random()*112
    fx.push({x:p.x,y:p.y,vx:v*Math.cos(a),vy:v*Math.sin(a),c,life:.34})
  }
}
function wave(p,r,c){
  fx.push({x:p.x,y:p.y,r,c,life:.16})
}
function inRange(m,p){
  return Math.max(Math.abs(m.x-p.x),Math.abs(m.y-p.y))<=p.r+m.r
}
function shielded(m){
  return (m.kind===1&&!data.level[6])||(m.kind===2&&!data.level[7])
}
function hit(m,amount){
  if(m.hp<=0)return
  if(shielded(m)){
    m.blocked=.2
    return
  }
  wave(m,m.r+15,m.kind===1?blue:m.kind===2?violet:snow)
  m.hp=Math.max(0,m.hp-amount);m.hit=.08;m.slow=.4
  if(m.hp<=0){
    const value=[1,2,4,38][m.kind]*(sector+1)
    kills++;earned+=value;data.cash+=value
    data.best=Math.max(data.best,kills);save()
    sparks(m,silver);sparks(m,red,4);beep(240+Math.random()*180,.095,'triangle',.095)
  }
}
function pulse(){
  const p=player
  wave(p,p.r,accent)
  beep(146,.08,'sine',.05)
  let from=null
  for(const m of foes)if(m.hp>0&&inRange(m,p)){
    hit(m,p.damage)
    if(shielded(m))continue
    if(m.kind===1)fx.push({line:[p.x,p.y,m.x,m.y],life:.11,c:blue})
    from=m
  }
  for(let i=0;from&&i<p.links;i++){
    const next=foes.find(m=>m.hp>0&&!shielded(m)&&!inRange(m,p)&&dist(from,m)<135&&!m.linked)
    if(!next)break
    fx.push({line:[from.x,from.y,(from.x+next.x)/2+12,(from.y+next.y)/2-8,next.x,next.y],life:.14,c:silver})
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
  wave(player,42,red)
  player.hp--;player.safe=1.25;shake=.25;beep(98,.35,'sawtooth',.07);sparks(player,red,18)
}
function finish(win){
  if(win&&sector===data.unlocked&&sector<4)data.unlocked++
  save();show(win?'win':'loss');beep(win?990:92,.5)
}
function update(dt){
  age+=dt;shake=Math.max(0,shake-dt)
  const p=player
  p.safe-=dt;spawnIn-=dt;pulseIn-=dt
  if(age>=30&&!boss){boss=spawn(-Math.PI/2,3);beep(75,.6,'sawtooth')}
  if(spawnIn<=0){
    if(!boss&&foes.length<16&&age>5)spawn()
    let kind=age>15&&Math.random()<.22?2:age>6&&Math.random()<.34?1:0
    // A single shielded scout of each type can follow the player.
    if(shielded({kind})&&foes.some(m=>m.kind===kind))kind=0
    spawn(undefined,kind)
    spawnIn=boss?1.35:Math.max(.26,.62-sector*.055-age*.009)
  }
  fx=fx.filter(f=>(f.life-=dt)>0)
  for(const f of fx)if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}
  if(pulseIn<=0){pulseIn+=1/p.rate;pulse()}
  const orbs=blades()
  for(const m of foes){
    m.blocked=Math.max(0,(m.blocked||0)-dt);m.hit-=dt;m.blade-=dt;m.cool-=dt;m.linked=false
    if(m.hp<=0)continue
    const angle=Math.atan2(p.y-m.y,p.x-m.x)
    const distance=dist(m,p)
    m.slow=Math.max(0,(m.slow||0)-dt)
    const stride=(m.speed+clamp((distance-p.r-18)*.7,0,80))*dt*(m.slow && m.kind!==3 ? .15 : 1)
    // Ranged enemies strafe once they reach firing distance.
    const heading=m.kind===2&&distance<150?angle+Math.PI/2:angle
    m.x+=Math.cos(heading)*stride;m.y+=Math.sin(heading)*stride
    if(m.kind>=2&&m.cool<=0&&m.x>0&&m.x<W&&m.y>0&&m.y<H){
      const n=m===boss?10:1
      for(let i=0;i<n;i++){
        const a=angle+i*6.283/n
        shots.push({x:m.x,y:m.y,vx:108*Math.cos(a),vy:108*Math.sin(a),life:7})
      }
      m.cool=m===boss?1.65-sector*.13:3
    }
    if(m.blade<=0&&orbs.some(o=>dist(o,m)<m.r+8)){hit(m,p.damage);m.blade=.28}
    if(m.hp>0&&dist(m,p)<m.r+10)hurt()
  }
  foes=foes.filter(m=>m.hp>0)
  shots=shots.filter(s=>{
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(dist(s,p)<14){hurt();return false}
    return (s.life-=dt)>0&&s.x>0&&s.x<W&&s.y>0&&s.y<H
  })
  if(boss&&boss.hp<=0)finish(true)
  else if(p.hp<=0)finish(false)
}
function field(){
  grid(age)
  ctx.save()
  if(data.shake&&shake)ctx.translate(Math.sin(age*92)*shake*14,Math.cos(age*99)*shake*14)
  const p=player
  corners(p.x,p.y,p.r)
  for(const f of fx){
    ctx.globalAlpha=Math.min(1,f.life*4)
    if(f.line)poly(f.line,null,f.c,3)
    else if(f.r){
      const t=f.life/.16
      ctx.globalAlpha=t
      square(f.x,f.y,9+(f.r-9)*(1-t*t*t),f.c,2)
    }
    else rect(f.x,f.y,3,3,f.c)
  }
  ctx.globalAlpha=1
  for(const m of foes){
    enemy(m.x,m.y,m.kind,m.hp/m.max,m.hit>0)
    if(shielded(m)){
      const c=m.kind===1?blue:violet
      sprite(['.aaa.','a...a','aaaaa','aa.aa','aaaaa'],m.x,m.y-m.r-8,2,{a:c})
      if(m.blocked)square(m.x,m.y,m.r+4,c)
    }
  }
  for(const s of shots){rect(s.x-4,s.y-4,8,8,red);rect(s.x-2,s.y-2,4,4,snow)}
  for(const o of blades())star(o.x,o.y,11,silver)
  if(p.safe>0)ctx.globalAlpha=.78+.22*Math.sin(age*20)
  block(p.x,p.y,10)
  ctx.globalAlpha=1
  for(let i=0;i<p.hp;i++)rect(p.x+i*5-p.hp*2.5,p.y+15,4,3,p.hp===1?red:snow)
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
icons.up=['..AAA..','..AAA..','...A...','.AAAAA.','.A...A.','AAA.AAA','AAA.AAA']
function button(y,title,action,primary=false,icon='',x=$){
  const c=primary?ink:snow
  panel(x-133,y-25,266,50,primary?accent:'#161616',primary?accent:'#363636',3)
  if(icon)sprite(icons[icon],x-103,y,2,{A:primary?ink:accent})
  label(title,x,y,2.4,c,0,1.6)
  zone(x-137,y-28,274,57,action)
}
function balance(y){
  gem(W-edge-50-String(data.cash).length*12,y)
  label(data.cash,W-edge-28,y,2,silver,1)
}
function home(){
  grid(time)
  balance(topY)
  const x=wide?W*.28:$,right=wide?W*.72:$
  logo(H*.19,x)
  const y=H*(wide?.55:.398)
  const a=time*1.6%1
  ctx.globalAlpha=(1-a)*.85
  square(x,y,18+40*Math.sqrt(a),accent,3)
  ctx.globalAlpha=1
  corners(x,y,58)
  block(x,y,18)
  for(const [dx,dy,k] of [[58,-36,0],[304,-55,1],[86,55,2],[336,37,0]]){
    enemy(x+(dx-195)*(wide?.8:1)+Math.cos(time+dx)*5,y+dy+Math.sin(time+dx)*9,k)
  }
  const sy=H*(wide?.859:.55)
  label('0'+(sector+1)+'  '+names[sector],x,sy,1.8,muted,0,1.5)
  for(const i of [-1,1])if(i<0?sector>0:sector<data.unlocked){
    sprite(icons[i<0?'prev':'next'],x+i*90,sy,2,{A:accent})
    zone(x+i*90-25,sy-24,50,48,()=>{sector+=i})
  }
  const center=H*(wide?.53:.739),step=wide?68:Math.min(68,H*.098)
  button(center-step,'PLAY',launch,true,'play',right)
  button(center,'UPGRADES',()=>show('shop'),false,'up',right)
  if(data.level.some((v,i)=>available(i)&&v<upgrades[i][2]&&price(i)<=data.cash))rect(right+100,center-3,6,6,silver)
  button(center+step,'OPTIONS',()=>{back='home';show('options')},false,'set',right)
}
const symbols=[
  ['...AA..','..AA...','.AA....','AAAAAAA','....AA.','...AA..','..AA...'],
  ['A..A...','AA.AA..','.AA.AA.','..AA.AA','.AA.AA.','AA.AA..','A..A...'],
  ['AAA.AAA','A.....A','A.....A','...A...','A.....A','A.....A','AAA.AAA'],
  ['AAAAAAA','A.....A','A..A..A','A.AAA.A','A..A..A','.A...A.','..AAA..'],
  ['....AAA','....A.A','....AAA','...A...','AAA....','A.A....','AAA....'],
  ['..AAA..','.A...A.','A.....A','A..A..A','A.....A','.A...AA','..AAAAA']
]
function shop(){
  grid(time)
  label('UPGRADES',edge+28,topY,2,accent,-1);balance(topY)
  const end=wide?H*.765:bottomY-22,base=wide?H*.345:end-120
  const left=wide?W*.28:$,right=wide?W*.72:$
  const first=topY+57,limit=wide?bottomY-18:base-48
  const depth=available(5)?3:available(1)||available(2)?2:available(6)?1:0
  const gap=Math.min(116,(limit-first)/3)
  const start=Math.round((limit+first-depth*gap)/2)
  const nodes=[[left,start],[left-135,start+2*gap],[left+45,start+2*gap],
    [left-45,start+2*gap],[left+135,start+2*gap],[left+135,start+3*gap],
    [left-90,start+gap],[left+90,start+gap]]
  nodes.forEach(([x,y],i)=>{
    if(!i||!available(i))return
    const [a,b]=nodes[upgrades[i][1]]
    const c=data.level[i]?accent:'#484848'
    rect(a-2,b,4,gap/2,c)
    rect(Math.min(a,x)-2,b+gap/2-2,Math.abs(x-a)+4,4,c)
    rect(x-2,b+gap/2,4,gap/2,c)
  })
  nodes.forEach(([x,y],i)=>{
    if(!available(i))return
    const active=selected===i,owned=data.level[i]>0
    rect(x-25,y-25,50,50,active?accent:owned?'#a62a31':'#565656')
    rect(x-22,y-22,44,44,active?accent:'#101010')
    if(i>=6)enemy(x,y,i-5)
    else sprite(symbols[i],x,y,4,{A:active?ink:owned?accent:snow})
    if(data.cash>=price(i)&&data.level[i]<upgrades[i][2])rect(x+19,y-27,9,9,silver)
    zone(x-34,y-34,68,68,()=>selected=i)
  })
  const i=selected,[name,,max]=upgrades[i],done=data.level[i]>=max,can=!done&&data.cash>=price(i)
  const next=[...data.level];next[i]++
  const x=right-148
  panel(x,base,296,77,'#141414','#343434',3)
  label(name,x+14,base+23,2,snow,-1)
  const value=i>=6?(done?'ON':'OFF > ON'):stats()[i]+(done?'':' > '+stats(next)[i])
  label(value,x+14,base+49,1.8,i===6?blue:i===7?violet:accent,-1)
  for(let j=0;j<max;j++)rect(x+14+j*15,base+64,12,3,j<data.level[i]?accent:'#424242')
  rect(x+168,base+13,113,51,can?accent:'#262626')
  if(!done)gem(x+187,base+39)
  label(done?'MAX':price(i),x+(done?224:237),base+39,2,can?ink:done?accent:silver)
  zone(x+160,base,136,77,()=>buy(selected))
  button(end,'BACK',()=>show('home'),false,'',right)
}
function menu(){
  if(mode==='shop')return shop()
  grid(time)
  const end=bottomY-29,mid=(topY+end)/2
  const left=wide?W*.28:$,right=wide?W*.72:$
  const action=(y,title,fn,main=false)=>button(y,title,fn,main,'',right)
  if(mode==='options'){
    label('OPTIONS',left,wide?H*.36:topY+36,3,accent)
    ;[['MOVE','relative'],['CRT','crt'],['SOUND','sound'],['SHAKE','shake']].forEach(([title,key],i)=>{
      const y=wide?H/2-93+i*62:mid-110+i*62
      panel(right-145,y-24,290,48,'#161616','#343434',3)
      label(title,right-127,y,2,snow,-1)
      label(key==='relative'?(data[key]?'TRACKPAD':'DIRECT'):data[key]?'ON':'OFF',right+127,y,2,data[key]?accent:muted,1)
      zone(right-145,y-28,290,56,()=>{data[key]=!data[key];save()})
    })
    label('PAUSE / TWO FINGERS',left,wide?H*.5:mid+151,1.7,muted)
    button(wide?H*.71:end,'BACK',()=>show(back),false,'',left)
  }else if(mode==='pause'){
    label('PAUSED',left,wide?H/2:mid-119,4,accent)
    const y=wide?H/2-68:mid
    action(y,'RESUME',()=>show('run'),true)
    action(y+68,'OPTIONS',()=>{back='pause';show('options')})
    action(y+136,'EXIT',()=>show('home'))
  }else{
    const win=mode==='win',next=win&&sector<4
    const y=wide?H/2-55:mid-144,z=wide?H/2-68:mid+50
    label(win?'CLEAR':'GAME OVER',left,y,4,win?snow:red)
    label('KILLS '+kills+'   BEST '+data.best,left,y+60,2,snow)
    gem(left-47,y+111);label('+'+earned,left-25,y+111,2.6,silver,-1)
    action(z,next?'NEXT':'RETRY',()=>{if(next)sector++;launch()},true)
    action(z+68,'UPGRADES',()=>{if(next)sector++;show('shop')})
    action(z+136,'MENU',()=>{if(next)sector++;show('home')})
  }
}
function move(a){
  player.x=clamp(a.x,edge+15,W-edge-15);player.y=clamp(a.y,topY-7,bottomY-12)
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
window.onresize=()=>{
  const w=W,h=H
  resize();$=W/2;drag=null
  if(player){
    for(const obj of [player,...foes,...shots]){
      obj.x*=W/w;obj.y*=H/h
    }
    move(player);fx=[]
  }
}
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
