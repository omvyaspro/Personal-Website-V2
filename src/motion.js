import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ignoreMobileResize:true})
const phone = window.matchMedia('(max-width: 600px)')


const canvas = document.querySelector('.hero canvas')
const ctx = canvas.getContext('2d')
const { sin, cos, PI } = Math
const rings = Array.from({length:240}, (_,i) => {
  const t = i*PI/120
  return {
    x:sin(t)+2*sin(2*t), y:cos(t)-2*cos(2*t), z:-sin(3*t),
    dx:cos(t)+4*cos(2*t), dy:-sin(t)+4*sin(2*t), dz:-3*cos(3*t),
    halfTwist:1.5*t,
    phase:Math.floor(i/20)*PI/6
  }
})

// The knot's local axes are constant throughout the animation.
for(const r of rings){
  const planar = Math.hypot(r.dx,r.dy)
  const length = Math.hypot(planar,r.dz)
  r.nx = -r.dy/planar
  r.ny = r.dx/planar
  r.bx = -r.ny*r.dz/length
  r.by = r.nx*r.dz/length
  r.bz = planar/length
}

// Each lobe adds a half turn, so both edges meet at the seam.
function crossSection(r,roll,yaw,roundness){
  const {nx,ny,bx,by,bz}=r
  const c = cos(r.halfTwist-roll), s = sin(r.halfTwist-roll)
  const wide = .84-.12*roundness, thin = .36+.36*roundness
  // Project the rotating normal and binormal into the camera plane.
  const n = nx*cos(yaw), b = bx*cos(yaw)+bz*sin(yaw)
  const ux = wide*(c*n+s*b), uy = wide*(c*ny+s*by)
  const vx = thin*(c*b-s*n), vy = thin*(c*by-s*ny)
  const xx = ux*ux+vx*vx, yy = uy*uy+vy*vy, xy = ux*uy+vx*vy
  const delta = Math.hypot(xx-yy,2*xy)
  r.major = Math.sqrt((xx+yy+delta)/2)
  r.minor = Math.abs(ux*vy-uy*vx)/r.major
  r.angle = .5*Math.atan2(2*xy,xx-yy)
}

const smooth = t=>t*t*(3-2*t)
const density = ()=>Math.min(devicePixelRatio,phone.matches ? 1.5 : 2)
const ringWidth = ()=>phone.matches ? 2.1 : 1.22

// Keep the bitmap proportional to its CSS size without changing grid layout.
canvas.style.aspectRatio='1300 / 1050'
function resizeKnot(){
  const width = Math.min(1300,Math.round(canvas.clientWidth*2))
  if(width && canvas.width!==width){
    canvas.width=width
    canvas.height=Math.round(width*1050/1300)
  }
}
function draw(roll,p=0,fast=false){
  const yaw=p*3.9, scale=136-42*p
  const roundness=smooth(Math.min(1,p/.44))
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.save()
  ctx.scale(canvas.width/1300,canvas.height/1050)
  ctx.translate(650,480)
  ctx.rotate(-.32+p*.9)
  ctx.scale(scale,-scale)
  const stride=fast ? 4 : phone.matches ? 2 : 1
  ctx.lineWidth=ringWidth()*(fast ? 1.45 : 1)/scale
  ctx.strokeStyle='#af4927'
  ctx.beginPath()
  for(let i=0;i<rings.length;i+=stride){
    const r=rings[i]
    crossSection(r,roll+p*PI,yaw,roundness)
    const x=r.x*cos(yaw)+r.z*sin(yaw)
    ctx.moveTo(x+r.major*cos(r.angle),r.y+r.major*sin(r.angle))
    ctx.ellipse(x,r.y,r.major,r.minor,r.angle,0,2*PI)
  }
  ctx.stroke()
  ctx.restore()
}
resizeKnot()
draw(0)

const media = gsap.matchMedia()
media.add('(prefers-reduced-motion: no-preference)', () => {

  const hero = canvas.closest('.hero')
  const photos = document.querySelector('#photos')
  // A viewport-sized surface lets the same loops cross both pinned sections.
  const layer = document.createElement('canvas')
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;margin:0;pointer-events:none;z-index:3'
  document.body.append(layer)
  const pen = layer.getContext('2d')
  const state = { progress:0, travel:0, roll:0 }
  // Freeze this exact cross section while scroll owns the movement.
  const rollTween = gsap.to(state,{
    roll:PI, duration:7, repeat:-1, ease:'none', paused:true,
    onUpdate:()=>draw(state.roll)
  })
  function syncSpin(){
    rollTween.paused(document.hidden || state.progress>0 || state.travel>0)
  }
  document.addEventListener('visibilitychange',syncSpin)
  syncSpin()
  const clamp = gsap.utils.clamp(0,1)
  const mix = (a,b,t)=>a+(b-a)*t

  // Use a smaller sample of every lobe during a flick. Restore detail
  // even if the swipe stops halfway through the transition.
  let fast=false, lastTime=0, lastPosition=0
  const restore = gsap.delayedCall(.1,()=>{
    fast=false
    paint()
  }).pause()
  function renderTimeline(){
    const now=performance.now()
    const position=state.progress+state.travel
    const speed=Math.abs(position-lastPosition)*1000/Math.max(8,now-lastTime)
    lastPosition=position
    lastTime=now
    if(phone.matches && position>0 && position<2 && speed>2.2){
      fast=true
      restore.restart(true)
    }else if(position===0 || position===2 || !phone.matches){
      fast=false
      restore.pause()
    }
    paint()
  }
  let framePoseReady=false
  function paint(){
    const p = state.progress, travel = state.travel
    syncSpin()
    // Keep the knot on its own surface until the rings actually separate.
    const active = p>.44 && travel<1
    if(layer.hidden===active){
      layer.hidden=!active
      layer.style.display=active ? 'block' : 'none'
    }
    canvas.style.visibility = p>.44 ? 'hidden' : ''
    photos.classList.toggle('framed',travel>=.94)
    if(!active){
      framePoseReady=false
      if(p<=.44) draw(state.roll,p,fast)
      return
    }
    if(p<1) framePoseReady=false
    const d = density()
    const w = layer.clientWidth, h = layer.clientHeight
    if(layer.width!==Math.round(w*d) || layer.height!==Math.round(h*d)){
      layer.width=Math.round(w*d)
      layer.height=Math.round(h*d)
    }
    pen.setTransform(d,0,0,d,0,0)
    pen.clearRect(0,0,w,h)
    const box = canvas.getBoundingClientRect()
    const unit = Math.min(box.width/1300,box.height/1050)
    // The pinned knot needs no gallery measurements until it starts moving.
    const mobile = phone.matches
    const bounds = travel && !mobile ? photos.getBoundingClientRect() : box
    const frames = !travel ? [box] : mobile ? [photos.querySelector('#strip img').getBoundingClientRect()] : [...photos.querySelectorAll('#strip img')]
      .map(img=>img.getBoundingClientRect()).filter(rect=>rect.width && rect.left>=bounds.left-1 && rect.right<=bounds.right+1)
    if(!frames.length) frames.push(photos.querySelector('#strip img').getBoundingClientRect())
    const a = p*3.9
    const twist = -.32+p*.9
    const scale = unit*(136-42*p)
    const burst = smooth(clamp((p-.44)/.56))
    const roundness = smooth(clamp(p/.44))
    const cx = mix(box.left+box.width/2,w/2,burst)
    const cy = mix(box.top+box.height/2-45*unit,h*.48,burst)
    pen.strokeStyle='#af4927'
    const stroke = ringWidth()*unit*(fast ? 1.45 : 1)
    const stride = fast ? 4 : mobile ? 2 : 1
    if(!travel) pen.beginPath()
    for(let i=0;i<rings.length;i+=stride){
      const r = rings[i]

      const frame = frames[Math.floor(i*frames.length/rings.length)]
      const t = smooth(clamp((travel-.14*(i%20)/19)/.86))
      const x = r.x*cos(a)+r.z*sin(a)
      // Once fully open, only the destinations move. Reuse the projected rings.
      if(!framePoseReady) crossSection(r,state.roll+p*PI,a,roundness)
      const angle = r.phase+p*1.7+burst*(i%20)*.024
      const radius = burst*(.52+.48*(i%20)/19)
      const sx = cx+scale*(x*cos(twist)+r.y*sin(twist))+w*.32*radius*cos(angle)
      const sy = cy+scale*(x*sin(twist)-r.y*cos(twist))+h*.32*radius*sin(angle)
      if(!travel){
        const rotation = twist-r.angle
        const major=scale*r.major
        pen.moveTo(sx+major*cos(rotation),sy+major*sin(rotation))
        pen.ellipse(sx,sy,major,scale*r.minor,rotation,0,2*PI)
        continue
      }
      const tx = frame.left+frame.width/2, ty = frame.top+frame.height/2
      const rx = mix(Math.max(.1,scale*r.minor),frame.width/2+2,t)
      const ry = mix(scale*r.major,frame.height/2+2,t)
      // Ellipses are symmetric under half turns. Take the short turn to align each frame.
      const rotation = twist-r.angle+PI/2
      const theta = rotation-Math.round(rotation/PI)*PI
      const rotationToFrame=theta*(1-t)
      const c=cos(rotationToFrame)*d, sn=sin(rotationToFrame)*d
      const px=mix(sx,tx,t)*d, py=(mix(sy,ty,t)+sin(t*PI)*cos(angle)*h*.09)*d
      pen.setTransform(c,sn,-sn,c,px,py)
      pen.beginPath()
      if(t===0) pen.ellipse(0,0,rx,ry,0,0,2*PI)
      else {
        const corner=mix(1,7/Math.max(rx,ry),t)
        pen.roundRect(-rx,-ry,2*rx,2*ry,{x:rx*corner,y:ry*corner})
      }
      pen.lineWidth=mix(stroke,1,t)
      pen.globalAlpha=(1-.95*t)*(1-smooth(clamp((travel-.88)/.12)))
      pen.stroke()
    }
    framePoseReady=p===1 && !fast
    pen.globalAlpha=1
    if(!travel){
      pen.lineWidth=stroke
      pen.stroke()
    }
  }
  // On short screens let the introduction scroll until the knot fits.
  const pin = ScrollTrigger.create({
    trigger:hero, pin:true, anticipatePin:1,
    start:()=> 'top '+Math.min(innerHeight*.06,(innerHeight-hero.offsetHeight)/2,
      innerHeight*.94-hero.offsetHeight+parseFloat(getComputedStyle(hero).paddingBottom))+'px',
    end:()=>'+='+Math.round(innerHeight*(phone.matches ? 1.15 : 1.5))
  })

  // One playhead owns the knot, the moving frame and the photo reveal.
  // Finish above the gallery pin so its first image is still stationary.
  gsap.set('#photos .row, #strip',{opacity:0})
  const sequence = gsap.timeline({
    defaults:{ease:'none'},
    onUpdate:renderTimeline,
    scrollTrigger:{
      trigger:photos, start:()=>pin.start,
      end:'top 18%',
      scrub:.12, fastScrollEnd:3000
    }
  })
  sequence.to(state,{progress:1,duration:.61},0)
    .to(hero.firstElementChild,{opacity:0,duration:.23},.255)
    .to(state,{travel:1,duration:.39},.61)
    .to('#photos .row, #strip',
      {opacity:1,duration:.145,ease:'power2.inOut'},.855)
  function refreshKnot(){
    framePoseReady=false
    resizeKnot()
    paint()
  }
  ScrollTrigger.addEventListener('refresh',refreshKnot)
  return ()=>{
    ScrollTrigger.removeEventListener('refresh',refreshKnot)
    document.removeEventListener('visibilitychange',syncSpin)
    restore.kill()
    rollTween.kill()
    layer.remove()
    canvas.style.visibility=''
    photos.classList.remove('framed')
    draw(0)
  }
})

media.add('(prefers-reduced-motion: no-preference) and (min-height: 520px)', () => {
  const section = document.querySelector('#photos')
  const strip = section.querySelector('#strip')
  const count = section.querySelector('#count')
  section.classList.add('film')
  strip.populate(true)
  const distance = ()=>strip.scrollWidth-strip.clientWidth
  const steps = ()=>Math.round(distance()/(strip.children[1].offsetLeft-strip.children[0].offsetLeft))
  let lastIndex = -1
  let stops = steps()
  const timeline = gsap.timeline({
    defaults:{ease:'none'},
    scrollTrigger:{
      trigger:section, start:'top 8%', end:()=>'+='+distance(),
      pin:true, scrub:phone.matches ? true : .16, invalidateOnRefresh:true,
      onRefresh(){ stops = steps(); lastIndex = -1 },
      snap:{
        snapTo:value=>phone.matches && stops ? Math.round(value*stops)/stops : value,
        inertia:false, delay:.16, duration:{min:.12,max:.3}, ease:'power2.out'
      }
    },
    onUpdate(){
      const index = Math.round(this.progress()*stops)
      if(index===lastIndex) return
      lastIndex=index
      count.textContent = '0'+(index+1)+' / 0'+(stops+1)
    }
  })
  timeline.to(strip,{x:()=>-distance()},0).fromTo('.rail',{scaleX:0},{scaleX:1},0)
  const trigger = timeline.scrollTrigger
  function seek(index) {
    const n = steps()+1
    window.scrollTo({top:trigger.start+(trigger.end-trigger.start)*((index+n)%n)/(n-1),behavior:'smooth'})
  }
  strip.onstep = delta=>seek(Math.round(trigger.progress*steps())+delta)
  function focusPhoto(e) {
    if(!e.target.matches(':focus-visible')) return
    const index = Array.from(strip.children).indexOf(e.target)
    seek(Math.min(index,steps()))
  }
  strip.addEventListener('focusin',focusPhoto)
  count.textContent = '01 / 0'+(steps()+1)
  return ()=>{
    strip.removeEventListener('focusin',focusPhoto)
    delete strip.onstep
    section.classList.remove('film')
    strip.populate()
  }
})

media.add('(prefers-reduced-motion: no-preference)',()=>{
  const project = gsap.timeline({
    scrollTrigger:{trigger:'#projects',start:'top 94%',end:'clamp(top 40%)',scrub:.3}
  })
  project.from('#projects .split',{'--line-width':'0%',duration:.55})
    .from('#projects img',{clipPath:'inset(0 100% 0 0)',duration:1},.15)
    .from('#projects .split > div',{y:24,opacity:0,duration:.7},.45)
  gsap.from('#about h2, #about p',{
    y:20,opacity:0,stagger:.13,
    scrollTrigger:{trigger:'#about',start:'top 97%',end:'clamp(bottom 95%)',scrub:.25}
  })
})
ScrollTrigger.refresh()
