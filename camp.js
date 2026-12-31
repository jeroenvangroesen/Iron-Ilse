// The figures share foot lines across both equipment sets.
const columns=[[0,307,615,927,1254],[0,300,615,925,1254],[0,304,620,927,1254],[0,295,560,933,1254]]
const lines=[0,303,624,945,1254]
const marchSheets=new WeakMap()
function smallUniform(sheet){
 if(!marchSheets.has(sheet)){
  const c=document.createElement('canvas')
  c.width=c.height=418
  const g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(sheet,0,0,418,418)
  marchSheets.set(sheet,c)
 }
 return marchSheets.get(sheet)
}
export function soldier(g,sheet,row,col,x,y,size,face=1){
 const left=columns[row][col],top=lines[row]
 const width=columns[row][col+1]-left,height=lines[row+1]-top
 g.save()
 g.translate(x,y)
 g.scale(face*size/310,size/310)
 g.beginPath();g.ellipse(0,-5,110,21,0,0,Math.PI*2)
 g.fillStyle='#65351755';g.fill()
 const anchor=row===0?[141,152,115,128][col]:row===1?138:width/2
 const trim=row===0&&col===3?54:0
 const small=size<=68
 const k=small?1/3:1
 g.drawImage(small?smallUniform(sheet):sheet,k*left,k*(top+trim),k*width,k*(height-trim),-anchor,trim-height,width,height-trim)
 g.restore()
}
function range(g,sheet,row,x,y,end,size,t){
 const phase=(t/(row?2.45:2.9))%1
 const face=Math.sign(end-x),distance=Math.abs(end-x)
 const col=phase<.22?0:phase<.44?1:phase<.53?2:phase<.85?3:0
 const flight=Math.min(1,(phase-.53)/.22)
 const impact=Math.max(0,phase-.75)
 const shake=Math.sin(impact*65)*Math.exp(-impact*20)*size*.08
 soldier(g,sheet,3,row,end+shake*face,y,size)
 soldier(g,sheet,row,col,x,y,size,face)
 if(flight<0||phase>.96)return
 const length=size*(row?.48:.78)
 const travel=distance-size*.62
 const rise=size*(row?.22:.48)
 const drop=size*(row?.04:.35)
 const px=x+face*(size*.62+flight*travel)
 const py=y-size*(row?.68:.92)+drop*flight-rise*flight*(1-flight)
 g.save();g.translate(px,py);g.scale(face,1)
 g.rotate(Math.atan2(drop-rise*(1-2*flight),travel))
 g.lineWidth=size*(row?.024:.036);g.strokeStyle='#603415'
 g.beginPath();g.moveTo(-length,0);g.lineTo(0,0);g.stroke()
 g.fillStyle='#e7e8df';g.beginPath();g.moveTo(2,0);g.lineTo(-length*.2,-size*.045);g.lineTo(-length*.2,size*.045);g.fill()
 g.restore()
}
export function drawCamp(g,images,w,h,d,t,army,stone){
 const sheet=images[stone>=11?19:stone>=6?15:14]
 g.setTransform(d,0,0,d,0,0)
 const tall=h>w
 const width=Math.max(w,h*1.5)
 g.drawImage(images[13],(w-width)/2,0,width,h)
 const size=Math.min(h*(tall?.15:.213),w*(tall?.215:.108))
 const base=tall?Math.min(.79,1-126/h-size*.41/h):Math.min(.743,1-68/h-size*.41/h)
 for(let row=0;row<2;row++){
  const origin=tall?w*.235:w*.125
  const x=row?w-origin:origin
  const end=tall?w*(row?.2:.8):w*(row?.56:.44)
  const y=h*(tall?.394+row*.21:.485)
  if(!army[row])soldier(g,sheet,3,row,end,y,size)
  const count=Math.min(2,army[row])
  for(let i=0;i<count;i++){
   const shift=(i-(count-1)/2)*size
   range(g,sheet,row,x+shift*(row?-1:1)*.86,y+shift*.66,end+shift*(row?1:-1)*.32,size,t+row*.48+i*1.31)
  }
 }
 const count=Math.min(army[2],6),cols=Math.min(count,3)
 const span=Math.max(0,w*.68-(cols-1)*size*.9)
 const period=Math.max(3,span/(size*1.2))
 const phase=(t/period)%2
 const center=w/2+span*(.5-Math.abs(phase-1))
 for(let i=0;i<count;i++){
  const x=center+(i%cols-(cols-1)/2)*size*.98+(Math.floor(i/cols)-.5)*size*.37
  const y=h*base+Math.floor(i/cols)*size*.41
  soldier(g,sheet,2,Math.floor(t*7)%4,x,y,size*.86,phase<1?1:-1)
 }
}

export function villageSoldier(g,images,stone,unit,x,y,time){
 const frame=unit===2?Math.floor(time*6)%4:Math.floor(time*2)%4
 soldier(g,images[stone>=11?19:stone>=6?15:14],unit,frame,x,y,39,1)
}
