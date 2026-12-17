const {randomInt}=require('crypto')
const {board,check}=require('./rules')
const all=r=>r.ids.map((_,i)=>i)
const alive=r=>all(r).filter(i=>!r.dead.includes(i))
const wolfNight=p=>p==='夜晚'||p==='混血儿行动'
const seat=i=>(i+1)+'号'

const speeches={'竞选发言':'退水','讨论':'投票','警长 PK 发言':'警长复投','放逐 PK 发言':'放逐复投'}
const votes=['上警','警长投票','警长复投','投票','放逐复投']
const VOTE_MS=15000,SKILL_MS=10000,NIGHT_INTRO_MS=3000,SIGNUP_MS=10000
const CLIP_MS={49:640,53:640,54:680,55:500,56:590,57:670,58:680,59:730,60:840,61:600,62:610,63:560,64:720,65:1280,66:1320,67:1140,68:1230,69:1310,70:1320,71:1370,72:1480,73:1240,74:1250,75:1200,76:1360,77:1000,78:1520,79:794}
const HOLD_PHASES=['公布死讯','警长当选','警长接任']
function announceMs(out){
 const ms=id=>CLIP_MS[id]??1000
 if(out.length>1)return 1000+500+1520+400+ms(53+out[0])+ms(65+out[1])+700
 if(out.length)return ms(79)+600+ms(65+out[0])+700
 return ms(79)+600+ms(49)+600
}
const chief=p=>['竞选发言','警长 PK 发言'].includes(p)
function record(r,action,from,to,extra={}){
 ;(r.history??=[]).push({day:r.day,night:['混血儿行动','夜晚','用药'].includes(r.phase),action,from,to,...extra})
}
function shuffleRoles(list){
 const pool=list.slice(),out=[]
 while(pool.length)out.push(pool.splice(randomInt(pool.length),1)[0])
 return out
}
function lastWords(r,...list){
 if(r.day!==1)return
 r.words=[...new Set([...(r.words||[]),...list])].sort((a,b)=>a-b)
}
function witchNote(r,text){
 if(!r.roles.includes('女巫'))return
 ;(r.witchLog??=[]).push({at:r.log.length,text})
}
function nightWolves(r){
 const list=alive(r).filter(i=>r.roles[i]==='狼人')
 if(r.blastWolf>=0&&r.roles[r.blastWolf]==='狼人'&&!list.includes(r.blastWolf))list.push(r.blastWolf)
 return list
}
const circle=Array.from({length:12},(_,i)=>i)
function chooseOrder(r,left){
 const single=r.dawnOut.length===1
 const base=single?r.dawnOut[0]:r.badge
 const ring=left?circle.slice().reverse():circle,k=ring.indexOf(base)+1
 const order=ring.slice(k).concat(ring.slice(0,k)).filter(i=>!r.dead.includes(i))
 const direction=(single?'死':'警')+(left?'左':'右')
 record(r,direction+'先发 · '+order.map(seat).join(' → '),r.badge)
 phase(r,'讨论',{order,direction})
}
function guide(r,target){
 r.guide=target;r.dualGuide=r.dualFirst=undefined
 record(r,Array.isArray(target)?'归票平票':target<0?'不归票':'归票',r.badge,Array.isArray(target)?target[0]:target)
 r.log.push(seat(r.badge)+'警长'+(Array.isArray(target)?'归票 '+target.map(seat).join('、')+' 平票':target<0?'未归票':'归票 '+seat(target)))
 phase(r,'投票')
}
function duration(r){return r.phase!=='首夜遗言'&&r.queue[0]===r.badge?150000:120000}
function phase(r,p,selected){
 r.phase=p;r.rev++;r.answers={};r.knifeSeq={};r.queue=[];r.victim=-1;r.victimStage='';r.shot=-1;r.poisonedShot=-1;r.speechAt=0;r.micFor=-1;r.until=votes.includes(p)?Date.now()+(p==='上警'?SIGNUP_MS:VOTE_MS):0
 if(speeches[p]){
 const election=p==='警长 PK 发言'
 const prior=election?r.electionOrder:r.discussionOrder
 if(p.includes('PK')&&prior){
 const reverse=prior.filter(i=>r.pk.includes(i)).reverse()
 selected={order:reverse.concat(r.pk.filter(i=>!reverse.includes(i))),direction:'上一轮倒序'}
 }
 if(selected){r.queue=selected.order;r.direction=selected.direction}else{
 const allowed=p==='讨论'?alive(r):p==='竞选发言'?r.candidates:r.pk
 const ring=circle.filter(i=>allowed.includes(i))
 r.direction=randomInt(2)?'顺时针':'逆时针'
 if(r.direction==='逆时针')ring.reverse()
 const start=randomInt(ring.length)
 r.queue=ring.slice(start).concat(ring.slice(0,start))
 }
 if(p==='竞选发言')r.electionOrder=r.queue.slice()
 if(p==='讨论')r.discussionOrder=r.queue.slice()
 r.log.push(p+' · '+r.direction+' · '+r.queue.map(seat).join(' → '))
 r.until=Date.now()+duration(r);r.speechAt=Date.now()
 }
}
function advance(r){
 if(r.phase==='首夜遗言'){
 record(r,'遗言',r.queue.shift())
 if(r.dawnSteps)return enterDawnStep(r)
 if(!r.queue.length)return settle(r)
 r.rev++;r.until=Date.now()+120000;r.speechAt=Date.now();return
 }
 r.queue.shift()
 if(r.queue.length){r.rev++;r.until=Date.now()+duration(r);r.speechAt=Date.now();return}
 if(r.phase==='讨论'&&r.badge>=0&&!r.dead.includes(r.badge)){phase(r,'警长归票');r.until=Date.now()+15000;return}
 phase(r,speeches[r.phase])
 if(r.phase==='退水'){if(r.candidates.length<=1)return election(r);r.until=Date.now()+10000}
 if(r.phase.endsWith('复投')&&!voters(r).length)ballot(r,[])
}
function withdraw(r,i){
 ;(r.withdrawn??=[]).push(i)
 r.candidates=r.candidates.filter(j=>j!==i)
 record(r,'退水',i)
 r.log.push(seat(i)+'退水')
 r.rev++
 if(r.phase==='竞选发言'){
 r.queue=r.queue.filter(j=>j!==i)
 if(r.candidates.length<=1||!r.queue.length)return election(r)
 r.until=Date.now()+duration(r)
 }
 if(['退水','退水与自爆'].includes(r.phase)&&r.candidates.length<=1)return election(r)
}
function channel(r,i){
 if(HOLD_PHASES.includes(r.phase))return ''
 if(r.phase==='首夜遗言')return '发言席'
 const night=['混血儿行动','夜晚','用药'].includes(r.phase)
 const dark=night&&r.nightAt&&Date.now()<r.nightAt
 if(i>=12){
  if(night)return dark?'':'狼队'
  return speeches[r.phase]?'发言席':['候场','结束'].includes(r.phase)?'大厅':''
 }
 if(r.phase==='结束'||r.phase==='候场')return '大厅'
 if(r.dead.includes(i))return night?'狼队':'发言席'
 if(speeches[r.phase])return '发言席'
 if((r.phase==='夜晚'||r.phase==='混血儿行动')&&r.roles[i]==='狼人')return dark?'':'狼队'
 return ''
}
function canTalk(r,i){
 if(i>=12)return false
 const c=channel(r,i)
 if(r.phase==='首夜遗言')return r.queue[0]===i
 if(r.dead.includes(i))return wolfNight(r.phase)&&r.roles[i]==='狼人'&&r.blastWolf===i&&!(r.nightAt&&Date.now()<r.nightAt)
 return !!c&&(c!=='发言席'||r.queue[0]===i)
}
function timed(r){return ['混血儿行动','夜晚','用药'].includes(r.phase)}
function markMic(r,i){
 if(!Number.isInteger(i)||i<0||i>=12)return
 if(r.phase==='讨论'&&r.queue?.[0]===i&&!r.dead.includes(i))r.micFor=r.rev
}
function removeSpeaker(r){
 const who=r.queue[0]
 if(who===undefined||who<0||r.dead.includes(who))return
 r.log.push(seat(who)+'发言未开麦 · 移出本局游戏')
 ;(r.causes??={})[who]='未开麦'
 record(r,'移出本局 · 未开麦',who)
 r.dead.push(who)
 const win=board(r).win(r,alive(r))
 if(win)return finishWin(r,win)
 r.queue.shift()
 if(r.queue.length){r.rev++;r.until=Date.now()+duration(r);r.speechAt=Date.now();return}
 if(r.badge>=0&&!r.dead.includes(r.badge)){phase(r,'警长归票');r.until=Date.now()+15000;return}
 phase(r,'投票')
}
function tick(r){
 if(r.phase==='讨论'&&r.speechAt&&r.until&&r.queue?.length&&r.micFor!==r.rev&&Date.now()-r.speechAt>=60000&&r.until-Date.now()<=60000){
  removeSpeaker(r)
  if(r.phase!=='讨论')return
 }
 while(timed(r)&&Date.now()>=r.until){
 const end=r.until
 if(r.phase==='混血儿行动'){
 if(r.model<0){
 const i=r.roles.indexOf('混血儿'),others=alive(r).filter(j=>j!==i)
 board(r).onPick(r,i,others[randomInt(others.length)])
 }
 const keep={},seq={...r.knifeSeq}
 for(const j of all(r))if(['狼人','预言家'].includes(r.roles[j])&&Object.hasOwn(r.answers,j))keep[j]=r.answers[j]
 phase(r,'夜晚')
 Object.assign(r.answers,keep);r.knifeSeq={...r.knifeSeq,...seq}
 r.until=end+30000
 }else if(r.phase==='夜晚'){resolve(r);if(r.phase==='用药')r.until=end+15000}
 else resolve(r)
 }
 if(!r.until||Date.now()<r.until)return
 if(r.phase==='公布死讯'){if(r.dawnSteps?.length)return enterDawnStep(r);return settle(r)}
 if(r.phase==='警长当选')return dawn(r)
 if(r.phase==='警长接任')return settle(r)
 if(r.phase==='警徽移交')return resolve(r)
 if(r.phase==='警长选序')return chooseOrder(r,randomInt(2)===0)
 if(r.phase==='警长归票')return guide(r,-1)
 if(r.phase==='退水')return election(r)
 if(r.phase==='技能等待')return resolve(r)
 if(votes.includes(r.phase)){
  if(r.phase==='上警')for(const i of alive(r))if(!Object.hasOwn(r.answers,i))r.answers[i]=-2
  return resolve(r)
 }
 if(r.phase!=='退水与自爆')return advance(r)
 if(r.candidates.length<=1||!r.off.length)return elect(r,r.candidates.length===1?r.candidates[0]:-1)
 if(r.resumePK)r.pk=r.candidates.slice()
 phase(r,r.resumePK?'警长复投':'警长投票')
}
function blast(r,i){
 const race=chief(r.phase)||['退水','退水与自爆','上警'].includes(r.phase)
 const electionRace=race||['警长投票','警长复投'].includes(r.phase)
 const wasCandidate=(r.candidates||[]).includes(i),before=(r.candidates||[]).length
 r.log.push(seat(i)+'狼人自爆')
 ;(r.causes??={})[i]='自爆';record(r,'自爆',i);r.dead.push(i);r.blastWolf=i
 r.withdrawn=(r.withdrawn||[]).filter(j=>j!==i);r.candidates=r.candidates.filter(j=>j!==i)
 if(electionRace){
 const left=r.candidates.filter(j=>!r.dead.includes(j))
 if(wasCandidate&&before===2&&left.length===1){
  const to=left[0]
  r.candidates=[];r.withdrawn=[];r.again=false;r.blasts=0;r.resumePK=false
  record(r,'当选警长',null,to)
  r.badge=to;r.log.push(seat(to)+'当选警长')
  phase(r,'警长当选');r.until=Date.now()+2000;return
 }
 r.blasts=(r.blasts||0)+1
 r.again=r.blasts===1
 if(r.again){
 r.resumePK=r.phase==='警长 PK 发言'
 r.candidates=(r.resumePK?r.pk:r.candidates).filter(j=>j!==i)
 }else {r.candidates=[];r.withdrawn=[]}
 r.log.push(r.again?'竞选中断，次日保留原名单':'双爆吞警徽，本局无警长')
 return deaths(r,[r.knife,r.toxic],'夜晚',true,false)
 }
 r.after='夜晚';settle(r)
}
function task(r,i){
 const live=alive(r),other=live.filter(j=>j!==i),role=r.roles[i],p=r.phase
 const ask=(prompt,targets=[],buttons=[])=>({prompt,targets,buttons:buttons.map((label,k)=>({label,value:-1-k}))})
 const ghost=wolfNight(p)&&role==='狼人'&&r.blastWolf===i&&r.dead.includes(i)
 if(Object.hasOwn(r.answers,i)&&!(wolfNight(p)&&role==='狼人'))return null
 if(['混血儿行动','夜晚','用药'].includes(p)&&r.nightAt&&Date.now()<r.nightAt)return null
 if(p==='警徽移交'&&i===r.badge)return Object.hasOwn(r.answers,i)?null:ask('移交警徽给存活玩家 · 10 秒后公布',live.filter(j=>j!==i),['撕掉警徽'])
 if(p==='技能等待'&&i===r.shot)return ask('选择带走一名玩家 · 10 秒内',live,['不开枪'])
 if(p==='技能等待'&&i===r.poisonedShot)return {prompt:'你已中毒，技能无法发动',targets:[],buttons:[]}
 if(!live.includes(i)&&!ghost)return null
 if(p==='警长选序'&&i===r.badge)return ask('选择起点与发言方向',[],r.dawnOut.length===1?['死左','死右']:['警左','警右'])
 if(p==='警长归票'&&i===r.badge){
 if(r.dualGuide)return ask('选择第二位归票对象 · 已选 '+(r.dualFirst>=0?seat(r.dualFirst):'?'),other.filter(j=>j!==r.dualFirst),['取消'])
 return ask('选择归票对象 · 仅建议',other,['不归票','归两人平票'])
 }
 if(p==='混血儿行动'&&role==='混血儿')return ask('选择榜样 · 超时随机指定',other)
 if(p==='夜晚'||p==='混血儿行动'){
 const rule=board(r).night.find(a=>a.role===role&&!a.first)
 if(role==='狼人'&&rule)return ask((r.answers[i]>=0?'已选 '+seat(r.answers[i]):'点头像选刀口')+' · 倒计时结束前可改刀',live)
 if(rule)return ask(rule.prompt,other)
 }
 if(p==='用药'&&role==='女巫'){
 const save=r.save&&r.knife!==i&&r.knife>=0
 return ask((r.save?(r.knife<0?'无人被刀':'刀口 '+seat(r.knife)):'解药已用')+(r.poison?' · 点座位使用毒药':' · 毒药已用'),r.poison?other:[],save?['不用药','使用解药']:['不用药'])
 }
 if(['退水','退水与自爆'].includes(p)&&r.candidates.includes(i))return ask('不操作将自动保留竞选资格',[],['退水'])
 if(p==='上警')return ask('是否参与警长竞选？',[],['上警','不上警'])
 if(p==='警长复投'&&r.off.includes(i))return ask('警长 PK 复投',r.pk,['弃票'])
 if(p==='放逐复投'&&!r.pk.includes(i))return ask('放逐 PK 复投',r.pk,['弃票'])
 if(p==='警长投票'&&r.off.includes(i))return ask('选出警长',r.candidates,['弃票'])
 if(p==='投票')return ask((Array.isArray(r.guide)?'警长归票 '+r.guide.map(seat).join('、')+' · ':r.guide>=0?'警长归票 '+seat(r.guide)+' · ':'')+'投票放逐',live,['弃票'])
 return null
}
function hand(r,j,i){
 if(r.phase==='结束'||r.dead.includes(j))return ''
 if(r.phase==='上警')return j===i&&r.answers[j]===-1?'up':''
 if(r.withdrawn?.includes(j))return 'down'
 return r.candidates.includes(j)?'up':''
}
function view(r,id,observer=-1){
 const i=r.ids.indexOf(id),b=board(r)
 check(i>=0||observer>=12,'你不在房间内')
 const end=r.phase==='结束',live=alive(r),a=live.includes(i),ghostWolf=!!(i>=0&&r.roles[i]==='狼人'&&r.blastWolf===i&&wolfNight(r.phase)),wolfEyes=a||ghostWolf
 const wolfHistory=r.roles[i]==='狼人'?(r.history||[]).filter(x=>x.picks).map(({day,to,picks,at})=>({day,to,picks,at})):undefined
 const seeIdol=i>=0&&r.roles[i]==='混血儿'&&r.model>=0
 const log=seeIdol?[...r.log.slice(0,r.idolAt??r.log.length),'混血儿选择 '+seat(r.model)+' 为榜样 · 偶像',...r.log.slice(r.idolAt??r.log.length)]:r.log
 return {wolfHistory,ballots:r.ballots||[],review:end?r.history:undefined,phase:r.phase,day:r.day,rev:r.rev,me:i<0?observer:i,watch:i<0,order:r.queue||[],direction:r.direction||"",alive:a,role:r.roles[i]||'未发牌',note:r.notes[i]||'',log,task:task(r,i),name:b.name,size:b.roles.length,
 canWithdraw:(r.candidates||[]).includes(i)&&['竞选发言','退水','退水与自爆'].includes(r.phase),guide:r.guide??null,
 dawnSeq:r.dawnSeq||0,dawnOut:(r.dawnOut||[]).slice().sort((a,b)=>a-b),victim:r.victim??-1,victimStage:r.victimStage||'',victimSeq:r.victimSeq||0,ghostWolf,model:seeIdol?r.model:-1,custom:!!r.custom,customRoles:r.phase==='候场'&&r.owner===id&&r.custom?(r.customRoles||[]).slice():undefined,notes:i>=0&&r.roles[i]==='女巫'?(r.witchLog||[]).slice():[],
 intro:r.nightAt&&timed(r)&&Date.now()<r.nightAt?r.nightAt:0,
 channel:channel(r,i<0?observer:i),mic:i>=0&&canTalk(r,i),speaker:r.queue?.[0]??-1,until:r.until||0,
 blast:a&&r.roles[i]==='狼人'&&!['结束','候场','技能等待','警徽移交','首夜遗言','混血儿行动','夜晚','用药',...HOLD_PHASES].includes(r.phase),
 winner:end?r.winner:'',result:end&&i>=0?(b.camp(r,i)===r.winner?'胜利':'落败'):'',
 seats:all(r).map(j=>({n:j+1,identity:end?r.roles[j]:undefined,camp:end?b.camp(r,j):undefined,cause:r.causes?.[j],pack:i>=0&&j!==i&&r.roles[i]==='狼人'&&r.roles[j]==='狼人',knives:wolfEyes&&wolfNight(r.phase)&&r.roles[i]==="狼人"?live.filter(k=>r.roles[k]==="狼人"&&r.answers[k]===j).concat(r.blastWolf>=0&&r.roles[r.blastWolf]==="狼人"&&!live.includes(r.blastWolf)&&r.answers[r.blastWolf]===j?[r.blastWolf]:[]).map(k=>k+1):undefined,hand:hand(r,j,i),dead:!live.includes(j),tag:[
 j===i?(r.phase==='上警'&&r.answers[i]===-2?'我·不上警':'我'):'',j===r.badge?'警长':'',hand(r,j,i)==='down'?'退水':hand(r,j,i)==='up'?'上警':'',
 end?r.roles[j]:j===r.fool?'白痴':r.gunners?.includes(j)?'猎人':r.roles[i]==='狼人'&&r.roles[j]==='狼人'?'狼':''
 ].filter(Boolean).join(' '),reveal:(j===r.fool||r.gunners?.includes(j))?r.roles[j]:''}))}
}
function voters(r){return all(r).filter(i=>task(r,i))}
function tally(r,entries,wolf=false){
 const heavy=()=>['投票','放逐复投'].includes(r.phase)
 const weight=heavy()&&Array.isArray(r.guide)?1:1.5
 const counts=r.ids.map(()=>0)
 for(const [i,v] of entries)if(v>=0)counts[v]+=heavy()&&+i===r.badge?weight:1
 const max=Math.max(...counts),ties=all(r).filter(i=>max&&counts[i]===max)
 if(!wolf)r.pk=ties
 return ties.length===1?ties[0]:wolf&&ties.length?ties[randomInt(ties.length)]:-1
}
function finishWin(r,win){
 r.dawnSteps=null;r.victim=-1;r.victimStage=''
 r.winner=win;r.log.push(win+'阵营获胜 · 混血儿榜样为'+seat(r.model));return phase(r,'结束')
}
function settle(r){
 r.dawnSteps=null;r.victim=-1;r.victimStage=''
 if(r.words?.length){
 const q=r.words;r.words=null;phase(r,'首夜遗言');r.queue=q;r.direction='依次遗言';r.until=Date.now()+120000;r.speechAt=Date.now()
 r.log.push('首夜遗言 · '+q.map(seat).join(' → '));return
 }
 const live=alive(r),win=board(r).win(r,live)
 if(win)return finishWin(r,win)
 if(r.badge>=0&&!live.includes(r.badge)){phase(r,'警徽移交');r.until=Date.now()+10000;return}
 if(r.after==='讨论'){
 r.guide=-1
 if(r.badge>=0){phase(r,'警长选序');r.until=Date.now()+15000;return}
 return phase(r,'讨论')
 }
 r.day++;r.knife=r.toxic=-1;const now=Date.now();phase(r,'夜晚');r.nightAt=now+NIGHT_INTRO_MS;r.until=r.nightAt+45000
}
function enterDawnStep(r){
 if(!r.dawnSteps?.length){r.dawnSteps=null;r.victim=-1;r.victimStage='';return settle(r)}
 const st=r.dawnSteps.shift(),stage=st.stage
 if(stage==='words'){
  phase(r,'首夜遗言');r.queue=[st.seat];r.direction='依次遗言';r.until=Date.now()+120000;r.speechAt=Date.now()
  r.log.push('首夜遗言 · '+seat(st.seat))
 }else{
  phase(r,'技能等待');r.until=Date.now()+SKILL_MS
  r.shot=st.seat>=0&&r.roles[st.seat]==='猎人'&&st.seat!==r.toxic?st.seat:-1
  r.poisonedShot=st.seat>=0&&r.roles[st.seat]==='猎人'&&st.seat===r.toxic?st.seat:-1
  r.log.push('等待玩家发动技能 · '+seat(st.seat)+' · 10 秒')
 }
 r.victim=st.seat;r.victimStage=stage;r.victimSeq=(r.victimSeq||0)+1
}
function deaths(r,list,after,night=after==='讨论',skill=true){
 r.after=after
 const out=[...new Set(list.filter(i=>i>=0&&!r.dead.includes(i)))]
 if(night)r.dawnOut=out.slice().sort((a,b)=>a-b)
 for(const i of out)(r.causes??={})[i]=!night?'放逐':i===r.toxic?'毒出局':'狼刀出局'
 record(r,out.length?out.map(seat).join('、')+'出局':night?'平安夜':'无人放逐')
 r.dead.push(...out)
 r.log.push('第'+r.day+(night?'夜':'天')+' · '+(out.length?out.sort((a,b)=>a-b).map(seat).join('、')+'出局':'无人出局'))
 const win=out.length?board(r).win(r,alive(r)):''
 if(skill&&out.length){
  r.dawnSteps=[]
  for(const v of out.slice().sort((a,b)=>a-b)){
   if(r.day===1)r.dawnSteps.push({seat:v,stage:'words'})
   if(!win)r.dawnSteps.push({seat:v,stage:'skill'})
  }
  if(!r.dawnSteps.length)r.dawnSteps=null
 }else r.dawnSteps=null
 if(night&&after==='讨论'){
  phase(r,'公布死讯');r.until=Date.now()+announceMs(out);return
 }
 if(r.dawnSteps?.length)return enterDawnStep(r)
 return settle(r)
}
function dawn(r){r.dawnSeq=(r.dawnSeq||0)+1;deaths(r,[r.knife,r.toxic],'讨论')}
function morning(r){
 r.blastWolf=-1
 if(r.day===1)return phase(r,'上警')
 if(!r.again)return dawn(r)
 r.again=false
 r.candidates=r.candidates.filter(i=>!r.dead.includes(i))
 r.off=r.off.filter(i=>!r.dead.includes(i))
 phase(r,'退水与自爆');r.until=Date.now()+10000
 r.log.push('天亮 · 10 秒退水或自爆，随后 15 秒投票')
}
function elect(r,i){
 record(r,i<0?'警长空缺':'当选警长',null,i);r.badge=i;r.candidates=[];r.withdrawn=[]
 r.log.push(i<0?'本局无警长':seat(i)+'当选警长')
 if(i>=0){phase(r,'警长当选');r.until=Date.now()+2000;return}
 dawn(r)
}
function election(r){
 if(r.candidates.length<=1)return elect(r,r.candidates[0]??-1)
 if(r.phase==='上警')return phase(r,'竞选发言')
 if(!r.off.length)return elect(r,-1)
 phase(r,'警长投票')
}
function resolve(r){
 const entries=Object.entries(r.answers),v=entries[0]?.[1]??-1
 switch(r.phase){
 case '警长选序':return chooseOrder(r,v===-1)
 case '警长归票':return guide(r,v)
 case '夜晚':
 r.knife=tally(r,entries.filter(([i])=>r.roles[i]==='狼人'),true)
 witchNote(r,r.knife<0?'女巫 · 刀口：无人被刀':'女巫 · 刀口：'+seat(r.knife))
 if(r.day===1)record(r,'选择榜样',r.roles.indexOf('混血儿'),r.model)
 const seer=r.roles.indexOf('预言家'),target=r.answers[seer]
 if(alive(r).includes(seer))record(r,target==null?'未查验':'查验 · '+(r.roles[target]==='狼人'?'狼人':'好人'),seer,target)
 const wolves=nightWolves(r)
 record(r,r.knife<0?'空刀':'狼刀',null,r.knife,{at:r.log.length,picks:wolves.map(i=>[i,r.answers[i]??-1])})
 if(alive(r).some(i=>r.roles[i]==='女巫')&&(r.save||r.poison))return phase(r,'用药')
 return morning(r)
 case '用药':
 record(r,v===-2?'解救':v>=0?'用毒':'不用药',r.roles.indexOf('女巫'),v===-2?r.knife:v)
 witchNote(r,v===-2?'女巫 · 使用解药：'+seat(r.knife):v>=0?'女巫 · 使用毒药：'+seat(v):'女巫 · 未用药')
 if(v===-2){r.save=false;r.knife=-1}
 if(v>=0){r.poison=false;r.toxic=v}
 return morning(r)
 case '上警':
 r.candidates=all(r).filter(i=>r.answers[i]===-1)
 record(r,'上警 · '+(r.candidates.map(seat).join('、')||'无人'));r.log.push('上警名单 · '+(r.candidates.map(seat).join('、')||'无人上警'))
 r.off=all(r).filter(i=>r.answers[i]===-2)
 return election(r)
 case '警长投票':case '警长复投':case '放逐复投':case '投票':return ballot(r,entries)
 case '技能等待':{
 record(r,v>=0?'猎人带走':'不开枪',r.shot,v)
 if(v>=0){
  ;(r.gunners??=[]).push(r.shot)
  ;(r.causes??={})[v]='猎人带走';r.dead.push(v);r.log.push('猎人带走'+seat(v))
  const win=board(r).win(r,alive(r))
  if(win){r.dawnSteps=null;r.victim=-1;r.victimStage='';return settle(r)}
  if(r.dawnSteps){
   if(r.day===1)r.dawnSteps.push({seat:v,stage:'words'})
   r.dawnSteps.push({seat:v,stage:'skill'})
  }
 }
 if(r.dawnSteps)return enterDawnStep(r)
 return settle(r)
 }
 case '警徽移交':{
 const live=alive(r),to=v>=0&&live.includes(v)&&v!==r.badge?v:-1
 record(r,to<0?'撕毁警徽':'移交警徽',r.badge,to)
 if(to>=0){r.badge=to;r.log.push(seat(to)+'接任警长');phase(r,'警长接任');r.until=Date.now()+2000;return}
 r.badge=-1;r.log.push('警徽已撕毁');return settle(r)
 }
 }
}
function ballot(r,entries){
 const election=r.phase.startsWith('警长'),first=!r.phase.endsWith('复投')
 const t=tally(r,entries)
 const weight=Array.isArray(r.guide)?1:1.5
 const votes=entries.map(([i,v])=>[+i,v,!election&&+i===r.badge?weight:1])
 const poll={at:r.log.length,title:r.phase==='投票'?'放逐投票':r.phase,target:t,ties:r.pk.slice(),election,first,votes}
 ;(r.ballots??=[]).push(poll)
 record(r,poll.title,null,t,{poll})
 r.log.push(r.phase+' · '+entries.map(([i,v])=>seat(+i)+(!election&&+i===r.badge?'(1.5)':'')+'→'+(v<0?'弃':seat(v))).join('  '))
 if(first&&r.pk.length>1){
 r.log.push(r.pk.map(seat).join('、')+' 平票，进行一次 PK')
 return phase(r,election?'警长 PK 发言':'放逐 PK 发言')
 }
 if(!first&&t<0)r.log.push('复投无结果，'+(election?'警长空缺':'无人放逐'))
 if(election)return elect(r,t)
 if(r.roles[t]==='白痴'){r.fool=t;r.log.push(seat(t)+'白痴翻牌，放逐出局')}
 deaths(r,[t],'夜晚')
}
function act(r,id,e){
 const b=board(r),i=r.ids.indexOf(id),n=r.ids.length,owner=r.owner||r.ids[0]
 if(e.op==='join'){
 if(i>=0)return
 check(r.phase==='候场'&&n<b.roles.length,'已开局或满员')
 r.ids.push(id);return
 }
 const lobby=e.op==='custom'||e.op==='setrole'||e.op==='start'
 check((i>=0||(lobby&&id===owner&&r.phase==='候场'))&&e.rev===r.rev)
 if(e.op==='custom'){
 check(id===(r.owner||r.ids[0])&&r.phase==='候场','仅房主可在开局前设置自定义身份')
 r.custom=!!e.target
 r.customRoles=r.custom?(r.customRoles??shuffleRoles(board(r).roles)):null
 r.rev++;return
 }
 if(e.op==='setrole'){
 check(id===(r.owner||r.ids[0])&&r.phase==='候场'&&r.custom,'仅房主可自定义身份')
 const t=e.target
 check(Number.isInteger(t)&&t>=0&&t<n,'座位无效')
 check(board(r).roles.includes(e.role),'身份无效')
 r.customRoles=(r.customRoles||board(r).roles.slice()).slice()
 r.customRoles[t]=e.role;r.rev++;return
 }
 if(e.op==='start'){
 check(id===(r.owner||r.ids[0])&&r.phase==='候场'&&n===b.roles.length&&r.ids.every(Boolean),'请房主满员后开局')
 if(r.custom){
  check(Array.isArray(r.customRoles)&&r.customRoles.length===n&&r.customRoles.every(x=>b.roles.includes(x)),'请先为每个座位分配身份')
  r.roles=r.customRoles.slice()
 }else{
  r.customRoles=null
  r.roles=shuffleRoles(b.roles)
 }
 r.notes=r.ids.map(()=>'');r.day=1;const now=Date.now();phase(r,'混血儿行动');r.nightAt=now+NIGHT_INTRO_MS;r.until=r.nightAt+15000;return
 }
 if(e.op==='advance'){check(r.queue?.[0]===i);return advance(r)}
 if(e.op==='blast'){check(view(r,id).blast);return blast(r,i)}
 if(e.op==='withdraw'){
 check(r.phase!=='上警','上警进行中，结束后才可退水')
 check(['竞选发言','退水','退水与自爆'].includes(r.phase)&&r.candidates.includes(i),'当前无法退水')
 return withdraw(r,i)
 }
 check(!(timed(r)&&r.nightAt&&Date.now()<r.nightAt),'请等待天黑请闭眼语音结束')
 const t=e.target,a=task(r,i)
 check(e.op==='pick'&&a&&(a.targets.includes(t)||a.buttons.some(x=>x.value===t)),'该选择不可用')
 if(r.phase==='警长归票'&&i===r.badge){
 if(t===-2){r.dualGuide=true;r.dualFirst=-1;r.rev++;return}
 if(r.dualGuide){
 if(t===-1){r.dualGuide=false;r.dualFirst=-1;r.rev++;return}
 if(r.dualFirst<0){r.dualFirst=t;r.rev++;return}
 if(t===r.dualFirst)return
 return guide(r,[r.dualFirst,t])
 }
 if(t===-1)return guide(r,-1)
 }
 if(r.phase==='警徽移交'){
 check(i===r.badge,'仅警长可移交警徽')
 check(Date.now()<r.until,'警徽移交已结束')
 check(e.op==='pick'&&(e.target===-1||(alive(r).includes(e.target)&&e.target!==i)),'该选择不可用')
 r.answers[i]=e.target;r.rev++;return
 }
 if(['退水','退水与自爆'].includes(r.phase)){
 check(Date.now()<r.until,'退水时间已结束')
 return withdraw(r,i)
 }
 if(wolfNight(r.phase)&&r.roles[i]==='狼人'){
 check(Date.now()<r.until,'狼队行动已结束')
 if(Number.isSafeInteger(e.seq)){
 if(e.seq<= (r.knifeSeq[i]??-1))return
 r.knifeSeq[i]=e.seq
 }
 }
 r.answers[i]=t
 board(r).onPick(r,i,t)
 if(r.phase==='上警'&&alive(r).every(j=>Object.hasOwn(r.answers,j))&&all(r).filter(j=>r.answers[j]===-1).length===1)return resolve(r)
 if(!timed(r)&&!votes.includes(r.phase)&&!voters(r).length)resolve(r)
}
module.exports={view,act,channel,canTalk,tick,markMic}
