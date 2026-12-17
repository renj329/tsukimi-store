'use strict'
const openCafe=(()=>{
 const room=$('cafe')
 // Prepared drinks use IDs above the original catalogue.
 const first=goods.length
 const recipes=[
  ['云朵拿铁',[7,8],'热咖啡里倒进牧场牛奶，云就落进了杯子。'],
  ['双莓小雪山',[23,24],'粉色的奶，紫色的酸奶，两种莓果。'],
  ['桃风拂绿',[38,6],'桃子带着气泡，落进一片绿茶园。'],
  ['柠檬黑浪',[36,22],'黑色汽水碰上了酸酸的柠檬茶。'],
  ['橙光煎茶',[37,6],'一半是橙子榨的，一半是绿叶泡的。'],
  ['暖手可可',[8,11],'把一块巧克力化进纯白的鲜奶。'],
  ['莓果熔岩',[23,11],'粉红色的奶，淋上融化的巧克力。'],
  ['焦糖落日',[7,9],'一颗会晃的焦糖甜点，漂在热咖啡里。'],
  ['桃气蓝莓',[24,38],'紫色酸奶里，冒出了蜜桃味的小气泡。'],
  ['曲奇沙滩',[8,41],'酥脆的饼干碎，撒在白色的奶浪上。'],
  ['晚霞三重奏',[37,22,38],'橙子榨汁、柠檬泡茶，最后让桃子冒泡。'],
  ['月见摩卡',[7,8,11],'给一杯云朵拿铁，再加一块巧克力。']
 ]
 const flavors={6:'#98b752',7:'#69341b',8:'#fff7d9',9:'#f6ac45',11:'#834731',22:'#da8920',23:'#ff9fbd',24:'#bc94d5',36:'#53281e',37:'#ff9f10',38:'#ff9180',41:'#b4733b'}
 const unwrapped={0:0,1:1,16:2,4:3,9:4,10:5,11:6,19:7,25:8,26:9,40:10,41:11}
 const special=first+recipes.length
 const title=id=>goods[id]?.name||recipes[id-first]?.[0]||'随心特调'
 const group=id=>goods[id]?.zone===4?'摆件':(id>=first||goods[id].zone===2||id===35||id===24)?'饮品':'美食'
 const tile=(i,cls)=>`<i aria-hidden="true" class="cutout ${cls}" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%"></i>`
 const art=(id,open=false)=>id===special?'<i class="houseDrink"></i>':id>=first?tile(id-first,'drink'):open&&id in unwrapped?tile(unwrapped[id],'food'):sprite(id)
 const button=(code,html,cls='',disabled=false)=>`<button data-cafe="${code}" class="${cls}" ${disabled?'disabled':''}>${html}</button>`
 const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n)
 const all=['全部','美食','饮品','摆件']
 let c,purchases,view,filter,picked,round,result,recipe,frame,tip
 const qty=id=>id>=first?(c.drinks[id]||0):(purchases[id]||0)-(c.used[id]||0)
 const available=id=>qty(id)-Number(!!c.bites[id])
 function use(id){
  if(id>=first)c.drinks[id]--
  else c.used[id]=(c.used[id]||0)+1
 }
 function start(){
  if(panel.open)panel.close()
  mode='';retreat(true)
  // Receipts stay immutable, including those from earlier versions.
  purchases={7:1,8:1}
  for(const receipt of s.log)for(const id of receipt.bag)purchases[id]=(purchases[id]||0)+1
  const welcome=!s.cafe
  c=s.cafe??={used:{},bites:{},table:{},drinks:{},best:{},pages:{}}
  save()
  for(const el of [$('pan'),$('bar'),$('foot'),$('arrows')])el.inert=true
  room.hidden=false
  $('toast').className=''
  view='eat';filter='全部';picked=[];round=result=recipe=null
  tip=welcome?'送你咖啡和牛奶，点下方物品上桌吧。':''
  draw()
  room.querySelector('button').focus({preventScroll:true})
 }
 function leave(zone){
  cancelAnimationFrame(frame)
  room.hidden=true;room.innerHTML=''
  for(const el of [$('pan'),$('bar'),$('foot'),$('arrows')])el.inert=false
  hud()
  if(zone!=null)approach(zone)
  else document.querySelector('[data-do="seat"]').focus({preventScroll:true})
 }
 function draw(keep=false){
  const offset=keep?$('pantry')?.scrollLeft:0
  const count=Object.keys(c.best).length
  room.innerHTML=`<nav>${button('leave',ico('return')+'店内','frame returnShop')}
    <div class="frame cafeTabs">${[['eat','用餐'],['mix','做特调'],['book','图鉴 '+count+'/'+recipes.length]].map(([v,name])=>button(v,name,v===view?'current':'')).join('')}</div></nav>
    ${view==='book'?album():result?finished():round?pouring():table()+inventory()}`
  const row=$('pantry')
  if(row){
   row.scrollLeft=offset||0
   const edges=()=>{
    row.previousElementSibling.disabled=row.scrollLeft<1
    row.nextElementSibling.disabled=row.scrollLeft+row.clientWidth>=row.scrollWidth-1
   }
   row.onscroll=edges
   edges()
  }
 }
 function place(id){
  const drink=group(id)==='饮品',decor=group(id)==='摆件'
  const n=c.bites[id]||0
  return button('taste:'+id,`<span class="serving ${drink?'sip':'bite'} step${n}">${art(id,true)}</span><b>${decor?title(id):(drink?'喝':'吃')+'一口 · '+(3-n)+'/3'}</b>`,'placed '+(decor?'decor':drink?'beverage':'dish'))
 }
 function table(){
  const mix=view==='mix', set=Object.values(c.table)
  const msg=tip||(mix?(picked.length?'选中的原料可以点一下放回':'选 2～3 种原料，试试咖啡加牛奶。'):set.length?'点桌上的食物吃喝，点下方物品换一份。':'从下方选点吃的，放到窗边。')
  const items=mix?picked.map(id=>button('pick:'+id,art(id)+'<b>'+title(id)+' ×</b>','placed ingredient')).join(''):set.map(place).join('')
  return `<div class="cafeNote" role="status">${msg}</div><div class="tabletop">${items||'<div class="emptyPlate"></div>'}</div>`
 }
 function inventory(){
  const mix=view==='mix'
  const ids=[...new Set([...Object.keys(c.drinks).map(Number),...s.log.slice().reverse().flatMap(r=>r.bag),7,8])]
   .filter(id=>mix?id in flavors&&available(id)>0:qty(id)>0&&(filter==='全部'||group(id)===filter))
  const tabs=all.map(f=>button('filter:'+f,f,filter===f?'current':'')).join('')
  const action=button('start','开始调制 '+picked.length+'/3','primary',picked.length<2)
  const list=ids.map(id=>{
   const chosen=mix?picked.includes(id):c.table[group(id)]===id
   return button('pick:'+id,'<div class="miniature">'+art(id)+'</div><span>'+title(id)+'</span><sup>'+(chosen?'✓ ':'')+'×'+(mix?available(id):qty(id))+'</sup>'+(!mix&&c.bites[id]?'<em>已开</em>':''),'provision '+(chosen?'chosen':''))
  }).join('')
  return `<section class="frame picnic"><div class="pantryTop">${mix?'<strong>调饮原料</strong>'+action:tabs}${button('shop','去购物 ›','shopNow')}</div>
   <div class="pantryRow">${button('prev','‹','scrollFood')}<div id="pantry">${list||'<p>'+(mix?'没有未开封的原料，去饮料区看看吧。':'这里空空的，结账后再来吧。')+'</p>'}</div>${button('next','›','scrollFood')}</div></section>`
 }
 const stories={
  12:['第 1 页 · 橘猫搭上了开往海边的电车。','第 2 页 · 它把最后一张车票叼给了我。','完 · 下一站，月见便利店。'],
  13:['伞尖还挂着一滴雨，窗外已经放晴了。'],14:['招招手，祝你下班一路绿灯！'],
  27:['随手记 · 今天也有好好吃饭。','随手记 · 记得留一杯特调给周五的自己。'],
  28:['抽一张纸，擦掉桌上的碎屑。'],29:['新叶子长出来了，正朝着太阳。'],
  42:['在纸上画了一辆绿色的小电车。'],43:['把手擦干，毛巾上还有阳光的味道。'],44:['揉揉小猫的脑袋。呼噜，呼噜。']
 }
 const notes={
  0:'米粒还温着，三文鱼带一点咸香。',1:'鸡蛋馅软乎乎的，面包边也很松。',2:'最后一块炸鸡，裹着米饭一起吃。',3:'萝卜吸饱了热汤，呼，烫嘴！',
  4:'咔嚓，金黄的外壳里是绵绵的土豆泥。',5:'掰开包子，热气扑到了鼻尖。',6:'茶有一点涩，过一会儿又回甘。',7:'一口微苦，一阵烘焙香。',
  8:'奶味很浓，嘴边多了一圈白胡子。',9:'布丁晃了晃，最后一勺全是焦糖。',10:'酥皮掉了一桌，连碎屑都想吃掉。',11:'没嚼两下，巧克力就化开了。',
  15:'金枪鱼拌得细细的，每一口都有馅。',16:'火腿咸香，生菜脆得咔嚓响。',17:'鸡腿上的酱汁渗进了底下的米饭。',18:'玉米粒一咬就爆出甜汁。',
  19:'烤肠的边缘烤得焦焦的。',20:'撕开红薯皮，里面甜得像蜜。',21:'凉丝丝的，走了一路正好解渴。',22:'柠檬的酸味过去了，舌尖还留着茶香。',
  23:'草莓香甜，像放学路上的那一盒。',24:'杯底还藏着两颗蓝莓。',25:'层层酥皮，满口黄油香。',26:'最后一片，偏偏是最喜欢的卷边。',
  30:'海苔脆脆的，米饭里藏着一粒盐。',31:'蛋黄拌进沙拉酱里，口感更绵了。',32:'咖喱裹满每粒米，牛肉炖得刚刚好。',33:'鸡皮酥得掉渣，里面还冒着热气。',
  34:'先喝一口汤汁，再把小笼包一口吃掉。',35:'热豆浆喝完了，掌心还是暖的。',36:'气泡在舌尖炸开，忍不住打了个嗝。',37:'喝到最后一口，还有细细的果肉。',
  38:'一开罐，就是水蜜桃的香气。',39:'草莓酸酸甜甜，奶油轻得像云。',40:'吐司软得一抿就扁，奶香却很足。',41:'咬到了一大块巧克力豆！'
 }
 function taste(id){
  if(c.table[group(id)]!==id||!qty(id))return
  if(stories[id]){
   const page=c.pages[id]||0
   tip=stories[id][page]
   c.pages[id]=(page+1)%stories[id].length
  }else{
   const left=2-(c.bites[id]||0)
   if(left){
    c.bites[id]=3-left
    tip=title(id)+'还剩'+left+'口，慢慢享用。'
   }else{
    use(id);delete c.bites[id];delete c.table[group(id)]
    tip=notes[id]||title(id)+'喝完了，坐着吹会儿风吧。'
    chime('add')
   }
  }
  save();draw(true)
 }
 function choose(id){
  if(view==='mix'){
   if(picked.includes(id))picked=picked.filter(i=>i!==id)
   else if(picked.length===3)return toast('最多选三种，点一下原料就能放回')
   else if(available(id)>0)picked.push(id)
  }else{
   if(!qty(id))return
   const type=group(id)
   if(c.table[type]===id)delete c.table[type]
   else{
    c.table[type]=id
    tip=title(id)+(type==='摆件'?'放好了，点一下看看。':'上桌了，点它'+(type==='饮品'?'喝':'吃')+'一口。')
   }
   save()
  }
  draw(true)
 }
 // A pour is reversible until the last ingredient is finished.
 function pouring(){
  const {step,target,feedback}=round
  const id=picked[step], height=88/picked.length
  return `<div class="cafeNote">${step+1} / ${picked.length}　${title(id)} · 目标 ${target}%</div>
   <div class="mixStage">${art(id)}<i class="stream" style="background:${flavors[id]}"></i>
   <div class="measure">${picked.slice(0,step+1).map((i,k)=>`<div style="background:${flavors[i]};height:${k<step?height:0}%"></div>`).join('')}</div></div>
   <section class="frame controls"><p id="pourText" role="status">${feedback||'点一下开始，指针到绿色区域时再点停。'}</p>
   <div class="meter"><div style="left:${target}%"></div><i id="needle"></i></div>
   <div class="actions">${button('cancel','重选原料','action')}${button('pour','开始倒入','action primary')}</div></section>`
 }
 function nextStep(step,feedback=''){
  round.step=step
  round.feedback=feedback
  round.target=38+Math.floor(Math.random()*45)
  round.start=null
  draw()
  room.querySelector('[data-cafe="pour"]').focus({preventScroll:true})
 }
 function tick(now){
  const progress=Math.min(100,Math.max(0,(now-round.start)/(reduced?42:24)))
  round.progress=progress
  $('needle').style.left=progress+'%'
  room.querySelector('.measure div:last-child').style.height=progress*.88/picked.length+'%'
  $('pourText').textContent='倒入 '+Math.round(progress)+'%　·　接近 '+round.target+'% 时点停'
  if(progress<100)frame=requestAnimationFrame(tick)
  else stopPour()
 }
 function stopPour(){
  cancelAnimationFrame(frame)
  const diff=Math.abs(round.progress-round.target)
  const score=diff<=8?3:diff<=19?2:1
  round.points+=score
  chime(score===3?'add':'tap')
  if(round.step+1<picked.length){
   nextStep(round.step+1,['','差了一点','倒得不错','刚刚好！'][score]+' '+stars(score)+'　继续倒下一份。')
   return
  }
  const match=recipes.findIndex(([,ids])=>ids.length===picked.length&&ids.every(i=>picked.includes(i)))
  const id=match<0?special:first+match
  const grade=Math.floor(round.points/picked.length)
  const fresh=match>=0&&!c.best[id]
  picked.forEach(use)
  for(const i of picked)if(!qty(i)&&c.table[group(i)]===i)delete c.table[group(i)]
  c.drinks[id]=(c.drinks[id]||0)+1
  if(match>=0)c.best[id]=Math.max(c.best[id]||0,grade)
  result={id,grade,fresh};picked=[];round=null
  save();chime(fresh?'pay':'add');draw()
 }
 function finished(){
  const {id,grade,fresh}=result
  const text=fresh?'新配方已收入图鉴':id===special?'自由搭配成功，试试图鉴里的线索吧':'调制完成，已放进饮品栏'
  return `<div class="cafeNote">${text}</div><div class="finalCup">${art(id)}</div>
    <section class="frame controls"><h2>${title(id)} <span>${stars(grade)}</span></h2>
    <div class="actions">${button('mix','再调一杯','action')}${button('serve','上桌享用','action primary')}</div></section>`
 }
 function album(){
  if(recipe!==null){
   const [name,ids,hint]=recipes[recipe],best=c.best[first+recipe]
   const missing=ids.filter(i=>!available(i))
   const desc=best?ids.map(title).join(' ＋ '):hint
   return `<section class="frame album detail">
    ${tile(recipe,'drink '+(best?'':'secret'))}
    <h2>${best?name+'　'+stars(best):'隐藏配方 '+(recipe+1)+' · '+ids.length+' 种原料'}</h2>
    <p>${desc}</p>
    <div class="actions">${button('book','返回图鉴','action')}
    ${best&&!missing.length?button('repeat','再做一杯','action primary'):missing.length?button('shop:'+goods[missing[0]].zone,'去'+shelves[goods[missing[0]].zone]+'区','action gold'):button('mix','去试试','action primary')}</div>
    </section>`
  }
  return `<section class="frame album"><h2>月见特调图鉴</h2><p>点剪影找线索，调出新口味就能收藏。</p><div class="collection">${recipes.map(([name],i)=>{
   const best=c.best[first+i]
   return button('recipe:'+i,tile(i,'drink '+(best?'':'secret'))+'<b>'+(best?name:'？ '+String(i+1).padStart(2,'0'))+'</b><small>'+(best?stars(best):'查看线索')+'</small>',best?'found':'')
  }).join('')}</div></section>`
 }
 window.addEventListener('resize',()=>$('pantry')?.onscroll())
 room.addEventListener('click',e=>{
  const el=e.target.closest('button[data-cafe]')
  if(!el||el.disabled)return
  const [cmd,arg]=el.dataset.cafe.split(':'),id=Number(arg)
  chime('tap')
  if(cmd==='leave'||cmd==='shop')return leave(arg==null?null:id)
  if(cmd==='prev'||cmd==='next'){
   const row=$('pantry')
   row.scrollBy({left:(cmd==='next'?1:-1)*row.clientWidth*.8,behavior:reduced?'instant':'smooth'})
   return
  }
  tip=''
  if(cmd==='pick')return choose(id)
  if(cmd==='taste')return taste(id)
  if(cmd==='start'&&picked.length>=2){
   round={points:0}
   return nextStep(0)
  }
  if(cmd==='pour'&&round){
   if(round.start!==null)return stopPour()
   round.start=performance.now()
   el.textContent='停！'
   room.querySelector('.mixStage').classList.add('running')
   return tick(round.start)
  }
  cancelAnimationFrame(frame)
  if(cmd==='filter')filter=arg
  if(cmd==='recipe')recipe=id
  if(cmd==='repeat'){
   picked=recipes[recipe][1].slice()
   view='mix'
  }
  if(cmd==='serve'){
   c.table['饮品']=result.id
   save()
   filter='饮品';view='eat';tip='点杯子，尝尝自己的手艺。'
  }
  if(['eat','mix','book'].includes(cmd)){
   view=cmd;recipe=null;picked=[];filter='全部'
  }
  round=result=null
  draw()
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!room.hidden)leave()
 })
 return start
})()
