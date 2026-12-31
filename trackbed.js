// Lay out the sleepers and the gauge on the unprojected ground. The camera
// then foreshortens the whole bed, including the stones between the rails.
import {railSlope,gauge} from './railway.js?v=080'
const bedSlope=railSlope
const halfGauge=gauge/2
const bedRoutes=new WeakMap()
let bedArt

// Small repeatable textures, independent of the size and position of the
// railway. The seed belongs to the artwork, never to the game simulation.
function makeBedArt(){
 let seed=846052
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 function sheet(w,h){
  const c=document.createElement('canvas')
  c.width=2*w;c.height=2*h
  const g=c.getContext('2d')
  g.scale(2,2)
  return g
 }
 const stones=['#958676','#64594c','#776755','#897667','#ae9980','#655e5a','#807872','#a39a8b']
 function chip(g,x,y,r){
  const k=.5+.4*random()
  g.fillStyle='#372e2ba6'
  g.beginPath();g.ellipse(x+.3,y+.55,r,r*k,0,0,2*Math.PI);g.fill()
  g.fillStyle=stones[Math.floor(random()*stones.length)]
  g.beginPath();g.moveTo(x-r,y);g.lineTo(x-r*.55,y-r*k)
  g.lineTo(x+r*.68,y-r*k*.78);g.lineTo(x+r,y+r*k*.28)
  g.lineTo(x-r*.3,y+r*k);g.fill()
  g.fillStyle='#ffedc583';g.fillRect(x-r*.6,y-r*k*.75,r*.94,.48)
 }
 const ballast=sheet(96,96)
 ballast.fillStyle='#70614c';ballast.fillRect(0,0,96,96)
 for(let i=0;i<1750;i++)chip(ballast,random()*96,random()*96,.42+random()*1.64)
 const ties=sheet(16*16,60)
 for(let i=0;i<16;i++){
  ties.save();ties.translate(8+16*i,30)
  for(const sign of [-1,1]){
   for(let j=0;j<12;j++)chip(ties,random()*10-5,sign*(16+random()*6),.55+random()*1.5)
   if(random()<.36){
    const y=sign*(21+random()*3)
    for(let k=0;k<4;k++){
     ties.fillStyle=k%2?'#9ca138':'#586021'
     ties.beginPath();ties.moveTo(-2,y)
     ties.lineTo(k*1.6-5,y-1-random()*4);ties.lineTo(0,y);ties.fill()
    }
   }
  }
  ties.rotate((random()-.5)*.045)
  ties.fillStyle='#301c12a8';ties.fillRect(-2.6,-16.2,6.1,34)
  ties.fillStyle='#4b2d1f';ties.fillRect(-2.5,-16.5,5,33)
  ties.fillStyle=['#a66c3f','#845332','#935d39','#ae7948'][i%4]
  ties.fillRect(-2.3,-16.5,4.2,32)
  ties.fillStyle='#efb46f';ties.fillRect(-2.2,-16.4,.65,32)
  for(let j=0;j<7;j++){
   ties.fillStyle=j%3?'#552b1a77':'#edd5a055'
   ties.fillRect(-1.6+random()*3,random()*22-16,.46,random()*10)
  }
  for(const y of [-halfGauge,halfGauge]){
   ties.fillStyle='#362920';ties.fillRect(-2.7,y-3.6,5.4,7.2)
   ties.fillStyle='#695443';ties.fillRect(-2.2,y-3.3,4.4,6.4)
   for(const bolt of [y-2.6,y+2.6]){
    ties.fillStyle='#34281f';ties.fillRect(-1,bolt-.7,2,1.8)
    ties.fillStyle='#f9d895';ties.fillRect(-.9,bolt-.7,1.35,1.1)
   }
  }
  ties.restore()
 }
 return {ballast:ballast.canvas,ties:ties.canvas}
}

function bedGeometry(ctx,points){
 bedArt??=makeBedArt()
 const gravel=ctx.createPattern(bedArt.ballast,'repeat')
 gravel.setTransform(new DOMMatrix().scale(.5))
 const middle=new Path2D(),rails=new Path2D(),ties=[]
 const junctions=new Map(),crossings=[]
 const p=[]
 let length=0
 for(const point of points){
  const x=point.x,y=point.y/bedSlope,last=p.at(-1)
  if(last){
   const delta=Math.hypot(x-last.x,y-last.y)
   if(delta<.001)continue
   length+=delta
  }
  middle.lineTo(x,y)
  p.push({x,y,length})
 }
 if(p.length<2)return null
 // Unit normals give a constant half gauge even when neighbouring route
 // points have very different segment lengths at a curve or a crossing.
 function heading(a,b){
  const r=Math.hypot(b.x-a.x,b.y-a.y)
  return {x:(b.x-a.x)/r,y:(b.y-a.y)/r}
 }
 for(let i=1;i<p.length;i++)p[i-1].out=heading(p[i-1],p[i])
 p.at(-1).out=p.at(-2).out
 for(const q of p){
  const key=Math.round(q.x*10)+','+Math.round(q.y*10)
  const previous=junctions.get(key)
  if(previous&&Math.abs(q.out.x*previous.out.y-q.out.y*previous.out.x)>.6)crossings.push(q)
  else junctions.set(key,q)
 }
 for(const side of [-halfGauge,halfGauge]){
  for(let i=0;i<p.length;i++){
   const {x,y,out}=p[i],prev=p[Math.max(0,i-1)].out
   const scale=side/Math.max(.7,1+prev.x*out.x+prev.y*out.y)
   const u=x-(prev.y+out.y)*scale,v=y+(prev.x+out.x)*scale
   if(i===0)rails.moveTo(u,v)
   else rails.lineTo(u,v)
  }
 }
 for(let i=0,distance=2;distance<length;distance+=11){
  while(p[i+1].length<distance)i++
  const {x,y,out,length:start}=p[i]
  const u=x+(distance-start)*out.x,v=y+(distance-start)*out.y
  if(!crossings.some(q=>(q.x-u)**2+(q.y-v)**2<21**2))ties.push({x:u,y:v,out})
 }
 return {gravel,middle,rails,ties,crossings,first:p[0],last:p.at(-1)}
}

function railBuffer(g,p,direction){
 // Local X points towards the end of the line, Z is height above the bed.
 const ux=p.out.x*direction,uy=p.out.y*direction
 function post(color,thickness,x,y,z,X,Y,Z){
  g.strokeStyle=color;g.lineWidth=thickness;g.beginPath()
  g.moveTo(x*ux-y*uy,(x*uy+y*ux)*bedSlope-z)
  g.lineTo(X*ux-Y*uy,(X*uy+Y*ux)*bedSlope-Z)
  g.stroke()
 }
 g.save();g.translate(p.x,p.y*bedSlope);g.lineCap='butt'
 g.save();g.scale(1,bedSlope);g.rotate(Math.atan2(uy,ux))
 g.fillStyle='#28190e80'
 g.beginPath();g.ellipse(0,0,7,18,0,0,Math.PI*2);g.fill()
 g.restore()
 for(const y of [-halfGauge,halfGauge]){
  post('#302623',4,-9,y,0,0,y,8)
  post('#ad8062',1,-9,y,1,0,y,9)
  post('#392f28',5,0,y,0,0,y,10)
 }
 post('#362317',7.4,0,-15,9,0,15,9)
 post('#ad4624',5.2,0,-14,9,0,14,9)
 for(const y of [-10,6])post('#ffe2a3',5.2,0,y,9,0,y+4,9)
 // Offset the lit edge in screen space, even for an end-on view.
 const length=Math.hypot(uy,ux*bedSlope)
 g.translate(-ux*bedSlope/length*2,-uy/length*2)
 post('#ef9b57',.8,0,-14,9,0,14,9)
 g.restore()
}

export function drawTrackbed(ctx,railMap){
 const {points}=railMap
 if(!points?.length)return
 if(!bedRoutes.has(points))bedRoutes.set(points,bedGeometry(ctx,points))
 const bed=bedRoutes.get(points)
 if(!bed)return
 ctx.save()
 ctx.scale(1,bedSlope)
 ctx.lineCap='butt';ctx.lineJoin='round'
 function stroke(path,width,color){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path)
 }
 stroke(bed.middle,46,'#523d1c44')
 stroke(bed.middle,41,'#74562cb0')
 stroke(bed.middle,37,bed.gravel)
 stroke(bed.middle,30,'#4e341c4a')
 // A shared set of long sleepers supports both lines at a diamond crossing.
 // Keep the steel profiles continuous over it, instead of stacking two beds.
 for(const p of bed.crossings){
  for(let i=-16;i<=16;i+=8){
   ctx.fillStyle='#452e1e';ctx.fillRect(p.x-21,p.y+i-3.5,42,7)
   ctx.fillStyle='#906542';ctx.fillRect(p.x-21,p.y+i-3.5,42,5)
   ctx.fillStyle='#d5a467';ctx.fillRect(p.x-21,p.y+i-3.5,42,.8)
  }
 }
 const view=ctx.getTransform(),margin=32*Math.max(Math.abs(view.a),Math.abs(view.d))
 let index=0
 for(const {x,y,out} of bed.ties){
  const frame=(index++*7)%16
  const sx=x*view.a+y*view.c+view.e,sy=x*view.b+y*view.d+view.f
  if(sx< -margin||sx>ctx.canvas.width+margin||sy< -margin||sy>ctx.canvas.height+margin)continue
  ctx.save()
  ctx.transform(out.x,out.y,-out.y,out.x,x,y)
  ctx.drawImage(bedArt.ties,frame*32,0,32,120,-8,-30,16,60)
  ctx.restore()
 }
 ctx.translate(0,1.6)
 stroke(bed.rails,4,'#271b1699')
 ctx.translate(0,-1.6)
 stroke(bed.rails,3.8,'#2d2726')
 stroke(bed.rails,2.7,'#8e674a')
 stroke(bed.rails,2.2,'#777e81')
 ctx.translate(-.25,-.53)
 stroke(bed.rails,1.25,'#ede7d6')
 ctx.restore()
 railBuffer(ctx,bed.first,-1)
 railBuffer(ctx,bed.last,1)
}
