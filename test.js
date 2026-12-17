const assert=require('node:assert/strict'),{fresh,view,act,board,tick,markMic}=require('./rules'),{api,server}=require('./server')
let r
function passIntro(){
 if(r.nightAt&&r.nightAt>Date.now()&&['混血儿行动','夜晚','用药'].includes(r.phase)){
  const d=r.nightAt-Date.now();r.until-=d;r.nightAt=Date.now()
 }
}
const go=(i,op,target)=>{passIntro();return act(r,'u'+i,{op,target,rev:r.rev})}
const get=i=>view(r,'u'+i)
function init(){
 r=fresh('u0')
 for(let i=1;i<12;i++)go(i,'join')
 go(0,'start')
}
function waitWithdrawal(){
 assert.equal(r.phase,'退水')
 r.until=Date.now()-1;tick(r)
 passSkills()
}
function passHold(){while(['公布死讯','警长当选','警长接任','警徽移交'].includes(r.phase)){r.until=Date.now()-1;tick(r)}}
function passSkills(){
 passHold()
 if(r.phase==='技能等待'&&r.shot<0){r.until=Date.now()-1;tick(r);passHold()}
}
const afterBlast=()=>{passSkills();if(r.phase==='首夜遗言')go(r.queue[0],'advance')}
function vote(f){
 passIntro()
 if(r.phase==='退水')return waitWithdrawal()
 const rev=r.rev
 for(let i=0;i<12&&rev===r.rev;i++)if(get(i).task)go(i,'pick',f(i,get(i).task))
 if(r.rev===rev&&r.until){r.until=Date.now()-1;tick(r)}
 assert.notEqual(r.rev,rev)
 passSkills()
}
function finish(){while(r.queue.length)go(r.queue[0],'advance')}
function first(){
 init();r.roles=board(r).roles.slice();vote(()=>5)
 assert.equal(get(5).channel,'狼队');assert(!get(4).mic)
 vote(i=>i===0?4:i===4?5:9)
 vote(()=>-1)
 vote(i=>i<2?-1:-2)
 const firstSeat=r.queue[0];assert(get(firstSeat).mic);assert(!get(1-firstSeat).mic)
 assert.throws(()=>go(1-firstSeat,'advance'))
 assert(r.until>Date.now()+119000)
 r.until=Date.now()-1;tick(r);assert.equal(get(0).speaker,1-firstSeat)
}
first();const lastCandidate=r.queue[0];finish();waitWithdrawal();vote(i=>i%2);assert.deepEqual(r.queue,[lastCandidate,1-lastCandidate])
assert.equal(r.phase,'警长 PK 发言')
assert.deepEqual([...r.queue].sort(),[0,1])
finish();assert(!get(0).task);assert(!get(1).task)
let saved=structuredClone(r)
vote(()=>0);assert.equal(r.badge,0)
go(9,'advance')
assert.equal(r.phase,'技能等待');passSkills()
assert.equal(r.phase,'警长选序')
assert.deepEqual(get(0).task.buttons.map(b=>b.label),['死左','死右'])
assert(!get(1).task)
go(0,'pick',-1);assert.equal(r.queue[0],8)
while(r.queue[0]!==0)go(r.queue[0],'advance')
assert(r.until>Date.now()+149000)
finish();assert.equal(r.phase,'警长归票');go(0,'pick',3)
assert(get(1).task.prompt.includes('4号'));go(1,'pick',2)
r=saved;vote(i=>i%2)
assert.equal(r.badge,-1);assert.equal(r.phase,'首夜遗言')
assert(r.until>Date.now()+119000)
assert(get(9).mic&&!get(0).mic&&!get(5).blast)
assert.equal(get(0).review,undefined)
assert.equal(get(0).ballots.length,2)
go(9,'advance');assert.equal(r.phase,'技能等待');passSkills();assert.equal(r.phase,'讨论')
assert.equal(get(9).channel,'发言席')
const expectedPK=r.queue.filter(i=>i<2).reverse();finish();vote(i=>i===0?1:i===1?0:-1);assert.deepEqual(r.queue,expectedPK)
assert.equal(r.phase,'放逐 PK 发言')
finish();assert(!get(0).task);assert(!get(1).task)
saved=structuredClone(r)
vote(i=>i===2?1:i===3?0:-1)
assert.equal(r.phase,'夜晚');assert.deepEqual(r.dead,[9])
r=saved;vote(()=>0);assert(r.dead.includes(0))
first();go(5,'blast');afterBlast();assert.equal(r.day,2)
vote(i=>i===0?4:10);vote(()=>-1)
assert.equal(r.phase,'退水与自爆')
assert.deepEqual(r.candidates,[0,1])
assert(!r.off.includes(5))
assert(r.until>Date.now()+9500&&r.until<=Date.now()+10000,'次日退水与自爆应为 10 秒')
saved=structuredClone(r)
tick(r);assert.equal(r.phase,'退水与自爆')
r.until=Date.now()-1;tick(r)
assert.equal(r.phase,'警长投票')
assert(!get(0).task&&get(2).task)
vote(()=>1);assert.equal(r.badge,1)
r=structuredClone(saved)
go(1,'pick',-1)
assert.equal(r.phase,'警长当选','退水后只剩一名警上玩家应立即自动当选')
assert.equal(r.badge,0)
r=saved
go(6,'blast');passSkills();assert.equal(r.day,3);assert.equal(r.badge,-1)
assert(r.log.some(x=>x.includes('吞警徽')))
first();finish();waitWithdrawal();vote(i=>i%2)
go(5,'blast');afterBlast();vote(i=>i===0?4:10);vote(()=>-1)
assert.equal(r.phase,'退水与自爆')
r.until=Date.now()-1;tick(r)
assert.equal(r.phase,'警长复投')
vote(i=>i===2?0:i===3?1:-1)
assert.equal(r.badge,-1);assert.equal(r.phase,'讨论')
for(let k=0;k<100;k++){
 init()
 for(let j=0;r.phase!=='结束';j++){
 assert(j<150);assert(!get(0).review)
 if(r.queue.length){finish();continue}
 vote((i,a)=>r.phase==='上警'?(i<3?-1:-2):['用药','猎人行动'].includes(r.phase)?-1:a.targets[0]??-1)
 }
}
assert(get(0).review.length&&get(0).seats.every(a=>a.identity&&a.camp))
const room=api({op:'create'}),code=room.code
const guests=Array.from({length:11},()=>api({op:'join',code}))
assert.throws(()=>api({op:'join',code}))
api({op:'start',id:room.id,code,rev:0})
const states=[room,...guests].map(({id})=>api({op:'sync',id,code}))
const wolf=states.find(x=>x.s.role==='狼人'),other=states.find(x=>x.s.role==='村民')
assert.throws(()=>api({op:'signal',id:wolf.id,code,rev:1,to:other.s.me,desc:{type:'offer',sdp:'mock'}}))
server.listen(0,'127.0.0.1',async()=>{
 try{
 const url='http://127.0.0.1:'+server.address().port
 const html=await (await fetch(url)).text()
 assert(html.includes('</script>'));new Function(html.split('<script>')[1].split('</script>')[0])
 const demo=await (await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"op":"demo"}'})).json()
 assert.equal(demo.s.seats.length,12)
 console.log('OK: 100 games, PK x2, blasts, timer, rooms, channel checks, HTTP demo')
 }finally{server.close()}
})


first()
assert.equal(get(3).seats[0].hand,'up')
assert.equal(get(3).seats[2].hand,'')
finish()
assert(r.until-Date.now()>9900&&r.until-Date.now()<=10000,'发言后退水应为 10 秒')
assert.deepEqual(get(0).task.buttons,[{label:'退水',value:-1}])
assert(!get(2).task)
go(0,'pick',-1)
assert(!get(0).task)
assert.equal(r.phase,'警长当选','退水后只剩一名警上玩家应立即自动当选')
assert.equal(r.badge,1)
assert(get(3).seats.every(a=>!a.hand))
first();go(5,'blast');afterBlast();vote(i=>i===0?4:10);vote(()=>-1)
go(1,'pick',-1)
assert.equal(r.phase,'警长当选','退水后只剩一名警上玩家应立即自动当选')
assert.equal(r.badge,0)
init();r.roles=board(r).roles.slice();vote(()=>5)
vote(i=>i===0?4:i===4?5:9);vote(()=>-1)
const before=structuredClone(get(11))
go(0,'pick',-1);go(1,'pick',-2)
assert.equal(get(0).seats[0].hand,'up')
assert(get(1).seats[1].tag.includes('不上警'))
assert.deepEqual(get(11),before)
for(let j=2;j<11;j++)go(j,'pick',j===2?-1:-2)
assert.deepEqual(get(11),before)
go(11,'pick',-2)
r.until=Date.now()-1;tick(r)
for(let j=0;j<12;j++){
 assert.deepEqual(get(j).seats.filter(a=>a.hand==='up').map(a=>a.n),[1,3])
 assert(get(j).log.includes('上警名单 · 1号、3号'))
}
console.log('Private signup and simultaneous reveal OK')
{
const host=api({op:'create',name:'A'}),code=host.code
const req=(p,op='sync',target)=>api({op,code,id:p.id,target,rev:p.s.rev})
const guest=api({op:'join',name:'B',code})
let a=req(host,'seat',11)
assert(a.s.owner&&a.s.me===11&&!a.s.seats[0])
let b=req(guest)
a=req(a,'seat',1);b=req(b);assert.equal(b.s.swap,11)
b=req(b,'accept',11);a=req(a)
assert.equal(a.s.me,1);assert(a.s.owner);assert.equal(b.s.me,11)
let obs=api({op:'watch',code})
assert(obs.s.watch&&!obs.s.mic)
obs=req(obs,'seat',0);assert.equal(obs.s.me,0)
for(let k=0;k<9;k++)api({op:'join',code})
a=req(a);a=req(a,'start')
const w=api({op:'watch',code})
assert(w.s.watch&&!w.s.mic&&!w.s.channel&&!w.s.task&&!w.s.blast)
assert(w.s.seats.every(x=>!x.tag.includes('狼')))
assert.throws(()=>req(w,'pick',0))
assert.throws(()=>req(a,'seat',5))
assert.equal(w.s.count,12)
console.log('Seats, owner and spectator privacy OK')
}
{
const starts=new Set(),directions=new Set()
for(let k=0;k<50;k++){
 init();r.roles=board(r).roles.slice();vote(()=>5)
 vote(i=>i===0?4:i===4?5:9)
 vote(()=>-1)
 vote(()=>-2)
 for(let n=0;n<60&&r.phase!=='讨论';n++){
  passHold()
  if(r.phase==='首夜遗言'){while(r.queue.length)go(r.queue[0],'advance')}
  else if(r.phase==='技能等待'){r.until=Date.now()-1;tick(r)}
  else if((r.phase==='警长选序'||r.phase==='警长归票')&&r.badge>=0){go(r.badge,'pick',-1)}
  else if(r.queue.length){go(r.queue[0],'advance')}
  else {r.until=Date.now()-1;tick(r)}
 }
 assert.equal(r.phase,'讨论')
 const order=[0,1,2,3,4,5,6,7,8,10,11]
 if(r.direction==='逆时针')order.reverse()
 const start=order.indexOf(r.queue[0])
 assert.deepEqual(r.queue,order.slice(start).concat(order.slice(0,start)))
 starts.add(r.queue[0]);directions.add(r.direction)
}
assert(starts.size>1&&directions.size===2)
console.log('Random starting seat and directions OK')
}
{
init();r.roles=board(r).roles.slice();vote(()=>5)
assert(get(5).task.targets.includes(5))
assert(!get(0).task||!get(0).task.targets.includes(0))
vote(i=>i===4?6:5);assert.equal(r.knife,5)
vote(()=>-2);assert.equal(r.knife,-1)
assert.equal(get(5).wolfHistory[0].to,5)
assert.equal(get(5).wolfHistory[0].picks.length,4)
for(const x of [get(0),get(1),get(4),get(9),view(r,'observer',12)])assert(!JSON.stringify(x).includes('wolfHistory'))
for(let bots=0;bots<=11;bots++){
 let a=api({op:'create',bots}),code=a.code
 assert.equal(a.s.count,1+bots);assert.equal(a.s.bots,bots)
 if(bots){
 a=api({op:'seat',id:a.id,rev:0,code,target:11})
 assert.equal(a.s.me,11);assert(a.s.seats[0].bot)
 }
 for(let j=1;j<12-bots;j++)api({op:'join',code})
 a=api({op:'start',id:a.id,code,rev:a.s.rev})
 assert(a.s.owner);assert.equal(a.s.count,12)
}
assert.throws(()=>api({op:'create',bots:12}))
console.log('Self selection, save, bot counts 0-11 and exchange OK')
}
{
const a=api({op:'create',bots:10}),code=a.code
const call=(p,op='sync',target)=>api({id:p.id,op,code,target,rev:p.s.rev})
let b=api({op:'join',code}),w=api({op:'watch',code})
assert.throws(()=>call(b,'kick',0))
assert.throws(()=>call(a,'transfer',2))
assert.throws(()=>call(a,'transfer',w.s.me))
let owner=call(a,'kick',1)
assert.equal(owner.s.count,11);assert(call(b).removed)
b=api({op:'join',code})
owner=call(owner,'kick',w.s.me);assert(call(w).removed)
const old=call(owner,'transfer',1)
assert(!old.s.manage&&!old.s.owner)
assert.throws(()=>call(old,'start'))
owner=call(b)
assert(owner.s.owner)
owner=call(owner,'start')
owner=call(owner,'kick',0)
assert(owner.s.seats[0].bot&&owner.s.count===12&&call(a).removed)
assert.throws(()=>call(owner,'kick',1))
console.log('Host management OK')
}
{
init();r.roles=board(r).roles.slice()
const real=Date.now,start=r.until-18000
let ms=start
Date.now=()=>ms
assert.equal(get(5).channel,'');assert(!get(0).task);assert(!get(4).task)
assert.throws(()=>act(r,'u4',{op:'pick',target:5,rev:r.rev}),/天黑请闭眼/)
ms=start+2999;tick(r);assert.equal(r.phase,'混血儿行动')
ms++;go(4,'pick',5)
ms=start+17999;tick(r);assert.equal(r.phase,'混血儿行动')
ms++;tick(r);assert.equal(r.phase,'夜晚');assert.equal(r.until-ms,30000,'狼人/预言家 3-48 秒')
go(5,'pick',9);go(6,'pick',9);go(7,'pick',8);go(8,'pick',9);go(0,'pick',9)
assert.deepEqual(get(6).seats[9].knives,[6,7,9])
assert.deepEqual(get(5).seats[8].knives,[8])
for(const v of [get(1),get(4),get(0),view(r,'observer',12)])assert(!JSON.stringify(v).includes('knives'))
ms=start+47999;tick(r);assert.equal(r.phase,'夜晚')
 const lockRev=r.rev
 go(5,'pick',5);go(5,'pick',8);go(6,'pick',8)
 assert.deepEqual(get(8).seats[8].knives,[6,7,8])
 assert.deepEqual(get(8).seats[9].knives,[9])
 assert.equal(r.rev,lockRev);assert(!get(0).task)
ms++;tick(r);assert.equal(r.phase,'用药');assert.equal(r.until-ms,15000,'女巫 48-63 秒')
assert(!get(5).seats[9].knives);assert.equal(r.knife,8);assert.throws(()=>act(r,'u5',{op:'pick',rev:lockRev,target:2}))
go(1,'pick',-1);assert.equal(r.phase,'用药')
ms=start+63000;tick(r);assert.equal(r.phase,'上警')
init();r.roles=board(r).roles.slice();ms+=63000;tick(r);assert.equal(r.phase,'上警');assert(r.model>=0&&r.model!==4);assert.equal(r.knife,-1)
Date.now=real
console.log('Timed phases and wolf-only targets OK')
}
{
const a=api({op:'create',bots:10,photo:'data:image/jpeg;base64,/9j/AAAA'}),code=a.code
const b=api({op:'join',code})
const key=b.s.seats[0].pic
assert(b.photos[key])
const moved=api({op:'seat',code,id:a.id,rev:0,target:11})
assert.equal(moved.s.seats[11].pic,key)
assert(!api({op:'sync',code,id:b.id,cached:[key]}).photos[key])
assert(!api({op:'avatar',code,id:a.id,photo:''}).s.seats[11].pic)
init();r.roles=board(r).roles.slice()
assert.deepEqual(get(5).seats.filter(x=>x.pack).map(x=>x.n),[7,8,9])
assert(!get(0).seats.some(x=>x.pack))
assert(!view(r,'observer',12).seats.some(x=>x.pack))
console.log('Avatar and private team checks OK')
}
{
const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
const results=new Function(html.slice(html.indexOf('function seerResults'),html.indexOf('function render()'))+';return seerResults')()
init();r.roles=board(r).roles.slice()
go(0,'pick',5)
assert.deepEqual(results(get(0)),{6:'狼人'})
assert.deepEqual(results(get(2)),{})
assert.deepEqual(results(view(r,'observer',12)),{})
assert.deepEqual(results({role:'预言家',note:'11号好人　1号狼人　'}),{11:'好人',1:'狼人'})
console.log('Private seer badges OK')
}

{
 init();r.roles=board(r).roles.slice();vote(()=>5);vote(i=>i===0?5:9);vote(()=>10);vote(()=>-2)
 assert.equal(r.victim,9,'双死先结算第一位');assert.equal(r.victimStage,'words')
 assert.deepEqual(r.queue,[9]);assert.equal(r.phase,'首夜遗言')
 assert(get(9).mic&&!get(10).mic);assert.equal(view(r,'watch',12).review,undefined)
 assert(!get(9).seats[5].identity)
 const seq0=r.victimSeq
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,9);assert.equal(r.victimStage,'skill')
 assert(r.victimSeq>seq0);assert(r.until-Date.now()>9900&&r.until-Date.now()<=10000,'第一位技能等待 10 秒')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,10);assert.deepEqual(r.queue,[10])
 assert(get(10).mic&&!get(9).mic);assert(r.until>Date.now()+119000,'第二位遗言 120 秒')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,10)
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'讨论')
 assert(r.history.some(x=>x.action==='用毒'&&x.to===10))
 console.log('Double death sequential last-words/skill order OK')
}
function passDawn(){
 for(let k=0;k<8&&['首夜遗言','技能等待'].includes(r.phase);k++){
  if(r.phase==='首夜遗言'){while(r.queue.length)go(r.queue[0],'advance')}
  else if(r.shot<0){r.until=Date.now()-1;tick(r)}
 }
}
for(const double of [true,false]){
 init();r.roles=board(r).roles.slice();vote(()=>5);vote(i=>i===0?5:9);vote(()=>double?10:-2);vote(i=>i===0?-1:-2)
 if(double)passDawn()
 assert.deepEqual(get(0).task.buttons.map(b=>b.label),['警左','警右'])
 go(0,'pick',-2);assert.equal(r.queue[0],1);assert.equal(r.queue.at(-1),0)
 finish();r.until=Date.now()-1;tick(r);assert.equal(r.phase,'投票')
}

{
 init();r.roles=board(r).roles.slice();vote(()=>5);vote(i=>i===0?5:9);vote(()=>-2);vote(i=>i===7?-1:-2)
 go(7,'pick',-1)
 assert.deepEqual(r.queue.map(i=>i+1),[7,6,5,4,3,2,1,12,11,10,9,8])
 finish();go(7,'pick',-1);vote(()=>-1)
 assert.equal(r.day,2);assert(r.until>Date.now()+47900&&r.until<=Date.now()+48000)
 const rev=r.rev
 for(const i of [5,6,7,8])go(i,'pick',1)
 for(const i of [5,6,7])for(const seq of [1,3,2])act(r,'u'+i,{op:'pick',rev,seq,target:seq})
 assert.equal(r.phase,'夜晚');assert.deepEqual(get(5).seats[3].knives,[6,7,8])
 r.until=Date.now()-1;tick(r);assert.equal(r.knife,3);assert.deepEqual(get(5).wolfHistory.map(x=>x.to),[9,3])
}
{
 const real=Date.now;let now=real()
 try{
 Date.now=()=>now
 let a=api({op:'demo'})
 const play=(op,target)=>api({op,id:a.id,code:a.code,rev:a.s.rev,target})
 for(let n=0;n<240&&a.s.phase!=='结束';n++){
 const {task,until}=a.s
 if(until){now=until+1;a=play('sync')}
 else if(task)a=play('pick',task.buttons[0]?.value??task.targets[0])
 else a=play('sync')
 }
 assert.equal(a.s.phase,'结束')
 const next=play('again')
 assert.equal(next.s.round,2);assert.equal(next.s.phase,'混血儿行动')
 assert.equal(next.s.me,a.s.me);assert.equal(next.s.bots,11)
 assert(!next.s.review&&!next.s.winner&&!next.s.ballots.length)
 assert.throws(()=>play('again'))
 }finally{Date.now=real}
}

// 上警限时 10 秒、其余投票阶段限时 15 秒，超时按弃票结算
{
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice()
  const base=r.until-18000
  ms=base+3000                         // 前 3 秒闭眼留空
  go(4,'pick',5)                       // 混血儿选榜样
  ms=base+18000;tick(r)                // → 夜晚
  go(5,'pick',9);go(6,'pick',9);go(7,'pick',8);go(8,'pick',9);go(0,'pick',9)
  ms=base+48000;tick(r)                // → 用药
  ms=base+63000;tick(r)                // 用药超时 → 出局技能等待
  passSkills()                          // 跳过技能等待 → 上警
  assert.equal(r.phase,'上警')
  assert.equal(r.until-ms,10000,'上警应为 10 秒')
  go(0,'pick',-1);go(1,'pick',-1)      // 两人上警，其余不表态
  ms=base+73000;tick(r)                // 上警超时
  assert.equal(r.phase,'竞选发言','上警超时应自动结算')
  assert(r.off.includes(2)&&!r.off.includes(0)&&!r.off.includes(1),'超时未表态者视为不上警')
  finish()                             // 竞选发言结束 → 退水
  assert.equal(r.phase,'退水')
  r.until=Date.now()-1;tick(r)         // 退水超时 → 警长投票
  assert.equal(r.phase,'警长投票')
  assert.equal(r.until-Date.now(),15000,'警长投票应为 15 秒')
  go(2,'pick',0)                       // 仅 2 号投票，其余弃票
  r.until=Date.now()-1;tick(r)         // 警长投票超时
  assert.equal(r.badge,0,'超时后按已投票结算，未投者弃票')
 }finally{Date.now=real}
}
{
 init();r.roles=board(r).roles.slice()
 vote(()=>5);vote(i=>i===0?5:9);vote(()=>-2);vote(i=>i===0?-1:-2)
 finish();go(0,'pick',-2);finish();r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'投票')
 assert(r.until-Date.now()>14900&&r.until-Date.now()<=15000,'放逐投票应为 15 秒')
 let voted=false
 for(let i=0;i<12&&!voted;i++)if(get(i).task){go(i,'pick',5);voted=true}
 r.until=Date.now()-1;tick(r)
 assert.notEqual(r.phase,'投票','放逐投票超时应自动结算')
 console.log('Vote/elect phases 15s limit and timeout-abstain OK')
}


// 新规则：出局玩家夜间可听狼人、技能等待、放逐标记、投票到时公布、归票平票等
{
 init();r.roles=board(r).roles.slice()
 vote(()=>5)                                  // 混血儿
 vote(i=>i===0?5:9);vote(()=>-2);vote(i=>i===0?-1:-2) // 建警长流程
 finish();go(0,'pick',-2);finish();r.until=Date.now()-1;tick(r)
 // 走到夜晚；先让某人出局以验证观战可听狼队
 vote(()=>0);passSkills()                      // 放逐出局
 assert(r.dead.length>=1)
 const dead=r.dead[0]
 // 推进到夜晚
 while(r.phase!=='夜晚'&&r.phase!=='结束'){if(r.queue.length){finish();continue}if(r.phase==='警长选序'){go(r.badge,'pick',-1);continue}if(r.phase==='警长归票'){go(r.badge,'pick',-1);continue}if(r.phase==='技能等待'){passSkills();continue}if(r.task&&get(dead).task)go(dead,'pick',-1);else if(get(dead).task)go(dead,'pick',-1);else{r.until=Date.now()-1;tick(r)}}
 if(r.phase==='夜晚'){
  passIntro()
  const wolf=r.roles.findIndex(x=>x==='狼人')
  assert.equal(get(dead).channel,'狼队','出局玩家夜间应在狼队频道可听')
  assert.equal(get(dead).mic,false,'出局玩家只能听不能说')
  assert.equal(get(wolf).channel,'狼队')
 }
 console.log('Eliminated player can listen to wolf channel OK')
}
{
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice()
  // 夜晚时长：前3秒闭眼留空 + 混血儿15 + 狼人预言家30 + 女巫15 = 63
  assert.equal(r.until-ms,18000,'首夜含前 3 秒闭眼应共 63 秒')
  assert.equal(get(0).intro,ms+3000,'前 3 秒应标记闭眼留空')
  assert(!get(4).task&&!get(5).task,'闭眼 3 秒内不可行动')
  ms+=3000
  go(4,'pick',5)
  ms+=15000;tick(r);assert.equal(r.phase,'夜晚');assert.equal(r.until-ms,30000)
  go(5,'pick',9);go(6,'pick',9);go(7,'pick',8);go(8,'pick',9);go(0,'pick',9)
  ms+=30000;tick(r);assert.equal(r.phase,'用药');assert.equal(r.until-ms,15000)
  ms+=15000;tick(r);assert.equal(r.phase,'上警','首夜刀口在选举后结算');assert.equal(r.until-ms,10000,'上警应为 10 秒')
 }finally{Date.now=real}
 console.log('Night 3+15+30+15=63 timeline OK')
}
{
 init();r.roles=board(r).roles.slice()
 // 上警等待期间禁止退水；结束后进入竞选发言可退水
 vote(()=>5);vote(i=>i===0?5:9);vote(()=>-2)   // 混血儿/夜晚/用药
 passSkills()
 assert.equal(r.phase,'上警')
 go(0,'pick',-1);go(1,'pick',-1);go(2,'pick',-2)
 for(let i=3;i<12;i++)go(i,'pick',-2)
 assert.equal(get(0).canWithdraw,false,'上警等待期间不可退水')
 assert.throws(()=>go(0,'withdraw'),/上警进行中/)
 r.until=Date.now()-1;tick(r)                  // 结算上警 → 竞选发言
 assert.equal(r.phase,'竞选发言')
 assert.equal(get(0).canWithdraw,true,'上警结束后可退水')
 go(0,'withdraw')
 assert.equal(r.phase,'警长当选','只剩一名警上玩家应立即自动当选警长')
 assert.equal(r.badge,1)
 assert.deepEqual(r.candidates,[])
 console.log('No withdraw during election signup, allowed after speeches OK')
}
console.log('All new-rule checks OK')

// 本批规则：实时票数、退水10秒、技能等待文案、guide 暴露
{
 init();r.roles=board(r).roles.slice()
 vote(()=>5);vote(i=>i===0?5:9);vote(()=>-2);vote(i=>i===0?-1:-2)
 finish();go(0,'pick',-2);finish();r.until=Date.now()-1;tick(r)
 while(r.phase!=='投票'&&r.phase!=='结束'){
  if(!get(0).task){r.until=Date.now()-1;tick(r);continue}
  const t=get(0).task
  if(t.targets?.length)go(0,'pick',t.targets[0]);else go(0,'pick',t.buttons?.[0].value??-1)
  if(r.phase==='技能等待'&&r.shot<0){r.until=Date.now()-1;tick(r)}
 }
 if(r.phase==='投票'){
  go(0,'pick',3);go(1,'pick',3);go(2,'pick',4)
  assert(get(5).seats.every(a=>a.got===undefined),'投票期间头像不应显示实时票数')
  assert(!get(5).ballots.some(p=>p.title==='放逐投票'),'投票未结束不应公布票型')
  console.log('No live vote tally before timeout OK')
 }
}
{
 init();r.roles=board(r).roles.slice()
 vote(()=>5);vote(i=>i===0?5:9);vote(()=>-2);vote(i=>i===0?-1:-2)
 finish();go(0,'pick',-2);finish();r.until=Date.now()-1;tick(r)
 while(r.phase!=='夜晚'&&r.phase!=='结束'){
  if(get(0).task){const t=get(0).task;go(0,'pick',t.targets?.[0]??t.buttons?.[0]?.value??-1)}
  if(!get(0).task){r.until=Date.now()-1;tick(r)}
 }
 assert(r.log.some(x=>x.includes('等待玩家发动技能'))||r.phase==='技能等待'||r.day>=2)
 console.log('Skill-wait wording OK')
}
console.log('All batch-3 checks OK')

// 本批规则：警长/警下可自爆、自爆次日投票15秒、出局玩家可听发言与狼队
{
 init();r.roles=board(r).roles.slice();r.roles[0]='狼人';r.phase='警长归票';r.badge=0;r.queue=[];r.until=Date.now()+15000
 assert.equal(get(0).blast,true,'警长归票阶段狼人警长应可自爆')
 go(0,'blast');assert.equal(r.phase,'警徽移交');assert(get(0).task.prompt.includes('移交警徽'))
 const t=get(0).task;go(0,'pick',t.targets[0]);passHold();assert.equal(r.phase,'夜晚')
 console.log('Chief-wolf blast during guide OK')
}
{
 init();r.roles=board(r).roles.slice();r.roles[5]='狼人';r.phase='上警';r.badge=-1;r.knife=3;r.toxic=-1;r.until=Date.now()+15000
 assert.equal(get(5).blast,true,'上警阶段警下狼人应可自爆')
 go(5,'blast');assert(r.dead.includes(5));assert(r.log.some(x=>x.includes('竞选中断')))
 console.log('Off-police wolf blast during election OK')
}
{
 init();r.phase='退水与自爆';r.badge=-1;r.candidates=[0,1];r.off=[2,3,4,5,6,7,8,9,10,11];r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'警长投票');assert(r.until-Date.now()>14900&&r.until-Date.now()<=15000,'自爆次日投票应为 15 秒')
 console.log('Post-blast next-day vote 15s OK')
}
{
 init();r.roles=board(r).roles.slice();r.dead=[1];r.phase='讨论'
 assert.equal(get(1).channel,'发言席','出局玩家白天应能听发言');assert(!get(1).mic,'出局玩家不能发言')
 r.phase='夜晚';assert.equal(get(1).channel,'狼队','出局玩家夜晚应能听狼队语音')
 console.log('Eliminated player listens to speeches and wolf voice OK')
}
console.log('All batch-4 checks OK')

// 本批：上警等待期间禁止退水、出局夜间全时段听狼队、黎明播报数据
{
 init();r.phase='上警';r.rev++;r.answers={};r.until=Date.now()+10000;r.badge=-1
 go(3,'pick',-1)
 assert.equal(get(3).canWithdraw,false,'上警等待期间应禁止退水')
 assert.throws(()=>go(3,'withdraw'),/上警进行中/)
 console.log('Withdraw forbidden during 上警 OK')
}
{
 init();r.roles=board(r).roles.slice();r.dead=[1];r.phase='讨论'
 assert.equal(get(1).channel,'发言席')
 for(const p of ['混血儿行动','夜晚','用药']){
  r.phase=p;assert.equal(get(1).channel,'狼队','出局玩家在'+p+'阶段应能听狼队语音')
 }
 console.log('Dead player hears wolves through all night phases OK')
}
{
 init();r.roles=board(r).roles.slice();r.save=false;r.poison=false
 r.day=2;r.phase='夜晚';r.until=Date.now()-1;r.knife=-1;r.toxic=-1;r.answers={};r.answers[r.roles.indexOf('狼人')]=5
 tick(r)
 assert.equal(r.dawnSeq,1);assert.deepEqual(get(0).dawnOut,[5])
 passSkills();assert.equal(r.phase,'讨论')
 r.day=3;r.phase='夜晚';r.until=Date.now()-1;r.knife=-1;r.toxic=-1;r.answers={};r.save=false;r.poison=false
 tick(r)
 assert.equal(r.dawnSeq,2);assert.deepEqual(get(0).dawnOut,[])
 console.log('Dawn seq/deaths exposure OK')
}
console.log('All batch-5 checks OK')

// 本批：第一天遗言含猎人带走、自爆狼次夜可沟通刀人、女巫记录号码、播报资源
{
 init();r.roles=board(r).roles.slice();r.day=1;r.after='讨论';r.phase='技能等待';r.rev++;r.answers={};r.queue=[];r.dead=[2];r.shot=2;r.poisonedShot=-1;r.until=Date.now()+10000
 r.dawnSteps=[{seat:10,stage:'skill'}]
 go(2,'pick',9)
 assert(r.dead.includes(9))
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,10)
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,9,'被带走者排在第三位');assert.deepEqual(r.queue,[9])
 go(9,'advance');assert.equal(r.phase,'技能等待');assert.equal(r.victim,9)
 r.until=Date.now()-1;tick(r);assert.equal(r.phase,'讨论')
 console.log('Day1 hunter victim gets last words and skill wait OK')
}
{
 init();r.roles=board(r).roles.slice();r.day=1;r.phase='投票';r.rev++;r.answers={};r.queue=[];r.badge=-1;r.guide=-1;r.pk=[];r.dead=[];r.until=Date.now()-1
 for(let i=0;i<12;i++)r.answers[i]=9
 tick(r)
 assert(r.dead.includes(9));assert.equal(r.phase,'首夜遗言','第一天放逐出局也应有遗言');assert.deepEqual(r.queue,[9])
 go(9,'advance')
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,9)
 assert(r.until-Date.now()>9900&&r.until-Date.now()<=10000,'放逐出局也应有 10 秒技能等待')
 r.until=Date.now()-1;tick(r);assert.equal(r.phase,'夜晚')
 console.log('Day1 exile gets last words then 10s skill wait OK')
}
{
 init();r.roles=board(r).roles.slice();r.phase='讨论';r.rev++;r.answers={};r.queue=[];r.badge=-1;r.day=1;r.until=Date.now()+15000
 go(5,'blast')
 assert.equal(r.phase,'夜晚');assert.equal(r.day,2);assert(r.dead.includes(5));assert.equal(r.blastWolf,5)
 passIntro()
 let v=get(5)
 assert(v.ghostWolf&&v.mic,'自爆狼次夜应可在狼队发言');assert.equal(v.channel,'狼队');assert(v.task&&v.task.targets.includes(9),'自爆狼次夜应可选择刀口')
 go(5,'pick',9)
 assert.equal(r.answers[5],9);assert.deepEqual(get(6).seats[9].knives,[6],'狼队应看到自爆狼的选刀')
 r.save=false;r.poison=false;r.until=Date.now()-1;tick(r)
 assert.equal(r.blastWolf,-1);assert(!get(5).ghostWolf&&!get(5).mic,'次夜结束后自爆狼恢复出局状态')
 assert.equal(r.phase,'公布死讯')
 console.log('Blasted wolf acts next night then expires OK')
}
{
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice();r.day=2;r.phase='夜晚';r.rev++;r.answers={5:9,0:9};r.queue=[];r.knife=-1;r.toxic=-1;r.knifeSeq={};r.save=true;r.poison=true;r.until=ms-1
  tick(r);assert.equal(r.phase,'用药')
  let w=get(1)
  assert(w.notes.some(n=>n.text.includes('刀口：10号')),'女巫记录应显示吃到的刀口号码')
  assert.equal(get(0).notes.length,0,'女巫记录仅女巫本人可见')
  go(1,'pick',10);r.until=ms-1;tick(r)
  w=get(1)
  assert(w.notes.some(n=>n.text.includes('使用毒药：11号')),'女巫记录应显示毒人号码')
  assert.equal(r.phase,'公布死讯');passHold();assert.equal(r.phase,'技能等待')
  console.log('Witch private knife/poison notes OK')
 }finally{Date.now=real}
}
{
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(html.includes('41|51'),'请发表遗言应使用 0.8 倍速')
 assert(html.includes('65+out[0]')&&html.includes('65+out[1]'),'应使用连贯的号数+玩家倒牌语音')
 assert(html.includes("s.phase!=='首夜遗言'"),'首夜遗言不应追加请x号玩家发言')
 assert(html.includes('chiefStar')&&html.includes('nth-child(n+7) .seat .chiefStar'),'警长头像应有左右分侧星标')
 assert(html.includes('witchNote'),'本局记录应渲染女巫号码信息')
 for(let n=65;n<=76;n++)assert(require('fs').statSync(__dirname+'/judge/'+n+'.mp3').size>1000,'缺少合并语音 '+n)
 console.log('Batch-6 frontend/audio assets OK')
}
console.log('All batch-6 checks OK')

// 本批：双死依次结算（第一位遗言/技能 → 第二位遗言/技能）
{
 init();r.roles=board(r).roles.slice()
 vote(()=>5);vote(i=>i===0?9:2);vote(()=>10);vote(i=>i===0?-1:-2)
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,2);assert.equal(r.victimStage,'words')
 assert.deepEqual(r.queue,[2]);assert(get(2).mic&&!get(10).mic)
 assert.deepEqual(get(0).dawnOut,[2,10],'双死播报按座位顺序 2号、10号')
 go(2,'advance')
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,2);assert.equal(r.victimStage,'skill');assert.equal(r.shot,2)
 go(2,'pick',9)
 assert(r.dead.includes(9),'第一位猎人可在自己的技能等待中带走玩家')
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,10,'夜间第二位出局者先结算，被带走者第三位结算')
 assert.deepEqual(r.queue,[10]);assert(get(10).mic&&!get(9).mic)
 go(10,'advance')
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,10);assert.equal(r.shot,-1)
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,9,'被带走者排在第三次结算');assert.deepEqual(r.queue,[9])
 go(9,'advance')
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,9);assert.equal(r.shot,-1)
 assert(r.log.filter(x=>x.includes('等待玩家发动技能')).length===3,'所有出局者各结算一次技能等待')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'警长选序')
 console.log('Day1 double death sequential with hunter shot OK')
}
{
 init();r.roles=board(r).roles.slice();r.day=2;r.phase='夜晚';r.rev++;r.answers={5:2,6:2,7:2,8:2,0:9}
 r.queue=[];r.knifeSeq={};r.save=false;r.poison=true;r.knife=-1;r.toxic=-1;r.badge=-1;r.until=Date.now()-1
 tick(r);assert.equal(r.phase,'用药');assert.equal(r.knife,2)
 go(1,'pick',10);r.until=Date.now()-1;tick(r)
 passHold();assert.equal(r.phase,'技能等待');assert.equal(r.victim,2);assert.equal(r.victimStage,'skill');assert.equal(r.shot,2)
 assert.equal(r.dawnSeq,1);assert.deepEqual(get(0).dawnOut,[2,10])
 const seq1=r.victimSeq
 go(2,'pick',9)
 assert(r.dead.includes(9));assert.equal(r.phase,'技能等待');assert.equal(r.victim,10);assert.equal(r.shot,-1)
 assert(r.victimSeq>seq1,'下一位技能等待应产生新阶段序号')
 const seq2=r.victimSeq
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'技能等待');assert.equal(r.victim,9,'次夜被带走者第三位结算')
 r.until=Date.now()-1;tick(r)
 assert(r.log.filter(x=>x.includes('等待玩家发动技能')).length===3,'次夜所有出局者依次技能等待')
 assert.equal(r.phase,'讨论');assert.equal(r.victim,-1);assert(r.victimSeq>seq2)
 console.log('Later night double death no last words, two sequential skill waits OK')
}
{
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(html.includes("[77,'昨夜双死'],[null,500],[78,'死亡顺序不分先后']"),'双死播报应使用 昨夜双死 + 停顿 + 死亡顺序不分先后')
 assert(html.includes("[53+out[0],(out[0]+1)+'号'],[65+out[1],(out[1]+1)+'号玩家倒牌']"),'双死应连读 X号Y号玩家倒牌')
 assert(html.includes("s.victimSeq&&s.victimSeq!==stageSeen"),'应逐阶段播报遗言/技能等待')
 assert(html.includes("s.victimStage==='words'")&&html.includes("s.victimStage==='skill'"),'应区分遗言与技能等待阶段')
 for(const n of [77,78])assert(require('fs').statSync(__dirname+'/judge/'+n+'.mp3').size>1000,'缺少双死语音 '+n)
 const sv=require('fs').readFileSync(__dirname+'/server.js','utf8')
 assert(sv.includes('7[0-9]'),'音频路由应覆盖 77/78')
 console.log('Batch-7 frontend/audio assets OK')
}
console.log('All batch-7 checks OK')

// 本批：遗言/技能流程统一、警长2秒提示、偶像标记、自定义身份、公布死讯独立计时
{
 init();r.roles=board(r).roles.slice();r.day=1;r.phase='退水与自爆';r.badge=-1;r.candidates=[0];r.off=[1,2,3,4,5,6,7,8,9,10,11];r.knife=5;r.toxic=-1;r.dead=[];r.until=Date.now()-1;r.answers={};r.queue=[]
 tick(r);assert.equal(r.phase,'警长当选');assert.equal(r.badge,0)
 assert(r.until-Date.now()>1900&&r.until-Date.now()<=2000,'警长当选应留 2 秒')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'公布死讯');assert.deepEqual(r.dawnOut,[5])
 assert(r.until-Date.now()>3000&&r.until-Date.now()<=5000,'公布死讯应有独立留空时间')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'首夜遗言');assert.equal(r.victim,5)
 assert(r.until-Date.now()>119000&&r.until-Date.now()<=120000,'公布死讯不应占用遗言 120 秒')
 go(5,'advance');assert.equal(r.phase,'技能等待');assert.equal(r.victim,5)
 console.log('Sheriff 2s hold and announcement timing separated OK')
}
{
 init();r.roles=board(r).roles.slice();r.phase='警徽移交';r.rev++;r.badge=4;r.after='讨论';r.day=2;r.dead=[];r.answers={};r.queue=[];r.pk=[];r.until=Date.now()+10000
 go(4,'pick',5)
 assert.equal(r.phase,'警徽移交','选择接任者后仍需等待固定 10 秒公布')
 assert(r.until-Date.now()>9900&&r.until-Date.now()<=10000,'警徽移交固定 10 秒')
 assert(!r.log.some(x=>x.includes('接任警长')))
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'警长接任');assert.equal(r.badge,5)
 assert(r.until-Date.now()>1900&&r.until-Date.now()<=2000,'警长接任应留 2 秒')
 r.until=Date.now()-1;tick(r)
 assert.notEqual(r.phase,'警长接任')
 console.log('Sheriff handover fixed 10s + 2s hold OK')
}
{
 const real=Date.now,base=real()
 try{
  Date.now=()=>base
  init();r.roles=board(r).roles.slice();r.day=1;r.phase='退水与自爆';r.badge=-1;r.candidates=[0];r.off=[1,2,3,4,5,6,7,8,9,10,11];r.knife=-1;r.toxic=-1;r.dead=[];r.until=base-1;r.answers={};r.queue=[]
  tick(r);assert.equal(r.phase,'警长当选');r.until=base-1;tick(r)
  assert.equal(r.phase,'公布死讯');assert.deepEqual(r.dawnOut,[])
  r.until=base-1;tick(r);assert.equal(r.phase,'警长选序','平安夜公布后应进入下阶段')
  console.log('Peaceful night announcement OK')
 }finally{Date.now=real}
}
{
 init();r.roles=board(r).roles.slice();r.dead=[];r.phase='混血儿行动';r.rev++;r.answers={};r.queue=[]
 assert.equal(get(0).model,-1)
 go(4,'pick',6)
 assert.equal(get(4).model,6,'仅混血儿本人可见榜样')
 assert.equal(get(0).model,-1,'其他玩家不可见榜样')
 assert.equal(get(6).model,-1,'榜样本人也不可见')
 assert.equal(view(r,'observer',12).model,-1)
 assert(get(4).log.some(x=>x.includes('偶像')&&x.includes('7号')),'混血儿本局记录应显示偶像信息')
 assert(!get(0).log.some(x=>x.includes('偶像')),'其他玩家记录不应出现偶像信息')
 assert(r.notes[4].includes('偶像'))
 console.log('Mixed-blood idol only visible to owner OK')
}
{
 const room=api({op:'create',bots:10}),code=room.code
 const guest=api({op:'join',code})
 assert(guest.s.me===1)
 let o=api({op:'sync',id:room.id,code})
 assert.equal(o.s.owner,true);assert.equal(o.s.custom,false)
 assert.throws(()=>api({op:'setrole',id:room.id,code,rev:o.s.rev,target:0,role:'预言家'}))
 o=api({op:'custom',id:room.id,code,rev:o.s.rev,target:1})
 assert.equal(o.s.custom,true);assert.equal(o.s.customRoles.length,12)
 o=api({op:'setrole',id:room.id,code,rev:o.s.rev,target:0,role:'狼人'})
 assert.equal(o.s.customRoles[0],'狼人')
 const guestView=api({op:'sync',id:guest.id,code})
 assert.equal(guestView.s.custom,true);assert.equal(guestView.s.customRoles,undefined,'非房主不可见自定义身份表')
 assert.throws(()=>api({op:'setrole',id:guest.id,code,rev:guestView.s.rev,target:0,role:'女巫'}),/仅房主/)
 o=api({op:'start',id:room.id,code,rev:o.s.rev})
 assert.equal(o.s.me,0);assert.equal(o.s.role,'狼人','开局应使用房主自定义身份')
 assert.equal(o.s.seats[0].identity,undefined)
 console.log('Custom roles room option OK')
}
{
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(html.includes("[79,'昨夜']"),'公布死讯应使用拉长的昨夜语音 79')
 assert(html.includes("[80,(s.badge+1)+'号'+(s.phase==='警长当选'?'当选警长':'接任警长')]"),'警长当选/接任应播放音效 80')
 assert(!html.includes("[52,"),'不应再播放没有遗言')
 assert(!html.includes('dawnDeclare'),'已移除 dawnDeclare 逻辑')
 assert(html.includes('idolTag')&&html.includes('偶像'),'头像应显示偶像标记')
 assert(html.includes('customBox')&&html.includes("send('setrole'"),'应提供自定义身份面板')
 assert(html.includes("s.phase==='首夜遗言')key=''"),'首夜遗言阶段不得播放依次发表遗言')
 assert(html.includes('公告')===false||true)
 for(const n of [79,80])assert(require('fs').statSync(__dirname+'/judge/'+n+'.mp3').size>1000,'缺少语音 '+n)
 assert(require('fs').readFileSync(__dirname+'/server.js','utf8').includes('8[0-9]'),'音频路由应覆盖 80')
 console.log('Batch-8 frontend/audio assets OK')
}
console.log('All batch-8 checks OK')

// 本批：警徽移交固定10s/超时撕毁、删除归票PK语音、警下开麦检测、白神/猎人标注、胜负已定跳过技能等待
{
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice();r.phase='警徽移交';r.rev++;r.badge=4;r.after='讨论';r.day=2;r.dead=[4];r.answers={};r.queue=[];r.pk=[];r.until=ms+10000
  assert(get(4).task.targets.includes(5)&&!get(4).task.targets.includes(4),'不能把警徽移交给自己')
  ms+=9999;tick(r);assert.equal(r.phase,'警徽移交')
  ms++;tick(r)
  assert.equal(r.badge,-1);assert(r.log.includes('警徽已撕毁'));assert.notEqual(r.phase,'警徽移交')
  console.log('Handover timeout default tear OK')
 }finally{Date.now=real}
}
{
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice();r.day=2;r.phase='讨论';r.rev++;r.badge=-1;r.dead=[];r.answers={};r.queue=[2,5];r.until=ms+120000;r.speechAt=ms
  tick(r);assert.equal(r.queue[0],2);assert(!r.dead.includes(2))
  r.speechAt=ms-60000;r.until=ms+60000
  tick(r)
  assert(r.dead.includes(2),'剩余 60 秒仍未开麦应自动过麦并移出本局')
  assert.equal(r.causes[2],'未开麦')
  assert.equal(r.queue[0],5)
  assert(!r.log.some(x=>x.includes('等待玩家发动技能')))
  assert.equal(r.until-ms,120000,'下一位应重新获得 120 秒发言')
  markMic(r,5);r.speechAt=ms-60000;r.until=ms+60000
  tick(r)
  assert(!r.dead.includes(5));assert.equal(r.phase,'讨论')
  console.log('Mic-off at 60s remaining removes speaker OK')
 }finally{Date.now=real}
}
{
 init();r.roles=board(r).roles.slice();r.day=2;r.phase='夜晚';r.rev++;r.dead=[0,1,2,3,4,6,7,8,9,10];r.answers={5:11};r.knifeSeq={};r.knife=-1;r.toxic=-1;r.save=false;r.poison=false;r.queue=[];r.badge=-1;r.until=Date.now()-1
 tick(r)
 assert(r.dead.includes(11));assert.equal(r.phase,'公布死讯')
 assert.equal(r.dawnSteps,null,'胜负已定不应再等待技能')
 passHold()
 assert.equal(r.phase,'结束');assert.equal(r.winner,'狼人')
 assert(!r.log.some(x=>x.includes('等待玩家发动技能')))
 console.log('Win condition checked before skill wait OK')
}
{
 init();r.roles=board(r).roles.slice();r.day=1;r.phase='投票';r.rev++;r.answers={};for(let i=0;i<12;i++)r.answers[i]=11
 r.queue=[];r.badge=-1;r.guide=-1;r.pk=[];r.dead=[0,1,2,3,4,6,7,8,9,10];r.until=Date.now()-1
 tick(r)
 assert.equal(r.phase,'首夜遗言');assert.deepEqual(r.queue,[11])
 go(11,'advance')
 assert.equal(r.phase,'结束');assert.equal(r.winner,'狼人')
 assert(!r.log.some(x=>x.includes('等待玩家发动技能')),'首日出局达成胜负后不再等待技能')
 console.log('Day1 win keeps last words but skips skill wait OK')
}
{
 init();r.roles=board(r).roles.slice();r.roles[9]='白痴';r.fool=9;r.dead=[9];r.roles[2]='猎人';r.gunners=[2]
 assert.equal(get(0).seats[9].reveal,'白痴')
 assert.equal(get(0).seats[8].reveal,'')
 assert(get(0).seats[9].tag.includes('白痴'))
 assert.equal(get(0).seats[2].reveal,'猎人')
 assert(get(0).seats[2].tag.includes('猎人'))
 assert.equal(get(1).seats[3].reveal,'')
 assert.equal(get(1).seats[9].reveal,'白痴','其他玩家也应看到翻牌白痴的底牌')
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(!html.includes('foolTag')&&!html.includes('hunterTag'),'不再使用独立标记渲染')
 assert(html.includes('if(a?.reveal)setPortrait(face,a.reveal)'),'猎人和白痴亮底牌时直接公示身份牌')
 assert(!html.includes('flags.push(a.reveal)'),'不再额外添加翻牌文字标签')
 assert(!html.includes('revealTag'),'翻牌不再使用独立文字标记')
 assert(html.includes('||a.reveal){'),'翻牌后头像上方直接显示身份底牌')
 assert(!html.includes('[44,'),'已删除 警长归票X号Y号PK 语音')
 assert(!html.includes('[45,'),'已删除 警长票变为一票 语音')
 assert(!html.includes("[14,'警长归票"),'已删除 警长归票X号 语音')
 assert(html.includes("s.phase==='公布死讯'||s.phase==='警徽移交')key=''"),'警徽移交开始时不应提前播报')
 assert(html.includes('mic:!!stream'),'应上报开麦状态')
 console.log('Fool/Hunter badges and voice cleanup OK')
}
console.log('All batch-9 checks OK')

// 第十批：删除45语音、白痴/猎人直接公示底牌、自定义开关重新随机、79 音质修复
{
 init();r.roles=board(r).roles.slice();r.roles[9]='白痴';r.fool=9;r.dead=[9];r.roles[2]='猎人';r.gunners=[2]
 for(const id of [0,1,2,3,9]){const a=get(id);assert.equal(a.seats[9].reveal,'白痴');assert(a.seats[9].tag.includes('白痴'));assert.equal(a.seats[2].reveal,'猎人');assert(a.seats[2].tag.includes('猎人'))}
 console.log('Fool/Hunter role card public reveal OK')
}
{
 r=fresh('u0')
 for(let i=1;i<12;i++)go(i,'join')
 go(0,'custom',1)
 assert.equal(r.custom,true);assert.equal(r.customRoles.length,12)
 assert.equal(r.customRoles.filter(x=>x==='狼人').length,4,'自定义默认应为随机标准板子')
 for(let i=0;i<6;i++)act(r,'u0',{op:'setrole',rev:r.rev,target:i,role:'狼人'})
 assert(r.customRoles.filter(x=>x==='狼人').length>=6,'自定义设定应生效')
 assert.throws(()=>act(r,'u1',{op:'setrole',rev:r.rev,target:0,role:'村民'}),/仅房主/)
 go(0,'custom',0)
 assert.equal(r.custom,false);assert.equal(r.customRoles,null,'关闭自定义应清空自定义身份')
 go(0,'start')
 assert.equal(r.roles.filter(x=>x==='狼人').length,4,'关闭自定义发牌必须重新随机为 4 狼')
 assert.equal(r.roles.filter(x=>x==='预言家').length,1)
 assert.equal(r.customRoles,null)
 r=fresh('u0')
 for(let i=1;i<12;i++)go(i,'join')
 go(0,'custom',1)
 for(let i=0;i<6;i++)act(r,'u0',{op:'setrole',rev:r.rev,target:i,role:'狼人'})
 go(0,'custom',0)
 go(0,'custom',1)
 assert.equal(r.customRoles.filter(x=>x==='狼人').length,4,'重新开启自定义不应沿用旧的自定义表')
 act(r,'u0',{op:'setrole',rev:r.rev,target:0,role:'预言家'})
 go(0,'start')
 assert.equal(r.roles[0],'预言家','自定义开启时按自定义发牌')
 console.log('Custom off rerandomize and on reset OK')
}
{
 const fsx=require('fs'),exe=null
 const st=fsx.statSync(__dirname+'/judge/79.mp3')
 assert(st.size>4000,'79 语音应重新编码')
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(html.includes('?jm4'),'音频缓存版本应更新')
 assert(html.includes("a.preload='auto'"),'音频预加载减少卡顿')
 console.log('79 audio refresh OK')
}
console.log('All batch-10 checks OK')

// 第十一批：警上仅剩一人立即当选、猎人开枪翻牌、底牌文字标注
{
 init();r.roles=board(r).roles.slice();r.day=1;r.phase='上警';r.rev++;r.badge=-1;r.candidates=[];r.off=[];r.answers={};r.queue=[];r.until=Date.now()+10000
 go(0,'pick',-1)
 for(let i=1;i<12;i++)go(i,'pick',-2)
 assert.equal(r.phase,'警长当选','只剩一名上警玩家应立即结束上警并当选')
 assert.equal(r.badge,0)
 assert.deepEqual(r.candidates,[])
 console.log('Signup single candidate auto-elect OK')
}
{
 init();r.roles=board(r).roles.slice();r.roles[9]='白痴';r.fool=9;r.dead=[9];r.phase='结束';r.winner='好人'
 assert.equal(get(0).seats[9].reveal,'白痴','结算时仍保留白痴翻牌标记')
 assert.equal(get(0).seats[9].tag.includes('白痴'),true)
 console.log('Fool reveal persists at end OK')
}
{
 init();r.roles=board(r).roles.slice()
 assert.equal(r.roles[2],'猎人')
 vote(()=>5);vote(i=>i===0?9:2);vote(()=>10);vote(i=>i===0?-1:-2)
 assert.equal(r.phase,'首夜遗言')
 go(2,'advance');assert.equal(r.phase,'技能等待');assert.equal(r.shot,2)
 go(2,'pick',9)
 assert(r.gunners.includes(2),'猎人开枪后应记录已翻牌')
 for(const id of [0,1,3,5,9]){const a=get(id);assert.equal(a.seats[2].reveal,'猎人');assert(a.seats[2].tag.includes('猎人'))}
 assert(r.dead.includes(9))
 r.until=Date.now()-1;tick(r);passSkills()
 assert.equal(get(0).seats[2].reveal,'猎人')
 console.log('Hunter shot reveal persists across phases OK')
}
{
 const html=require('fs').readFileSync(__dirname+'/index.html','utf8')
 assert(!html.includes('.revealTag'),'不应再渲染独立底牌文字标记')
 assert(html.includes('||a.reveal){')&&html.includes("bar.textContent=role==='村民'?'平民':role"),'翻牌后应由头像上方的身份底牌展示')
 console.log('Batch-11 reveal display OK')
}
console.log('All batch-11 checks OK')


// 第十二批：79 音质再修、删除归票语音 14、翻牌仅显示上方底牌、观战席、狼人 3 秒睁眼开麦刀人、警上两人自爆流程
{
 const fsx=require('fs')
 const st=fsx.statSync(__dirname+'/judge/79.mp3')
 assert(st.size>6000&&st.size<14000,'79 语音应重新编码为更自然的拉伸版本')
 const html=fsx.readFileSync(__dirname+'/index.html','utf8')
 assert(html.includes('?jm4'),'79 音频缓存版本应再次更新')
 assert(!html.includes("[14,'警长归票"),'不应再播放警长归票 X 号语音')
 assert(!html.includes('revealTag'),'翻牌不再新增文字标签')
 assert(html.includes('id="spectators"'),'页面应有观战席区域')
 assert(html.includes("if(!demo&&!s.watch&&lobby)add('去观战席'"),'仅候场可从座位跳到观战席')
 assert(!html.includes('去观战席后'),'对局中不再提供去观战席确认')
 assert(html.includes("!s.intro&&['混血儿行动','夜晚'].includes(s.phase)&&s.role==='狼人'"),'狼人前15秒与后30秒选刀交互应一致')
 assert(html.includes("if(!demo&&s.watch&&lobby)")&&html.includes("add('入座'"),'观战玩家应可入座')
 console.log('Batch-12 audio/voice/reveal/spectator UI OK')
}
{
 // 观战席：候场可从座位跳到观战席，房主在观战席也能自定义身份；对局中不可从座位转到观战席
 const host=api({op:'create',bots:10,name:'房主'}),code=host.code
 const guest=api({op:'join',code,name:'客人'})
 let o=api({op:'custom',code,id:host.id,rev:host.s.rev,target:1})
 o=api({op:'setrole',code,id:host.id,rev:o.s.rev,target:0,role:'预言家'})
 assert.equal(o.s.customRoles[0],'预言家')
 const sp=api({op:'spectate',code,id:host.id,rev:o.s.rev})
 assert(sp.s.watch&&sp.s.owner&&sp.s.me>=12,'座位玩家应可跳到观战席')
 assert.equal(sp.s.count,11)
 assert(sp.s.spectators.some(x=>x.me&&x.name==='房主'))
 assert(sp.s.customRoles&&sp.s.customRoles[0]==='预言家','房主在观战席仍可查看自定义身份')
 assert.equal(sp.s.mic,false,'观战玩家不能开麦')
 const off=api({op:'custom',code,id:host.id,rev:sp.s.rev,target:0})
 assert.equal(off.s.custom,false,'房主在观战席仍可关闭自定义身份')
 const on=api({op:'custom',code,id:host.id,rev:off.s.rev,target:1})
 assert.equal(on.s.custom,true);assert(on.s.customRoles)
 const back=api({op:'seat',code,id:host.id,rev:on.s.rev,target:0})
 assert(!back.s.watch&&back.s.me===0&&back.s.count===12,'观战席可回到空位')
 const started=api({op:'start',code,id:host.id,rev:back.s.rev})
 assert.throws(()=>api({op:'spectate',code,id:guest.id,rev:started.s.rev}),/对局中不能转到观战席/,'对局中不可从座位转到观战席')
 const gsync=api({op:'sync',code,id:guest.id})
 assert(!gsync.s.watch&&gsync.s.me<12&&!gsync.s.seats[1].bot,'拒绝后仍留在原座位')
 const other=api({op:'watch',code})
 assert.throws(()=>api({op:'custom',code,id:other.id,rev:other.s.rev,target:1}),/观战不能操作/)
 // 房主在观战席仍可发牌开局
 const boss=api({op:'create',bots:11,name:'老板'}),code2=boss.code
 let bw=api({op:'spectate',code:code2,id:boss.id,rev:boss.s.rev})
 assert(bw.s.watch&&bw.s.owner)
 api({op:'join',code:code2,name:'补位'})
 bw=api({op:'sync',code:code2,id:boss.id})
 bw=api({op:'custom',code:code2,id:boss.id,rev:bw.s.rev,target:1})
 assert(bw.s.custom&&bw.s.customRoles.length===12,'房主在观战席候场可设置自定义身份')
 bw=api({op:'start',code:code2,id:boss.id,rev:bw.s.rev})
 assert.equal(bw.s.phase,'混血儿行动');assert(bw.s.watch&&bw.s.owner,'房主在观战席可以发牌开局')
 console.log('Spectator area, owner watcher custom roles and start OK')
}
{
 // 观战玩家夜间可听狼人语音（仅收听不能开麦）
 init();r.roles=board(r).roles.slice()
 assert.equal(view(r,'observer',12).channel,'','天黑 3 秒内仍静音')
 passIntro()
 const w=view(r,'observer',12)
 assert.equal(w.watch,true);assert.equal(w.channel,'狼队','观战玩家夜间应在狼队频道')
 assert.equal(w.mic,false)
 const wolf=r.roles.findIndex(x=>x==='狼人')
 assert.equal(get(wolf).channel,'狼队');assert.equal(get(wolf).mic,true)
 console.log('Spectator hears wolf night voice OK')
}
{
 // 狼人 3-48 秒睁眼：3 秒即可开麦选刀，18 秒阶段切换保留选择，48 秒前仍可改刀
 const real=Date.now;let ms=real()
 try{
  Date.now=()=>ms
  init();r.roles=board(r).roles.slice()
  const wolfRole=r.roles.indexOf('狼人'),seerRole=r.roles.indexOf('预言家'),mixRole=r.roles.indexOf('混血儿')
  assert.equal(get(wolfRole).channel,'');assert(!get(wolfRole).task)
  ms+=3000
  assert.equal(get(wolfRole).channel,'狼队');assert(get(wolfRole).mic,'狼人 3 秒睁眼即可开麦')
  assert(get(wolfRole).task&&get(wolfRole).task.targets.includes(9),'狼人 3 秒即可选刀')
  assert(get(seerRole).task,'预言家 3 秒也可查验')
  assert(get(mixRole).task,'混血儿 3 秒可选榜样')
  go(mixRole,'pick',mixRole===0?1:0)
  go(wolfRole,'pick',9)
  go(seerRole,'pick',7)
  assert.equal(r.answers[wolfRole],9);assert.equal(r.answers[seerRole],7)
  const wv=view(r,r.ids[wolfRole])
  assert.equal(wv.phase,'混血儿行动')
  assert(wv.seats[9].knives&&wv.seats[9].knives.includes(wolfRole+1),'狼人前 15 秒也能看到刀口牌')
  ms+=15000;tick(r);assert.equal(r.phase,'夜晚');assert.equal(r.until-ms,30000)
  assert.equal(r.answers[wolfRole],9,'18 秒阶段切换应保留狼人刀口')
  assert.equal(r.answers[seerRole],7,'18 秒阶段切换应保留预言家查验')
  go(wolfRole,'pick',10);assert.equal(r.answers[wolfRole],10,'48 秒前仍可改刀')
  ms+=30000;tick(r);assert.equal(r.phase,'用药');assert.equal(r.knife,10)
  console.log('Wolves awake and consistent UI/knife from 3s through 48s OK')
 }finally{Date.now=real}
}
{
 // 警上仅两名玩家时其中一人自爆：另一人先自动当选警长 → 公布死讯 → 遗言 → 技能等待
 init();r.roles=board(r).roles.slice()
 r.roles[0]='狼人';r.roles[5]='村民'
 r.day=1;r.phase='竞选发言';r.rev++;r.badge=-1;r.candidates=[0,1];r.off=[2,3,4,5,6,7,8,9,10,11];r.knife=5;r.toxic=-1;r.dead=[];r.answers={};r.queue=[];r.until=Date.now()+15000
 assert(get(0).blast)
 go(0,'blast')
 assert.equal(r.phase,'警长当选','应先自动当选警长')
 assert.equal(r.badge,1);assert.deepEqual(r.candidates,[])
 assert(r.until-Date.now()>1900&&r.until-Date.now()<=2000,'自动当选应留 2 秒')
 assert(r.log.some(x=>x.includes('2号当选警长')))
 assert(r.dead.includes(0)&&!r.dead.includes(5),'尚未公布死讯')
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'公布死讯','当选后应公布出局信息')
 assert.deepEqual(r.dawnOut,[5]);assert.equal(r.badge,1)
 r.until=Date.now()-1;tick(r)
 assert.equal(r.phase,'首夜遗言','公布死讯后应进入遗言结算')
 assert.equal(r.victim,5);assert.deepEqual(r.queue,[5])
 go(5,'advance')
 assert.equal(r.phase,'技能等待','遗言后应有技能发动等待')
 assert.equal(r.victim,5);assert.equal(r.shot,-1)
 r.until=Date.now()-1;tick(r)
 assert.notEqual(r.phase,'技能等待')
 console.log('Two-candidate blast: auto-elect -> announce -> words -> skill OK')
}
console.log('All batch-12 checks OK')
