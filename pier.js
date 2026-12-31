// Fixed decks are painted once per rail layout. Use the actual final leg,
// including its bends, rather than assuming a diagonal approach from the west.
const railPiers=new WeakMap()
export function drawRailPier(ctx,railMap){
 let pier=railPiers.get(railMap)
 if(!pier){
  pier=makeRailPier(railMap)
  railPiers.set(railMap,pier)
 }
 ctx.drawImage(pier.image,pier.x,pier.y,pier.image.width/2,pier.image.height/2)
}

function makeRailPier({stops,points,dock}){
 const quay=stops[3],relative=p=>({x:p.x-quay.x,y:p.y-quay.y})
 const port=relative(dock)
 const approach=[{x:0,y:0}]
 // The engine has a short overrun after the unloading point. Walk back
 // from the last visit to the stop and end the trestle near the grass.
 let end=points.length-1,nearest=Infinity
 for(let i=end;i>=0;i--){
  const distance=Math.hypot(points[i].x-quay.x,points[i].y-quay.y)
  if(distance<nearest){end=i;nearest=distance}
  if(distance<.01)break
 }
 const scale=(dock.x-780)/446
 let travelled=0
 for(let i=end-1;i>=0&&travelled<310;i--){
  const from=approach.at(-1),to=relative(points[i])
  const length=Math.hypot(to.x-from.x,to.y-from.y)
  if(length<.1)continue
  for(let j=1;j<=Math.ceil(length/8);j++){
   const t=Math.min(1,j*8/length)
   const p={x:from.x+t*(to.x-from.x),y:from.y+t*(to.y-from.y)}
   const radius=Math.hypot((quay.x+p.x-780)/(465*scale),(quay.y+p.y-460)/(233*scale))
   if(travelled+length*t>310||radius<.99){travelled=310;break}
   approach.push(p)
  }
  travelled+=length
  if(Math.hypot(points[i].x-stops[2].x,points[i].y-stops[2].y)<.01)break
 }
 const left=Math.floor(Math.min(-124,...approach.map(p=>p.x-48)))
 const top=Math.floor(Math.min(-102,...approach.map(p=>p.y-64)))
 const right=Math.ceil(Math.max(208,port.x+50,...approach.map(p=>p.x+50)))
 const bottom=Math.ceil(Math.max(95,port.y+74,...approach.map(p=>p.y+80)))
 const image=document.createElement('canvas')
 image.width=(right-left)*2;image.height=(bottom-top)*2
 const g=image.getContext('2d')
 g.scale(2,2);g.translate(-left,-top)
 let seed=1531
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function line(a,b,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()
 }
 function disk(x,y,w,h,fill){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=fill;g.fill()
 }
 function box(x,y,w,h,fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}
 function post(x,y,high,cap){
  disk(x+3,y+high,12,4,'#29170f44')
  box(x-5,y,10,high,'#462713');box(x-4,y,6,high,'#965225');box(x-3,y,2,high,'#ce8645')
  for(const v of [3,high-7]){
   box(x-5.5,y+v,11,3.8,'#2c3435');box(x-4,y+v,5,1.3,'#c7985d')
  }
  if(cap){
   disk(x,y,5.6,3.2,'#43220f');disk(x,y-.8,4.7,2.4,'#efbb6c')
   disk(x+.3,y-.8,2.8,1.4,'#b06933')
  }
 }
 function beam(a,b){
  line(a,b,'#462615',6);line(a,b,'#9b562b',4)
  line({x:a.x,y:a.y-1.6},{x:b.x,y:b.y-1.6},'#edb867',.85)
 }
 // Boardwalks share a sunlit plank surface and a line of cross-braced piles.
 function walk(path,width,height){
  if(path.length<2)return
  const side=path.map((p,i)=>{
   const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
   const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1
   const normalX=-dy/length*width*.5,normalY=dx/length*width*.5
   return [{x:p.x-normalX,y:p.y-normalY},{x:p.x+normalX,y:p.y+normalY}]
  })
  g.lineJoin='round';g.lineCap='round'
  const near=side.map(([a,b])=>a.y>b.y?a:b)
  let last
  for(const p of near){
   if(last&&Math.hypot(p.x-last.x,p.y-last.y)<48)continue
   if(last){
    beam({x:last.x,y:last.y+height-5},p)
    beam({x:p.x,y:p.y+height-5},last)
   }
   post(p.x,p.y,height,false)
   last=p
  }
  for(let i=1;i<side.length;i++){
   const p=near[i-1],q=near[i]
   line({x:p.x,y:p.y+12},{x:q.x,y:q.y+12},'#321c1266',10)
   line({x:p.x,y:p.y+4},{x:q.x,y:q.y+4},'#4e2c1c',10)
   line({x:p.x,y:p.y+4},{x:q.x,y:q.y+4},'#9c5e33',4)
  }
  for(let i=1;i<side.length;i++){
   // Draw the boards across the travel axis, with individual grain and nails.
   const [a,b]=side[i-1],[c,d]=side[i]
   g.fillStyle=['#a46532','#b8773e','#d28a49','#bc7637'][Math.floor(random()*4)]
   g.beginPath()
   g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.lineTo(d.x,d.y);g.lineTo(c.x,c.y)
   g.closePath();g.fill();g.lineWidth=.9;g.strokeStyle='#55351c';g.stroke()
   line({x:a.x+.6,y:a.y+.6},{x:b.x+.6,y:b.y+.6},'#edb568',.7)
   for(const p of [c,d])disk(p.x,p.y,1.1,.8,'#352619')
  }
 }
 function stairs(a,b){
  const count=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8)
  const path=Array.from({length:count+1},(_,i)=>({x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count}))
  walk(path,32,24)
  for(let i=4;i<count;i+=6)post(path[i].x-8,path[i].y+5,23,true)
 }
 walk(approach.reverse(),39,30)
 stairs({x:44,y:7},{x:port.x-24,y:port.y+6})
 // Double-height station apron and a narrower overrun for the engine.
 function platform(x,y,width,height){
  box(x+3,y+23,width,height+5,'#35211838')
  for(let i=x+6;i<x+width;i+=36){
   post(i,y+height,29,false)
   if(i+36<x+width)beam({x:i,y:y+height+23},{x:i+36,y:y+height})
  }
  box(x,y,width,height+10,'#482513')
  box(x,y+height+1,width,5,'#985025')
  for(let i=x+1;i<x+width-1;i+=7){
   const w=Math.min(6.6,x+width-1-i)
   box(i,y,w,height,['#bd7740','#a66934','#cf8c47','#c88340'][Math.floor(random()*4)])
   box(i,y,.85,height,'#edb974')
   for(let j=0;j<5;j++)box(i+1+random()*4,y+random()*(height-14),.7,4+10*random(),'#582d1c66')
   if(random()<.4){
    const knot=y+6+random()*(height-11)
    disk(i+3,knot,1.9,3.8,'#62321156');disk(i+3,knot,1,2.4,'#58260978')
   }
   for(const yy of [y+3,y+height-4])disk(i+3,yy,.8,.65,'#452e1e')
  }
  box(x,y+height-2,width,2,'#edb566')
  for(let i=x+8;i<x+width;i+=36){
   box(i-3,y+height-1,6,10,'#363332')
   disk(i,y+height+2,1.1,1,'#e7b874')
  }
 }
 platform(-101,-70,195,70)
 platform(-101,-20,282,43)
 const clear=(x,y)=>!approach.some(p=>Math.hypot(p.x-x,p.y-y)<23)
 for(const x of [-96,-45,10,79,128,175])if(clear(x,18))post(x,18,33,true)
 for(const x of [-95,-42,9,86])if(clear(x,-72))post(x,-72,20,true)
 // Iron hardware and hawsers on the unloaded side of the quay.
 for(const x of [-38,-15])if(clear(x,-54)){
  for(let i=0;i<4;i++){
   g.beginPath();g.ellipse(x,-54-i*.9,8,4.4,0,0,Math.PI*2)
   g.strokeStyle=i%2?'#dca95e':'#654021';g.lineWidth=1.5;g.stroke()
  }
 }
 // Stowed cargo against the back wall, clear of the active lift.
 if(clear(53,-55))for(const [x,y] of [[55,-60],[37,-55],[57,-50]]){
  disk(x+3,y+1,12,4,'#3a1c0c60')
  box(x-8,y-15,17,16,'#41230e');box(x-7,y-14,13,14,'#885021')
  box(x-7,y-3,13,2,'#d29652');box(x-7,y-14,13,2,'#ffc980')
  line({x:x-6,y:y-3},{x:x+4,y:y-13},'#cd8146',2)
  for(const edge of [x-7,x+4])box(edge,y-14,2,13,'#edb372')
  box(x+6,y-14,2,14,'#683c1d')
 }
 return {image,x:quay.x+left,y:quay.y+top}
}
