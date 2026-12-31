import {cells,plots,harbor,railSites} from './rules.js?v=081'

// Measure along the ground, before the island's isometric projection.
export const railSlope=62/104
const railLength=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)/railSlope)
export const gauge=22

// All dimensions are measured in the flat ground plane, before projection.
// The masonry occupies the inner diamond. Eaves, grass and the feathered
// shoulder of a foundation lie outside that solid footprint.
const core=76
// Include the cowcatcher, cab roof, rear buffers and wagon drawbar.
const coaches=[{half:54,width:19,axle:29},{half:42,width:19,axle:25}]

// Separating axes of the two rectangles: the train longitudinal/lateral
// directions and the two 45-degree plot diagonals. The result is the largest
// centred diamond that this particular pose leaves unobstructed.
function diamondRoom(p,c,half,width){
 const x=c.x-p.x,y=(c.y-p.y)/railSlope,u=p.ux,v=p.uy
 const scale=Math.max(Math.abs(u),Math.abs(v))
 const a=(Math.abs(x*u+y*v)-half)/scale,b=(Math.abs(x*v-y*u)-width)/scale
 const plus=Math.abs(x+y)-half*Math.abs(u+v)-width*Math.abs(u-v)
 const minus=Math.abs(x-y)-half*Math.abs(u-v)-width*Math.abs(u+v)
 return Math.max(a,b,plus,minus)
}
function railSampler(points){
 return d=>{
  let lo=0,hi=points.length-1
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(points[mid].distance<d)lo=mid
   else hi=mid
  }
  const a=points[lo],b=points[hi],f=Math.max(0,Math.min(1,(d-a.distance)/(b.distance-a.distance)))
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
 }
}
function arcPoint(u,v,radius,t){
 const a=radius*(1-t)**2,b=radius*t*t
 return {x:v.x*b-u.x*a,y:v.y*b-u.y*a}
}
const corners=[{x:104,y:0},{x:-104,y:0},{x:0,y:62},{x:0,y:-62}]
const bendProfiles=new Map()
// Only a handful of tangent pairs exist on the plot lattice. Compute the
// swept envelopes once, including nose/tail overhang and the inside of a
// bend. Reuse them for every junction, village, relocation and upgrade.
function profiles(u,v){
 const key=[u.x,u.y,v.x,v.y].join(',')
 if(!bendProfiles.has(key)){
  const profiles=[]
  for(const radius of [70,40,30]){
   const points=[]
   function add(p){
    p.distance=points.length?points.at(-1).distance+railLength(points.at(-1),p):0
    points.push(p)
   }
   add({x:-u.x*177,y:-u.y*177})
   for(let j=0;j<=16;j++)add(arcPoint(u,v,radius,j/16))
   add({x:v.x*177,y:v.y*177})
   const arc={at:railSampler(points)}
   const room=corners.map(()=>Infinity)
   for(let d=40;d<points.at(-1).distance-39;d+=2){
    for(const {half,width,axle} of coaches){
     const pose=carriage(arc,d,axle)
     for(let i=0;i<4;i++)room[i]=Math.min(room[i],diamondRoom(pose,corners[i],half,width))
    }
   }
   profiles.push({radius,room})
  }
  bendProfiles.set(key,profiles)
 }
 return bendProfiles.get(key)
}

// Junctions are corners of the isometric plots. The diagonal edges are
// permanent rights of way. A straight crossing is legal only on empty land.
export function planRail(s,constraint=null){
 const sites=railSites(s)
 if(!sites)return null
 const buildings=s.buildings.map(b=>cells[b.cell])
 const occupied=new Set(buildings.map(c=>c.x+','+c.y))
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
 let east=Math.floor((dock.x-780-265)/104)
 let south=Math.floor((dock.y-460-95)/62)
 if((east+south)%2===0)south--
 // On the narrow east shore an outer building may need the neighbouring
 // junction for its platform. Move the quay out one bay in that case.
 if(plots(s.land).some(c=>c.x>780+east*104&&c.y>=460+(south-2)*62)){
  east++;south++
 }
 const quay=node(780+east*104,460+south*62)
 stops.push(quay)
 for(let i=1;i<=Math.min(east,south);i++)node(quay.x-104*i,quay.y-62*i)
 // One bypass beyond the last plots keeps the line connected in a town
 // where every short corner would clip the inside row of houses.
 const shore=vertices.size
 for(const p of [...vertices.values()]){
  if(p===quay)continue
  for(const x of [-104,104])for(const y of [-62,62])node(p.x+x,p.y+y)
 }
 for(const p of vertices.values()){
  p.blocked=corners.map(c=>occupied.has((p.x+c.x)+','+(p.y+c.y)))
  for(const [x,y] of [[104,62],[104,-62],[208,0]]){
   const q=vertices.get((p.x+x)+','+(p.y+y))
   if(!q||(!y&&occupied.has((p.x+104)+','+p.y)))continue
   const len=railLength(p,q)
   p.edges.push({q,u:{x:x/len,y:y/len},len})
   q.edges.push({q:p,u:{x:-x/len,y:-y/len},len})
  }
 }
 // Search through the loading bays in order. When editing a running
 // line, a short sequence of directed edges underneath the train is
 // compulsory. The planner is free to lay new track on both sides.
 const targets=constraint?routeTargets(stops,vertices,constraint):stops.map((p,stop)=>({p,stop}))
 if(!targets)return null
 const last=targets.length-1,queue=[],best=new Map()
 const remaining=Array(targets.length).fill(0)
 for(let i=last-1;i>=0;i--)remaining[i]=remaining[i+1]+railLength(targets[i].p,targets[i+1].p)
 function enqueue(p,prev,cost,stage,u=null,bend=0){
  if(p===targets[stage+1].p)stage++
  const key=[stage,p.id,prev?.p.id].join('/')
  if(cost>=(best.get(key)??Infinity))return
  best.set(key,cost)
  const score=cost+(stage===last?0:railLength(p,targets[stage+1].p)+remaining[stage+1])
  let lo=0,hi=queue.length
  while(lo<hi){
   const mid=(lo+hi)>>1
   if(queue[mid].score>score)lo=mid+1
   else hi=mid
  }
  queue.splice(lo,0,{p,prev,cost,stage,key,score,u,bend})
 }
 enqueue(targets[0].p,null,0,-1)
 let end
 while(queue.length){
  const state=queue.pop(),{p,prev,cost,stage,key}=state
  if(cost>best.get(key))continue
  if(stage===last){end=state;break}
  const hit=stage!==prev?.stage?targets[stage]:null
  for(const {q,u,len} of p.edges){
   if(hit?.next&&q!==hit.next)continue
   if(q===prev?.p||q===quay&&stage!==last-1)continue
   if(q.x>quay.x&&q.y>=quay.y-62)continue
   // Keep the rear bogie on clear track when loading at the first stop.
   if(!prev&&q.y===p.y&&occupied.has((p.x+(p.x-q.x)/2)+','+p.y))continue
   // Enter the terminal siding from the west, never from its buffer.
   if(q===quay&&u.x<0)continue
   const dot=prev?state.u.x*u.x+state.u.y*u.y/(railSlope*railSlope):1
   if(dot<-.001||hit?.radius===0&&dot<.999)continue
   let bend=0,extra=0
   if(dot<.999){
    const choices=profiles(state.u,u)
    const station=hit?.stop!=null
    const safe=choices.find(c=>(hit?.radius==null||c.radius===hit.radius)&&(!station||c.radius<=(dot<.5?30:40))&&c.room.every((r,i)=>!p.blocked[i]||r>core+.5))
    if(!safe)continue
    bend=safe.radius
    extra=(station?270:58)*(1-dot)+(70-bend)*.8
    // Prefer a broad open curve, but retain compact clear bends on infill plots.
    for(let i=0;i<4;i++)if(p.blocked[i])extra+=Math.max(0,78-safe.room[i])*11
   }
   if(q.id>=shore)extra+=125
   // Avoid running a later leg over an earlier one. A single level crossing
   // is less disruptive than reusing a branch or a station approach.
   for(let past=prev;past;past=past.prev)if(past.p===q||past.p===p&&past.prev?.p===q){
    extra+=past.p===p||past.prev?.p===p?850:240
    break
   }
   enqueue(q,state,cost+len+extra,stage,u,bend)
  }
 }
 if(!end&&constraint)return null
 if(!end)throw Error('Geen spoorverbinding met de haven')
 const route=[]
 for(let step=end;step;step=step.prev)route.push(step)
 route.reverse()
 const points=[],marks=[0],curves=[],knots=[]
 function knot(step,radius){
  const hit=step.stage!==step.prev?.stage?targets[step.stage]:null
  knots.push({x:step.p.x,y:step.p.y,distance,radius,stop:hit?.stop})
  if(hit?.stop===1||hit?.stop===2)marks.push(distance)
 }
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
 knot(route[0],0)
 route.push({p:{x:quay.x+68,y:quay.y}})
 for(let i=1;i<route.length;i++){
  const {p,prev,stage}=route[i],next=route[i+1]?.p
  if(!next){add(p);marks.push(distance);break}
  const radius=stage===last?58:route[i+1].bend
  if(!radius){add(p);knot(route[i],0);continue}
  const inset=q=>({x:p.x+(q.x-p.x)*radius/railLength(q,p),y:p.y+(q.y-p.y)*radius/railLength(q,p)})
  const a=inset(prev.p),b=inset(next)
  for(let j=0;j<=16;j++){
   const t=j/16,u=1-t
   add({x:u*u*a.x+2*t*u*p.x+t*t*b.x,y:u*u*a.y+2*t*u*p.y+t*t*b.y})
   if(j===8){
    knot(route[i],radius)
    const dot=route[i].u.x*(next.x-p.x)+route[i].u.y*(next.y-p.y)/(railSlope*railSlope)
    if(dot<.999*railLength(p,next))curves.push({distance,radius,square:dot<.5*railLength(p,next)})
   }
  }
 }
 add({x:quay.x+68+170,y:quay.y})
 const at=railSampler(points)
 return {points,marks,knots,constraint,at,stops:marks.map(at),dock,buildings,yards:sites.map(b=>cells[b.cell]),curves}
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

 // Ease the drawbar open before the nose enters the turn, then close it
 // behind the last axle. Waiting for the bodies to touch causes a sudden
 // jump as the inside corners pass each other on a right-angle bend.
 let stretch=0
 for(const {distance,radius,square} of rail.curves){
  const width=100+radius
  const peak=square?21+(70-radius)*.24:10+(70-radius)*.1
  const t=Math.max(0,1-Math.abs(d+47-distance)/width)
  stretch+=peak*t*t*(3-2*t)
 }
 let step=94+Math.min(31,stretch)
 let engine=carriage(rail,d+step,29)
 for(let i=0;i<8;i++){
  const dx=engine.x-car.x,dy=(engine.y-car.y)/railSlope
  const dot=Math.abs(car.ux*engine.ux+car.uy*engine.uy)
  const across=Math.abs(car.ux*engine.uy-car.uy*engine.ux)
  // Only the rear buffer of the engine faces the wagon. The couplings
  // turn in the space between them rather than forcing the bodies to shear.
  const wagonGap=dx*car.ux+dy*car.uy-40-52*dot-19*across
  const locoGap=dx*engine.ux+dy*engine.uy-52-40*dot-19*across
  const wagonSide=Math.abs(dx*car.uy-dy*car.ux)-19-52*across-19*dot
  const locoSide=Math.abs(dx*engine.uy-dy*engine.ux)-19-40*across-19*dot
  const gap=Math.max(wagonGap,locoGap,wagonSide,locoSide)
  if(gap>=2-1e-7)break
  step+=Math.min(14,2.1-gap)
  engine=carriage(rail,d+step,29)
 }
 return {car,engine}
}

// A siding can be approached more than once. Check every nearby pass of
// both vehicles, with four units of sampling margin at the platform edge.
function passingStock(rail,berth){
 const poses=[]
 for(let d=0;d<=rail.marks[3]+120;d+=4){
  const p=rail.at(d)
  if(Math.abs(p.x-berth.x)>215||Math.abs(p.y-berth.y)>132)continue
  for(const {half,width,axle} of coaches){
   poses.push({...carriage(rail,d,axle),half,width})
  }
 }
 return pos=>{
  let gap=Infinity
  for(const p of poses){
   const dx=pos.x-p.x,dy=(pos.y-p.y)/railSlope
   const x=Math.max(0,Math.abs(dx*p.ux+dy*p.uy)-p.half)
   const y=Math.max(0,Math.abs(dx*p.uy-dy*p.ux)-p.width)
   gap=Math.min(gap,x*x+y*y)
  }
  return Math.sqrt(gap)
 }
}

// Lay the mast and loading apron once per layout. Prefer open ground next
// to the workshop, keeping a clear sweep from the apron to the freight bed.
// In a town built right up to the track, use the workshop's own loading bay.
export function stationSites(rail){
 const built=[]
 for(const [index,d] of rail.marks.entries()){
  const berth=carriage(rail,d,25)
  if(index===3){
   built.push({index,berth,mast:localRail(berth,67,-59),pad:localRail(berth,19,-64)})
   continue
  }
  const yard=rail.yards[index]
  const clearance=passingStock(rail,berth)
  const plots=rail.buildings.filter(c=>Math.abs(c.x-berth.x)<242&&Math.abs(c.y-berth.y)<148)
  const towers=[],aprons=[]
  for(let i=0;i<24;i++)for(const r of [52,59,65,78,91,104]){
   const angle=Math.PI*i/12
   const x=r*Math.cos(angle),y=r*Math.sin(angle)
   const pos={x:berth.x+x,y:berth.y+y*railSlope}
   const gap=clearance(pos)
   if(gap<20)continue
   let room=Infinity,front=Infinity
   for(const c of plots){
    const edge=Math.abs(c.x-pos.x)+Math.abs((c.y-pos.y)/railSlope)-core
    if(c===yard)front=edge
    else room=Math.min(room,edge)
   }
   for(const site of built){
    room=Math.min(room,railLength(site.mast,pos)-19,railLength(site.pad,pos)-31)
   }
   function cost(rad){
    const reserve=rad*Math.SQRT2
    return Math.max(0,reserve+4-room)*80+Math.max(0,reserve+4-front)*3+
     Math.max(0,yard.y+15-pos.y)*6+Math.max(0,gap-55)*.12
   }
   if(r<=91)towers.push({pos,x,y,front,cost:cost(16)+Math.hypot(x+66,y+50)*.25+(y>0?32:0)})
   if(gap>=34)aprons.push({pos,x,y,front,cost:cost(31)+Math.hypot(x+35,y+52)*.19})
  }
  // Even at a crossing on a fully enclosed plot the workshop has a
  // recessed loading bay. Both fittings fit inside its reserved diamond.
  let best={mast:{x:yard.x-20,y:yard.y+18},pad:{x:yard.x+16,y:yard.y+1},
   berth,index,cost:760,attached:true}
  for(const tower of towers)for(const apron of aprons){
   const dx=tower.x-apron.x,dy=tower.y-apron.y
   const length=Math.hypot(dx,dy)
   if(length>91||Math.hypot(Math.max(0,Math.abs(dx)-21),Math.max(0,Math.abs(dy)-23))<16)continue
   const angle=(dx*tower.x+dy*tower.y)/(length*Math.hypot(tower.x,tower.y))
   const cost=tower.cost+apron.cost+(length-43)*.45+Math.max(0,.35-angle)*65
   if(cost<best.cost)best={mast:tower.pos,pad:apron.pos,berth,index,cost,attached:tower.front<23||apron.front<43}
  }
  built.push(best)
 }
 return built
}

function routeTargets(stops,vertices,{section,leg,straightIn,approach}){
 const via=section.map(k=>({p:vertices.get(k.x+','+k.y),original:k.stop}))
 if(via.some(v=>!v.p))return
 for(let i=0;i<via.length-1;i++){
  via[i].next=via[i+1].p
  if(i)via[i].radius=section[i].radius
 }
 const front=[],tail=[]
 // A stop on the protected part of the track can still be visited there.
 // A relocated stop must be reached before or after it, never on a second
 // visit at the same coordinates on the wrong side of the current train.
 for(let stop=leg;stop>=0;stop--){
  const same=via.find(v=>v.original===stop&&v.p===stops[stop])
  if(!front.length&&same)same.stop=stop
  else front.unshift({p:stops[stop],stop})
 }
 for(let stop=leg+1;stop<4;stop++){
  const same=via.find(v=>v.original===stop&&v.p===stops[stop])
  if(!tail.length&&same)same.stop=stop
  else tail.push({p:stops[stop],stop})
 }
 if(straightIn&&front.length)via[0].radius=0
 if(approach&&tail.length&&tail.at(-1).stop===3){
  const near=vertices.get(approach.x+','+approach.y)
  const previous=tail.at(-2)??via.at(-1)
  if(near&&previous.p!==near)tail.splice(-1,0,{p:near,next:stops[3]})
 }
 return [...front,...via,...tail]
}

// Midpoints lie on straight rail, beyond even the broadest fillets. A
// midpoint is therefore an exact linear reference across a layout change.
function edgeDistance(line,i){
 const a=line.knots[i],b=line.knots[i+1]
 if(!i)return railLength(a,b)/2
 // Follow the sampled arc to the outgoing tangent, not its chord.
 const corner=line.points.findIndex(p=>p.distance===a.distance)
 const tangent=line.points[corner+(a.radius?8:0)]
 return tangent.distance+railLength(a,b)/2-railLength(a,tangent)
}

function positionOn(line,section,offset,leg,stock){
 for(let i=0;i+section.length<=line.knots.length;i++){
  if(!section.every((q,j)=>q.x===line.knots[i+j].x&&q.y===line.knots[i+j].y))continue
  const d=edgeDistance(line,i)+offset
  if(d<line.marks[leg]-.00001||d>line.marks[leg+1]+.00001)continue
  if(sameTrain(stock,rollingStock(line,d)))return d
 }
}
export function sameTrain(stock,other){
 for(const name of ['car','engine']){
  const a=stock[name],b=other[name]
  if(railLength(a,b)>.00001||Math.hypot(a.ux-b.ux,a.uy-b.uy)>1e-6)return false
 }
 return true
}

export function rerouteRail(s,current,train){
 const base=planRail(s)
 const {knots,marks}=current,{d,stock}=train
 const leg=train.leg===3?(d>=marks[2]?2:d>=marks[1]?1:0):train.leg
 // The coupling is affected by bends up to 170 units either side of
 // d+47, beyond both axles. Anchor through those switches as well.
 let left=0,right=knots.length-1
 while(left+1<right&&knots[left+1].distance<d-130)left++
 while(right>left+1&&knots[right-1].distance>d+225)right--
 const section=knots.slice(left,right+1)
 const offset=d-edgeDistance(current,left)
 function accept(line){
  if(!line)return
  const q=positionOn(line,section,offset,leg,stock)
  if(q==null)return
  return {line,d:q,base}
 }
 const direct=accept(base)
 if(direct)return direct
 const lock={section,leg,straightIn:left===0&&d<=130}
 // Prefer the normal quay approach. As soon as the engine and wagon are
 // both parked there, the line behind them can be shortened for the return.
 return accept(planRail(s,{...lock,approach:base.knots.at(-2)}))||accept(planRail(s,lock))
}
