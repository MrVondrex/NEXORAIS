import type { PerspectiveCamera, Vector3 } from 'three';
import { ARENA, SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';
import { rayAabbDistance } from '../../../../packages/shared/src/combat.js';
import { WEAPONS, type WeaponId } from '../../../../packages/shared/src/weapons.js';

type Point = [number, number, number];
type Face = { points: Point[]; color: string; axis: 0 | 1 | 2; side: number };
const surfaces: Face[] = [];
function face(color: string, axis: 0 | 1 | 2, side: number, ...points: Point[]) {
  surfaces.push({points,color,axis,side});
}
function block(x:number,z:number,w:number,d:number,h:number,base:string,side:string,top:string) {
  const a=x-w/2, b=x+w/2, l=z-d/2, r=z+d/2;
  face(top,1,1,[a,h,l],[b,h,l],[b,h,r],[a,h,r]);
  for (const [x1,z1,x2,z2] of [[a,l,b,l],[b,l,b,r],[b,r,a,r],[a,r,a,l]]) {
    const axis = x1===x2 ? 0 : 2;
    const normal = (axis===0 ? x1-x : z1-z) > 0 ? 1 : -1;
    const wall=(y:number,u:number,c:string)=>face(c,axis,normal,[x1,y,z1],[x1,u,z1],[x2,u,z2],[x2,y,z2]);
    wall(0,h,x1===x2?side:base);
    wall(h*.72,h*.79,top);
    wall(0,.15,'#635952');
  }
}
for (const b of SOLID_BLOCKS) {
  const mid=b.x===0&&b.z===0;
  block(b.x,b.z,b.width,b.depth,b.height,mid?'#286278':'#a67450',mid?'#173e55':'#84543e',mid?'#72f0fe':'#deb783');
}
const edge=ARENA.halfExtent;
for(const s of [-1,1]){
  for(let i=-edge;i<edge;i+=5) {
    block(i+2.5,s*(edge+.2),5,.4,5.2,'#caa67c','#976e51','#f2d7aa');
    block(s*(edge+.2),i+2.5,.4,5,5.2,'#bc9b76','#b08a68','#ebcb94');
  }
}
export function createLite(canvas:HTMLCanvasElement) {
  // Favor CPU drawing when WebGL is unavailable or hardware acceleration is slow.
  const frame=canvas.getContext('2d',{alpha:false,willReadFrequently:true})!;
  const backdrop=document.createElement('canvas');
  const background=backdrop.getContext('2d',{alpha:false,willReadFrequently:true})!;
  let previousView='';
  let ctx=frame;
  let flash=0, refill=0;
  const view={
    trigger(){flash=performance.now()+90},
    beginReload(duration:number){refill=performance.now()+duration},
    setWeapon(_id:WeaponId){refill=flash=0},
    update(_dt:number){}
  };
  function resize(w:number,h:number) {
    const scale=Math.min(1,640/w,384/h);
    canvas.width=backdrop.width=Math.max(1,Math.round(w*scale));
    canvas.height=backdrop.height=Math.max(1,Math.round(h*scale));
    previousView='';
  }
  function draw(cam:PerspectiveCamera,id:WeaponId,actors:{p:Vector3;color:string}[],pulses:Vector3[]) {
    const w=canvas.width,h=canvas.height, f=h*.5/Math.tan(cam.fov*Math.PI/360);
    const {x,y,z}=cam.position, co=Math.cos(cam.rotation.y),si=Math.sin(cam.rotation.y);
    const cp=Math.cos(cam.rotation.x),sp=Math.sin(cam.rotation.x);
    function eye([px,py,pz]:Point):Point {
      const front=(z-pz)*co+(x-px)*si;
      return [(px-x)*co-(pz-z)*si,(py-y)*cp-front*sp,front*cp+(py-y)*sp];
    }
    const viewKey=[x,y,z,cam.rotation.x,cam.rotation.y,cam.fov].join(',');
    if (viewKey!==previousView) {
      ctx=background;
      const horizon=h*.5+f*sp/cp;
      ctx.fillStyle='#92c0d1';ctx.fillRect(0,0,w,h);
      const floor=ctx.createLinearGradient(0,horizon,0,horizon+h*.62);
      floor.addColorStop(0,'#e5cba4');floor.addColorStop(1,'#b29171');
      ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
      function polygon(v:Point[],color:string) {
        ctx.beginPath();let prev=v[v.length-1];
        for (const cur of v) {
          if ((cur[2]>.06)!==(prev[2]>.06)){
            const q=(.06-prev[2])/(cur[2]-prev[2]);
            ctx.lineTo(w/2+f*(prev[0]+(cur[0]-prev[0])*q)/.06,h/2-f*(prev[1]+(cur[1]-prev[1])*q)/.06);
          }
          if(cur[2]>.06)ctx.lineTo(w/2+f*cur[0]/cur[2],h/2-f*cur[1]/cur[2]);
          prev=cur;
        }
        ctx.closePath();ctx.fillStyle=color;ctx.fill();
      }
      for(let i=-24;i<=24;i+=4){
        polygon([[i,0,-25],[i+.03,0,-25],[i+.03,0,25],[i,0,25]].map(p=>eye(p as Point)),'#7f674b77');
        polygon([[-25,0,i],[25,0,i],[25,0,i+.03],[-25,0,i+.03]].map(p=>eye(p as Point)),'#7f674b77');
      }
      const visible=[];
      const origin:Point=[x,y,z];
      for(const s of surfaces) {
        // Only the walls facing the camera can be seen from outside a solid block.
        if ((origin[s.axis]-s.points[0][s.axis])*s.side <= 0) continue;
        const v=s.points.map(eye);
        if(v.every(p=>p[2]<.06)||v.every(p=>p[0]*f>p[2]*w/2)||v.every(p=>-p[0]*f>p[2]*w/2))continue;
        visible.push({v,color:s.color,depth:v.reduce((n,p)=>n+p[2],0)});
      }
      visible.sort((a,b)=>b.depth-a.depth);
      for(const s of visible)polygon(s.v,s.color);
      previousView=viewKey;
      ctx=frame;
    }
    frame.drawImage(backdrop,0,0);
    const rect=(u:number,v:number,a:number,b:number,c:string)=>{ctx.fillStyle=c;ctx.fillRect(u,v,a,b)};
    function project(p:Vector3,lift:number) {
      const q:Point=[p.x,p.y+lift,p.z], [u,v,d]=eye(q);
      if(d<.12||Math.abs(u*f)>w*d*.65)return;
      const dist=Math.hypot(p.x-x,q[1]-y,p.z-z);
      const dir={x:(p.x-x)/dist,y:(q[1]-y)/dist,z:(p.z-z)/dist};
      if(SOLID_BLOCKS.some(b=>rayAabbDistance(cam.position,dir,b,dist)!==null))return;
      return [w/2+u*f/d,h/2-v*f/d,f/d];
    }
    actors.sort((a,b)=>b.p.distanceToSquared(cam.position)-a.p.distanceToSquared(cam.position));
    for(const {p,color} of actors){
      const point=project(p,1.05);if(!point)continue;
      const [u,v,s]=point;ctx.save();ctx.translate(u,v);ctx.scale(s,s);
      rect(-.32,-.36,.64,.72,'#1b2934');rect(-.25,-.82,.5,.47,'#2a3841');
      rect(-.2,-.67,.4,.11,color);rect(-.23,-.29,.46,.32,color);
      for(const k of [-1,1]){
        rect(k*.17-.11,.31,.22,.73,'#25313a');rect(k*.37-.08,-.28,.16,.51,'#38495a');
      }
      rect(-.43,-.1,.74,.12,'#0c1821');ctx.restore();
    }
    for(const p of pulses){const q=project(p,0);if(q){const [u,v,s]=q;rect(u-s*.1,v-s*.1,s*.2,s*.2,'#ff5c37')}}
    ctx.save();ctx.translate(w*.66,h+(performance.now()<refill?h*.12:0));ctx.scale(h/340,h/340);
    const tint='#'+WEAPONS[id].color.toString(16).padStart(6,'0');
    const poly=(c:string,...xs:number[])=>{ctx.beginPath();for(let i=0;i<xs.length;i+=2)ctx.lineTo(xs[i],xs[i+1]);ctx.closePath();ctx.fillStyle=c;ctx.fill()};
    poly('#23313e',-70,-83,-33,-89,127,0,-6,0);poly('#465c6b',-70,-83,-33,-89,80,-33,14,-26);
    poly(tint,-61,-83,-54,-84,46,-31,34,-30);
    rect(7,-37,65,37,'#172130');rect(15,-30,48,10,tint);
    if(performance.now()<flash)poly(tint,-70,-80,-103,-132,-62,-107,-33,-142,-37,-84);
    ctx.restore();
  }
  return {draw,resize,view};
}
