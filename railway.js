import {cells,plots,harbor,railSites} from './rules.js'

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
 const east=Math.floor((dock.x-780-130)/104)
 let south=Math.round((dock.y-460-52)/62)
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
  if(points.length)distance+=dist(points.at(-1),p)
  points.push({x:p.x,y:p.y,distance})
 }
 add(route[0].p)
 for(let i=1;i<route.length;i++){
  const {p,prev,stage}=route[i],next=route[i+1]?.p
  if(!next){add(p);marks.push(distance);break}
  const inset=q=>({x:p.x+(q.x-p.x)*24/dist(q,p),y:p.y+(q.y-p.y)*24/dist(q,p)})
  const a=inset(prev.p),b=inset(next)
  for(let j=0;j<=8;j++){
   const t=j/8,u=1-t
   add({x:u*u*a.x+2*t*u*p.x+t*t*b.x,y:u*u*a.y+2*t*u*p.y+t*t*b.y})
   if(j===4&&stage!==prev.stage)marks.push(distance)
  }
 }
 add({x:quay.x+145,y:quay.y})
 function at(d){
  let lo=0,hi=points.length-1
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(points[mid].distance<d)lo=mid
   else hi=mid
  }
  const a=points[lo],b=points[hi],f=Math.min(1,(d-a.distance)/(b.distance-a.distance))
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
 }
 return {points,marks,at,stops:marks.map(at),dock}
}
