import {cells} from './rules.js?v=081'

// Scene time starts when the village becomes visible. A house order has
// its own clock, which keeps running when the player leaves or reloads.
const cartStart=new WeakMap()
export function cartTrip(village,shipment,now,covered=false){
 if(shipment!=null)cartStart.set(village,shipment)
 else if(covered||!cartStart.has(village))cartStart.set(village,now)
 const elapsed=Math.max(0,now-cartStart.get(village))%20000/1000
 // Wait until unloading has finished before turning around.
 const leg=elapsed<10?0:elapsed<14.65?1:elapsed<17?2:3
 const start=[3.6,10,14.65,17][leg],end=[7,14,17,20][leg]
 const progress=Math.max(0,Math.min(1,(elapsed-start)/(end-start)))
 const cargo=elapsed>=3.6&&elapsed<7?1:elapsed>=10&&elapsed<14?2:0
 return {elapsed,leg,progress,cargo}
}

// In plot coordinates each isometric footprint is an axis-aligned square.
// Leave a narrow continuous walkway between adjoining plots.
const radius=.92
const plotPoint=({x,y})=>[x/104+y/62,x/104-y/62]
const screenPoint=([u,v])=>({x:(u+v)*52,y:(u-v)*31})
const walkDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

function crosses(a,b,center){
 let enter=0,exit=1
 for(let k=0;k<2;k++){
  const start=a[k]-center[k],delta=b[k]-a[k]
  if(Math.abs(delta)<1e-8){
   if(Math.abs(start)>=radius-1e-8)return false
   continue
  }
  const lo=(-radius-start)/delta,hi=(radius-start)/delta
  enter=Math.max(enter,Math.min(lo,hi))
  exit=Math.min(exit,Math.max(lo,hi))
 }
 return enter+1e-8<exit
}

// If a plot is built on top of a walker, move them to its nearest free edge.
function outside(point,centers){
 const p=plotPoint(point)
 for(const c of centers){
  const k=Math.abs(p[0]-c[0])>Math.abs(p[1]-c[1])?0:1
  if(Math.abs(p[k]-c[k])<radius-1e-8){
   p[k]=c[k]+(Math.sign(p[k]-c[k])||1)*radius
   return screenPoint(p)
  }
 }
 return point
}

export function walkingRoute(from,to,obstacles){
 const centers=obstacles.map(plotPoint)
 const nodes=[outside(from,centers),to]
 for(const [u,v] of centers)for(const du of [-radius,radius])for(const dv of [-radius,radius]){
  nodes.push(screenPoint([u+du,v+dv]))
 }
 const points=nodes.map(plotPoint)
 const cost=nodes.map(()=>Infinity),parent=[],visited=new Set()
 cost[0]=0
 // A* over visible corners. Adjacent steps never cut across a footprint.
 while(true){
  let current=-1,best=Infinity
  for(let i=0;i<nodes.length;i++){
   if(visited.has(i))continue
   const score=cost[i]+walkDistance(nodes[i],to)
   if(score<best){best=score;current=i}
  }
  if(current===-1)throw Error('Geen vrij pad naar werkplek')
  if(current===1)break
  visited.add(current)
  for(let j=1;j<nodes.length;j++){
   if(visited.has(j))continue
   const next=cost[current]+walkDistance(nodes[current],nodes[j])
   if(next>=cost[j]||centers.some(c=>crosses(points[current],points[j],c)))continue
   cost[j]=next
   parent[j]=current
  }
 }
 const route=[]
 for(let i=1;i!==undefined;i=parent[i])route.push(nodes[i])
 return route.reverse()
}

export function walk(worker,goal,buildings,dt,network=null){
 const key=network?goal:[goal.x,goal.y,...buildings.map(b=>b.cell)].join('/')
 if(key!==worker.key||network!==worker.network){
  const route=network?network.rejoin(worker,goal):walkingRoute(worker,goal,buildings.map(b=>cells[b.cell]))
  const start=route[0]
  // Stay put if a wall has actually isolated this worker. A newly placed
  // building may also displace a worker to the nearest free plot edge.
  if(start){
   worker.x=start.x;worker.y=start.y;route.shift()
  }
  Object.assign(worker,{key,network,route})
 }
 let remaining=125*dt
 while(worker.route.length){
  const next=worker.route[0],distance=walkDistance(worker,next)
  const dx=next.x-worker.x
  if(Math.abs(dx)>.01)worker.face=Math.sign(dx)
  if(distance>remaining){
   worker.x+=dx*remaining/distance
   worker.y+=(next.y-worker.y)*remaining/distance
   return true
  }
  remaining-=distance
  worker.x=next.x;worker.y=next.y
  worker.route.shift()
 }
 return false
}
