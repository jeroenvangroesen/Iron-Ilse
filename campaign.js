import {activeShip,cells,wallEdges,cap,fresh,pay} from './rules.js?v=081'
import {missions} from './archipelago.js?v=081'

export const islands=missions.map(m=>m.name)
export const factions=['Vrijbuiters','Rifwacht','Aslegioen']
export const discoveries=['Speren','Boogpezen','Schilden','Werktuigen']
export const researchPrice=l=>[40,25,20,10].map(v=>v*(l+1))
export function learn(s,i,testing){
 const rank=s.research[i]
 if(rank>=5)return 'Volledig onderzocht'
 if(!s.buildings.some(b=>b.type===13&&b.level>rank))return 'Academie niveau '+(rank+1)+' nodig'
 if(!testing&&s.medals<1)return 'Win een gevecht voor een medaille'
 if(!pay(s,researchPrice(rank),testing))return 'Onvoldoende voorraad'
 if(!testing)s.medals--
 s.research[i]++
}
export const edgeCost={wall:[8,0,0,0],gate:[14,6,0,0],trap:[10,5,0,0]}
export function fortify(s,key,kind,testing){
 if(s.buildings[0].level<2||!wallEdges(s.land).has(key))return 'Kies een rand op je eiland'
 if(kind==='remove'){delete s.walls[key];return}
 if(s.walls[key]===kind)return 'Al geplaatst'
 if(!pay(s,edgeCost[kind],testing))return 'Onvoldoende voorraad'
 s.walls[key]=kind
}
export function sampleVillage(level=6){
 const s=fresh(Date.now())
 // Keep a service lane between the town square and the rail yards. This
 // layout applies to temporary demonstrations, never to saved villages.
 const layout=level>=11?[11,32,54,3,53,19,15,4,28,18,22,47,27,0,7]:
  [11,7,15,13,1,21,17,5,9,3,14,18,4,0]
 s.buildings=layout.map((cell,type)=>({type,level,cell}))
 if(level>=11){s.buildings[14].settled=s.time;s.rail={start:s.time,load:level}}
 s.land=level;s.troops=[5,5,4];s.recruits=14;s.stock.fill(900)
 for(const [key,pair] of wallEdges(level)){
  const [[x,y],[u,v]]=pair
  if(Math.abs(x+u-1560)<370&&y+v===1106)s.walls[key]=x===780?'gate':'wall'
 }
 return s
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const reach=b=>b.type===7?290+b.level*12:b.type===8?345+b.level*14:0
function structure(type,x,y,hp,damage=0,range=0){
 return {type,x,y,hp,max:hp,damage,range,cd:.5}
}

// Fort, gun emplacements, supply stores and works. Positions are on the
// battlefield itself, independent of the player's island and camera.
const garrisons=[
 {fort:[780,350],guns:[[560,470]],stores:[[968,440]]},
 {fort:[930,333],guns:[[1000,510]],stores:[[575,415],[758,549]]},
 {fort:[550,365],guns:[[792,341],[992,509]],stores:[[644,547]]},
 {fort:[705,300],guns:[[486,436],[1073,433]],stores:[[662,540],[894,536]],works:'we'},
 {fort:[926,307],guns:[[516,473],[737,350,'sniper'],[837,543]],stores:[[1058,483]],works:'r'},
 {fort:[900,366],guns:[[529,477],[713,548,'mortar']],stores:[[623,319]],works:'wsb'},

 {fort:[642,364],guns:[[889,308,'sniper'],[1064,458],[846,544]],stores:[[504,527]],works:'se'},
 {fort:[565,372],guns:[[646,531,'mortar'],[792,320]],stores:[[986,357],[946,548]],works:'wsl'},
 {fort:[741,293],guns:[[541,449,'sniper'],[780,535],[1004,435,'sniper']],stores:[[878,338]],works:'lr'},
 {fort:[584,327],guns:[[497,494],[678,515,'mortar'],[781,313]],stores:[[982,353],[1037,507],[858,556]],works:'wsa'},
 {fort:[1036,404],guns:[[520,416],[675,316,'mortar'],[756,541],[895,400,'sniper']],stores:[[553,555]],works:'sre'},
 {fort:[780,402],guns:[[510,399,'sniper'],[1047,397,'sniper'],[622,565],[955,557]],stores:[[650,286],[913,285]],works:'wgerl'},

 {fort:[965,375],guns:[[520,450,'mortar'],[733,316,'sniper'],[740,548],[1008,555]],stores:[[557,309]],works:'wsl'},
 {fort:[988,345],guns:[[774,296,'mortar'],[837,508],[1053,511,'sniper']],stores:[[532,366],[603,538],[755,415]],works:'seb'},
 {fort:[542,358],guns:[[719,304],[901,338,'mortar'],[1054,455],[890,548,'sniper']],stores:[[575,543],[722,447]],works:'wsl'},
 {fort:[776,309],guns:[[495,415,'mortar'],[1058,458,'mortar'],[612,313,'sniper'],[948,311]],stores:[[610,531],[784,456],[966,550]],works:'wgerl'},
 {fort:[1001,399],guns:[[533,360],[533,522],[724,301,'mortar'],[730,520,'sniper'],[885,553]],stores:[[822,398]],works:'serb'},
 {fort:[780,332],guns:[[533,349,'sniper'],[1029,361,'sniper'],[565,532,'mortar'],[981,539,'mortar']],stores:[[776,534]],works:'wgerl'}
]
// Every segment uses the same 104 × 62 isometric footprint as a home wall.
// Outer traps (l/r/b) and inner works (w/e/s/g/a) are separate, so choosing
// a beach changes the time exposed to fire and the cost of the breach.
const fieldWorks={
 w:['wall',381,516,62],e:['wall',1075,578,-62],
 s:['wall',676,599,62],g:['gate',676,599,62],a:['wall',780,661,-62],
 l:['trap',359,580,62],r:['trap',1097,642,-62],b:['trap',735,693,62]
}
function addBarrier(barriers,kind,x,y,u,v,hp,blast){
 barriers.push({...structure(kind,(x+u)/2,(y+v)/2,hp),x1:x,y1:y,x2:u,y2:v,blast})
}
function enemyIsland(id,wave,structures,barriers){
 const {fort,guns,stores,works=''}=garrisons[id]
 const {boss,objective}=missions[id]
 const goalType={fort:14,guns:15,stores:16}[objective]
 // Storm waves revisit different maps on the final tier's difficulty.
 const tier=wave?missions.length-1:id
 const hull=(2.05+tier*.41+tier*tier*.064)*(1+wave*.026)
 const power=(1+tier*.061+tier*tier*.0025)*(1+wave*.012)
 function add(type,point,baseHp,weapon,damage,range,interval){
  const [x,y]=point
  const obj=structure(type,x,y,Math.round(baseHp*hull),damage*power,range)
  obj.objective=type===goalType
  obj.weapon=weapon
  obj.interval=interval
  obj.cd=.8+(structures.length%4)*.23
  structures.push(obj)
 }
 add(14,fort,boss?438:390,boss?'bastion':null,boss?15:0,boss?432:0,1.4)
 for(const p of guns){
  const weapon=p[2]||'sentry'
  if(weapon==='mortar')add(15,p,150,weapon,18,332,2.1)
  else if(weapon==='sniper')add(15,p,128,weapon,15,440,1.58)
  else add(15,p,165,weapon,10,321,.95)
 }
 for(const p of stores)add(16,p,163,null,0,0,0)
 for(const key of works){
  const [kind,x,y,dy]=fieldWorks[key]
  addBarrier(barriers,kind,x,y,x+104,y+dy,Math.round((kind==='gate'?38:83)*hull),16*power)
 }
}

function deployArmy(s,counts,entry,fieldScale,defense){
 const army=[],level=s.buildings[0].level
 // Ranks face inland. Shield carriers always land before the lighter troops.
 const size=counts[0]+counts[1]+counts[2]
 const columns=Math.max(3,Math.ceil(Math.sqrt(size*1.7)))
 const angle=Math.atan2(entry[1],entry[0]),cx=Math.cos(angle),cy=Math.sin(angle)
 for(const unit of [2,0,1])for(let n=0;n<counts[unit];n++){
  const factor=defense?1+level*.045:1+s.research[unit]*.22
  const hp=[49,35,115][unit]*factor
  const rank=Math.floor(army.length/columns),column=army.length%columns
  const width=Math.min(columns,size-rank*columns)
  const lateral=(column-(width-1)/2)*36,depth=rank*36-76
  const x=780+entry[0]*fieldScale+cx*depth-cy*lateral
  const y=460+entry[1]*fieldScale+(cy*depth+cx*lateral)*.73
  army.push({unit,x,y,hp,max:hp,damage:[13,11,8][unit]*factor,range:[152,255,86][unit],speed:[90,82,106][unit],cd:(n%columns)*.07})
 }
 return army
}

export function createBattle(s,id,side,counts,wave=0){
 const defense=id===-1
 const level=s.buildings[0].level
 const structures=[],barriers=[]
 let fieldScale=1
 if(defense){
  fieldScale=Math.sqrt((23+8*(s.land-1))/23)
  for(const b of s.buildings){
   const {x,y}=cells[b.cell]
   structures.push(structure(b.type,x,y,60+b.level*(b.type?18:55),b.level*(b.type===8?9:b.type===7?5:0),reach(b)))
  }
  structures[0].objective=true
  for(const [key,kind] of Object.entries(s.walls)){
   const [[x,y],[u,v]]=key.split('/').map(p=>p.split(',').map(Number))
   addBarrier(barriers,kind,x,y,u,v,kind==='gate'?50:level>=6?140:70,58)
  }
  counts=[2+level,1+Math.floor(level/2),Math.floor(level/3)]
 }else enemyIsland(id,wave,structures,barriers)
 const entry=[[-465,191],[0,345],[441,204]][side]
 const army=deployArmy(s,counts,entry,fieldScale,defense)
 // Avoid clearing an early island with artillery alone on a later visit.
 const shellLevel=defense?0:Math.min(level,missions[id].level+2)
 return {id,defense,fieldScale,structures,army,barriers,effects:[],elapsed:0,focus:null,shells:2+(defense?0:activeShip(s)||0),side,entry,
  wave,boss:!defense&&missions[id].boss,enraged:false,rallyUntil:0,shellDamage:defense?60:125+Math.max(0,shellLevel-3)*24}
}
function damage(b,target,amount,from){
 target.hp=Math.max(0,target.hp-amount)
 b.effects.push({x:target.x,y:target.y,from,age:0,blast:!target.hp||!from})
}
export function bombard(b,target){
 if(!b.shells||!target||target.hp<=0||b.finished)return
 const group=b.defense?b.army:b.structures
 if(!group.includes(target))return
 b.shells--
 for(const o of group)if(o.hp>0&&dist(o,target)<115)damage(b,o,b.shellDamage)
}
function nearest(origin,group){
 let best,range=Infinity
 for(const o of group)if(o.hp>0){
  const squared=(origin.x-o.x)**2+(origin.y-o.y)**2
  if(squared<range){best=o;range=squared}
 }
 return best
}
function barrierContact(b,a,target){
 for(const wall of b.barriers){
  if(!wall.hp)continue
  const dx=wall.x2-wall.x1,dy=wall.y2-wall.y1
  const f=Math.max(0,Math.min(1,((a.x-wall.x1)*dx+(a.y-wall.y1)*dy)/(dx*dx+dy*dy)))
  const x=wall.x1+dx*f,y=wall.y1+dy*f
  if((x-a.x)**2+(y-a.y)**2>27**2)continue
  if(wall.type==='trap'){
   wall.hp=0
   for(const u of b.army)if(u.hp&&(u.x-x)**2+(u.y-y)**2<84**2)damage(b,u,wall.blast)
  }else if((x-a.x)*(target.x-a.x)+(y-a.y)*(target.y-a.y)>0)return wall
 }
}
// Move around a garrison on the way to a focused target. Follow the
// tangent closest to the desired heading until the direct path opens.
const battleAspect=1.38
const bodyRadius=(b,o)=>o===b.structures[0]?80:62
function moveUnit(b,a,target,distance,dt){
 let vx=(target.x-a.x)/distance,vy=(target.y-a.y)/distance
 const aspect=battleAspect
 const step=Math.min(a.speed*dt,distance-a.range+1)
 for(const o of b.structures){
  if(!o.hp||o===target)continue
  const dx=a.x-o.x,dy=(a.y-o.y)*aspect
  const radius=bodyRadius(b,o)
  const r2=dx*dx+dy*dy
  if(!r2||r2>(radius+step*aspect)**2||dx*vx+dy*vy*aspect>=0)continue
  const side=dx*vy*aspect>=dy*vx?1:-1
  const d=Math.hypot(dy,dx/aspect)
  vx=-dy*side/d;vy=dx*side/(d*aspect)
  break
 }
 a.x+=step*vx
 a.y+=step*vy
}
function advanceUnit(b,a,dt){
 a.cd-=dt*(!b.defense&&b.rallyUntil>b.elapsed?1.45:1)
 const target=!b.defense&&b.focus?.hp?b.focus:nearest(a,b.structures)
 if(!target)return
 const distance=dist(a,target)
 const barrier=barrierContact(b,a,target)
 if(!a.hp)return
 if(distance>a.range&&!barrier){
  moveUnit(b,a,target,distance,dt)
 }else if(a.cd<=0){
  damage(b,distance>a.range?barrier:target,a.damage,{x:a.x,y:a.y-28})
  a.cd=a.unit===0?.85:1.1
 }
}
// Resolve ground footprints in isometric space after movement.
function separateRanks(b){
 const live=b.army.filter(a=>a.hp),aspect=battleAspect
 for(let iteration=0;iteration<5;iteration++){
  let overlap=false
  for(let i=0;i<live.length;i++){
   const a=live[i]
   for(let j=0;j<i;j++){
    const other=live[j]
    const dx=a.x-other.x,dy=(a.y-other.y)*aspect,r2=dx*dx+dy*dy
    if(r2>=34*34)continue
    overlap=true
    if(!r2){a.x+=17;other.x-=17;continue}
    const push=(34/Math.sqrt(r2)-1)*.5
    a.x+=dx*push;a.y+=dy*push/aspect
    other.x-=dx*push;other.y-=dy*push/aspect
   }
  }
  for(const a of live)for(const obj of b.structures){
   if(!obj.hp)continue
   const radius=bodyRadius(b,obj)
   const dx=a.x-obj.x,dy=(a.y-obj.y)*aspect,r2=dx*dx+dy*dy
   if(r2>=radius*radius)continue
   overlap=true
   if(!r2){a.y+=radius/aspect;continue}
   const k=radius/Math.sqrt(r2)
   a.x=obj.x+dx*k;a.y=obj.y+dy*k/aspect
  }
  if(!overlap)break
 }
}
function fireGuns(b,dt){
 const fort=b.structures[0]
 if(b.boss&&fort.hp<=fort.max*.5)b.enraged=true
 for(const tower of b.structures){
  if(!tower.hp||!tower.damage)continue
  tower.cd-=dt*(b.enraged?(b.id===missions.length-1?2:1.45):1)
  if(tower.cd>0)continue
  const enemy=b.defense&&b.focus?.hp&&dist(tower,b.focus)<=tower.range?b.focus:nearest(tower,b.army)
  if(!enemy||dist(tower,enemy)>tower.range)continue
  damage(b,enemy,tower.damage,{x:tower.x,y:tower.y-60})
  if(tower.weapon==='mortar'||tower.weapon==='bastion'){
   for(const nearby of b.army)if(nearby!==enemy&&nearby.hp&&dist(nearby,enemy)<48)damage(b,nearby,tower.damage*.3)
  }
  tower.cd=tower.interval??(tower.type===8?(tower.damage>=99?.9:1.8):1)
 }
}
export function stepBattle(b,dt){
 while(!b.finished&&dt>0){
  const tick=Math.min(.05,dt)
  dt-=tick;b.elapsed+=tick
  b.effects=b.effects.filter(e=>(e.age+=tick)<.38)
  for(const a of b.army)if(a.hp)advanceUnit(b,a,tick)
  separateRanks(b)
  fireGuns(b,tick)
  const success=b.structures.every(o=>!o.objective||!o.hp)
  if(success||!b.army.some(a=>a.hp)||b.elapsed>=65){
   b.finished=true;b.win=b.defense?!success:success
  }
 }
}
export function settle(s,b){
 if(!b.finished||b.recorded)return
 b.recorded=true
 let result=(b.defense?'Thuisfront':islands[b.id])+' · '+(b.win?'Gewonnen':'Verloren')
 if(!b.defense){
  let lost=0
  for(const a of b.army)if(!a.hp&&s.troops[a.unit]>0){
   s.troops[a.unit]--;s.recruits--;lost++
  }
  result+=' · '+lost+' gesneuveld'
  if(b.win){
   const first=!s.won.includes(b.id)
   if(first)s.won.push(b.id)
   const medals=first?3:1
   s.medals+=medals
   let loot=0
   s.stock=s.stock.map((v,i)=>{
    const amount=i>=s.buildings[0].level?0:Math.min(cap(s,i)-v,Math.floor((first?95:30)*(1+b.id)*(activeShip(s)===0?1.25:1)))
    loot+=amount;return v+amount
   })
   result+=' · +'+medals+' medaille'+(medals>1?'s':'')+' · '+Math.floor(loot)+' buit'
   if(first)result+=' · +2/min per soort'
  }
 }
 s.reports.unshift(result)
 s.reports.length=Math.min(12,s.reports.length)
 return result
}
