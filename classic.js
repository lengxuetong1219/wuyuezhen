const gods=['预言家','女巫','猎人','白痴']
const roles=[...gods,'混血儿',...Array(4).fill('狼人'),...Array(3).fill('村民')]
module.exports={
 name:'预女猎白混',roles,
 night:[{role:'混血儿',first:true,prompt:'选择榜样，不会获知其身份'},
 {role:'预言家',prompt:'查验一名玩家'},
 {role:'狼人',prompt:'选择刀口，可自刀或选狼队友，平票随机'}],
 onPick(r,i,t){
 const seat=i=>(i+1)+'号'
 if(['夜晚','混血儿行动'].includes(r.phase)){
 if(r.roles[i]==='混血儿'){const prev=r.model;r.model=t;r.notes[i]='榜样 · '+seat(t)+'（偶像）';if(r.log&&prev!==t)r.log.push('混血儿选择 '+seat(t)+' 为榜样 · 偶像')}
 if(r.roles[i]==='预言家')r.notes[i]+=seat(t)+(r.roles[t]==='狼人'?'狼人':'好人')+'　'
 }
 },
 win(r,live){
 const has=f=>live.some(i=>f(r.roles[i]))
 if(!has(x=>x==='狼人'))return '好人'
 if(!has(x=>gods.includes(x))||!has(x=>['村民','混血儿'].includes(x)))return '狼人'
 return ''
 },
 camp(r,i){return r.roles[r.roles[i]==='混血儿'?r.model:i]==='狼人'?'狼人':'好人'}
}

