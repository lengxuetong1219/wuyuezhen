const boards={classic:require('./classic')}
const check=(ok,msg='操作已过期，请刷新')=>{if(!ok)throw Error(msg)}
function board(r){check(Object.hasOwnProperty.call(boards,r.board),'房间已过期');return boards[r.board]}
function fresh(id,key='classic'){
 const r={board:key,ids:[id],roles:[],dead:[],notes:[],phase:'候场',day:0,log:[],rev:0,answers:{},badge:-1,fool:-1,model:-1,save:true,poison:true,candidates:[],knife:-1,toxic:-1,shot:-1}
 board(r);return r
}
module.exports={fresh,board,check}
Object.assign(module.exports,require('./engine'))
