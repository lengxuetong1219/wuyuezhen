const http=require('node:http'),fs=require('node:fs'),{randomBytes,randomInt}=require('node:crypto')
const {fresh,act,view,channel,canTalk,tick,check,markMic}=require('./rules')
const rooms=new Map(),token=()=>randomBytes(20).toString('hex')
const ice=JSON.parse(process.env.ICE_SERVERS||'[{"urls":"stun:stun.l.google.com:19302"}]')
function bots(r,robot){
 for(let n=0;n<80&&r.phase!=='结束';n++){
 if(r.nightAt&&Date.now()<r.nightAt&&['混血儿行动','夜晚','用药'].includes(r.phase))return
 const who=r.queue?.[0]
 if(who!==undefined){
 if(!robot.has(r.ids[who])||Date.now()<r.until-(r.phase!=='首夜遗言'&&who===r.badge?148000:118000))return
 act(r,r.ids[who],{op:'advance',rev:r.rev});continue
 }
 if(['退水','退水与自爆'].includes(r.phase))return
 if(r.phase==='夜晚'||r.phase==='混血儿行动'){
 const wolves=r.ids.map((_,i)=>i).filter(i=>r.roles[i]==='狼人'&&(!r.dead.includes(i)||r.blastWolf===i))
 const humans=wolves.filter(i=>!robot.has(r.ids[i]))
 const votes=humans.map(i=>r.answers[i]).filter(v=>v>=0)
 const count=j=>votes.filter(t=>t===j).length
 const target=votes.length?votes.sort((a,b)=>count(b)-count(a))[0]:
 humans.length?null:r.roles.findIndex((role,i)=>role!=='狼人'&&!r.dead.includes(i))
 for(const j of wolves)if(robot.has(r.ids[j])&&target!=null&&target>=0&&r.answers[j]!==target)
 act(r,r.ids[j],{op:'pick',rev:r.rev,target})
 }
 const i=r.ids.findIndex((id,j)=>robot.has(id)&&!((r.phase==='夜晚'||r.phase==='混血儿行动')&&r.roles[j]==='狼人')&&view(r,id).task)
 if(i<0)return
 let a=view(r,r.ids[i]).task
 let target=a.targets[0]??-1
 if(r.phase==='上警')target=i<3?-1:-2
 if(r.phase==='用药'||r.phase==='技能等待')target=-1
 act(r,r.ids[i],{op:'pick',rev:r.rev,target})
 }
}
function api(e){
 let {op,code,id}=e,room=rooms.get(code)
 if(e.photo)check(typeof e.photo==='string'&&e.photo.length<30000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(e.photo),'头像格式错误或图片太大')
 if(op==='create'||op==='demo'){
 check(rooms.size<200,'房间过多')
 do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
 id=token()
 room={photos:new Map(),removed:new Set(),robot:new Set(),watchers:[],r:fresh(id),names:[],inbox:[],seen:[],listening:[],demo:op==='demo'}
 const count=op==='demo'?11:e.bots??0
 check(Number.isInteger(count)&&count>=0&&count<=11,'模拟玩家人数应为 0–11')
 for(let k=0;k<count;k++){
 const bot=token(),seat=11-k
 room.robot.add(bot);room.r.ids[seat]=bot;room.names[seat]='模拟 '+(k+1)
 }
 room.r.ids=Array.from(room.r.ids,v=>v||null)
 room.r.owner=id;rooms.set(code,room)
 }else check(room,'未找到房间')
 const {r,names,inbox,seen,demo}=room
 const {watchers}=room
 if(!demo)while(r.ids.length<12)r.ids.push(null)
 if(room.removed.has(id))return {removed:true}
 function sitWatch(who,name,listen=false){
 check(!demo,'模拟局不可观战')
 let k=watchers.indexOf(null)
 if(k<0){check(watchers.length<40,'暂时无法观战');k=watchers.push(who)-1}else watchers[k]=who
 const at=12+k
 names[at]=name||'旅人';seen[at]=Date.now();room.listening[at]=!!listen
 return at
 }
 let i=typeof id==='string'?r.ids.indexOf(id):-1
 if(i<0&&typeof id==="string"&&watchers.includes(id))i=12+watchers.indexOf(id)
 if(i<0&&['join','watch'].includes(op)){
 id=token()
 if(op==='watch'){
 i=sitWatch(id,'旅人')
 }else{
 i=r.ids.indexOf(null)
 check(i>=0&&r.phase==='候场','满员或已开局，请选择观战')
 r.ids[i]=id
 }
 }
 check(i>=0,'请重新加入房间')
 if(op==='spectate'){
 check(!demo,'模拟局不可切换观战')
 if(i<12){
  const oldName=names[i]||'旅人',oldListen=!!room.listening[i]
  if(r.phase==='候场'){
   r.ids[i]=null;names[i]='';seen[i]=0;room.listening[i]=false;r.rev++
  }else{
   const bot=token();r.ids[i]=bot;room.robot.add(bot);names[i]='模拟 '+(i+1);seen[i]=0;room.listening[i]=false;r.rev++
   r.log.push((i+1)+'号转至观战席，模拟玩家接管')
  }
  inbox.length=0;room.swap=null
  i=sitWatch(id,oldName,oldListen)
 }
 }
 if(['kick','transfer'].includes(op)){
 check(!demo&&id===r.owner,'仅房主可以管理房间')
 const j=e.target
 check(Number.isInteger(j)&&j>=0&&j!==i&&e.rev===r.rev,'座位或阶段已变化')
 const victim=j<12?r.ids[j]:watchers[j-12]
 check(victim,'该成员已离开')
 if(op==='transfer'){
 check(j<12&&!room.robot.has(victim)&&Date.now()-seen[j]<30000,'请选择在线真人玩家')
 r.owner=victim
 r.log.push((i+1)+'号将房主转交给'+(j+1)+'号')
 }else{
 check(j>=12||r.phase==='候场'||!room.robot.has(victim),'对局中的模拟玩家不能移除')
 room.photos.delete(victim);room.removed.add(victim)
 room.robot.delete(victim)
 if(j>=12)watchers[j-12]=null
 else if(r.phase==='候场')r.ids[j]=null
 else {const bot=token();r.ids[j]=bot;room.robot.add(bot)}
 names[j]=j<12&&r.ids[j]?'模拟 '+(j+1):''
 seen[j]=0;room.listening[j]=false;inbox.length=0;r.rev++;room.swap=null
 r.log.push(j>=12?'房主移除一名观众':(j+1)+'号已被移出'+(r.ids[j]?'，模拟玩家接管':''))
 }
 }
 if(room.swap?.until<Date.now())room.swap=null
 function move(x,y){
 for(const list of [r.ids,names,seen,room.listening]){
 const old=list[x];list[x]=list[y]??null;list[y]=old
 }
 room.swap=null;r.rev++;inbox.length=0;i=r.ids.indexOf(id)
 }
 if(['seat','accept','decline'].includes(op)){
 check(!demo&&r.phase==='候场'&&e.rev===r.rev,'只能在开局前换座')
 const j=e.target
 if(op==='seat'){
 check(Number.isInteger(j)&&j>=0&&j<12&&i!==j)
 if(!r.ids[j]){
 if(i>=12){
 watchers[i-12]=null;r.ids[j]=id;names[j]=names[i];room.listening[i]=false;seen[i]=0
 i=j;r.rev++;inbox.length=0;room.swap=null
 }else move(i,j)
 }else{
 check(i<12&&!room.swap,'请选择空位或等待当前换座结束')
 if(room.robot.has(r.ids[j]))move(i,j)
 else room.swap={from:i,to:j,until:Date.now()+30000}
 }
 }else{
 const q=room.swap
 check(q&&q.to===i&&q.from===j)
 if(op==='accept')move(i,j)
 else room.swap=null
 }
 }
 if(['create','join','demo','avatar'].includes(op)&&i<12&&e.photo!==undefined){
 if(e.photo)room.photos.set(id,{key:token(),data:e.photo})
 else room.photos.delete(id)
 }
 if(!names[i])names[i]=String(e.name||'旅人').trim().slice(0,10)||'旅人'
 if(op==='again'){
 check(id===r.owner&&r.phase==='结束'&&r.rev===e.rev,'仅房主可在结算后再来一局')
 const next=fresh(id,r.board)
 Object.assign(next,{owner:id,ids:r.ids.slice(),round:(r.round||1)+1,rev:r.rev+1})
 act(next,id,{op:'start',rev:next.rev})
 for(const key of Object.keys(r))delete r[key]
 Object.assign(r,next);room.swap=null;inbox.length=0
 }
 if(op==='demo'){

 act(r,id,{op:'start',rev:0})
 }
 room.time=seen[i]=Date.now()
 markMic(r,i,e.mic)
 tick(r)
 room.listening[i]=!!e.listen; if(op==='signal'){
 const j=e.to
 check(Number.isInteger(j)&&j>=0&&(r.ids[j]||watchers[j-12])&&j!==i&&e.rev===r.rev&&channel(r,i)&&channel(r,i)===channel(r,j))
 const d=e.desc
 if(d?.type==='ice'){
 check(typeof d.candidate?.candidate==='string'&&d.candidate.candidate.length<2048&&canTalk(r,d.offer?i:j))
 const q=inbox[j]??=[]
 if(q.length<120)q.push({from:i,rev:r.rev,desc:d,key:token()})
 return {}
 }
 check(d&&typeof d.sdp==='string'&&(d.type==='offer'?canTalk(r,i):d.type==='answer'&&canTalk(r,j)))
 const q=inbox[j]??=[]
 if(q.length<120)q.push({from:i,rev:r.rev,desc:d,key:String(e.key).slice(0,50)})
 return {}
 }
 if(['pick','start','advance','blast','withdraw','custom','setrole'].includes(op)){
 const boss=['custom','setrole','start'].includes(op)&&id===r.owner
 check(i<12||boss,'观战不能操作')
 act(r,id,e);if(op==='start')room.swap=null
 }
 if(room.robot.size&&r.phase!=='候场')bots(r,room.robot)
 if(op==='pick'&&e.quick)return {ok:true}
 const s=view(r,id,i);s.round=r.round||1
 if(id===r.owner&&!demo)s.manage=names.flatMap((name,j)=>{
 const who=j<12?r.ids[j]:watchers[j-12]
 if(!who||who===id)return []
 const bot=room.robot.has(who)
 return [{j,name,canGive:j<12&&!bot&&Date.now()-seen[j]<30000,canKick:!bot||r.phase==='候场'}]
 })
 s.bots=room.robot.size;s.owner=r.owner===id;s.count=r.ids.filter(Boolean).length;s.swap=room.swap?.to===i?room.swap.from:null;s.pending=room.swap?.from===i
 s.audience=watchers.filter((v,k)=>v&&Date.now()-seen[12+k]<15000).length
 s.spectators=watchers.map((v,k)=>({name:names[12+k]||'旅人',online:!!v&&Date.now()-seen[12+k]<30000,me:v===id})).filter(x=>x.online)
 const photos={}
 s.seats.forEach((a,j)=>{if(!r.ids[j]){s.seats[j]=null;return}const pic=room.photos.get(r.ids[j]);if(pic){a.pic=pic.key;if(!Array.isArray(e.cached)||!e.cached.includes(pic.key))photos[pic.key]=pic.data}a.name=names[j];if(r.ids[j]===r.owner)a.tag+=" 房主";a.bot=room.robot.has(r.ids[j]);a.online=a.bot||Date.now()-seen[j]<23000;a.peer=!!room.listening[j]&&!demo&&a.online&&!!s.channel&&channel(r,j)===s.channel})
 s.listeners=watchers.map((v,k)=>({peer:!!v&&room.listening[k+12]===true&&Date.now()-seen[k+12]<10000&&!!s.channel&&s.channel===channel(r,k+12)}))
 const signals=(inbox[i]||[]).filter(x=>x.rev===r.rev)
 inbox[i]=e.reliable?signals.filter(x=>!Array.isArray(e.ack)||!e.ack.includes(x.key)):[]
 const deliver=signals.filter(x=>!Array.isArray(e.ack)||!e.ack.includes(x.key))
 return {s,id,code,demo,photos,signals:deliver,now:Date.now(),ice}
}
setInterval(()=>{for(const [code,room] of rooms){
 if(Date.now()-room.time>21600000)rooms.delete(code)
 else {tick(room.r);if(room.robot.size&&room.r.phase!=='候场')bots(room.r,room.robot)}
}},500).unref()
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 if(req.method==='GET'&&/^\/judge\/(?:[0-9]|[1-5][0-9]|6[0-9]|7[0-9]|8[0-9])\.mp3(?:\?jm\d+)?$/.test(req.url)){
 const rel=req.url.split('?')[0]
 let path=__dirname+rel
 if(!fs.existsSync(path))path=__dirname+'/'+rel.split('/').pop()
 if(!fs.existsSync(path)){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type','audio/mpeg');res.setHeader('Cache-Control','public, max-age=86400')
 res.setHeader('Content-Length',fs.statSync(path).size)
 return fs.createReadStream(path).pipe(res)
 }
 if(req.method==='GET'&&['/village.webp','/roles.png','/sheet1.png','/sheet3.png'].includes(req.url)){
 res.setHeader('Content-Type',req.url.endsWith('.webp')?'image/webp':'image/png');res.setHeader('Cache-Control','public, max-age=86400')
 return fs.createReadStream(__dirname+req.url).pipe(res)
 }
 if(req.method==='GET'&&req.url.split('?')[0]==='/'){
 res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(fs.readFileSync(__dirname+'/index.html','utf8').replace('id="botSettings" hidden','id="botSettings"'))
 }
 res.setHeader('Content-Type','application/json')
 try{
 check(req.method==='POST'&&req.url==='/api'&&req.headers['content-type']==='application/json')
 let body='';req.setEncoding('utf8')
 for await(const part of req){body+=part;check(body.length<40000)}
 res.end(JSON.stringify(api(JSON.parse(body))))
 }catch(err){res.end(JSON.stringify({error:err.message}))}
})
if(require.main===module)server.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>console.log('Moon http://127.0.0.1:'+server.address().port))
module.exports={api,server}




