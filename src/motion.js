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

// Each lobe adds a half turn. The oval closes after three half turns,
// so both sides of the ribbon meet at the seam without a visible jump.
function crossSection(r,roll,yaw,roundness){
  const planar = Math.hypot(r.dx,r.dy)
  const nx = -r.dy/planar, ny = r.dx/planar
  const length = Math.hypot(planar,r.dz)
  const bx = -ny*r.dz/length, by = nx*r.dz/length, bz = planar/length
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

function draw(roll){
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.save()
  ctx.translate(650,480)
  ctx.rotate(-.32)
  ctx.scale(136,-136)
  const mobile = phone.matches
  ctx.lineWidth = (mobile ? 2.1 : 1.22)/136
  ctx.strokeStyle = '#af4927'
  for(let i=0;i<rings.length;i+=mobile ? 2 : 1){
    const r = rings[i]
    crossSection(r,roll,0,0)
    ctx.beginPath()
    ctx.ellipse(r.x,r.y,r.major,r.minor,r.angle,0,2*PI)
    ctx.stroke()
  }
  ctx.restore()
}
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
  const smooth = t=>t*t*(3-2*t)
  function paint(){
    const p = state.progress, travel = state.travel
    syncSpin()
    const active = p>0 && travel<1
    layer.hidden = !active
    layer.style.display = active ? 'block' : 'none'
    canvas.style.visibility = p>0 ? 'hidden' : ''
    photos.classList.toggle('framed',travel>=1)
    if(!active) return
    const d = Math.min(devicePixelRatio,phone.matches ? 1.5 : 2)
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
    const bounds = travel ? photos.getBoundingClientRect() : box
    const frames = !travel ? [box] : [...photos.querySelectorAll('#strip img')]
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
    rings.forEach((r,i)=>{
      // Sample alternate rings on narrow screens, preserving the original curve.
      if(phone.matches && i%2) return
      const frame = frames[Math.floor(i*frames.length/rings.length)]
      const t = smooth(clamp((travel-.14*(i%20)/19)/.86))
      const x = r.x*cos(a)+r.z*sin(a)
      crossSection(r,state.roll+p*PI,a,roundness)
      const angle = r.phase+p*1.7+burst*(i%20)*.024
      const radius = burst*(.52+.48*(i%20)/19)
      const sx = cx+scale*(x*cos(twist)+r.y*sin(twist))+w*.32*radius*cos(angle)
      const sy = cy+scale*(x*sin(twist)-r.y*cos(twist))+h*.32*radius*sin(angle)
      const tx = frame.left+frame.width/2, ty = frame.top+frame.height/2
      const rx = mix(Math.max(.1,scale*r.minor),frame.width/2+2,t)
      const ry = mix(scale*r.major,frame.height/2+2,t)
      // Ellipses are symmetric under half turns. Take the short turn to align each frame.
      const rotation = twist-r.angle+PI/2
      const theta = rotation-Math.round(rotation/PI)*PI
      pen.save()
      pen.translate(mix(sx,tx,t),mix(sy,ty,t)+sin(t*PI)*cos(angle)*h*.09)
      pen.rotate(theta*(1-t))
      pen.beginPath()
      if(t===0) pen.ellipse(0,0,rx,ry,0,0,2*PI)
      else {
        pen.scale(rx,ry)
        pen.roundRect(-1,-1,2,2,mix(1,7/Math.max(rx,ry),t))
        pen.scale(1/rx,1/ry)
      }
      pen.lineWidth=mix((phone.matches ? 2.1 : 1.22)*unit,1,t)
      pen.globalAlpha=1-.95*t
      pen.stroke()
      pen.restore()
    })
  }
  // On short screens let the introduction scroll until the knot fits.
  const pin = gsap.to(state, {
    progress:1, ease:'none', onUpdate:paint,
    scrollTrigger:{
      trigger:hero, pin:true, anticipatePin:1,
      start:()=> 'top '+Math.min(innerHeight*.06,(innerHeight-hero.offsetHeight)/2,
        innerHeight*.94-hero.offsetHeight+parseFloat(getComputedStyle(hero).paddingBottom))+'px',
      end:()=>'+='+Math.round(innerHeight*(phone.matches ? 1.15 : 1.5)),
      scrub:true
    }
  }).scrollTrigger
  gsap.to(hero.firstElementChild,{
    opacity:0, ease:'none',
    scrollTrigger:{trigger:hero,start:()=>pin.start+.42*(pin.end-pin.start),
      end:()=>pin.start+.8*(pin.end-pin.start),scrub:true}
  })
  gsap.to(state,{
    travel:1,ease:'none',onUpdate:paint,
    scrollTrigger:{trigger:photos,start:'top 94%',end:'top 10%',scrub:true}
  })
  gsap.from('#photos .row, #strip',{
    opacity:0, ease:'power2.inOut',
    scrollTrigger:{trigger:photos,start:'top 38%',end:'top 11%',scrub:true}
  })
  ScrollTrigger.addEventListener('refresh',paint)
  return ()=>{
    ScrollTrigger.removeEventListener('refresh',paint)
    document.removeEventListener('visibilitychange',syncSpin)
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
      pin:true, scrub:.16, invalidateOnRefresh:true,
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
