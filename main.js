const logo = document.querySelector('svg');
for(let n=0;n<12;n++) logo.innerHTML += '<path d="M0 4V15" transform="rotate('+n*30+')"/>';

// Project a tube around a trefoil, drawing the farthest rings first.
const ctx = document.querySelector('canvas').getContext('2d');
const {sin,cos,PI} = Math;
const rings = [];
for(let n=0;n<240;n++){
  const t=n*PI/120;
  const x=sin(t)+2*sin(2*t), y=cos(t)-2*cos(2*t), z=-sin(3*t);
  const dx=cos(t)+4*cos(2*t), dy=-sin(t)+4*sin(2*t), dz=-3*cos(3*t);
  rings.push({x,y,z,angle:Math.atan2(dy,dx),ratio:Math.abs(dz)/Math.hypot(dx,dy,dz)});
}
ctx.translate(650,480);
ctx.rotate(-.32);
ctx.scale(136,-136);
ctx.lineWidth=.009;
ctx.strokeStyle='#af4927';
for(const r of rings.sort((a,b)=>a.z-b.z)){
  ctx.beginPath();
  ctx.ellipse(r.x,r.y,.72*r.ratio,.72,r.angle,0,2*PI);
  ctx.stroke();
}

const photos=[
 ['waterfall.jpg','Cascade','Water pouring over a rocky ledge'],
 ['streetcar.jpg','After hours','Car in a pool of amber streetlight'],
 ['lily.jpg','In bloom','White lily among green leaves'],
 ['wheel.JPG','Spokes','Close-up of a car wheel'],
 ['rabbit.jpg','Stillness','Rabbit resting in the grass'],
 ['muffins.jpg','From the oven','Freshly baked muffins']
];
const viewer=document.querySelector('dialog');
const strip=document.querySelector('#strip');
let current=0, selected=0;
function show(){
  const [file,title,alt]=photos[selected];
  viewer.querySelector('img').src='images/'+file;
  viewer.querySelector('img').alt=alt;
  viewer.querySelector('span').textContent=title;
}
function render(){
  document.querySelector('#count').textContent='0'+(current+1)+' / 06';
  strip.replaceChildren();
  for(let n=0;n<3;n++){
    const index=(current+n)%photos.length;
    const [file,title,alt]=photos[index];
    const button=document.createElement('button');
    button.innerHTML='<img src="images/'+file+'" alt="'+alt+'">'+title;
    button.onclick=()=>{selected=index;show();viewer.showModal()};
    strip.append(button);
  }
}
function step(delta){
  if(viewer.open){
    selected=(selected+delta+photos.length)%photos.length;
    show();
  }else{
    current=(current+delta+photos.length)%photos.length;
    render();
  }
}
document.addEventListener('keydown',e=>{
  if(!viewer.open && !e.target.closest('#photos')) return;
  if(e.key==='ArrowRight') step(1);
  if(e.key==='ArrowLeft') step(-1);
});
render();
