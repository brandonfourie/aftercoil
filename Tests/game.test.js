const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
function setup(){
  const context=vm.createContext({
    window:{},document:{},screenCanvas:{setPointerCapture(){}},
    point:e=>e,localStorage:{},requestAnimationFrame(){},
    H:844,W:390,edge:0,blue:'blue',violet:'violet',topY:50,bottomY:810,snow:'snow',red:'red',accent:'accent',silver:'silver'
  })
  const run=code=>vm.runInContext(code,context)
  run(readFileSync('Game/game.js','utf8'))
  return run
}
test('pulses reward a kill once and purchases survive a restart',()=>{
  const run=setup()
  run('launch();foes=[];let enemy=spawn(0,1,0);enemy.y=player.y;pulse();pulse()')
  assert.equal(run('data.cash'),1)
  run('buy(0)')
  assert.equal(run('stats()[0]'),1)
  run('data.cash=12;buy(0);launch()')
  assert.equal(run('player.damage'),2)
  assert.equal(run('JSON.parse(localStorage.aftercoil).cash'),0)
  run('data.cash=1e6;for(let i=0;i<20;i++)buy(0)')
  assert.equal(run('player.damage===2&&data.level[0]===8'),true)
})
test('relative touch, clamping, two-finger pause, and resume',()=>{
  const run=setup()
  run('launch();screenCanvas.onpointerdown({pointerId:1,x:60,y:100});screenCanvas.onpointermove({pointerId:1,x:100,y:120})')
  assert.equal(run('player.x'),245)
  run('move({x:-10,y:920});screenCanvas.onpointerdown({pointerId:2,x:50,y:120})')
  assert.equal(run('player.x'),15)
  assert.equal(run('mode'),'pause')
  run('show("run");window.onblur()')
  assert.equal(run('mode'),'pause')
})
test('boss arrival and all sector unlocks are bounded',()=>{
  const run=setup()
  run(`for(sector=0;sector<5;sector++){
    launch();player.safe=60
    for(let frame=0;frame<1810;frame++)update(1/60)
    if(!boss)throw Error('no core')
    hit(boss,9999);update(.01)
    if(mode!=='win'||data.unlocked!==Math.min(4,sector+1))throw Error('bad unlock')
  }`)
  assert.equal(run('JSON.parse(localStorage.aftercoil).unlocked'),4)
})
test('damage cooldown protects hull and loss preserves chips',()=>{
  const run=setup()
  run('launch();player.safe=0;hurt();hurt()')
  assert.equal(run('player.hp'),2)
  run('player.hp=0;update(.01)')
  assert.equal(run('mode'),'loss')
  assert.equal(run('data.unlocked'),0)
})
test('upgrades stay hidden and unpurchasable until their parent is bought',()=>{
  const run=setup()
  run('data.cash=100;buy(1)')
  assert.equal(run('data.cash'),100)
  assert.equal(run('upgrades.filter((_,i)=>available(i)).length'),1)
  run('buy(0)')
  assert.equal(run('upgrades.filter((_,i)=>available(i)).length'),3)
  run('buy(7);buy(4)')
  assert.equal(run('available(5)&&!available(3)'),true)
})
test('square blast reaches corners and emits one short wave per impact',()=>{
  const run=setup()
  run('launch();foes=[];let a=spawn(0,1,0);a.x=player.x+64;a.y=player.y+64;let b=spawn(0,1,0);b.x=player.x+80;b.y=player.y;pulse()')
  assert.equal(run('a.hp'),0)
  assert.equal(run('b.hp'),1)
  assert.equal(run('fx.filter(f=>f.r).length'),2)
  run('pulseIn=1;update(.17)')
  assert.equal(run('fx.filter(f=>f.r).length'),0)
})
test('blue and purple shields block all damage until their own attack unlocks',()=>{
  const run=setup()
  run('launch();data.cash=100;buy(0);let blueEnemy=spawn(0,1,1),purpleEnemy=spawn(0,1,2);hit(blueEnemy,999);hit(purpleEnemy,999)')
  assert.equal(run('kills'),0)
  run('buy(6);hit(blueEnemy,999);hit(purpleEnemy,999)')
  assert.equal(run('kills'),1)
  assert.equal(run('purpleEnemy.hp'),4)
  run('buy(7);hit(purpleEnemy,999)')
  assert.equal(run('kills'),2)
})
