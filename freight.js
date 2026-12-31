import {railSlope,localRail} from './railway.js?v=081'
import {freightCount} from './rules.js?v=081'

// World dimensions match the Blender models, not the current screen size.
const rise=Math.sqrt(1-railSlope**2)
const liftStart=[0,13,20,29]
const lifts=[4,1,1,2]
const mixRail=(a,b,t)=>a+(b-a)*t
function easeRail(t){
 t=Math.max(0,Math.min(1,t))
 return t*t*(3-2*t)
}
function railSlot(car,index){
 return localRail(car,index%2?15:-15,index<2?-7:7,16)
}
function depotSlot(site,index){
 const p=site.pad
 return {x:p.x,y:p.y+(index%2?4.6:-4.6),z:4+(index>=2?12:0)}
}
// Each cycle begins and ends with an empty hook at the same parked
// position. The sling, wagon and goods yard share a single cargo owner.
export function craneState(site,a){
 const {index,berth,pad}=site
 const phase=(a-liftStart[index])/2,active=phase>=0&&phase<lifts[index]
 const loading=index===0
 const park={x:pad.x*.6+berth.x*.4,y:pad.y*.6+berth.y*.4,z:36}
 let stock=0
 if(loading)stock=a<8?4-Math.floor(a/2):Math.min(4,Math.max(0,Math.floor((a-10)/6)))
 else if(phase>=0)stock=Math.min(lifts[index],Math.floor(phase))
 const result={hook:park,stock,active,carry:false,onCar:0}
 if(!active)return result
 const step=Math.floor(phase),u=phase-step
 const car=railSlot(berth,loading?step:freightCount(a)-1)
 const depot=depotSlot(site,loading?3-step:step)
 const [from,to]=loading?[depot,car]:[car,depot]
 const grab=.16,drop=.74,travel=easeRail((u-.29)/.31)
 const offHook=u>=drop
 result.carry=u>=grab&&!offHook
 if(loading){
  if(u>=grab)result.stock--
  if(offHook)result.onCar=1
 }else{
  if(u>=grab)result.onCar=-1
  if(offHook)result.stock++
 }
 const point=(k)=>mixRail(mixRail(park[k],from[k],easeRail(u/.095)),mixRail(to[k],park[k],easeRail((u-.85)/.15)),travel)
 const z=u<grab?mixRail(park.z,from.z,easeRail((u-.07)/.09)):
  u<.3?mixRail(from.z,36,easeRail((u-grab)/.14)):
  u<.6?36:u<drop?mixRail(36,to.z,easeRail((u-.6)/.14)):
  mixRail(to.z,park.z,easeRail((u-drop)/.11))
 result.hook={x:point('x'),y:point('y'),z}
 return result
}
function railImage(g,sheet,i,x,y,flip=false){
 const r=sheet.width/7
 g.save();g.translate(x,y)
 if(flip)g.scale(-1,1)
 g.drawImage(sheet,(i%7)*r,Math.floor(i/7)*r,r,r,-64,-88,128,128)
 g.restore()
}
function freightLine(g,x,y,u,v,width,color){
 g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
 g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function railOval(g,x,y,w,h,color){
 g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill()
}
function iron(g,sheet,p,angle=0){
 railImage(g,sheet,Math.abs(angle)<.36?53:angle<0?54:55,p.x,p.y-rise*p.z)
}
function railShadow(g,p,length){
 const a=localRail(p,-length/2),b=localRail(p,length/2)
 g.save();g.scale(1,railSlope);g.lineCap='round'
 for(const [w,color] of [[35,'#31201b44'],[25,'#20101777']])
  freightLine(g,a.x,a.y/railSlope,b.x,b.y/railSlope,w,color)
 g.restore()
}
function dockFloor(g,site){
 const {mast,pad}=site
 // Stone footings and a timber loading apron remain after the train leaves.
 const x=pad.x,y=pad.y
 if(site.index!==3){
  g.save()
  g.scale(1,railSlope)
  g.lineCap='round'
  for(const [color,width] of [['#6441224a',39],['#ab854fa8',32],['#c7a67099',24]]){
   freightLine(g,mast.x,mast.y/railSlope,x,y/railSlope,width,color)
  }
  g.restore()
 }
 g.save();g.translate(x,y)
 g.fillStyle='#37241866';g.fillRect(-21,-10,45,27)
 g.fillStyle='#482717';g.fillRect(-21,-13,42,26)
 for(let i=0;i<7;i++){
  const u=-20+i*5.8
  g.fillStyle=i%2?'#9e572a':'#b97336';g.fillRect(u,-13,5.4,23)
  g.fillStyle='#ebad5d';g.fillRect(u,-13,.7,22)
  g.fillStyle='#4724106b';g.fillRect(u+2,-9+i%3,.64,9+i%4)
  g.fillStyle='#f0bd6888';g.fillRect(u+3.5,2-i%4,.61,6)
  g.fillStyle='#42241b';g.fillRect(u+2,7,1.3,1.3);g.fillRect(u+2,-12,1.3,1.3)
 }
 g.fillStyle='#dca660';g.fillRect(-21,9,42,1)
 for(const u of [-18,13]){
  g.fillStyle='#43404a';g.fillRect(u,-14,3,28)
  g.fillStyle='#bb9b69';g.fillRect(u,-14,.8,25)
  for(const v of [-10,7])railOval(g,u+1.6,v,1.1,.85,'#d7ad72')
 }
 g.restore()
 railOval(g,mast.x+3,mast.y+2,20,10,'#2314065c')
 railOval(g,mast.x,mast.y,16,9,'#694633')
 railOval(g,mast.x,mast.y-2,16,9,'#bd9863')
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5
  railOval(g,mast.x+14.5*Math.cos(a),mast.y-2+8*Math.sin(a),1.1,.72,'#78502f')
 }
}
function jib(g,sheet,site,state){
 const {mast}=site,{hook}=state
 const x=mast.x,y=mast.y-70*rise
 const dx=hook.x-x,dy=hook.y-mast.y
 const length=Math.hypot(dx,dy/railSlope)||1
 const ux=dx/length,uy=dy/length
 const topY=y+dy,loadY=hook.y-hook.z*rise
 // Rigid slewing jib with a travelling trolley, a return pulley and a sling.
 g.save();g.translate(x,y)
 const k=1.19
 g.transform(ux*k,uy*k,0,1,0,0)
 railImage(g,sheet,52,39,0)
 g.restore()
 for(const n of [-1,1]){
  const bx=x+ux*109,by=y+uy*109
  freightLine(g,x+n*3,y-15,bx,by-3,1.05,'#372726')
  freightLine(g,x+n*3,y-15,x-ux*15,y-uy*15,1.05,'#483334')
 }
 freightLine(g,x,y-15,x,y,3,'#694328')
 freightLine(g,x-1,y-15,x-1,y,1,'#ffcb71')
 railOval(g,x,y-15,2.4,2.2,'#d79841')
 for(const n of [-1,1]){
  freightLine(g,hook.x+2*n,topY,hook.x+1.4*n,loadY-16,1.2,'#242029')
  freightLine(g,hook.x,loadY-15,hook.x+n*7,loadY-9,1.25,'#362423')
 }
 railOval(g,hook.x,topY,5,4.7,'#2c2430')
 railOval(g,hook.x,topY,3.8,3.3,'#c27a2b')
 railOval(g,hook.x-.5,topY-1,2,1.7,'#ffcf68')
 railOval(g,hook.x,loadY-15,3.3,3.3,'#241925')
 railOval(g,hook.x,loadY-15,2.1,2.1,'#d99435')
 freightLine(g,hook.x-9,loadY-9,hook.x+9,loadY-9,2.5,'#342631')
 if(state.carry)iron(g,sheet,hook)
}
function drawStock(g,sheet,p,kind,count){
 const angle=Math.atan2(p.uy,Math.abs(p.ux)),flip=p.ux<0
 const frame=Math.round(8+angle*16/Math.PI)
 railImage(g,sheet,kind*17+frame,p.x,p.y,flip)
 if(kind===2){
  const cargo=Array.from({length:count},(_,i)=>railSlot(p,i))
  for(const box of cargo.sort((a,b)=>a.y-b.y))iron(g,sheet,box,flip?-angle:angle)
 }
}
function exhaust(g,p,t,moving){
 const source=localRail(p,33,0,58)
 for(let i=0;i<9;i++){
  const f=(t*(moving?1.12:.64)+i/9)%1
  const r=3+f*10
  const x=source.x-(moving?32*p.ux:0)*f+Math.sin(7*f)*3
  const y=source.y-rise*source.z-f*(moving?46:32)
  railOval(g,x,y,r,r*.86,'rgba(226,220,207,'+(.34*(1-f)**2)+')')
 }
}
export function freightScene(g,sheet,rail,state,level,t){
 const {car,engine}=state.stock
 const parts=[]
 let count=state.load
 for(const site of rail.stations){
  const crane=craneState(site,state.a)
  count+=crane.onCar
  const {mast,pad,berth}=site
  // An enclosed yard has its loading bay on the front of the workshop.
  // Paint that platform over the facade and underneath its mast and goods.
  if(site.attached)parts.push({y:Math.min(mast.y,pad.y)-.1,draw:()=>dockFloor(g,site)})
  else dockFloor(g,site)
  parts.push({y:mast.y,draw:()=>railImage(g,sheet,51,mast.x,mast.y)})
  parts.push({y:pad.y+2,draw:()=>{
   for(let i=0;i<crane.stock;i++)iron(g,sheet,depotSlot(site,i))
  }})
  parts.push({y:Math.max(berth.y,mast.y,pad.y)+2,draw:()=>jib(g,sheet,site,crane)})
 }
 railShadow(g,car,58);railShadow(g,engine,75)
 const a=localRail(car,34,0,10),b=localRail(engine,-44,0,10)
 freightLine(g,a.x,a.y-8,b.x,b.y-8,5,'#36231e')
 freightLine(g,a.x,a.y-9,b.x,b.y-9,2,'#a7804d')
 parts.push({y:car.y,draw:()=>drawStock(g,sheet,car,2,count)})
 parts.push({y:engine.y,draw:()=>{
  drawStock(g,sheet,engine,level<16?0:1,0)
  if(level<16){connectingRod(g,engine,state.wheel??state.d);exhaust(g,engine,t,state.stop<0)}
 }})
 return parts
}
function connectingRod(g,p,distance){
 // Crank travel is tied to distance, including reverse and stationary time.
 const phase=distance/8.75,side=Math.sign(p.ux)||1
 if(Math.abs(p.ux)<.38)return
 const dx=3.3*Math.cos(phase),dz=3.3*Math.sin(phase)
 const joints=[-29,-10,9,28].map(x=>localRail(p,x+dx,16*side,8.75+dz))
 const first=joints[0],last=joints.at(-1),y=rise*first.z
 freightLine(g,first.x,first.y-y,last.x,last.y-y,2.1,'#66271d')
 freightLine(g,first.x,first.y-y-.5,last.x,last.y-y-.5,.82,'#e1bd87')
 for(const joint of joints)railOval(g,joint.x,joint.y-y,1.35,1.25,'#ede1a4')
}
