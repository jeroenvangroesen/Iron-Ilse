import {cells,islandScale,wallEdges} from './rules.js?v=081'

// Four steps along each half-axis of a plot. In this grid the isometric
// footprints have integer corners, even where adjoining plots share a path.
export function planRoads(s,rail=null){
 const scale=islandScale(s.land)
 const rx=465*scale+135,ry=233*scale+80
 const width=Math.ceil(rx/26),height=Math.ceil(ry/15.5),stride=2*width+3
 const index=(x,y)=>(y+height+1)*stride+x+width+1
 const nodes=[],track=[]
 for(let y=-height;y<=height;y++)for(let x=-width;x<=width;x++){
  if((x*26/rx)**2+(y*15.5/ry)**2>1)continue
  const id=index(x,y)
  nodes[id]={id,x,y,point:{x:780+x*26,y:460+y*15.5},links:[]}
 }
 const at=({x,y})=>[(x-780)/26,(y-460)/15.5]
 const centres=s.buildings.map(b=>at(cells[b.cell]))
 for(const [x,y] of centres){
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   if(Math.abs(i)+Math.abs(j)<4)nodes[index(x+i,y+j)]=null
  }
 }
 // Remove the swept width of an obstacle. Work in the unprojected plane
 // so a diagonal track gets the same clearance as a horizontal siding.
 function exclude([x,y],[u,v],r,opening=false,railbed=false){
  const dx=u-x,dy=v-y
  for(let i=Math.max(-width,Math.ceil(Math.min(x,u)-r));i<=Math.min(width,Math.max(x,u)+r);i++){
   for(let j=Math.max(-height,Math.ceil(Math.min(y,v)-r));j<=Math.min(height,Math.max(y,v)+r);j++){
    if(opening&&2*i===x+u&&2*j===y+v)continue
    const t=Math.max(0,Math.min(1,((i-x)*dx+(j-y)*dy)/(dx*dx+dy*dy||1)))
    const distance=(i-x-t*dx)**2+(j-y-t*dy)**2
    if(distance>=r*r)continue
    const id=index(i,j)
    if(railbed&&(nodes[id]||track[id])&&distance<(track[id]?.distance??Infinity)){
     track[id]={dx,dy,distance}
    }
    nodes[id]=null
   }
  }
 }
 const walls=Object.entries(s.walls||{})
 if(walls.length){
  const edges=wallEdges(s.land)
  for(const [key,kind] of walls){
   if(!edges.has(key))continue
   const [a,b]=edges.get(key).map(([x,y])=>at({x,y}))
   if(kind==='trap'){
    const c=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    exclude(c,c,1.3)
   }else exclude(a,b,.8,kind==='gate')
  }
 }
 if(rail){
  for(const {mast,pad} of rail.stations||[]){
   exclude(at(mast),at(mast),30/26)
   exclude(at(pad),at(pad),34/26)
  }
  for(let i=1;i<rail.points.length;i++)exclude(at(rail.points[i-1]),at(rail.points[i]),36/26,false,true)
 }
 const directions=[1,-1,stride,-stride,stride+1,stride-1,-stride+1,-stride-1]
 for(const n of nodes)if(n){
  for(const d of directions)if(nodes[n.id+d])n.links.push(nodes[n.id+d])
 }
 // A rail loop can cut a peninsula off entirely. Only offer an underpass
 // between otherwise separate parts of the island, perpendicular to a
 // single track. The buried section must be clear of walls and buildings.
 for(const n of nodes)if(n&&!n.region){
  const region=[n]
  n.region=region
  for(const p of region)for(const q of p.links)if(!q.region){
   q.region=region;region.push(q)
  }
 }
 if(rail)for(const n of nodes)if(n){
  for(const d of [1,stride,stride+1,stride-1]){
   let i=n.id+d,best
   while(track[i]){
    if(!best||track[i].distance<best.distance)best=track[i]
    i+=d
   }
   const q=nodes[i]
   if(!q||!best||best.distance>.52||n.region===q.region)continue
   const x=q.x-n.x,y=q.y-n.y,len=Math.hypot(x,y)
   if(len>4.5||Math.abs(x*best.dx+y*best.dy)>.28*len*Math.hypot(best.dx,best.dy))continue
   n.passages??=[];n.passages.push(q)
   q.passages??=[];q.passages.push(n)
  }
 }
 const yardX=-480*scale+64
 let yardNode,score=Infinity
 for(const n of nodes){
  if(!n)continue
  // Leave room for the fallen tree and its stump to the west of the cart.
  if(!nodes[n.id-1]||!nodes[n.id-2]||!nodes[n.id-3])continue
  const value=3*(n.x*26-yardX)**2+(n.y*15.5-35)**2+1500*Math.max(0,40-n.region.length)
  if(value<score){score=value;yardNode=n}
 }
 const yard=yardNode.point,forest={x:yard.x-64,y:yard.y-9}
 const reachable=new Set([yardNode.region])
 for(const region of reachable)for(const n of region){
  if(n.passages)for(const p of n.passages)reachable.add(p.region)
 }
 const tree=new Set([yardNode]),doors=new Map()
 let minX=yardNode.x,maxX=minX,minY=yardNode.y,maxY=minY
 // A single multi-source search joins a doorstep to its nearest street.
 // Only the new branch becomes a road. Existing streets are never retraced,
 // including on the way back from a delivery or by another household.
 const candidates=centres.map(([x,y])=>{
  const list=[]
  for(let j=4;j>=-4;j--)for(const i of new Set([4-Math.abs(j),Math.abs(j)-4])){
   const n=nodes[index(x+i,y+j)]
   if(n&&reachable.has(n.region))list.push({n,cost:(4-j)*17})
  }
  return list
 })
 let search=0
 function connect(starts){
  search++
  const queue=[]
  function offer(n,cost,prev){
   if(n.search===search&&n.cost<=cost)return
   n.search=search;n.cost=cost
   // Admissible distance to the bounding box of the road network.
   const x=Math.max(0,minX-n.x,n.x-maxX),y=Math.max(0,minY-n.y,n.y-maxY)
   const priority=cost+10*Math.max(x,y)+4*Math.min(x,y)
   let lo=0,hi=queue.length
   while(lo<hi){
    const mid=(lo+hi)>>1
    if(queue[mid].priority>priority)lo=mid+1
    else hi=mid
   }
   queue.splice(lo,0,{n,cost,prev,priority})
  }
  for(const {n,cost} of starts)offer(n,cost)
  while(queue.length){
   const step=queue.pop(),{n,cost,prev}=step
   if(n.cost<cost)continue
   if(tree.has(n))return step
   for(const q of n.links){
    const d=q.id-n.id
    const turn=prev&&n.id-prev.n.id!==d
    offer(q,cost+(q.x===n.x||q.y===n.y?10:14)+(turn?7:0),step)
   }
   if(n.passages)for(const q of n.passages)offer(q,cost+5000,step)
  }
 }
 const pending=new Set(s.buildings.keys())
 const saw=s.buildings.find(o=>o.type===1&&o.level)||s.buildings[0]
 while(pending.size){
  let next,best=Infinity
  if(tree.size===1&&pending.has(s.buildings.indexOf(saw)))next=s.buildings.indexOf(saw)
  else for(const i of pending){
   const [x,y]=centres[i]
   for(const n of tree){
    const distance=(x-n.x)**2+(y+4-n.y)**2
    if(distance<best){best=distance;next=i}
   }
  }
  pending.delete(next)
  let step=connect(candidates[next])
  if(!step)continue
  while(step.prev){
   step.prev.n.parent=step.n
   step=step.prev
   tree.add(step.n)
   minX=Math.min(minX,step.n.x);maxX=Math.max(maxX,step.n.x)
   minY=Math.min(minY,step.n.y);maxY=Math.max(maxY,step.n.y)
  }
  doors.set(s.buildings[next],step.n.point)
 }
 function route(a,b){
  if(!a||!b)return []
  const from=nodes[index(...at(a))],to=nodes[index(...at(b))]
  if(!tree.has(from)||!tree.has(to))return []
  const path=new Set()
  for(let n=from;n;n=n.parent)path.add(n)
  const tail=[]
  let fork=to
  while(!path.has(fork)){tail.push(fork.point);fork=fork.parent}
  const out=[]
  for(const n of path){
   out.push(n.point)
   if(n===fork)break
  }
  return out.concat(tail.reverse())
 }
 // Within a work yard the occupants spread out along the accessible
 // frontage. Steps between the street and a workbench stay on the edge
 // of that plot and are not another permanent road.
 const posts=new Map(),approach=new Map()
 for(const [b,door] of doors){
  const [x,y]=centres[s.buildings.indexOf(b)]
  const stages=[[nodes[index(...at(door))]]]
  const seen=new Set(stages[0])
  for(const trail of stages){
   for(const n of trail.at(-1).links){
    if(seen.has(n)||n.y<y||Math.abs(n.x-x)+n.y-y!==4)continue
    seen.add(n);stages.push([...trail,n])
   }
  }
  // A loading apron can leave only the side corner free. Keep a second
  // workspace around that corner instead of stacking both workers there.
  if(stages.length===1&&(b.type===1||b.type===2)){
   const corner=stages[0][0]
   const side=corner.links.find(n=>n.y===y-1&&Math.abs(n.x-x)===3)
   if(side)stages.push([corner,side])
  }
  posts.set(b,[-3,2,-1].map(side=>{
   let best,score=Infinity
   for(const path of stages){
    const n=path.at(-1)
    const penalty=Math.abs(n.x-x-side)+(n.y===y?4:0)
    if(penalty<score){score=penalty;best=path}
   }
   if(!best)return
   stages.splice(stages.indexOf(best),1)
   const goal={...best.at(-1).point}
   approach.set(goal,best.map(n=>n.point))
   return goal
  }))
 }
 const tunnels=[]
 function underRail(a,b){
  if(!tunnels.some(pair=>pair.includes(a)&&pair.includes(b)))tunnels.push([a,b])
 }
 // Rejoin a street after the village changes, including while walking.
 // Others may have built on the old road or moved the worker's destination.
 function rejoin(pos,goal){
  if(pos.x===goal.x&&pos.y===goal.y)return [goal]
  let start,nearest=Infinity
  const [x,y]=at(pos)
  // A new bend may cover the former workbench. Consider both shoulders
  // so we can step off on the side that still has a path to the village.
  const onTrack=track[index(Math.round(x),Math.round(y))]
  const shoulders=[]
  for(const n of nodes){
   if(!n)continue
   const d=(n.x-x)**2+(n.y-y)**2
   if(d<nearest){start=n;nearest=d}
   if(onTrack&&d<=5)shoulders.push({n,cost:d*100})
  }
  let step=connect(shoulders.length?shoulders:[{n:start,cost:0}])
  if(!step)return []
  const finish=approach.get(goal)||[goal]
  const path=route(step.n.point,finish[0])
  if(!path.length)return []
  while(step.prev){
   // A worker can be left inside a rail loop with no buildings and thus
   // no existing street. Use a legal underpass for the trip back out.
   if(step.n.passages?.includes(step.prev.n))underRail(step.n.point,step.prev.n.point)
   step=step.prev
   path.unshift(step.n.point)
  }
  // Preserve a fractional step unless the old position has been built
  // over, in which case resume at the nearest unobstructed edge.
  if(!onTrack&&nearest>0&&nearest<=.51&&!centres.some(([u,v])=>Math.abs(u-x)+Math.abs(v-y)<4-1e-8)){
   path.unshift({x:pos.x,y:pos.y})
  }
  return path.concat(finish.slice(1))
 }
 // Join straight runs into one texture, including opposite arms of a fork.
 const streets=[]
 for(const n of tree){
  if(!n.parent)continue
  const d=n.parent.id-n.id
  if(n.passages?.includes(n.parent)){
   underRail(n.point,n.parent.point)
   continue
  }
  if(nodes[n.id-d]?.parent===n)continue
  let end=n.parent
  while(end.parent?.id===end.id+d)end=end.parent
  streets.push([n.point,end.point])
 }
 return {streets,tunnels,doors,posts,route,rejoin,forest,yard,mill:doors.get(saw),saw}
}
