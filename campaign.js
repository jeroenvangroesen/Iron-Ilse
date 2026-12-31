import {activeShip,cells,wallEdges,cap,resources,units,fresh,pay} from './rules.js'

export const islands=['Schedelbaai','Rietbank','Askaap','Tandrif','Palmeiland','De Vuurkroon']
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
export function createBattle(s,id,side,counts){
 const defense=id===-1
 const level=s.buildings[0].level
 const structures=[],army=[],barriers=[]
 let fieldScale=1
 if(defense){
  fieldScale=Math.sqrt((23+8*(s.land-1))/23)
  for(const b of s.buildings){
   const {x,y}=cells[b.cell]
   structures.push(structure(b.type,x,y,60+b.level*(b.type?18:55),b.level*(b.type===8?9:b.type===7?5:0),reach(b)))
  }
  for(const [key,kind] of Object.entries(s.walls)){
   const [[x,y],[u,v]]=key.split('/').map(p=>p.split(',').map(Number))
   barriers.push({...structure(kind,(x+u)/2,(y+v)/2,kind==='gate'?50:level>=6?140:70),x1:x,y1:y,x2:u,y2:v})
  }
  counts=[2+level,1+Math.floor(level/2),Math.floor(level/3)]
 }else{
  const k=1+id*.7
  structures.push(structure(14,780,350,145*k),structure(15,560,470,72*k,7*k,365),structure(16,968,440,64*k))
  if(id>0)structures.push(structure(15,925,568,60*k,6*k,300))
  if(id>2)structures.push(structure(15,730,555,65*k,6*k,315))
 }
 const entry=[[-465,191],[0,345],[441,204]][side]
 for(const unit of [2,0,1])for(let n=0;n<counts[unit];n++){
  const factor=defense?1+level*.045:1+s.research[unit]*.22
  const hp=[49,35,115][unit]*factor
  const row=unit===2?0:unit===0?1:2
  army.push({unit,x:780+entry[0]*fieldScale+(n%5-2)*38,y:460+entry[1]*fieldScale+row*24+Math.floor(n/5)*17,hp,max:hp,damage:[13,11,8][unit]*factor,range:[152,255,52][unit],speed:[90,82,106][unit],cd:n*.08})
 }
 return {id,defense,fieldScale,structures,army,barriers,effects:[],elapsed:0,focus:null,shells:2+(defense?0:activeShip(s)||0),side,entry}
}
function damage(b,target,amount,from){
 target.hp=Math.max(0,target.hp-amount)
 b.effects.push({x:target.x,y:target.y,from,age:0,blast:!target.hp||!from})
}
export function bombard(b,target){
 if(!b.shells||!target||target.hp<=0||b.finished)return
 b.shells--
 const group=b.defense?b.army:b.structures
 for(const o of group)if(o.hp>0&&dist(o,target)<115)damage(b,o,60)
}
function nearest(origin,group){
 let best,range=Infinity
 for(const o of group)if(o.hp>0&&dist(origin,o)<range){best=o;range=dist(origin,o)}
 return best
}
export function stepBattle(b,dt){
 if(b.finished)return
 b.elapsed+=dt
 b.effects=b.effects.filter(e=>(e.age+=dt)<.38)
 for(const a of b.army){
  if(!a.hp)continue
  a.cd-=dt
  let target=!b.defense&&b.focus?.hp?b.focus:nearest(a,b.structures)
  if(!target)break
  let distance=dist(a,target)
  if(distance>a.range){
   for(const wall of b.barriers){
    if(!wall.hp)continue
    const dx=wall.x2-wall.x1,dy=wall.y2-wall.y1
    const f=Math.max(0,Math.min(1,((a.x-wall.x1)*dx+(a.y-wall.y1)*dy)/(dx*dx+dy*dy)))
    const p={x:wall.x1+dx*f,y:wall.y1+dy*f}
    if(dist(a,p)>24||dist(p,target)>distance)continue
    if(wall.type==='trap'){
     wall.hp=0
     for(const u of b.army)if(u.hp&&dist(u,p)<90)damage(b,u,58)
     continue
    }
    target=wall;distance=0;break
   }
  }
  if(!a.hp)continue
  if(distance>a.range){
   a.x+=(target.x-a.x)*dt*a.speed/distance
   a.y+=(target.y-a.y)*dt*a.speed/distance
  }else if(a.cd<=0){
   damage(b,target,a.damage,{x:a.x,y:a.y-28})
   a.cd=a.unit===0?.85:1.1
  }
 }
 for(const tower of b.structures){
  if(!tower.hp||!tower.damage)continue
  tower.cd-=dt
  const enemy=b.defense&&b.focus?.hp&&dist(tower,b.focus)<=tower.range?b.focus:nearest(tower,b.army)
  if(enemy&&dist(tower,enemy)<=tower.range&&tower.cd<=0){
   damage(b,enemy,tower.damage,{x:tower.x,y:tower.y-60});tower.cd=tower.type===8?(tower.damage>=99?.9:1.8):1
  }
 }
 const fallen=!b.structures[0].hp
 if(fallen||!b.army.some(a=>a.hp)||b.elapsed>=65){
  b.finished=true;b.win=b.defense?!fallen:fallen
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
