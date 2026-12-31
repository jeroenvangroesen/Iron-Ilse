// Calibrate only the three electric facades. The ships on the same sheet
// keep their own lighting. Anchors are measured luminance percentiles
// (5, 10, 25, 50, 75, 90, 95, 99) of opaque pixels in the painted sprites.
const electricArt={
 0:{rect:[505,595,504,426],source:[29,38,56,87,127,166,188,220],day:[32,44,69,109,164,209,226,244]},
 4:{rect:[0,612,501,407],source:[25,32,48,73,109,152,178,218],day:[25,37,62,99,156,198,219,240]},
 5:{rect:[1021,620,515,404],source:[28,35,50,75,109,146,174,214],day:[33,44,70,112,174,207,221,244]}
}
const daylightCache=new Map()
export function electricFacade(sheet,type){
 if(daylightCache.has(type))return daylightCache.get(type)
 const {rect,source,day}=electricArt[type]
 const X=[0,...source,255],Y=[0,...day,255]
 const light=Array.from({length:256},(_,i)=>{
  let j=1
  while(i>X[j])j++
  return Y[j-1]+(Y[j]-Y[j-1])*(i-X[j-1])/(X[j]-X[j-1])
 })
 const c=document.createElement('canvas')
 c.width=rect[2];c.height=rect[3]
 const g=c.getContext('2d')
 g.drawImage(sheet,...rect,0,0,c.width,c.height)
 const image=g.getImageData(0,0,c.width,c.height),p=image.data
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const l=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]
  const target=light[Math.round(l)]
  // Preserve the ink edges and roll off saturation near the speculars.
  const sat=1+Math.min(.86,l/80,(255-target)/60)
  for(let k=0;k<3;k++)p[i+k]=target+sat*(p[i+k]-l)
 }
 g.putImageData(image,0,0)
 daylightCache.set(type,c)
 return c
}

// Let the existing glass and brass catch light after the night pass.
// Limit the glow to windows and lamps so the masonry still goes dark.
const facadeLights={
 0:[[.54,.25,.056],[.24,.57,.05,true],[.88,.58,.046,true],[.57,.64,.06]],
 4:[[.57,.43,.09,true],[.36,.6,.05,true],[.31,.78,.045]],
 5:[[.44,.39,.042],[.64,.58,.065],[.16,.47,.045,true],[.75,.41,.035]]
}
export function illuminateFacade(g,type,x,y,size){
 for(const [u,v,r,blue] of facadeLights[type]||[]){
  const px=x+(u-.5)*size,py=y+(v*.84-.63)*size,radius=size*r
  const glow=g.createRadialGradient(px,py,0,px,py,radius*1.65)
  glow.addColorStop(0,blue?'#89ffffd6':'#fff496eb')
  glow.addColorStop(.28,blue?'#36e7ff8c':'#ffb23585')
  glow.addColorStop(1,blue?'#24b1ff00':'#ff7b1600')
  g.fillStyle=glow;g.fillRect(px-radius*2,py-radius*2,radius*4,radius*4)
 }
}
