export const names=['Stadhuis','Zagerij','Steengroeve','Graanboerderij','IJzermijn','Kazerne','Legerkamp','Wachttoren','Kanon','Houtloods','Steendepot','Graanschuur','IJzerdepot','Academie','Woning']
export const resources=['Hout','Steen','Graan','IJzer']
export const cells=[]
for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
 const x=780+104*(i-j),y=460+62*(i+j)
 if(((x-780)/465)**2+((y-460)/233)**2<=1)cells.push({x,y})
}
// Preserve the original 23 indices. Append new land in concentric groups.
export const plotCount=level=>23+8*(level-1)
export const islandScale=level=>Math.sqrt(plotCount(level)/23)
const outer=[]
for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
 const dx=104*(i-j),dy=62*(i+j)
 const distance=(dx/465)**2+(dy/233)**2
 if(distance>1)outer.push({x:780+dx,y:460+dy,distance})
}
cells.push(...outer.sort((a,b)=>a.distance-b.distance).slice(0,plotCount(20)-23))
export const plots=level=>cells.slice(0,plotCount(level))
// Coastal sites are outside the building grid.
export const harborAtScale=scale=>({x:780+446*scale,y:460+286*scale})
export const harbor=level=>harborAtScale(islandScale(level))
export function fresh(now){
 return {version:3,land:1,fleet:[],walls:{},research:[0,0,0,0],medals:0,charted:1,won:[],reports:[],recruits:0,troops:[0,0,0],time:now,stock:[110,0,0,0],buildings:[0,1].map((type,i)=>({type,level:1,cell:cells.findIndex(c=>c.x===[780,572,988,780][i]&&c.y===[460,460,460,584][i])}))}
}
export const cap=(s,i)=>300*s.buildings[0].level+s.buildings.reduce((n,b)=>n+(b.type===9+i?300*b.level:0),0)
export function expand(s){
 s.land=s.buildings[0].level
}
export function pay(s,cost,test=false){
 if(test)return true
 if(cost.some((v,i)=>v>s.stock[i]))return false
 cost.forEach((v,i)=>s.stock[i]-=v)
 return true
}
export function workplace(s,i){
 const sites=s.buildings.filter(b=>b.level&&(b.type===1||b.type===2))
 return sites.find(b=>b.type===i+1&&!b.end)||sites.find(b=>!b.end)||sites[0]
}
export const buildTime=b=>b.type===14?Math.max(20000,duration(b.level)):duration(b.level)
export const trips=(b,now)=>Math.floor(Math.max(0,now-b.settled)/20000)
export const family=(b,now)=>!b.level?0:Math.min(3+b.level,2+Math.floor(Math.max(0,now-(b.settled??now))/60000))
export const population=s=>5+s.buildings.reduce((n,b)=>n+(b.type===14?family(b,s.time):0),0)
export function output(s,b){
 let total=30*b.level
 if(b.type===1||b.type===2)for(const i of [0,1]){
  if(!s.buildings.some(o=>o.end&&o.worker===i)&&workplace(s,i)===b)total+=6
 }
 return total*(1+(s.research?.[3]||0)*.1)
}
export const rates=(s,includeHomes=true)=>resources.map((_,i)=>s.buildings.reduce((n,b)=>n+(b.type===i+1?output(s,b):0),0)+(includeHomes&&i===0?3*s.buildings.filter(b=>b.type===14&&b.level).length:0)+(s.won?.length||0)*(s.buildings[0].level>i?2:0))
export const free=s=>2-s.buildings.filter(b=>b.end).length
// Each entry gives the town hall levels that grant another building slot.
const slots=[[1],[1,3,7],[2,5,9],[3,4,8],[4,7],[3,6],[3,8],[2,4,6,9,12],[4,6,9,12],[2,7],[2,7],[3,8],[4,8],[4],[1,2,4,6,8,10,12,14]]
export const unlockLevel=slots.map(levels=>levels[0])
export function capacity(s,type){
 const levels=slots[type]
 const used=s.buildings.filter(b=>b.type===type).length
 const limit=levels.filter(h=>h<=s.buildings[0].level).length
 return {used,limit,next:levels[used]}
}
export const unlocked=(s,type)=>unlockLevel[type]<=s.buildings[0].level||s.buildings.some(b=>b.type===type)
export const duration=l=>[10,45,120,300,1200,3600,7200,14400,21600,28800,28800,28800,28800,28800,28800,28800,28800,28800,28800,28800][l]*1000
export const housing=s=>s.buildings.reduce((n,b)=>n+(b.type===5?b.level*4:b.type===6?b.level*3:0),0)
export const units=[
 {name:'Speerwerper',food:20,seconds:30},
 {name:'Boogschutter',food:30,seconds:45},
 {name:'Schilddrager',food:40,seconds:60}
]
export const trainees=s=>s.buildings.reduce((n,b)=>n+(b.training?1+(b.line?.length||0):0),0)
export function recruitSite(s){
 const ready=s.buildings.filter(b=>b.type===5&&b.level&&!b.end&&!b.planned&&(b.line?.length||0)<5)
 const wait=b=>(b.training||0)+(b.line||[]).reduce((sum,i)=>sum+units[i].seconds*1000,0)
 return ready.sort((a,b)=>wait(a)-wait(b))[0]
}
export function enlist(s,i,test=false){
 if(s.recruits+trainees(s)>=housing(s))return 'Kazerne vol'
 const b=recruitSite(s)
 if(!b)return 'Geen vrije plaats in de opleidingsrij'
 if(!b.training)return train(s,b,test,i)
 if(!Number.isInteger(i)||!units[i])return 'Onbekende troep'
 if(!pay(s,[0,0,units[i].food,0],test))return 'Je hebt '+units[i].food+' graan nodig'
 ;(b.line??=[]).push(i)
}
export function graduate(s,b){
 if(!b.training)return
 s.troops[b.unit??0]++
 s.recruits++
 if(b.line?.length){
  b.unit=b.line.shift()
  b.training+=units[b.unit].seconds*1000
  if(!b.line.length)delete b.line
 }else{
  delete b.training;delete b.unit
 }
}
export function train(s,b,test=false,unit=0){
 if(!Number.isInteger(unit)||!units[unit])return 'Onbekende troep'
 const {food,seconds}=units[unit]
 if(b.type!==5||!b.level||b.end||b.training||b.planned)return 'Kazerne bezet'
 if(s.recruits+trainees(s)>=housing(s))return 'Kazerne vol'
 if(!test&&s.stock[2]<food)return 'Je hebt '+food+' graan nodig'
 if(!test)s.stock[2]-=food
 b.unit=unit
 b.training=s.time+seconds*1000
}
export function price(type,l){
 const units=[[30,14,9,6],[20,6,3,2],[24,5,3,2],[20,10,3,2],[24,10,8,2],[24,12,8,3],[22,9,6,1],[18,10,2,2],[24,12,6,6],[16,5,0,0],[16,5,0,0],[16,5,3,0],[16,6,3,2],[25,14,9,3],[16,5,3,1]][type]
 const available=type?Math.max(unlockLevel[type]-1,l):l
 return units.map((v,i)=>i===0||i<available?v*(l+1)*Math.min(9,Math.max(1,l-2)):0)
}
export function requirement(s,b){
 const h=s.buildings[0].level
 if(!b.level){
  const {used,limit,next}=capacity(s,b.type)
  if(used>=limit)return next?(used?'Extra bij stadhuis ':'Vanaf stadhuis ')+next:'Maximum bereikt'
 }
 if(b.end)return 'In aanbouw'
 if(b.moveTo!=null)return 'Wacht op vrij spoor'
 if(b.planned)return 'Bouwrij · plek '+b.planned
 if(b.type===14&&!b.end&&s.buildings.some(o=>o.type===14&&(o.end||o.planned)))return "Wacht op de houtkar"
 if(b.training)return 'Rekruut in opleiding'
 if(b.level>=20)return 'Hoogste niveau bereikt'
 if(b.type){
  if(!b.level&&s.buildings[0].end)return 'Wacht tot het stadhuis klaar is'
  if(b.level>=h+1)return 'Verbeter eerst het stadhuis'
 }else{
  for(let i=1;i<names.length;i++)if((i!==14||h>=2)&&unlocked(s,i)&&!s.buildings.some(o=>o.type===i))return 'Bouw eerst de '+names[i].toLowerCase()
  const pending=s.buildings.filter(o=>o.type&&(o.end||o.level<h+1))
  if(pending.length)return 'Verbeter '+pending.length+' gebouw'+(pending.length===1?'':'en')+' tot niveau '+(h+1)
 }
}
export function advance(s,now){
 while(now>s.time){
 const next=Math.min(now,...s.buildings.filter(b=>b.end).map(b=>b.end))
 const r=rates(s,false)
 // Each occupied cottage sends a carrier home from the sawmill once per trip.
 // Count completed deliveries analytically so long absences need no animation loop.
 for(const b of s.buildings)if(b.type===14){
  if(b.shipment!==undefined&&next>=b.shipment+14000)b.delivered=true
  if(b.level)r[0]+=60000*(trips(b,next)-trips(b,s.time))/(next-s.time)
 }
 const delta=r.map(rate=>rate*(next-s.time)/60000)
 freight(s,next,delta)
 s.stock=s.stock.map((v,i)=>Math.min(cap(s,i),v+Math.max(0,delta[i])))
 s.time=next
 for(const b of s.buildings)while(b.training<=next)graduate(s,b)
 for(const b of s.buildings)if(b.end<=next)completeBuild(s,b)
 }
}
export function order(s,b,cell=b.cell,test=false){
 if(!Number.isInteger(cell)||!cells[cell]||cell>=plotCount(s.land)||s.buildings.some(o=>o!==b&&(o.cell===cell||o.moveTo===cell)))return 'Kies een vrije plek'
 if(b.end)return 'In aanbouw'
 if(b.level&&cell!==b.cell){b.cell=cell;delete b.moveTo;return}
 const reason=requirement(s,b)
 if(reason)return reason
 if(!b.level){
  const remaining=names.slice(1).filter((_,i)=>i+1!==b.type&&!s.buildings.some(o=>o.type===i+1)).length
  if(plotCount(s.land)-s.buildings.length<=remaining)return 'Laat ruimte voor nieuwe werkplaatsen'
 }
 if(!free(s))return 'Beide bouwers zijn bezig'
 const cost=test?[0,0,0,0]:price(b.type,b.level)
 if(cost.some((v,i)=>v>s.stock[i]))return 'Onvoldoende voorraad'
 s.stock=s.stock.map((v,i)=>v-cost[i])
 b.cell=cell
 beginBuild(s,b)
 if(!b.level)s.buildings.push(b)
}
function beginBuild(s,b){
 b.worker=s.buildings.some(o=>o.end&&o.worker===0)?1:0
 b.end=s.time+buildTime(b)
 if(b.type===14)b.shipment=s.time
}

// Pay once when reserving an upgrade. Starting at the completion timestamp
// keeps the outcome identical for offline and foreground construction.
export const buildingQueue=s=>s.buildings.filter(b=>b.planned).sort((a,b)=>a.planned-b.planned)
export function reserve(s,b,test=false){
 if(!s.buildings.includes(b)||!b.level||!b.type)return 'Kies een bestaand gebouw'
 const reason=requirement(s,b)
 if(reason)return reason
 if(free(s))return order(s,b,b.cell,test)
 const n=buildingQueue(s).length
 if(n>=3)return 'Bouwrij vol'
 if(!pay(s,price(b.type,b.level),test))return 'Onvoldoende voorraad'
 b.planned=n+1
}
export function accelerate(s,b){
 if(!s.buildings.includes(b)||!b.end||!s.credit)return
 const used=Math.min(s.credit,b.end-s.time)
 s.credit-=used;b.end-=used
 if(b.end===s.time)completeBuild(s,b)
 return used
}

// A shared boundary has one stable key, also after the island grows.
export function wallEdges(level){
 const edges=new Map()
 for(const {x,y} of plots(level)){
  const corners=[[x,y-62],[x+104,y],[x,y+62],[x-104,y]]
  corners.forEach((start,i)=>{
   const end=corners[(i+1)%4]
   const pair=start[0]<end[0]?[start,end]:[end,start]
   edges.set(pair.join('/'),pair)
  })
 }
 return edges
}

export function finishTestBuild(s,b){
 if(!b.end||!s.buildings.includes(b))return
 completeBuild(s,b)
}
function completeBuild(s,b){
 b.level++
 if(b.type===0)expand(s)
 if(b.type===14){b.settled??=s.time;delete b.shipment;delete b.delivered}
 delete b.worker
 delete b.end
 const [next,...rest]=buildingQueue(s)
 if(next){
  delete next.planned
  for(const item of rest)item.planned--
  beginBuild(s,next)
 }
}

export const vessels=[
 {name:'Handelsbrik',level:1,cost:[75,0,0,0],perk:'25% meer buit'},
 {name:'Fregat',level:6,cost:[320,80,40,120],perk:'1 extra artillerieschot'},
 {name:'Pantserkruiser',level:11,cost:[440,240,100,620],perk:'2 extra artillerieschoten'}
]
export const activeShip=s=>s.flagship===0&&s.voyage?null:s.buildings[0].level>=vessels[s.flagship]?.level?s.flagship:null
export function launchShip(s,i,test=false){
 const v=vessels[i]
 if(!v)return 'Onbekend schip'
 if(i===0&&s.voyage)return 'Handelsbrik bezet'
 if(s.buildings[0].level<v.level)return 'Stadhuis '+v.level+' nodig'
 s.fleet??=[]
 if(!s.fleet.includes(i)){
  if(!pay(s,v.cost,test))return 'Onvoldoende voorraad'
  s.fleet.push(i)
 }
 s.flagship=i
}

// Times are seconds after arrival at the mine. The last two lifts share the quay.
export const railSeconds=44
export const unloadTimes=[15,22,31,33]
const railLegs=[[8,13],[15,20],[22,29],[33,railSeconds]]
export function railSites(s){
 if(s.buildings[0].level<11)return
 const sites=[4,1,2].map(type=>s.buildings.find(b=>b.type===type&&b.level))
 if(sites.every(Boolean))return sites
}
// A detour adds two knots to the current trip's clock. Both axes are in
// milliseconds relative to rail.start. Outside detours the clock runs 1:1.
function railTime(rail,value,from,to){
 let x=0,y=0
 for(const point of rail.timing??[]){
  if(value<point[from])return y+(value-x)*(point[to]-y)/(point[from]-x)
  x=point[from];y=point[to]
 }
 return y+(value-x)
}
export function railClock(s,now){
 const nominal=railTime(s.rail,now-s.rail.start,'elapsed','nominal')
 return Math.max(0,Math.min(railSeconds,nominal/1000))
}
export function railArrival(s,arrival){
 const elapsed=railTime(s.rail,arrival*1000,'nominal','elapsed')
 const wall=s.rail.start+Math.floor(elapsed)
 // Check the forward clock before rounding up. Decimal seconds can land
 // just above an exact millisecond after a round trip through both axes.
 return !Number.isInteger(elapsed)&&railClock(s,wall)<arrival?wall+1:wall
}
export function extendRailLeg(s,now,arrival,seconds){
 const leg=railLegs.find(([,end])=>end===arrival)
 if(!leg||!s.rail||!Number.isSafeInteger(now)||now<s.time||!Number.isFinite(seconds))return
 // A route may be replanned while the crane is still moving. Only stretch
 // the running time after departure, never the crane animation or its lifts.
 const departure=Math.max(now,railArrival(s,leg[0]))
 const current=railArrival(s,arrival)
 if(departure>=current||seconds<=(current-departure)/1000)return
 const {rail}=s
 const elapsed=departure-rail.start
 const ms=Math.floor(seconds*1000)
 const end=elapsed+ms+(ms/1000<seconds?1:0)
 const extra=end-(current-rail.start)
 if(!Number.isSafeInteger(railArrival(s,railSeconds)+extra))return
 const nominal=railTime(rail,elapsed,'elapsed','nominal')
 // Keep the part already travelled and shift any later scheduled detours.
 const previous=rail.timing??[]
 rail.timing=previous.filter(p=>p.elapsed<elapsed)
 rail.timing.push({nominal,elapsed},{nominal:arrival*1000,elapsed:end})
 for(const p of previous)if(p.nominal>arrival*1000){
  rail.timing.push({nominal:p.nominal,elapsed:p.elapsed+extra})
 }
}
export function validRailTiming(rail){
 if(rail.timing===undefined)return true
 if(!Array.isArray(rail.timing)||!rail.timing.length)return false
 let nominal=0,elapsed=0
 for(const point of rail.timing){
  if(!Number.isFinite(point?.nominal)||point.nominal<=nominal||
     !Number.isSafeInteger(point.elapsed)||point.elapsed<=elapsed)return false
  const extra=(point.elapsed-elapsed)-(point.nominal-nominal)
  if(extra<0||extra>0&&!railLegs.some(([from,to])=>nominal>=from*1000&&point.nominal<=to*1000))return false
  nominal=point.nominal;elapsed=point.elapsed
 }
 return railLegs.some(([,to])=>nominal===to*1000)
}
export function freightCount(a){
 return Math.min(4,Math.floor(a/2))-unloadTimes.filter(at=>a>=at).length
}
function freight(s,next,delta){
 const sites=railSites(s)
 if(!sites)return
 const level=sites[0].level
 const rail=s.rail??={start:s.time,load:level}
 const period=railSeconds*1000
 // Integrate production only during loading. Hold the batch size constant
 // through upgrades and process full offline journeys in one calculation.
 function account(a,b,n){
  delta[3]-=(Math.min(8,b)-Math.min(8,a))*n/2
  for(const [i,at] of unloadTimes.entries())if(a<at&&b>=at){
   if(i<2)delta[i]+=2*n
   else delta[3]+=n
  }
 }
 const end=railArrival(s,railSeconds)
 account(railClock(s,s.time),railClock(s,next),rail.load)
 if(next<end)return
 const trips=Math.floor((next-end)/period)
 account(0,railSeconds,trips*level)
 rail.start=end+trips*period
 delete rail.timing
 delete rail.detour
 rail.load=level
 account(0,railClock(s,next),level)
}

// A trade run exchanges stock for construction time. The only trading brig
// cannot be in two places at once. The starter boat is always available.
export const tradeRoutes=[
 {id:0,minutes:20,reward:4,goods:[70,0,45,0]},
 {id:5,minutes:75,reward:16,goods:[0,115,75,30]},
 {id:11,minutes:180,reward:45,goods:[145,100,100,120]}
]
export const cargoCost=(s,route)=>tradeRoutes[route].goods.map(v=>v*s.land)
export function tradeRemaining(s){
 if(!s.voyage)return 0
 return Math.max(0,s.voyage.start+tradeRoutes[s.voyage.route].minutes*60000-s.time)
}
export function dispatch(s,i,test=false){
 if(!Number.isInteger(i)||!tradeRoutes[i])return 'Onbekende bestemming'
 if(s.voyage)return 'Handelsbrik bezet'
 if(!s.fleet?.includes(0))return 'Bouw eerst een handelsbrik'
 if(!s.won.includes(tradeRoutes[i].id))return 'Bevrijd eerst dit eiland'
 if(!pay(s,cargoCost(s,i),test))return 'Onvoldoende voorraad'
 s.voyage={route:i,start:s.time}
}
export function unloadTrade(s,test=false){
 if(!s.voyage||(!test&&tradeRemaining(s)>0))return
 const {reward}=tradeRoutes[s.voyage.route]
 s.credit=(s.credit||0)+reward*60000
 delete s.voyage
 return reward
}
