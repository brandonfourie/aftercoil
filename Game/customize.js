// Values describe starting conditions. Earned upgrades apply on top of them.
const tuningPages=[
  [
    ['size','PLAYER SIZE',36,20,56,2,''],
    ['sensitivity','SENSITIVITY',125,50,300,5,'%'],
    ['gap','CORNER GAP',14,4,40,2,''],
    ['pulse','ATTACK TIME',18,4,40,1,'s'],
    ['wave','SHOCKWAVE',10,0,30,5,'wave'],
    ['hp','HEALTH',3,1,12,1,''],
    ['damage','DAMAGE',3,1,15,1,'']
  ],[
    ['scale','ENEMY SIZE',100,50,175,5,'%'],
    ['speed','MOVE SPEED',100,25,250,5,'%'],
    ['spawn','SPAWN RATE',100,25,300,5,'%'],
    ['hitWave','SHOCKWAVE',15,0,30,5,'wave'],
    ['count','FIRST WAVE',0,0,10,1,'count'],
    ['foeHP','HEALTH',100,25,300,5,'%']
  ]
]
function tuning(source={}){
  const config={}
  for(const [key,,base,min,max,step] of tuningPages.flat()){
    const n=source?.[key]
    config[key]=Number.isInteger(n)&&n>=min&&n<=max&&(n-min)%step===0?n:base
  }
  config.ranks=upgrades.map(([, ,max],i)=>{
    const n=source?.ranks?.[i]
    return Number.isInteger(n)&&n>=(i===0?1:0)&&n<=max?n:null
  })
  return config
}
let draft,rankIndex=0,tabIndex=0,infiniteTest=false,practice=null,notice='',noticeUntil=0
function customize(){
  draft=tuning(data.settings)
  infiniteTest=!!data.testInfinite
  tabIndex=0
  notice=''
  show('custom')
}
function adjust(row,dir){
  const [key,,,min,max,step]=row
  draft[key]=clamp(draft[key]+step*dir,min,max)
  notice=''
}
function commitSettings(reset=false){
  if(reset){
    draft=tuning()
    infiniteTest=false
  }
  data.settings=tuning(draft)
  data.testInfinite=infiniteTest
  const persisted=save()
  notice=persisted?(reset?'RESET':'SAVED'):'SESSION ONLY'
  noticeUntil=time+1.6
}
function resetSettings(){
  if(notice==='RESET?'&&time<noticeUntil)commitSettings(true)
  else {notice='RESET?';noticeUntil=time+3}
}
function startTest(){
  // Run the normal simulation against an isolated copy, including XP and drops.
  practice={profile:data,infinite:infiniteTest}
  data=JSON.parse(JSON.stringify(data))
  data.settings=tuning(draft)
  launch()
}
function endTest(){
  data=practice.profile
  practice=null
  player=null
  notice=''
  show('custom')
}
const testHearts=[
  '..aaa...aaa..',
  '.aaaaa.aaaaa.',
  'aaaaaaaaaaaaa',
  'aaaaaaaaaaaaa',
  'aaaaaaaaaaaaa',
  '.aaaaaaaaaaa.',
  '..aaaaaaaaa..',
  '...aaaaaaa...',
  '....aaaaa....',
  '.....aaa.....',
  '......a......'
]
const infinityMark=['.aa...aa.','a..a.a..a','a...a...a','a..a.a..a','.aa...aa.']
function testHeart(x,y,infinite){
  sprite(testHearts,x,y,2,{a:red})
  if(infinite)sprite(infinityMark,x,y-2,2,{a:ink})
}
function tuningButton(x,y,w,h,text,action,primary=false,selected=false){
  panel(x-w/2,y-h/2,w,h,primary?accent:selected?'#44161e':'#151515',primary||selected?accent:'#393939',3)
  if(text)label(text,x,y,text.length>10?1.65:1.9,primary?ink:snow)
  zone(x-w/2,y-h/2,w,h,action,text==='+'||text==='-')
}
function displayValue(key,unit){
  const v=draft[key]
  if(unit==='s')return (v/10).toFixed(1)+'S'
  if(unit==='wave')return v?'+'+v:'OFF'
  if(unit==='count')return v||'2-3'
  return v+(unit==='%'?'%':'')
}
function preview(x,y,h){
  const [,interval,r]=stats(activeLevels(draft,true),draft)
  const size=draft.size/2
  const t=time%interval,progress=t/interval
  const zoom=Math.min(1,(h/2-3)/(r+draft.wave),81/(r+draft.wave))
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(zoom,zoom)
  chargeSquare(0,0,size+(r-size)*progress)
  if(draft.wave&&t<.22)shockwave({x:0,y:0,start:r,r,extra:draft.wave,life:.22-t,duration:.22})
  ctx.globalAlpha=1
  corners(0,0,r)
  block(0,0,size)
  ctx.restore()
  for(const side of [-1,1]){
    const ex=x+side*110,ey=y+Math.sin(time*1.4*draft.speed/100+side)*5
    const k=side===-1?0:1
    const radius=Math.min(Math.round([7,13][k]*1.8*draft.scale/100),h/2-6)
    enemy(ex,ey,k,1,false,radius)
    if(draft.hitWave&&t<.16){
      const a=1-t/.16
      ctx.globalAlpha=a
      square(ex,ey,9+(radius+draft.hitWave-9)*(1-a*a*a),colors[k],2)
      ctx.globalAlpha=1
    }
  }
}
function customMenu(){
  grid(time)
  const left=wide?W*.28:$,right=wide?W*.72:$
  const height=bottomY-topY,span=wide?Math.min(326,W*.56-2*edge-10):342
  const titleY=topY+10,actionsY=bottomY-20
  const heartsY=actionsY-57
  const last=wide?bottomY-16:heartsY-56
  const tabsY=wide?topY+12:topY+Math.min(205,height*.256)
  const rows=tuningPages[tabIndex]
  const contentTop=tabsY+26
  const contentHeight=last+15-contentTop
  const gap=Math.min(62,contentHeight/(rows?.length||6))
  const first=contentTop+gap/2
  const py=(titleY+20+(wide?heartsY:tabsY)-24)/2
  label('CUSTOMIZE',left-21,titleY,Math.min(2.15,(span-156)/54),snow)
  tuningButton(left-span/2+24,titleY,48,39,'<',()=>show('home'))
  const resetting=notice==='RESET?'&&time<noticeUntil
  tuningButton(left+span/2-45,titleY,90,39,resetting?'RESET?':'RESET',resetSettings,false,resetting)
  preview(left,py,(wide?heartsY:tabsY)-titleY-52)
  const tabs=['PLAYER','ENEMIES','UPGRADES']
  tabs.forEach((title,i)=>{
    tuningButton(right+(i-1)*(span+4)/3,tabsY,(span-8)/3,40,title,()=>{tabIndex=i;notice=''},false,i===tabIndex)
  })
  if(tabIndex===2)rankPanel(right,contentTop,span,contentHeight)
  else rows.forEach((row,index)=>{
    const [key,title,,min,max,,unit]=row
    const y=first+gap*index,a=right-span/2,b=right+span/2
    label(title,a+3,y,1.75,snow,-1)
    label(displayValue(key,unit),b-79,y,1.85,accent)
    for(const dir of [-1,1]){
      const cx=b-(dir<0?136:22)
      const disabled=draft[key]===(dir<0?min:max)
      const h=Math.min(34,gap-6)
      panel(cx-20,y-h/2,40,h,'#181818','#353535',2)
      label(dir<0?'-':'+',cx,y,2.3,disabled?'#555555':snow)
      zone(cx-24,y-gap/2,48,gap,()=>adjust(row,dir),true)
    }
    if(index<rows.length-1)rect(a,y+gap/2,span,1,'#2b2b2b')
  })
  label('TEST HEALTH',left-span/2+2,heartsY,1.65,muted,-1)
  for(const on of [false,true]){
    const x=left+span/2-(on?37:117)
    tuningButton(x,heartsY,74,42,'',()=>{infiniteTest=on;notice=''},false,on===infiniteTest)
    testHeart(x,heartsY,on)
  }
  const testW=Math.round(span*.34)
  tuningButton(left-(span-testW)/2,actionsY,testW,46,'TEST',startTest,true)
  const status=notice&&time<noticeUntil&&!resetting?notice:'SAVE SETTINGS'
  tuningButton(left+testW/2+5,actionsY,span-testW-10,46,status,()=>commitSettings())
}
function setRank(value){
  const i=rankIndex
  draft.ranks[i]=value===null?null:clamp(value,i===0?1:0,upgrades[i][2])
  notice=''
}
function stepRank(delta){
  setRank(activeLevels(draft,true)[rankIndex]+delta)
}
function rankPanel(x,y,width,height){
  const levels=activeLevels(draft,true)
  const cellW=width/4,cellH=(height-84)/4
  upgrades.forEach(([name,,max],i)=>{
    const cx=x+((i%4)-1.5)*cellW,cy=y+(Math.floor(i/4)+.5)*cellH
    const active=rankIndex===i,changed=draft.ranks[i]!==null
    panel(cx-cellW/2+3,cy-cellH/2+3,cellW-6,cellH-6,active?'#40181c':'#141414',active?accent:'#333333',2)
    label(name,cx,cy-8,1.32,snow)
    label(levels[i]+'/'+max,cx,cy+8,1.36,changed?yellow:muted)
    zone(cx-cellW/2,cy-cellH/2,cellW,cellH,()=>{rankIndex=i;notice=''})
  })
  const i=rankIndex,level=levels[i],max=upgrades[i][2]
  const bottom=y+height-24
  label(upgrades[i][0],x-width/2+5,bottom-39,1.75,snow,-1)
  const tag=draft.ranks[i]===null?'EARNED':'CUSTOM'
  label(tag+' '+level+'/'+max,x+width/2-5,bottom-39,1.5,tag==='EARNED'?muted:yellow,1)
  const step=width/4
  tuningButton(x-1.5*step,bottom,step-6,41,'AUTO',()=>setRank(null))
  tuningButton(x-.5*step,bottom,step-6,41,'-',()=>stepRank(-1))
  tuningButton(x+.5*step,bottom,step-6,41,'+',()=>stepRank(1))
  tuningButton(x+1.5*step,bottom,step-6,41,'MAX',()=>setRank(max))
}
