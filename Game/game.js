let $=W/2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// Name, prerequisite, max rank, base cost, currency, yellow cost, stat label.
const upgrades=[
  ['POWER',-1,50,2,0,0,'DAMAGE'],
  ['SPEED',6,7,6,0,0,'PULSE SEC'],
  ['RANGE',7,6,6,0,0,'RADIUS'],
  ['HEALTH',6,12,4,0,0,'HEALTH'],
  ['CHAIN',7,4,3,2,0,'TARGETS'],
  ['ORBIT',4,3,4,2,1,'BLADES'],
  ['PIERCE',0,1,3,0,0,'BLUE'],
  ['PHASE',0,1,4,0,0,'PURPLE'],
  ['SURGE',1,4,2,1,1,'MOVE DMG'],
  ['ARMOR',3,10,4,0,1,'BLOCK %'],
  ['BLAST',2,5,8,0,1,'KILL RADIUS'],
  ['CRITICAL',8,4,6,1,2,'CRIT %'],
  ['SIPHON',9,4,10,0,2,'HEAL EVERY'],
  ['NOVA',10,4,6,2,2,'PULSE GAP'],
  ['SALVAGE',5,3,5,2,1,'DROP LIFE'],
  ['SPAWN',0,10,2,0,0,'RATE %']
]
const yellow='#ffda47',colors=[red,blue,violet,yellow]
const dropColors=['#ffacb0','#a9e1ff','#e5bfff']
const dropSize=6
let bodySize=18,enemyScale=1.8
const emptyWallet=()=>[0,0,0,0]
const names=['DUSK','STATIC','ECLIPSE','MIRAGE','NOVA']
const fresh=()=>({wallet:emptyWallet(),xp:0,rank:1,level:upgrades.map(()=>0),unlocked:0,best:0,crt:true,sound:true,shake:true,relative:true})
let data=fresh()
try{Object.assign(data,JSON.parse(localStorage.aftercoil||'{}'))}catch{}
// Preserve chips from the single-currency version.
if('cash' in data){
  data.wallet[0]+=data.cash
  delete data.cash
}
if(!data.version){
  data.level[0]=(data.level[0]||0)+1
  data.version=2
}
// Convert the old survival timer once, keeping the completed fraction.
if(data.version===2){
  const previousGoal=Math.min(24,6+(data.rank-1)*2)
  data.xp=Math.min(xpGoal()-1,Math.round(data.xp/previousGoal*xpGoal()))
  data.version=3
}
data.level=upgrades.map((_,i)=>data.level[i]||0)
data.settings=tuning(data.settings)
function save(){
  if(practice)return false
  try{localStorage.aftercoil=JSON.stringify(data);return true}
  catch{return false}
}
let mode='home',sector=data.unlocked,buttons=[],back='home',time=0,audio
function beep(f=490,d=.07,type='square',vol=.035){
  if(!audio||!data.sound)return
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*.57,t+d)
  g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g);g.connect(audio.destination);o.start();o.stop(t+d)
}
let shopBack='home'
function show(m){
  if(m==='shop')shopBack=mode
  if(mode==='run')save()
  mode=m;buttons=[];drag=null;held=null
}
function activeLevels(settings=data.settings,exact=false){
  return data.level.map((v,i)=>{
    const rank=settings.ranks[i]
    return rank==null?v:exact?rank:Math.max(v,rank)
  })
}
function price(i){
  const level=activeLevels()[i]-(i===0?1:0)
  return upgrades[i][3]+level+Math.floor(level*level/(i===0?32:5))
}
let selected=0
function available(i){const parent=upgrades[i][1];return i===0||activeLevels()[parent]>(parent===0?1:0)}
function canBuy(i){
  const [, ,max,,color,stars]=upgrades[i]
  return available(i)&&activeLevels()[i]<max&&data.wallet[color]>=price(i)&&data.wallet[3]>=stars
}
function buy(i){
  if(!canBuy(i)){beep(115);return}
  data.wallet[upgrades[i][4]]-=price(i)
  data.wallet[3]-=upgrades[i][5]
  data.level[i]=activeLevels()[i]+1
  if(mode==="run")player.ranks[i]=data.level[i]
  save();beep(1160,.22)
}
let player,age,foes,shots,fx,spawnIn,earned,kills,boss,shake,pulseIn,drag=null
let drops,blasts,cores,nextCore,rankFlash,nextBlue,nextPurple,emptyTime
function stats(level=activeLevels(),config=data.settings){
  const [d,f,r,h,z,b,pierce,phase,surge,armor,blast,crit,siphon,nova,salvage]=level
  // Scale the Speed bonus for fast custom pulses, preserving all seven ranks.
  const interval=Math.round((config.pulse/10-f*Math.min(.1,config.pulse/180))*100)/100
  return [config.damage+d-1,interval,config.size/2+config.gap+r*6,config.hp+h,z,b,pierce,phase,surge,armor*6,
    blast?32+blast*12:0,crit*10,siphon?16-siphon*2:0,nova?10-nova:0,10+salvage*3,Math.round(config.spawn*(1+level[15]*.2))]
}
function xpGoal(){return Math.min(120,30+(data.rank-1)*6)}
function gainXP(points){
  data.xp+=points
  while(data.xp>=xpGoal()){
    data.xp-=xpGoal()
    data.rank++;data.wallet[3]++;earned[3]++;rankFlash=1.3
    beep(1320,.24,'triangle',.15)
  }
  save()
}
// The visible interior and all movement share the same boundary.
function arena(radius=0){
  const margin=Math.max(14,Math.ceil(edge))
  return {left:margin+radius,right:W-margin-radius,
    top:Math.ceil(topY)+24+radius,bottom:Math.floor(bottomY)-radius}
}
function drop(m){
  const box=arena(bodySize)
  const color=m.kind===3?0:m.kind
  drops.push({x:clamp(m.x,box.left,box.right),y:clamp(m.y,box.top,box.bottom),
    color,value:(m.kind===3?12:1)*(sector+1),life:player.dropLife})
}
// Sweep the moving block over each square, even between sparse touch events.
function crossed(a,b,item){
  const reach=bodySize+dropSize
  let min=0,max=1
  for(const axis of ['x','y']){
    const delta=b[axis]-a[axis],offset=item[axis]-a[axis]
    if(!delta){if(Math.abs(offset)>reach)return false;continue}
    const near=(offset-reach)/delta,far=(offset+reach)/delta
    min=Math.max(min,Math.min(near,far))
    max=Math.min(max,Math.max(near,far))
  }
  return min<=max
}
function collect(from,to){
  let count=0
  drops=drops.filter(item=>{
    if(!crossed(from,to,item))return true
    earned[item.color]+=item.value;data.wallet[item.color]+=item.value
    count++;player.harvest++
    if(player.siphon&&player.harvest%player.siphon===0){
      player.hp=Math.min(player.maxHP,player.hp+1)
      wave(to,22,snow)
    }
    sparks(item,colors[item.color],4)
    return false
  })
  if(count){gainXP(count);beep(850,.085,'triangle',.12)}
}
function launch(){
  const config=data.settings
  bodySize=config.size/2
  enemyScale=1.8*config.scale/100
  const ranks=activeLevels(config,!!practice)
  const [damage,interval,r,hp,links,blades,,,surge,armor,blast,crit,siphon,nova,dropLife,spawnRate]=stats(ranks)
  player={config,ranks,x:$,y:H*.6,hp,maxHP:hp,r,damage,interval,links,blades,safe:2,spawnRate,
    surge,armor,blast,crit,siphon,nova,dropLife,harvest:0,pulses:0,moving:0}
  age=kills=shake=rankFlash=cores=0; pulseIn=interval
  emptyTime=0;spawnIn=spawnInterval();boss=null;nextCore=30;nextBlue=10+Math.random()*10;nextPurple=40
  earned=emptyWallet();drops=[];blasts=[]
  shots=[];fx=[];foes=[]
  show('run');beep(790,.3,'sawtooth')
  // Randomize the opening while keeping the entry points spread apart.
  const count=config.count||(Math.random()<.5?2:3)
  const rotation=Math.random()*2*Math.PI
  for(let i=0;i<count;i++){
    const jitter=(Math.random()-.5)*.4
    spawn(rotation+(i+jitter)*2*Math.PI/count)
  }
}
function spawnInterval(){
  return (4-Math.min(1.5,Math.max(0,age-12)*.03))*100/player.spawnRate
}
function spawn(angle=Math.random()*Math.PI*2,kind=0){
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const r=[7,13,18,32][kind]*enemyScale
  const box=arena(),cy=(box.top+box.bottom)/2
  const sx=($-box.left+r+.25)/Math.abs(dx),sy=(cy-box.top+r+.25)/Math.abs(dy)
  const d=Math.min(sx,sy)
  const hp=Math.ceil([10,18,28,160][kind]*(1+sector*.28+sector**2*.025)*player.config.foeHP/100)
  // Start just beyond the arena. Keep the other coordinate clear of corners.
  const side=sx<=sy
  const m={x:side?$+dx*d:clamp($+dx*d,box.left+r,box.right-r),
    y:side?clamp(cy+dy*d,box.top+r,box.bottom-r):cy+dy*d,kind,hp,max:hp,r,
    speed:[8,9,7,6][kind]*(1+sector*.04)*player.config.speed/100,cool:1.3,hit:0,blade:0,
    heading:angle+Math.PI,turnIn:0,inside:false,steer:0}
  foes.push(m);return m
}
// Enter from an edge, then wander on an independent heading. Only shots target the player.
function drift(m,dt){
  const {left:xMin,right:xMax,top:yMin,bottom:yMax}=arena(m.r)
  if(!m.inside){
    // Travel inward until the entire silhouette has cleared the safe area.
    if(m.x>=xMin&&m.x<=xMax&&m.y>=yMin&&m.y<=yMax)m.inside=true
    else m.heading=Math.atan2((yMin+yMax)/2-m.y,$-m.x)
  }
  if(m.inside){
    m.turnIn-=dt
    if(m.turnIn<=0){
      m.turnIn=1.2+Math.random()*2
      m.steer=(Math.random()-.5)*Math.PI*1.55
    }
    const turn=clamp(m.steer,-1.9*dt,1.9*dt)
    m.heading+=turn;m.steer-=turn
  }
  const step=m.speed*dt*(m.slow>0&&m.kind!==3 ? .3 : 1)
  m.x+=Math.cos(m.heading)*step
  m.y+=Math.sin(m.heading)*step
  if(!m.inside)return
  if(m.x<xMin||m.x>xMax){
    m.x=clamp(m.x,xMin,xMax)
    m.heading=Math.PI-m.heading;m.steer=0
  }
  if(m.y<yMin||m.y>yMax){
    m.y=clamp(m.y,yMin,yMax)
    m.heading=-m.heading;m.steer=0
  }
}
function sparks(p,c,n=8){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,v=30+Math.random()*112
    fx.push({x:p.x,y:p.y,vx:v*Math.cos(a),vy:v*Math.sin(a),c,life:.34})
  }
}
function wave(p,r,c){
  fx.push({x:p.x,y:p.y,r,c,life:.16,duration:.16})
}
function inRange(m,p){
  return Math.max(Math.abs(m.x-p.x),Math.abs(m.y-p.y))<=p.r+m.r
}
function shielded(m){
  return (m.kind===1&&!player.ranks[6])||(m.kind===2&&!player.ranks[7])
}
function hit(m,amount){
  if(m.hp<=0)return
  if(shielded(m)){
    m.blocked=.2
    return
  }
  if(player.config.hitWave)wave(m,m.r+player.config.hitWave,m.kind===1?blue:m.kind===2?violet:snow)
  m.hp=Math.max(0,m.hp-amount);m.hit=.08;m.slow=.4
  if(m.hp<=0){
    drop(m);kills++
    if(player.blast)blasts.push({x:m.x,y:m.y,r:player.blast})
    data.best=Math.max(data.best,kills)
    gainXP(2)
    sparks(m,silver);sparks(m,red,4);beep(240+Math.random()*180,.095,'triangle',.095)
  }
}
// Resolve each generation of kill blasts on its own frame, without recursion.
function detonate(){
  const pending=blasts;blasts=[]
  for(const blast of pending){
    wave(blast,blast.r,yellow)
    for(const m of foes)if(m.hp>0&&inRange(m,blast))hit(m,player.damage*2)
  }
}
function pulse(){
  const p=player
  p.pulses++
  const nova=p.nova&&p.pulses%p.nova===0
  const zone=nova?{x:p.x,y:p.y,r:p.r*2}:p
  const damage=(p.damage+(p.moving>0?p.surge:0))*(Math.random()*100<p.crit?2:1)
  if(nova)shots=shots.filter(s=>Math.max(Math.abs(s.x-p.x),Math.abs(s.y-p.y))>zone.r)
  if(p.config.wave)fx.push({attack:true,x:p.x,y:p.y,start:p.r,r:zone.r,extra:p.config.wave,duration:.22,life:.22})
  beep(146,.08,'sine',.05)
  let from=null
  for(const m of foes)if(m.hp>0&&inRange(m,zone)){
    hit(m,damage)
    if(shielded(m))continue
    if(m.kind===1)fx.push({line:[p.x,p.y,m.x,m.y],life:.11,c:blue})
    from=m
  }
  for(let i=0;from&&i<p.links;i++){
    const next=foes.find(m=>m.hp>0&&!shielded(m)&&!inRange(m,zone)&&dist(from,m)<135&&!m.linked)
    if(!next)break
    fx.push({line:[from.x,from.y,(from.x+next.x)/2+12,(from.y+next.y)/2-8,next.x,next.y],life:.14,c:silver})
    next.linked=true;hit(next,damage);from=next
  }
}
function blades(){
  return Array.from({length:player.blades},(_,i)=>{
    const a=age*3.9+i*Math.PI*2/player.blades
    return {x:player.x+48*Math.cos(a),y:player.y+48*Math.sin(a)}
  })
}
function hurt(){
  if(practice?.infinite||player.safe>0)return

  wave(player,42,red)
  player.hp-=.5*(1-player.armor/100);player.safe=1.7;shake=.25;beep(98,.35,'sawtooth',.07);sparks(player,red,18)
}
function finish(){
  player.hp=0
  if(practice){endTest();return}
  show('loss');beep(92,.5)
}
function update(dt){
  const p=player
  if(p.hp<=0)return finish()
  age+=dt;shake=Math.max(0,shake-dt)
  rankFlash=Math.max(0,rankFlash-dt);p.moving=Math.max(0,p.moving-dt)
  drops=drops.filter(item=>(item.life-=dt)>0)
  // Continuous firing costs one hull point per ten seconds at any fire rate.
  if(!practice?.infinite)p.hp-=dt/10
  if(p.hp<=1e-8)return finish()
  detonate()
  p.safe-=dt;spawnIn-=dt;pulseIn-=dt
  if(age>=nextCore&&!boss){boss=spawn(-Math.PI/2,3);beep(75,.6,'sawtooth')}
  // Separate timers keep the first ten seconds free of shielded enemies.
  if(age+1e-8>=nextBlue){
    if(foes.filter(m=>m.kind===1).length<(player.ranks[6]?3:1))spawn(undefined,1)
    nextBlue+=Math.max(4,13*100/p.spawnRate)
  }
  if(age+1e-8>=nextPurple){
    if(foes.filter(m=>m.kind===2).length<(player.ranks[7]?2:1))spawn(undefined,2)
    nextPurple+=Math.max(6,18*100/p.spawnRate)
  }
  // An incoming enemy already counts as a replacement. Never queue a second
  // red alongside a scheduled special or immediately after a field clear.
  if(!foes.some(m=>m.hp>0)){
    emptyTime+=dt
    if(emptyTime+1e-8>=2){
      spawn()
      emptyTime=0
      spawnIn=spawnInterval()
    }
  }else{
    if(emptyTime>0)spawnIn=spawnInterval()
    emptyTime=0
    if(spawnIn<=1e-8){
      const limit=5+player.ranks[15]+Math.min(2,Math.floor(age/30))
      if(foes.filter(m=>m.kind===0&&m.hp>0).length<limit)spawn()
      spawnIn=spawnInterval()
    }
  }
  fx=fx.filter(f=>(f.life-=dt)>0)
  for(const f of fx)if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}
  if(pulseIn<=1e-8){pulseIn+=p.interval;pulse()}
  const orbs=blades()
  for(const m of foes){
    m.blocked=Math.max(0,(m.blocked||0)-dt);m.hit-=dt;m.blade-=dt;m.cool-=dt;m.linked=false
    if(m.hp<=0)continue
    m.slow=Math.max(0,(m.slow||0)-dt)
    drift(m,dt)
    if(m.kind>=2&&m.cool<=0&&m.inside){
      const angle=Math.atan2(p.y-m.y,p.x-m.x)
      const n=m===boss?10:1
      for(let i=0;i<n;i++){
        const a=angle+i*6.283/n
        shots.push({x:m.x,y:m.y,vx:108*Math.cos(a),vy:108*Math.sin(a),life:7})
      }
      m.cool=m===boss?1.65-sector*.13:3
    }
    if(m.blade<=0&&orbs.some(o=>dist(o,m)<m.r+8)){hit(m,p.damage);m.blade=.28}
    if(m.hp>0&&Math.max(Math.abs(m.x-p.x),Math.abs(m.y-p.y))<m.r+bodySize)hurt()
  }
  foes=foes.filter(m=>m.hp>0)
  const box=arena()
  shots=shots.filter(s=>{
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(dist(s,p)<bodySize+4){hurt();return false}
    return (s.life-=dt)>0&&s.x>box.left&&s.x<box.right&&s.y>box.top&&s.y<box.bottom
  })
  if(boss&&boss.hp<=0){
    cores++;boss=null;nextCore=age+30
    if(sector===data.unlocked&&sector<4)data.unlocked++
    save();beep(990,.4)
  }
  if(p.hp<=0)finish()
}
function chargeRadius(p){
  const progress=clamp(1-pulseIn/p.interval,0,1)
  return bodySize+(p.r-bodySize)*progress
}
function chargeSquare(x,y,r){
  rect(x-r,y-r,2*r,2*r,'#f3f5ff1c')
  square(x,y,r,'#f3f5ff60',1.5)
}
function shockwave(f){
  // Continue from the charged outline. Only the animation crosses the damage boundary.
  const t=clamp(1-f.life/f.duration,0,1)
  const radius=f.start+(f.r+f.extra-f.start)*(1-(1-t)**3)
  ctx.globalAlpha=1-t*t
  chargeSquare(f.x,f.y,radius)
}
function field(){
  const {left,right,top,bottom}=arena()
  rect(0,0,W,H,ink)
  rect(left-1,top-1,right-left+2,bottom-top+2,'#494242')
  ctx.save()
  ctx.beginPath()
  ctx.rect(left,top,right-left,bottom-top)
  ctx.clip()
  grid(age)
  const p=player
  // Use the attack clock directly so upgrades and pauses cannot desync the cue.
  chargeSquare(p.x,p.y,chargeRadius(p))
  ctx.save()
  if(data.shake&&shake)ctx.translate(Math.sin(age*92)*shake*14,Math.cos(age*99)*shake*14)
  for(const f of fx){
    ctx.globalAlpha=Math.min(1,f.life*4)
    if(f.line)poly(f.line,null,f.c,3)
    else if(f.r&&!f.attack){
      const t=f.life/f.duration
      ctx.globalAlpha=t
      square(f.x,f.y,9+(f.r-9)*(1-t*t*t),f.c,2)
    }
    else if(f.attack)continue
    else rect(f.x,f.y,3,3,f.c)
  }
  ctx.globalAlpha=1
  for(const m of foes){
    ctx.save()
    ctx.translate(Math.round(m.x),Math.round(m.y))
    ctx.scale(enemyScale,enemyScale)
    enemy(0,0,m.kind,m.hp/m.max,m.hit>0)
    ctx.restore()
    if(shielded(m)){
      const c=m.kind===1?blue:violet
      sprite(['.aaa.','a...a','aaaaa','aa.aa','aaaaa'],m.x,m.y-m.r-8,2,{a:c})
      if(m.blocked)square(m.x,m.y,m.r+4,c)
    }
  }
  for(const s of shots){rect(s.x-4,s.y-4,8,8,red);rect(s.x-2,s.y-2,4,4,snow)}
  ctx.restore()
  for(const o of blades())star(o.x,o.y,11,silver)
  for(const f of fx)if(f.attack)shockwave(f)
  ctx.globalAlpha=1
  corners(p.x,p.y,p.r)
  for(const item of drops){
    const x=Math.round(item.x),y=Math.round(item.y)
    // Keep the solid color visible during the expiry warning.
    const r=item.life<2?dropSize+Math.round(Math.sin(item.life*14)):dropSize
    rect(x-r-2,y-r-2,2*r+4,2*r+4,ink)
    rect(x-r,y-r,2*r,2*r,dropColors[item.color])
  }
  // The block remains opaque and above every other playfield object.
  rect(p.x-bodySize-2,p.y-bodySize-2,bodySize*2+4,bodySize*2+4,ink)
  block(p.x,p.y,bodySize)
  if(p.safe>0)square(p.x,p.y,bodySize,snow,2)
  ctx.restore()
  statusBars(p)
}
const heart=['.aa.aa.','aaaaaaa','aaaaaaa','.aaaaa.','..aaa..','...a...']
function statusBars(p){
  const y=topY,width=wide?172:116,x=$-width-38
  const hp=clamp(p.hp/p.maxHP,0,1)
  if(practice?.infinite)testHeart(x-17,y,true)
  else sprite(heart,x-17,y,2,{a:red})
  rect(x-2,y-6,width+4,12,ink)
  rect(x,y-4,width,8,'#542028')
  rect(x,y-4,width*hp,8,hp<=.25?'#ff876d':red)
  for(let i=1;i<p.maxHP;i++)rect(x+Math.round(i*width/p.maxHP)-1,y-4,2,8,ink)
  if(practice){
    tuningButton($+44+width/2,y,132,36,'END TEST',endTest)
    return
  }
  xpBar($+50,y,width)
  if(rankFlash>0){
    rect($+width+13,y+13,8,8,yellow)
    label('+1',$+width+28,y+17,1.5,yellow,-1)
  }
}
function xpBar(x,y,width){
  label('LV '+data.rank,x-10,y,1.5,yellow,1)
  rect(x-2,y-6,width+4,12,ink)
  rect(x,y-4,width,8,'#3c351f')
  rect(x,y-4,width*data.xp/xpGoal(),8,yellow)
}
let held=null
function zone(x,y,w,h,action,repeat=false){buttons.push({x,y,w,h,action,repeat})}
function contains(b,a){
  return a.x>=b.x&&a.x<=b.x+b.w&&a.y>=b.y&&a.y<=b.y+b.h
}
const icons={
  play:['A.....','AAA...','AAAAA.','AAAAAA','AAAAA.','AAA...','A.....'],
  up:['..AAA..','..AAA..','...A...','.AAAAA.','.A...A.','AAA.AAA','AAA.AAA'],
  tune:['AA...AA','A.....A','..AAA..','..AAA..','..AAA..','A.....A','AA...AA'],
  set:['.A.....','AAAAAAA','.A.....','.....A.','AAAAAAA','.....A.'],
  prev:['...A','..AA','.AAA','AAAA','.AAA','..AA','...A'],
  next:['A...','AA..','AAA.','AAAA','AAA.','AA..','A...']
}
function button(y,title,action,primary=false,icon='',x=$){
  const c=primary?ink:snow
  panel(x-133,y-25,266,50,primary?accent:'#161616',primary?accent:'#363636',3)
  if(icon)sprite(icons[icon],x-103,y,2,{A:primary?ink:accent})
  label(title,x,y,2.4,c,0,1.6)
  zone(x-137,y-28,274,57,action)
}
function balance(x,y,wallet=data.wallet){
  wallet.forEach((count,i)=>{
    const a=x+(i-1.5)*71
    rect(a-23,y-5,10,10,colors[i])
    label(count,a-6,y,count>=1000?1.4:1.8,snow,-1)
  })
}
function home(){
  grid(time)
  balance(wide?W*.72:$,topY)
  const x=wide?W*.28:$,right=wide?W*.72:$
  logo(H*.19,x)
  const y=H*(wide?.55:.398)
  const a=time*1.6%1
  ctx.globalAlpha=(1-a)*.85
  square(x,y,18+40*Math.sqrt(a),accent,3)
  ctx.globalAlpha=1
  corners(x,y,58)
  block(x,y,22)
  for(const [dx,dy,k] of [[58,-36,0],[304,-55,1],[86,55,2],[336,37,0]]){
    enemy(x+(dx-195)*(wide?.8:1)+Math.cos(time+dx)*5,y+dy+Math.sin(time+dx)*9,k)
  }
  const sy=H*(wide?.859:.526)
  label('0'+(sector+1)+'  '+names[sector],x,sy,1.8,muted,0,1.5)
  for(const i of [-1,1])if(i<0?sector>0:sector<data.unlocked){
    sprite(icons[i<0?'prev':'next'],x+i*90,sy,2,{A:accent})
    zone(x+i*90-25,sy-24,50,48,()=>{sector+=i})
  }
  const step=wide?Math.min(66,(bottomY-topY-76)/3):Math.min(67,(bottomY-sy-66)/3)
  const center=wide?(topY+bottomY-step)/2+12:sy+42+step
  button(center-step,'BREACH',launch,true,'play',right)
  button(center,'UPGRADES',()=>show('shop'),false,'up',right)
  if(data.level.some((v,i)=>canBuy(i)))rect(right+100,center-3,6,6,silver)
  button(center+step,'CUSTOMIZE',customize,false,'tune',right)
  button(center+2*step,'OPTIONS',()=>{back='home';show('options')},false,'set',right)
}
const symbols=[
  ['...AA..','..AA...','.AA....','AAAAAAA','....AA.','...AA..','..AA...'],
  ['A..A...','AA.AA..','.AA.AA.','..AA.AA','.AA.AA.','AA.AA..','A..A...'],
  ['AAA.AAA','A.....A','A.....A','...A...','A.....A','A.....A','AAA.AAA'],
  ['AAAAAAA','A.....A','A..A..A','A.AAA.A','A..A..A','.A...A.','..AAA..'],
  ['....AAA','....A.A','....AAA','...A...','AAA....','A.A....','AAA....'],
  ['..AAA..','.A...A.','A.....A','A..A..A','A.....A','.A...AA','..AAAAA']
]
symbols.push(null,null,
  ['...A...','..AA...','.AAAAA.','..AAA..','.AAAAA.','...AA..','...A...'],
  ['.AAAAA.','A.....A','A.AAA.A','A..A..A','.A.A.A.','..AAA..','...A...'],
  ['A..A..A','.A...A.','..AAA..','A.A.A.A','..AAA..','.A...A.','A..A..A'],
  ['A..A..A','..AAA..','.AAAAA.','AAAAAAA','.AAAAA.','..AAA..','A..A..A'],
  ['...A...','..AAA..','.AAAAA.','AA...AA','AAA.AAA','.AAAAA.','..AAA..'],
  ['AAAAAAA','A.....A','A.AAA.A','A.A.A.A','A.AAA.A','A.....A','AAAAAAA'],
  ['AAAAAAA','.A...A.','..A.A..','...A...','..A.A..','.A...A.','AAAAAAA'],
  ['AA...AA','AA...AA','...A...','..AAA..','...A...','AA...AA','AA...AA'])
function shop(){
  grid(time)
  const levels=activeLevels()
  const left=wide?W*.28:$,right=wide?W*.72:$
  balance(right,topY)
  if(wide)label('UPGRADES',left,topY,2,accent)
  const end=wide?H*.78:bottomY-22,base=wide?H*.315:end-139
  const first=topY+49,limit=wide?bottomY-23:base-42
  const layout=[[0],[6,15,7],[1,3,2,4],[8,9,10,5],[11,12,13,14]]
  const depth=layout.filter(row=>row.some(available)).length-1
  const gap=Math.min(100,(limit-first)/4)
  const start=Math.round((limit+first-depth*gap)/2)
  const nodes=[]
  layout.forEach((row,j)=>row.forEach((i,col)=>{
    nodes[i]=[left+(col-(row.length-1)/2)*320/row.length,start+gap*j]
  }))
  nodes.forEach(([x,y],i)=>{
    if(!i||!available(i))return
    const [a,b]=nodes[upgrades[i][1]]
    const c=levels[i]?accent:'#484848'
    rect(a-2,b,4,gap/2,c)
    rect(Math.min(a,x)-2,b+gap/2-2,Math.abs(x-a)+4,4,c)
    rect(x-2,b+gap/2,4,gap/2,c)
  })
  nodes.forEach(([x,y],i)=>{
    if(!available(i))return
    const active=selected===i,owned=levels[i]>(i===0?1:0)
    const r=gap<65?21:25
    rect(x-r,y-r,r*2,r*2,active?snow:owned?accent:'#565656')
    rect(x-r+3,y-r+3,2*r-6,2*r-6,active?'#4e151b':'#101010')
    if(i===6||i===7)enemy(x,y,i-5,1,false,i===6?10:13)
    else sprite(symbols[i],x,y,3,{A:active?snow:owned?accent:silver})
    if(canBuy(i))rect(x+r-6,y-r-2,8,8,yellow)
    zone(x-32,y-gap/2,64,gap,()=>selected=i)
  })
  const i=selected,[name,,max,,color,stars,stat]=upgrades[i],done=levels[i]>=max,can=canBuy(i)
  const next=[...levels];next[i]++
  const x=right-154
  panel(x,base,308,94,'#141414','#343434',3)
  label(name,x+14,base+22,2,snow,-1)
  label(levels[i]+'/'+max,x+167,base+22,1.5,muted,1)
  label(stat,x+14,base+48,1.45,muted,-1)
  const value=max===1?(done?'ON':'OFF > ON'):stats()[i]+(done?'':' > '+stats(next)[i])
  label(value,x+14,base+72,1.8,i===6?blue:i===7?violet:snow,-1)
  panel(x+184,base+12,111,70,can?'#402024':'#1a1a1a',can?accent:'#333333',3)
  if(done)label('MAX',x+240,base+47,2,accent)
  else{
    const y=base+(stars?34:47)
    rect(x+204,y-5,10,10,colors[color])
    label(price(i),x+226,y,2,data.wallet[color]>=price(i)?snow:muted,-1)
    if(stars){
      rect(x+204,y+21,10,10,yellow)
      label(stars,x+226,y+26,2,data.wallet[3]>=stars?snow:muted,-1)
    }
  }
  zone(x+174,base,134,94,()=>buy(selected))
  button(end,'BACK',()=>show(shopBack),false,'',right)
}
function menu(){
  if(mode==='custom')return customMenu()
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
    action(y+136,practice?'END TEST':'EXIT',()=>practice?endTest():show('home'))
  }else{
    const y=wide?H/2-78:mid-144,z=wide?H/2-68:mid+50
    label(cores?'CORE CLEAR':'BREACH END',left,y,3.3,cores?snow:red)
    label(Math.floor(age)+'S   '+kills+' KILLS',left,y+45,1.8,muted)
    balance(left,y+95,earned)
    xpBar(left-70,y+139,128)
    label(data.xp+'/'+xpGoal(),left+72,y+139,1.5,muted,-1)
    const advance=()=>{if(cores&&sector<4)sector++}
    action(z,'BREACH',()=>{advance();launch()},true)
    action(z+68,'UPGRADE',()=>show('shop'))
    action(z+136,'MENU',()=>{advance();show('home')})
  }
}
function move(a,userInput=true){
  const before={x:player.x,y:player.y}
  const box=arena(bodySize)
  player.x=clamp(a.x,box.left,box.right)
  player.y=clamp(a.y,box.top,box.bottom)
  if(userInput&&mode==='run'&&(before.x!==player.x||before.y!==player.y)){
    player.moving=.18
    collect(before,player)
  }
}
screenCanvas.onpointerdown=e=>{
  if(!audio&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume()
  const a=point(e,data.crt)
  held=null
  const b=buttons.find(b=>contains(b,a))
  if(b){
    if(b.repeat){
      held={button:b,id:e.pointerId,next:time+.4}
      screenCanvas.setPointerCapture(e.pointerId)
    }
    b.action();beep();return
  }
  if(mode==='run'){
    if(drag){show('pause');return}
    drag={...a,id:e.pointerId}
    screenCanvas.setPointerCapture(e.pointerId)
    if(!data.relative)move(a)
  }
}
screenCanvas.onpointermove=e=>{
  if(held?.id===e.pointerId&&!contains(held.button,point(e,data.crt)))held=null
  if(mode!=='run')return
  const a=point(e,data.crt)
  if(e.pointerType==='mouse'||!data.relative)move(a)
  else if(e.pointerId===drag?.id){
    const gain=player.config.sensitivity/100
    move({x:player.x+(a.x-drag.x)*gain,y:player.y+(a.y-drag.y)*gain})
    Object.assign(drag,a)
  }
}
screenCanvas.onpointerup=screenCanvas.onpointercancel=screenCanvas.onlostpointercapture=e=>{
  if(drag?.id===e.pointerId)drag=null
  if(held?.id===e.pointerId)held=null
}
function pause(){held=null;if(mode==='run')show('pause')}
window.onblur=pause
document.onvisibilitychange=()=>{if(document.hidden)pause()}
window.onkeydown=e=>{if(e.key==='Escape')pause()}
window.onresize=()=>{
  const from=arena()
  resize();$=W/2;drag=null;held=null
  if(!player)return
  const to=arena()
  function remap(obj,r){
    const u=(obj.x-from.left-r)/(from.right-from.left-2*r)
    const v=(obj.y-from.top-r)/(from.bottom-from.top-2*r)
    obj.x=to.left+r+u*(to.right-to.left-2*r)
    obj.y=to.top+r+v*(to.bottom-to.top-2*r)
  }
  remap(player,bodySize)
  for(const item of drops)remap(item,bodySize)
  for(const m of foes){
    remap(m,m.inside?m.r:0)
    // An entering enemy should stay at the rim when the long axis changes.
    if(!m.inside){
      m.x=clamp(m.x,to.left-m.r,to.right+m.r)
      m.y=clamp(m.y,to.top-m.r,to.bottom+m.r)
    }
  }
  for(const obj of [...shots,...blasts])remap(obj,0)
  move(player,false)
  fx=[]
}
let last=0
function frame(ms){
  const dt=Math.min(.05,(ms-last)/1000);time+=dt;last=ms
  if(held&&time>=held.next){
    held.button.action()
    held.next=time+.08
  }
  if(mode==='run')update(dt)
  buttons=[]
  if(mode==='run')field()
  else if(mode==='home')home()
  else menu()
  present(data.crt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
