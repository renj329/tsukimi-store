'use strict'
const $=id=>document.getElementById(id)
// Money is stored in integer fen. Both coupons and shelf discounts are applied once.
const DAILY=8000, COUPON=200
const rmb=n=>'¥'+(n/100).toFixed(2)
const yuan=n=>(n/100).toFixed(2).replace(/0$/,'').replace(/\.0$/,'')+'元'
const days='一二三四五六日'
const shelves=['饭团便当','热食','饮料','面包零食','杂货']
const goods=[
 ['三文鱼饭团',650,2,true],['鸡蛋三明治',890,3,true],['炸鸡便当',1690,5],
 ['关东煮',990,3],['可乐饼',450,1],['鲜肉包',550,2],
 ['绿茶',400,0],['热咖啡',800,0],['牧场牛奶',490,1,true],
 ['焦糖布丁',690,1],['菠萝包',650,2,true],['牛奶巧克力',590,1],
 ['漫画月刊',1200,0],['薄荷绿折伞',1990,0],['招财猫挂件',1590,0],
 ['金枪鱼饭团',690,2,true],['火腿三明治',990,3,true],['鸡腿便当',1890,5],
 ['甜玉米',490,2],['双根烤肠',790,2],['烤红薯',590,2],
 ['山泉水',200,0],['柠檬茶',450,0],['草莓奶',550,1,true],
 ['蓝莓酸奶',590,1,true],['牛角包',790,2,true],['原味薯片',650,1],
 ['海风笔记本',1290,0],['抽纸',350,0],['多肉盆栽',1590,0],
 ['海苔饭团',550,2,true],['鸡蛋沙拉',1290,2],['咖喱牛肉饭',1990,5],
 ['脆皮鸡腿',990,2],['小笼包',890,3],['热豆浆',400,1],
 ['可乐',350,0],['橙汁',590,0],['蜜桃汽水',490,0],
 ['草莓蛋糕卷',990,2],['牛奶吐司',790,2,true],['曲奇饼干',690,1],
 ['彩色铅笔',1290,0],['纯棉毛巾',990,0],['橘猫玩偶',1990,0]
].map(([name,price,food,pack],id)=>({name,price,food,pack,id,zone:Math.floor(id%15/3)}))
const offers=[[3,5],[7,1],[9,11],[12,10],[2,6],[13,0],[14,3]]
const key='tsukimi.free.v2'
// Convert to Beijing civil time before taking the calendar date, regardless of device zone.
const dateKey=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10)
const dateLabel=iso=>Number(iso.slice(5,7))+'月'+Number(iso.slice(8))+'日'
const newGame=()=>({balance:0,log:[],bag:[],slots:{},coupon:null,used:false,discount:[],
 filled:[],bonusStock:[],shifts:0,earned:0,jobs:0,jobPay:0,paidOn:'',lastPay:0,part:null,till:null})
let s=newGame(),sound=true,canSave=true,working=false,selected=null
try{
 const prev=JSON.parse(localStorage.getItem(key))
 if(prev&&Array.isArray(prev.log)){
  Object.assign(s,prev)
  if(!prev.paidOn){
   // Keep earlier purchases and unfinished shelf work but release all previously sold slots.
   s.jobs=s.shifts
   s.slots={}
   s.rotation=(prev.day||1)-1-s.shifts
   if(s.filled.length>=4){s.filled=[];s.rotation++}
  }
 }else{
  const old=JSON.parse(localStorage.getItem('tsukimi.seven.v1'))
  if(old?.log){
   const rate=old.currency?1:5
   s.log=old.log.map((r,i)=>({bag:r.bag,cost:r.cost*rate,lines:r.lines.map(([id,n,v])=>[id,n,v*rate]),discount:r.bag.includes(r.coupon)?(r.discount??(rate===5?150:COUPON)):0}))
   s.balance=16000-s.log.reduce((a,r)=>a+r.cost,0)
   s.discount=s.log.at(-1)?.bag||[]
   s.bag=old.bag||[];s.coupon=old.coupon??null
  }
 }
 sound=localStorage.getItem(key+'.audio')!=='off'
}catch{canSave=false}
function save(){
 try{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem(key+'.audio',sound?'on':'off')}catch{canSave=false}
}
const day=()=>(new Date(s.paidOn+'T00:00:00Z').getUTCDay()+6)%7
const wallet=()=>s.balance
const count=id=>s.bag.filter(n=>n===id).length
const extra=id=>s.discount.includes(id)
const stock=id=>[3,3,2,2,3,3,5,4,4,3,3,4,3,4,3,
 3,3,2,3,3,3,5,5,4,3,3,3,3,3,3,
 3,3,2,3,2,4,4,4,4,3,3,3,3,3,3][id]+Number(extra(id))+Number(s.filled.includes(id)||s.bonusStock.includes(id))
const price=id=>Math.round(goods[id].price*(extra(id)?0.8:1))
const usesCoupon=()=>!s.used&&s.bag.includes(s.coupon)
const cost=()=>s.bag.reduce((n,id)=>n+price(id),0)-(usesCoupon()?COUPON:0)
function payday(){
 const now=dateKey()
 if(now<=s.paidOn)return false
 if(s.paidOn){
  // No retroactive grants for dates on which the player did not visit.
  const previous=new Date(Date.parse(now)-86400000).toISOString().slice(0,10)
  const repeat=s.log.filter(r=>r.date===previous).flatMap(r=>r.bag)
  s.discount=[...new Set([...repeat,...s.bag.filter(extra)])]
  s.slots={}
  if(!usesCoupon())s.coupon=null
  s.used=false
 }
 s.paidOn=now;s.lastPay=DAILY;s.balance+=DAILY;s.jobPay=0
 save()
 return true
}
const rotation=()=>s.shifts+(s.rotation||0)
const shiftZone=()=>[2,0,3,1,4][rotation()%5]
function tasks(){
 const base=shiftZone()*3
 const columns=[0,1,2].map(n=>(rotation()+1+n)%3)
 return [base+columns[0],base+15+columns[1],base+30+columns[2],base+15+columns[0]]
}
const pending=()=>tasks().filter(id=>!s.filled.includes(id))
const iconPaths={
 sun:'<circle fill="#ffb223" cx="12" cy="12" r="5"/><path stroke="#d56d27" d="M12 0v4m0 16v4M0 12h4m16 0h4M3 3l3 3m12 12 3 3m-18 0 3-3M18 6l3-3"/>',
 return:'<path d="M21 12H3m8-8-8 8 8 8" stroke="currentColor"/>',
 moon:'<path fill="#ffbf42" d="M10 2H6v2H4v2H2v9h2v3h3v2h9v-2h3v-3h2v-3h-3v2h-5v-2h-3v-2H8V5h2z"/><path fill="#ffe279" stroke="none" d="M5 7h2v6H5zm2 6h3v2H7z"/><path fill="#ffae35" stroke="none" d="M17 1h2v3h3v2h-3v3h-2V6h-3V4h3z"/>',
 wallet:'<path fill="#86b67d" d="M4 10V6l12-4 2 6z"/><path fill="#ca6d40" d="M2 7h18v13H2z"/><path fill="#ffa956" stroke="none" d="M3 8h16v3H3z"/><path fill="#ffc961" d="M14 11h8v5h-8z"/><path fill="#542b35" stroke="none" d="M16 13h2v2h-2z"/>',
 book:'<path fill="#bf5c44" d="M5 2h14v18H5z"/><path fill="#fff7cf" d="M5 17h13v4H5z"/><path d="M2 6h5M2 10h5M2 14h5"/><path fill="#ffdc81" stroke="none" d="M10 6h6v2h-6zm0 4h4v2h-4z"/>',
 speaker:'<path fill="#eda653" d="M2 9h4l5-5v16l-5-5H2z"/><path d="M14 8h2v8h-2M18 5h2v3h2v8h-2v3h-2"/>',
 mute:'<path fill="#c69976" d="M2 9h4l5-5v16l-5-5H2z"/><path d="m15 9 7 7m0-7-7 7"/>',
 help:'<path fill="#55334a" stroke="none" d="M7 3h10v2h3v7h-3v2h-3v2h-4v-4h3v-2h3V7H8v3H4V5h3zm3 15h4v4h-4z"/>',
 heart:'<path stroke-width="1.5" fill="#ed6351" d="M2 6h3V4h5v2h4V4h5v2h3v7h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2z"/><path fill="#ffc899" stroke="none" d="M5 7h4v2H5z"/>',
 bag:'<path d="M5 12 10 3m9 9-5-9" stroke-width="3"/><path fill="#df6546" d="M3 11h18l-2 10H5z"/><path d="M8 14v4m4-4v4m4-4v4"/><path fill="#fff1c0" d="M1 9h22v3H1z"/>',
 talk:'<path fill="#fff7d4" d="M1 3h22v15H12l-5 4v-4H1z"/><path d="M5 10h3m2 0h3m2 0h3"/>'
}
function ico(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#392537" stroke-width="2">'+iconPaths[name]+'</svg>'}
// Bounds of individual transparent packages in the illustrated product atlas.
const boxes=[
 [7,13,324,303],[339,18,272,294],[630,62,353,237],[991,10,319,309],[1320,20,283,298],
 [8,364,320,254],[398,322,166,321],[691,341,235,302],[1031,338,212,304],[1314,331,281,311],
 [12,647,311,313],[372,646,212,314],[648,643,302,317],[1055,646,147,315],[1331,645,255,305],
 [7,6,326,312],[335,9,288,312],[625,60,366,250],[1029,0,231,325],[1341,0,233,325],
 [22,348,307,291],[398,323,173,320],[718,322,176,321],[1016,330,245,313],[1308,340,294,307],
 [7,655,335,306],[347,647,285,316],[668,651,266,312],[968,675,317,270],[1320,657,280,306],
 [10,10,327,307],[332,28,320,282],[654,60,348,241],[1013,0,276,325],[1298,37,319,286],
 [41,327,253,313],[381,328,210,316],[709,318,188,329],[1009,329,212,318],[1260,340,357,303],
 [4,644,310,320],[327,647,307,319],[648,651,296,317],[949,668,327,292],[1280,644,332,318]
]
function sprite(id,c=''){
 const [x,y,w,h]=boxes[id]
 return `<span aria-hidden="true" class="sprite atlas${Math.floor(id/15)} ${c}" style="--ratio:${w/h};--sw:${161900/w}%;--sh:${97200/h}%;--x:${x/(1619-w)*100}%;--y:${y/(972-h)*100}%"></span>`
}
const btn=(action,txt,cls='action',off=false,label='')=>`<button class="${cls}" data-do="${action}" ${off?'disabled':''} ${label?'aria-label="'+label+'" title="'+label+'"':''}>${txt}</button>`
const panel=$('panel')
let mode='',zone=-1,lastFocus='',toastTimer
let ctx
function chime(type){
 if(!sound||!window.AudioContext)return
 try{
 ctx??=new AudioContext()
 if(ctx.state==='suspended')ctx.resume()
 const notes={add:[660,988],pay:[784,988,1175,1568],hello:[988,784,523,587,784],tap:[523],minus:[392]}[type]||[523]
 notes.forEach((hz,i)=>{
 const at=ctx.currentTime+i*(type==='hello'?.16:.085),o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=hz;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.055,at+.009)
 g.gain.exponentialRampToValueAtTime(.0001,at+.32);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+.34)
 })
 }catch{}
}
function toast(t){$('toast').textContent=t;$('toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',2100)}
function drawStore(){
 const targets=[
  [4,17,25,8,24,19,23],[2,44,29,30,27,29,29],[5,65,32,59,31,15,18],
  [1,85,25,77,25,16,24],[0,21,52,9,47,25,36],[3,79,54,64,49,30,38]
 ]
 $('spots').innerHTML=targets.map(([i,x,y,l,t,w,h])=>{
  const a=i===5?'kiosk':'shelf-'+i
  return `<div class="area" data-do="${a}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"></div><button class="hot ${i===5?'talk':''}" data-do="${a}" style="left:${x}%;top:${y}%">${i===5?ico('bag')+'自助收银':shelves[i]}</button>`
 }).join('')
}
function hud(){
 const d=day()
 $('bar').innerHTML=`<button data-do="journal" class="frame hud clock" aria-label="${dateLabel(s.paidOn)}，查看手帐">${ico('sun')}<span>${dateLabel(s.paidOn)}</span><em>周${days[d]}</em></button>
 <button data-do="journal" class="frame hud wallet" aria-label="余额 ${yuan(wallet())}，查看手帐">${ico('wallet')}<span class="num">${rmb(wallet())}</span></button>`+
 btn('journal',ico('book'),'frame hud square',false,'消费手帐')+btn('audio',ico(sound?'speaker':'mute'),'frame hud square',false,sound?'关闭音效':'打开音效')+btn('help',ico('help'),'frame hud square',false,'怎么玩')
 if(zone>=0){
  $('bar').firstElementChild.outerHTML=btn('leave',ico('return')+(working?'暂离':'回店内'),'frame hud clock')
 }
 if(working){$('foot').innerHTML=workPanel();return}
 const work=btn('jobs',sprite(7)+'<span>兼职赚钱<small>补货 · 分拣 · 找零</small></span>','frame job')
 $('foot').innerHTML=`${zone<0?work+btn('seat','<i class="cup-icon"></i><span>窗边座位<small>吃东西 · 做特调</small></span>','frame job seat'):tray()}
 <button class="frame" id="basket" data-do="bag"><span class="bagicon">${ico('bag')}<span class="count">${s.bag.length}</span></span><span>购物篮<small class="num">${rmb(cost())}</small></span></button>`
}
function show(title,body,foot='',icon='',fixed=false,top=''){
 const sc=panel.querySelector('.scroll')
 const old=sc?.scrollTop||0,focus=document.activeElement?.dataset.do
 const same=panel.open&&lastFocus===mode
 lastFocus=mode
 panel.innerHTML=`<div class="window"><div class="head"><h2 id="heading">${icon?ico(icon):''}${title}</h2>${fixed?'':btn('back','×','close',false,'关闭')}</div>${top}<div class="scroll">${body}</div>${foot}</div>`
 if(!panel.open)panel.showModal()
 if(same){
   panel.querySelector('.scroll').scrollTop=old
   if(focus)panel.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true})
 }
}
function row(id){
 const {name,pack,food}=goods[id]
 const n=count(id),coupon=!s.used&&s.coupon===id
 const line=shelves[goods[id].zone]
 return `<div class="row">${sprite(id)}<div class="info"><h3>${name}</h3>
 <div><span class="price">${rmb(price(id))}</span><small class="deal">${extra(id)?'八折 ':''}${coupon?'减 2 元':''}</small></div>
 <div class="muted">${line}</div></div><div class="steps"><span class="num">×${n}</span>${btn('minus-'+id,'放回','textlink good',false,'放回'+name)}</div></div>`
}
function purse(){
 return `<div class="purchase"><span>合计 <b class="rmb">${rmb(cost())}</b></span><small>结账后剩 ${rmb(wallet()-cost())}</small></div>`
}
const near=$('near'),aisle=$('aisle'),rack=$('rack')
const visits=[
 // Shelf prices sit on the three rails, measured as percentages of the scene.
 ['cold',0,[32.8,65,97.5],21,66],
 ['warm',0,[33.5,64,96.5],85,39],
 ['cold',1,[33.6,64,97.5],44,43],
 ['dry',0,[38.4,68,97.6],79,66],
 ['dry',1,[38.4,68,97.6],17,38],
 ['warm',1,[],65,41]
]
function taken(id){
 return s.slots[id]??=Array.from({length:count(id)},(_,i)=>i)
}
function tray(){
 if(zone===5)return ''
 if(!s.bag.length)return '<div id="tray" class="frame hint">点任意一排的商品，或拖进购物篮</div>'
 return '<div id="tray" class="frame"><span>点图放回</span><div class="contents">'+[...new Set([...s.bag].reverse())].map(i=>btn('minus-'+i,sprite(i)+(count(i)>1?'<sup>'+count(i)+'</sup>':''),'owned',false,'放回'+goods[i].name)).join('')+'</div></div>'
}
function priceNow(id){return price(id)-(id===s.coupon&&!s.used&&!count(id)?COUPON:0)}
function displayBay(id,index,rail,layer){
 const height=(zone===3||zone===4)?20:layer===0&&zone===2?19:21.8
 const {name,pack,food}=goods[id]
 const left=stock(id)-taken(id).length
 const offer=[extra(id)?'八折':'',id===s.coupon&&!s.used&&!count(id)?'已用券':''].filter(Boolean).join(' · ')
 const status=working?'':left?cost()+priceNow(id)>wallet()?'余额不足':offer:'已放入篮中'
 const gap=working&&pending().includes(id)
 const [,,w,h]=boxes[id],total=stock(id)+Number(gap)
 const size=Math.min(29/(1+.79*(total-1)),height*w/h/1.32)
 const packages=Array.from({length:total},(_,slot)=>{
   if(taken(id).includes(slot))return ''
   const pos=(slot-(total-1)/2)*.79
   if(gap&&slot===total-1)return `<button data-do="fill-${id}" class="package vacancy" aria-label="补入${name}" style="left:calc(50% + min(${size}cqw,${height*w/h}cqh)*${pos});width:min(${size}cqw,${height*w/h}cqh);aspect-ratio:${w/h}">＋</button>`
   return `<button class="package" ${working?'disabled':''} data-do="take-${id}-${slot}" style="--unit:min(${size}cqw,${height*w/h}cqh);left:calc(50% + var(--unit)*${pos});width:var(--unit);--shadow:${zone===1?'#53210085':'#2c1a1950'}" aria-label="拿取${name}，${yuan(priceNow(id))}">${sprite(id)}</button>`
 }).join('')
 return `<div class="bay" style="top:${rail-4.7}%;left:${[20,50,80][index]}%">
  ${packages}
  <div class="ticket ${left?'':'sold'}">
   <div class="label"><b>${name}</b><strong>${yuan(priceNow(id))}</strong></div>
   <div class="details">${status?'<b>'+status+'</b>':''}</div>
  </div></div>`
}
function renderRack(){
 if(zone<0||zone===5)return
 rack.innerHTML=visits[zone][2].map((rail,layer)=>
  [0,1,2].map(i=>displayBay([15,0,30][layer]+3*zone+i,i,rail,layer)).join('')
 ).join('')
}
function pageArrows(){
 if(zone<0||zone===5||aisle.scrollWidth<=aisle.clientWidth+3){$('pagers').innerHTML='';return}
 $('pagers').innerHTML=btn('shift-0','‹','frame',aisle.scrollLeft<4,'向左看')+btn('shift-1','›','frame',aisle.scrollLeft+aisle.clientWidth>aisle.scrollWidth-4,'向右看')
}
function focusBay(dir){
 const pos=(aisle.scrollLeft+aisle.clientWidth/2)/rack.offsetWidth
 const next=dir?(pos<.48 ? .5 : 1):(pos>.52 ? .5 : 0)
 aisle.scrollTo({left:next*rack.offsetWidth-aisle.clientWidth/2,behavior:reduced?'instant':'smooth'})
}
aisle.addEventListener('scroll',pageArrows)
window.addEventListener('resize',pageArrows)
function motion(el,frames,ms,delay=0){
 if(reduced)return
 return el.animate(frames,{duration:ms,easing:'cubic-bezier(.22,.76,.23,1)',delay,fill:'backwards'})
}
function camera(z,forward){
 if(reduced)return
 const [,,,x,y]=visits[z]
 const px=Math.max(0,Math.min(100,(x*$('store').clientWidth-pan.scrollLeft*100)/pan.clientWidth))
 pan.style.transformOrigin=px+'% '+y+'%'
 const frames=[{transform:'scale(1)'},{transform:'scale(1.85)'}]
 motion(pan,forward?frames:frames.reverse(),380)
}
function approach(id){
 const from=zone
 panel.close();mode='';zone=id
 $('toast').className=''
 $('game').classList.add('closeup')
 $('game').classList.toggle('counter',id===5)
 pan.inert=true
 near.hidden=false
 near.getAnimations().forEach(a=>a.cancel())
 const [art,half]=visits[id]
 rack.className=art+(half?' lower':'')

 rack.innerHTML=''
 rack.setAttribute('aria-label',shelves[id]||'收银台')
 $('speech').innerHTML=''
 renderRack();hud()
 const wanted=working?goods[selected]:goods.find(g=>g.zone===zone&&s.coupon===g.id&&!s.used)
 const center=wanted?[0,.5,1][wanted.id%3]:.5
 aisle.scrollLeft=rack.clientWidth*center-aisle.clientWidth/2
 pageArrows()
 if(from<0)camera(id,true)
 motion(near,[{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'scale(1)'}],270,from<0?110:0)
 $('bar').firstElementChild.focus({preventScroll:true,focusVisible:false})
}
function retreat(instant=false){
 working=false;$('game').classList.remove('working')
 if(zone<0)return
 const prev=zone
 zone=-1
 pan.inert=false
 $('game').classList.remove('closeup','counter')
 near.getAnimations().forEach(a=>a.cancel())
 const hide=()=>{near.hidden=true;rack.innerHTML='';$('speech').innerHTML=''}
 if(instant||reduced)hide()
 else{
  camera(prev,false)
  const anim=motion(near,[{opacity:1},{opacity:0}],190)
  anim.onfinish=()=>{if(zone<0)hide()}
 }
 hud()
 if(!instant)$('spots').querySelector(prev===5?'button.talk':'button[data-do="shelf-'+prev+'"]')?.focus({preventScroll:true,focusVisible:false})
}
function fly(el,from,to){
 if(reduced||!from||!to)return
 const dx=to.left+to.width/2-from.left-from.width/2,dy=to.top+to.height/2-from.top-from.height/2
 const ghost=document.createElement('div');ghost.innerHTML=el.innerHTML
 ghost.className='flying'
 Object.assign(ghost.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px'})
 document.body.append(ghost)
 const anim=motion(ghost,[{transform:'scale(1)'},{transform:'translate('+dx*.37+'px,'+(dy*.25-60)+'px) scale(.86)',offset:.46},{transform:'translate('+dx+'px,'+dy+'px) scale(.15)',opacity:.3}],435)
 anim.onfinish=()=>ghost.remove()
}
function pick(id,slot,origin){
 if(working||panel.open||zone!==goods[id].zone||taken(id).includes(slot)||count(id)>=stock(id))return
 if(cost()+priceNow(id)>wallet())return jobBoard('还差 '+yuan(cost()+priceNow(id)-wallet())+'。购物篮会保留，做份兼职就能接着买。')
 const pack=rack.querySelector('[data-do="take-'+id+'-'+slot+'"]')
 if(!pack)return
 const start=origin||pack.getBoundingClientRect()
 const focused=document.activeElement===pack
 taken(id).push(slot);s.bag.push(id);save();hud();renderRack()
 if(focused)(rack.querySelector('[data-do^="take-'+id+'-"]')||rack.querySelector('.package')||$('basket')).focus({preventScroll:true,focusVisible:false})
 chime('add')
 fly(pack,start,$('basket').getBoundingClientRect())
 motion($('basket'),[{scale:'1'},{scale:'1.08'},{scale:'1'}],210,230)
}
function putBack(id){
 if(!count(id))return
 const start=document.querySelector('#tray [data-do="minus-'+id+'"]')?.getBoundingClientRect()
 const slot=taken(id).pop()
 s.bag.splice(s.bag.lastIndexOf(id),1);save();hud();renderRack()
 if(mode==='bag')return bag()
 const pack=rack.querySelector('[data-do="take-'+id+'-'+slot+'"]')
 if(pack&&start){
  fly(pack,start,pack.getBoundingClientRect())
  motion(pack,[{opacity:0},{opacity:1}],100,300)
 }else toast('已放回'+goods[id].name)
}
let drag=null
rack.addEventListener('pointerdown',e=>{
 const pack=e.target.closest('.package')
 if(working||!pack||!e.isPrimary||e.button!==0)return
 pack.setPointerCapture(e.pointerId)
 drag={pack,pointer:e.pointerId,x:e.clientX,y:e.clientY}
})
rack.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return
 const {x,y,pack}=drag,dx=e.clientX-x,dy=e.clientY-y
 if(!drag.moving&&Math.hypot(dx,dy)<8)return
 drag.moving=true;pack.classList.add('held');rack.classList.add('dragging')
 pack.style.translate='calc(-50% + '+dx+'px) '+dy+'px'
 $('basket').classList.toggle('ready',overBasket(e))
})
function overBasket(e){
 const b=$('basket').getBoundingClientRect()
 return e.clientX>=b.left-25&&e.clientX<=b.right+25&&e.clientY>=b.top-30&&e.clientY<=b.bottom+30
}
function release(e){
 if(!drag||e.pointerId!==drag.pointer)return
 const {pack,moving}=drag
 drag=null
 if(!moving)return
 const origin=pack.getBoundingClientRect()
 pack.style.translate='';pack.classList.remove('held');rack.classList.remove('dragging');$('basket').classList.remove('ready')
 // Pointer capture still dispatches a click when a drag ends outside the basket.
 pack.onclick=ev=>ev.stopPropagation()
 setTimeout(()=>pack.onclick=null,100)
 if(e.type==='pointerup'&&overBasket(e)){
  const [,id,slot]=pack.dataset.do.split('-')
  pick(+id,+slot,origin)
 }
}
rack.addEventListener('pointerup',release)
rack.addEventListener('pointercancel',release)
document.addEventListener('keydown',e=>{
 if(zone<0||panel.open)return
 if(e.key==='Escape')retreat()
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')focusBay(Number(e.key==='ArrowRight'))
})

function workPanel(){
 const rest=pending()
 return '<div class="workbar frame"><div><strong>晚班补货　'+s.filled.length+'/4</strong><small>点货架空位放入'+goods[selected].name+'</small></div><div class="crate">'+rest.map(i=>btn('select-'+i,sprite(i),'owned '+(selected===i?'picked':''),false,goods[i].name)).join('')+'</div><b>＋12 元</b></div>'
}
function startWork(){
 if(working)return
 working=true
 selected=pending()[0]
 approach(shiftZone())
 $('game').classList.add('working')
}
function fill(id){
 if(!working||!pending().includes(id))return
 if(id!==selected){
  toast('这里放'+goods[id].name+'，手里是'+goods[selected].name)
  return
 }
 const source=$('foot').querySelector('.picked')
 const origin=source?.getBoundingClientRect()
 s.filled.push(id)
 selected=pending()[0]
 if(selected==null){
  working=false
  $('game').classList.remove('working')
  s.bonusStock=[...new Set([...s.filled,...s.bonusStock.filter(i=>count(i)>0)])]
  s.filled=[];s.shifts++
  reward('work')
 }else{chime('add');$('toast').className=''}
 save();renderRack();hud()
 const pack=rack.querySelector('[data-do="take-'+id+'-'+(stock(id)-1)+'"]')
 if(pack&&origin)fly(pack,origin,pack.getBoundingClientRect())
}
function bag(){
 mode='bag'
 const body=s.bag.length?[...new Set(s.bag)].map(id=>row(id)).join(''):'<div class="empty">'+ico('bag')+'购物篮还是空的。<p class="muted">点货架上的商品就能拿取。</p></div>'
 const detail=(usesCoupon()?'<small class="good">会员券已减 2 元</small>':'')+purse()
 show('购物篮',body,detail+'<div class="actions">'+btn('back','继续逛')+btn('pay','去结账','action gold',!s.bag.length)+'</div>','bag')
}
function confirmPay(){
 mode='confirm'
 show('确认付款',`<div class="stack"><p>共 ${s.bag.length} 件商品，付款后还可以继续购物。</p>${purse()}</div>`,'<div class="actions">'+btn('bag','再看看')+btn('finish','付款 '+rmb(cost()),'action primary')+'</div>','wallet')
}
function finish(){
 if(mode!=='confirm'||!s.bag.length||cost()>wallet())return
 const rec={date:s.paidOn,bag:s.bag,cost:cost(),discount:usesCoupon()?COUPON:0,lines:[...new Set(s.bag)].map(id=>[id,count(id),price(id)])}
 s.balance-=rec.cost
 s.slots={}
 if(rec.discount)s.used=true
 s.log.push(rec);s.bag=[]
 save();chime('pay');hud();renderRack()
 if(zone===5)kiosk()
 mode='receipt'
 show('付款成功',receiptHTML(rec),'<div class="actions">'+btn('back','继续购物')+btn('seat','去窗边','action primary')+'</div>','book')
}
function receiptHTML(r){
 return `<section class="receipt"><div class="center">月见便利店　·　${r.date||'往期小票'}</div><hr>
 ${r.lines.map(([id,n,v])=>'<div class="line"><span>'+goods[id].name+' × '+n+'</span>'+rmb(n*v)+'</div>').join('')}
 ${r.discount?'<div class="line"><span>会员优惠券</span>−'+rmb(r.discount)+'</div>':''}
 <hr><div class="line">实付 <b>${rmb(r.cost)}</b></div></section>`
}
const jobTypes={
 work:{name:'货架补货',fee:1200,img:7},
 sort:{name:'到货分拣',fee:1000,img:29},
 cash:{name:'收银找零',fee:1500,img:2}
}
function jobBoard(note=''){
 mode='jobs'
 const desc={
  work:shelves[shiftZone()]+'区 · 补齐 4 个空位',
  sort:'把 6 件到货送到对应货架',
  cash:'帮两位顾客找对零钱'
 }
 const status={work:s.filled.length,sort:s.part?.index,cash:s.till?.index}
 const choices=Object.entries(jobTypes).map(([type,job])=>{
  const label=(status[type]?'继续':'')+job.name
  return btn(type,sprite(job.img)+'<span>'+label+'<small>'+desc[type]+'</small></span><b>＋'+yuan(job.fee)+'</b>','jobchoice')
 }).join('')
 show('兼职赚钱','<div class="stack"><p class="muted">'+(note||'随时接班，完工就到账。每种工作都能重复做。')+'</p>'+choices+'</div>',
  '<div class="line"><small>今日兼职收入 '+rmb(s.jobPay)+'</small><b>余额 '+rmb(wallet())+'</b></div>','wallet')
}
function reward(type){
 const job=jobTypes[type]
 s.balance+=job.fee;s.earned+=job.fee;s.jobPay+=job.fee;s.jobs++
 save();chime('pay');hud();renderRack()
 if(zone===5)kiosk()
 if(type==='work'){toast('补货完成，12 元已到账！');return}
 mode='paid'
 show('工资到账','<div class="payslip">'+sprite(job.img)+'<h3>'+job.name+'完成</h3><strong>＋'+rmb(job.fee)+'</strong><p>钱包余额 '+rmb(wallet())+'</p></div>',
 '<div class="actions">'+btn('jobs','再接一班')+btn('back','继续购物','action primary')+'</div>','wallet')
}
function shuffle(list){
 const out=list.slice()
 for(let i=out.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[out[i],out[j]]=[out[j],out[i]]
 }
 return out
}
function sortJob(message=''){
 mode='sorting'
 if(!s.part){
  const ids=[2,3,4].flatMap(z=>shuffle(goods.filter(g=>g.zone===z)).slice(0,2).map(g=>g.id))
  s.part={items:shuffle(ids),index:0};save()
 }
 const {items,index}=s.part
 const item=goods[items[index]]
 const bins=[2,3,4].map((z,i)=>btn('bin-'+z,sprite([6,26,28][i])+shelves[z],'bin')).join('')
 show('到货分拣',`<div class="stack"><div class="line"><small>已分拣 ${index} / 6</small><b class="good">报酬 10 元</b></div>
 <div class="incoming">${sprite(item.id)}<strong>${item.name}</strong></div>
 <div class="center ${message?'red':''}" role="status">${message||'这件商品该放到哪个货架？'}</div>
 <div class="bins">${bins}</div></div>`,btn('jobs','暂离并保存','textlink'),'bag')
}
function sortOne(z){
 if(mode!=='sorting'||!s.part)return
 const t=s.part
 if(goods[t.items[t.index]].zone!==z)return sortJob('放错货架了，换一个试试。')
 if(++t.index===t.items.length){s.part=null;return reward('sort')}
 save();sortJob()
}
const coins=[2000,1000,500,100,50,10]
function cashier(message=''){
 mode='cashier'
 if(!s.till){
  s.till={items:shuffle(goods.filter(g=>g.price<2000)).slice(0,2).map(g=>g.id),index:0,change:[]}
  save()
 }
 const {items,index,change}=s.till
 const item=goods[items[index]],paid=index===0?2000:5000
 const sum=change.reduce((n,m)=>n+m,0)
 const buttons=coins.map(n=>btn('coin-'+n,n<100?n/10+' 角':n/100+' 元','cashnote')).join('')
 show('收银找零',`<div class="stack"><div class="line"><small>第 ${index+1} 位顾客 / 2</small><b class="good">报酬 15 元</b></div>
 <div class="summary"><div class="line">${sprite(item.id)}<div class="info">${item.name}<div class="muted">应收 ${rmb(item.price)}</div></div><b>实收 ${yuan(paid)}</b></div></div>
 <div class="line"><span>已选零钱 <b class="good">${rmb(sum)}</b></span>${btn('undo','撤回','textlink',!change.length)}${btn('clear','清空','textlink',!change.length)}</div>
 <div class="notes">${buttons}</div>
 <div class="center ${message?'red':'muted'}" role="status">${message||'点面额选零钱，同一面额可多次点选。'}</div></div>`,
 '<div class="actions">'+btn('jobs','暂离并保存')+btn('give','确认找零','action primary',!sum)+'</div>','wallet')
}
function changeTill(cmd,n){
 if(mode!=='cashier'||!s.till)return
 const t=s.till
 const due=(t.index===0?2000:5000)-goods[t.items[t.index]].price
 const sum=t.change.reduce((total,v)=>total+v,0)
 if(cmd==='give'){
  if(sum!==due)return cashier(sum>due?'找多了，撤回一些零钱吧。':'还差一点，再数一数。')
  if(++t.index===2){s.till=null;return reward('cash')}
  t.change=[]
 }else if(cmd==='clear')t.change=[]
 else if(cmd==='undo')t.change.pop()
 else if(coins.includes(n)&&sum<5000)t.change.push(n)
 save();cashier()
}
function kiosk(){
 if(zone!==5)approach(5)
 const choices=offers[day()].map(i=>btn('choose-'+i,goods[i].name+'券','coupon')).join('')
 const coupon=s.coupon===null
 const reply=s.used?'今日优惠券已使用':coupon?'今晚任选一张，立减 2 元':goods[s.coupon].name+'券已领取，结账自动减 2 元'
 $('speech').innerHTML=`<div class="terminal"><h3>月见便利店 · 自助收银</h3><div>${reply}</div>
 <div class="actions">${s.used?'':coupon?choices:btn('shelf-'+goods[s.coupon].zone,'去看'+goods[s.coupon].name,'coupon')}</div>
 ${btn('bag','查看购物篮 · '+rmb(cost()),'review')}</div>`
}
function journal(){
 mode='journal'
 const today=s.log.filter(r=>r.date===s.paidOn)
 const seen=new Set(s.log.flatMap(r=>r.bag))
 show('消费手帐',`<div class="stack"><div class="summary">
 <div class="line"><b>${dateLabel(s.paidOn)} · 周${days[day()]}</b><b>余额 ${rmb(wallet())}</b></div>
 <div class="line">今日工资 <span class="good">＋80 元</span></div>
 <div class="line">今日兼职 <span class="good">＋${yuan(s.jobPay)}</span></div>
 <div class="line">今日消费 <span>${rmb(today.reduce((n,r)=>n+r.cost,0))} · ${today.length} 笔</span></div></div>
 <p>买过 ${seen.size} / 45 种商品，完成 ${s.jobs} 次兼职，累计赚到 ${yuan(s.earned)} 兼职费。</p>
 ${s.log.slice().reverse().map(receiptHTML).join('')}
 <div class="muted">${canSave?'进度自动保存在当前浏览器。':'存储不可用，刷新后进度会丢失。'}</div></div>`,
 '<div class="line">'+btn('restart','重新开始','textlink red')+btn('back','合上手帐','textlink good')+'</div>','book')
}
function help(){
 mode='help'
 show('月见便利店',`<div class="stack">
 <p>每天首次进店领 80 元工资，按北京时间计算。余额可以攒，结账后货架自动补齐，随时接着逛。</p>
 <p>走近货架，直接点商品，或把它拖进购物篮。点篮旁的小图就能放回。在手机上可以左右滑动逛店。</p>
 <p>付款后去窗边，点食品摆上桌，再点它吃一口。也可以挑两三样原料调饮料，收集 12 款隐藏特调。</p>
 <div class="summary"><b>兼职赚钱 · 不限次数</b>
 <p>在门口接班，按价签补齐 4 件货赚 12 元，分拣 6 件商品赚 10 元，给两位顾客找零赚 15 元。暂离会保留进度。</p></div>
 <p>每天能在自助收银机领一张 2 元券。昨天买过的商品，今天享八折。</p>
 </div>`,btn('back','去逛逛','action primary'),'moon')
}
function back(){
 if(mode==='restart')return journal()
 if(mode==='confirm')return bag()
 if(zone===5)kiosk()
 mode='';panel.close()
}
function act(a){
 if(dateKey()>s.paidOn){checkSalary();if(a==='finish')return}
 const [cmd,n]=a.split('-'),id=Number(n)
 if(!['audio','finish','take'].includes(cmd))chime(({add:'add',minus:'minus',kiosk:'hello',next:'next'})[cmd]||'tap')
 switch(cmd){
 case 'shelf':approach(id);break
 case 'leave':retreat();break
 case 'shift':focusBay(id);break
 case 'take':pick(id,Number(a.split('-')[2]));break
 case 'bag':bag();break
 case 'work':startWork();break
 case 'fill':fill(id);break
 case 'select':if(working&&pending().includes(id)){selected=id;hud()}break
 case 'seat':openCafe();break
 case 'home':back();retreat();break
 case 'jobs':jobBoard();break
 case 'sort':sortJob();break
 case 'bin':sortOne(id);break
 case 'cash':cashier();break
 case 'coin':case 'clear':case 'undo':case 'give':changeTill(cmd,id);break
 case 'help':help();break
 case 'journal':journal();break
 case 'back':back();break
 case 'kiosk':kiosk();break
 case 'choose':if(s.coupon===null){s.coupon=id;save();hud();kiosk()}break
 case 'audio':sound=!sound;save();hud();toast(sound?'已打开音效':'已关闭音效');chime('hello');break
 case 'minus':putBack(id);break
 case 'pay':confirmPay();break
 case 'finish':finish();break
 case 'restart':
  mode='restart'
  show('重新开始？','<p>将清空所有小票、购物篮、窗边物品、特调图鉴和兼职记录，钱包重置为 80 元。</p>','<div class="actions">'+btn('back','取消')+btn('reset','重新开始','action gold')+'</div>');break
 case 'reset':retreat(true);s=newGame();payday();hud();mode='';panel.close();centerShop();break
 case 'left':case 'right':$('pan').scrollBy({left:(cmd==='left'?-1:1)*$('pan').clientWidth*.8,behavior:reduced?'instant':'smooth'});break
 }
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-do]')
 if(target&&!target.disabled)act(target.dataset.do)
 else if(e.target===panel)back()
})
panel.addEventListener('cancel',e=>{e.preventDefault();back()})
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const pan=$('pan')
function arrows(){
 const [l,r]=$('arrows').children
 l.disabled=pan.scrollLeft<3
 r.disabled=pan.scrollLeft+pan.clientWidth>=pan.scrollWidth-3
}
function centerShop(){pan.scrollLeft=(pan.scrollWidth-pan.clientWidth)*.5;arrows()}
pan.addEventListener('scroll',arrows)
window.addEventListener('resize',centerShop)
// Reload on changes from another tab so a stale wallet cannot replace a newer one.
window.addEventListener('storage',e=>{
 if(e.key===key&&e.newValue&&e.newValue!==JSON.stringify(s))location.reload()
})
function checkSalary(){
 if(document.hidden||!payday())return
 hud();renderRack()
 if(zone===5)kiosk()
 if(mode==='journal')journal()
 else if(mode==='bag')bag()
 else if(mode==='confirm')confirmPay()
 toast('工资到账 ＋80 元')
}
const firstPay=payday()
drawStore();hud();centerShop()
if(firstPay)toast('今日工资到账 ＋80 元')
document.addEventListener('visibilitychange',checkSalary)
window.addEventListener('pageshow',checkSalary)
window.addEventListener('focus',checkSalary)
setInterval(checkSalary,15000)
