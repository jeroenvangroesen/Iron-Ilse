import {cells,plots,harbor,railSites} from './rules.js'

// Measure along the ground, before the island's isometric projection.
export const railSlope=62/104
const railLength=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)/railSlope)
export const gauge=22

// Junctions are corners of the isometric plots. The diagonal edges are
// permanent rights of way. A straight crossing is legal only on empty land.
export function planRail(s){
 const sites=railSites(s)
 if(!sites)return null
 const occupied=new Set(s.buildings.map(b=>cells[b.cell]).map(c=>c.x+','+c.y))
 const dock=harbor(s.land)
 const vertices=new Map()
 function node(x,y){
  const key=x+','+y
  if(!vertices.has(key))vertices.set(key,{x,y,id:vertices.size,edges:[]})
  return vertices.get(key)
 }
 const stops=sites.map(b=>{
  const c=cells[b.cell]
  return node(c.x,c.y+62)
 })
 for(const {x,y} of plots(s.land)){
  node(x-104,y);node(x+104,y);node(x,y-62);node(x,y+62)
 }
 // Connect the dock to the island's south-east boundary on the same lattice.
 // Reserve room on the pier for a straight unloading berth, the engine
 // beyond it and a buffer. No part of the track crosses the harbour sprite.
 const east=Math.floor((dock.x-780-265)/104)
 let south=Math.floor((dock.y-460-95)/62)
 if((east+south)%2===0)south--
 const quay=node(780+east*104,460+south*62)
 stops.push(quay)
 for(let i=1;i<=Math.min(east,south);i++)node(quay.x-104*i,quay.y-62*i)
 for(const p of vertices.values()){
  for(const [x,y] of [[104,62],[104,-62],[208,0]]){
   const q=vertices.get((p.x+x)+','+(p.y+y))
   if(!q||(!y&&occupied.has((p.x+104)+','+p.y)))continue
   p.edges.push(q);q.edges.push(p)
  }
 }
 // Search all three legs together. Remember the arrival direction so a
 // stop cannot force an immediate U-turn or fold the engine over its wagon.
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const queue=[],best=new Map()
 function enqueue(p,prev,cost,stage){
  if(p===stops[stage+1])stage++
  const key=[stage,p.id,prev?.p.id].join('/')
  if(cost>=(best.get(key)??Infinity))return
  best.set(key,cost)
  const score=cost+(stage===3?0:dist(p,stops[stage+1]))
  let lo=0,hi=queue.length
  while(lo<hi){
   const mid=(lo+hi)>>1
   if(queue[mid].score>score)lo=mid+1
   else hi=mid
  }
  queue.splice(lo,0,{p,prev,cost,stage,key,score})
 }
 enqueue(stops[0],null,0,0)
 let end
 while(queue.length){
  const state=queue.pop(),{p,prev,cost,stage,key}=state
  if(cost>best.get(key))continue
  if(stage===3){end=state;break}
  for(const q of p.edges){
   if(q===prev?.p||q===quay&&stage!==2)continue
   // Keep the rear bogie on clear track when loading at the first stop.
   if(!prev&&q.y===p.y&&occupied.has((p.x+(p.x-q.x)/2)+','+p.y))continue
   // The flat shortcut through an empty plot must never create a
   // switchback sharper than 90 degrees on the actual ground plane.
   if(prev&&(p.x-prev.p.x)*(q.x-p.x)+(p.y-prev.p.y)*(q.y-p.y)/(railSlope*railSlope)<-1e-6)continue
   const len=dist(p,q)
   const dot=prev?((p.x-prev.p.x)*(q.x-p.x)+(p.y-prev.p.y)*(q.y-p.y))/(dist(prev.p,p)*len):1
   enqueue(q,state,cost+len+(stage!==prev?.stage?140:55)*(1-dot)+(dot<0?90:0),stage)
  }
 }
 if(!end)throw Error('Geen spoorverbinding met de haven')
 const route=[]
 for(let step=end;step;step=step.prev)route.push(step)
 route.reverse()
 const points=[],marks=[0]
 let distance=0
 function add(p){
  if(points.length)distance+=railLength(points.at(-1),p)
  points.push({x:p.x,y:p.y,distance})
 }
 const departure=route[0].p,first=route[1].p
 const lead=56/railLength(departure,first)
 distance=-56
 add({x:departure.x+(departure.x-first.x)*lead,y:departure.y+(departure.y-first.y)*lead})
 distance=0;points.push({x:departure.x,y:departure.y,distance})
 route.push({p:{x:quay.x+68,y:quay.y}})
 for(let i=1;i<route.length;i++){
  const {p,prev,stage}=route[i],next=route[i+1]?.p
  if(!next){add(p);marks.push(distance);break}
  const radius=stage!==prev.stage?26:35
  const inset=q=>({x:p.x+(q.x-p.x)*radius/railLength(q,p),y:p.y+(q.y-p.y)*radius/railLength(q,p)})
  const a=inset(prev.p),b=inset(next)
  for(let j=0;j<=8;j++){
   const t=j/8,u=1-t
   add({x:u*u*a.x+2*t*u*p.x+t*t*b.x,y:u*u*a.y+2*t*u*p.y+t*t*b.y})
   if(j===4&&stage!==prev.stage&&stage!==3)marks.push(distance)
  }
 }
 add({x:quay.x+68+170,y:quay.y})
 function at(d){
  let lo=0,hi=points.length-1
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(points[mid].distance<d)lo=mid
   else hi=mid
  }
  const a=points[lo],b=points[hi],f=Math.max(0,Math.min(1,(d-a.distance)/(b.distance-a.distance)))
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
 }
 return {points,marks,at,stops:marks.map(at),dock}
}

// Both axles sit on the rail centreline. Use the chord between them for
// the rigid vehicle instead of stretching a flat side view around a corner.
function carriage(rail,d,axle){
 const a=rail.at(d-axle),b=rail.at(d+axle)
 const l=railLength(a,b)||1
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,ux:(b.x-a.x)/l,uy:(b.y-a.y)/l/railSlope}
}
export function localRail(p,along,across=0,z=0){
 return {x:p.x+p.ux*along-p.uy*across,y:p.y+railSlope*(p.uy*along+p.ux*across),z}
}
export function rollingStock(rail,d){
 const car=carriage(rail,d,25)

 // Allow the drawbar to pivot through a tight bend. Pick the first
 // point where the complete engine can stand clear of the freight bed.
 let step=94
 let engine=carriage(rail,d+step,29)
 for(let i=0;i<5;i++){
  const dx=engine.x-car.x,dy=(engine.y-car.y)/railSlope
  const dot=car.ux*engine.ux+car.uy*engine.uy
  const across=Math.abs(car.ux*engine.uy-car.uy*engine.ux)
  const wagonGap=dx*car.ux+dy*car.uy-38-48*dot-17*across
  const locoGap=dx*engine.ux+dy*engine.uy-48-38*dot-17*across
  const gap=Math.max(wagonGap,locoGap)
  if(gap>=2)break
  step+=Math.min(14,2.1-gap)
  engine=carriage(rail,d+step,29)
 }
 return {car,engine}
}

function railClearance(points,pos){
 let min=Infinity
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  const x=b.x-a.x,y=(b.y-a.y)/railSlope
  const t=Math.max(0,Math.min(1,((pos.x-a.x)*x+(pos.y-a.y)/railSlope*y)/(x*x+y*y||1)))
  min=Math.min(min,Math.hypot(pos.x-a.x-t*x,(pos.y-a.y)/railSlope-t*y))
 }
 return min
}
// Decide once when laying the route, never when the first load arrives.
// Test both sides of the siding, including the return track around bends.
export function stationSites(rail){
 const built=[]
 for(const [index,d] of rail.marks.entries()){
  const berth=carriage(rail,d,25)
  let best
  for(const side of [-1,1])for(const end of [-1,1])for(const offset of [50,65]){
   const mast=localRail(berth,end*66,side*offset)
   const pad=localRail(berth,end*29,side*offset)
   if(index===3&&(mast.x<berth.x||mast.y>berth.y))continue
   const gap=railClearance(rail.points,mast)
   const edge=railClearance(rail.points,pad)
   const dx=mast.x-berth.x,dy=mast.y-berth.y
   const score=10*Math.min(0,gap-42)+6*Math.min(0,edge-38)
    -Math.abs(dx+64)*.28-Math.abs(dy+30)-.15*offset
    -built.reduce((n,site)=>n+Math.max(0,116-railLength(site.mast,mast)),0)
   if(!best||score>best.score)best={mast,pad,berth,index,score}
  }
  built.push(best)
 }
 return built
}
