import type { PerspectiveCamera, Vector3 } from 'three';
import { ARENA, SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';
import { rayAabbDistance } from '../../../../packages/shared/src/combat.js';
import { WEAPONS, type WeaponId } from '../../../../packages/shared/src/weapons.js';

type Point = [number, number, number];
type Face = { points: Point[]; corners:number[]; depth:number; color: string; axis: 0 | 1 | 2; side: number };
export function createLite(canvas:HTMLCanvasElement,potato=false) {
  // Build only the geometry this client will draw. A compact session never
  // allocates the grid, trim, roof panels or their projection buffers.
  const vertices:Point[]=[];
  const vertexIds=new Map<string,number>();
  function vertexId(point:Point):number {
    const key=point.join(',');
    const existing=vertexIds.get(key);
    if(existing!==undefined) return existing;
    const index=vertices.length;
    vertexIds.set(key,index);vertices.push(point);
    return index;
  }
  const surfaces: Face[] = [];
  function face(color: string, axis: 0 | 1 | 2, side: number, ...points: Point[]) {
    surfaces.push({points,corners:points.map(vertexId),depth:0,color,axis,side});
  }
  function block(x:number,z:number,w:number,d:number,h:number,base:string,side:string,top:string) {
    const a=x-w/2, b=x+w/2, l=z-d/2, r=z+d/2;
    face(top,1,1,[a,h,l],[b,h,l],[b,h,r],[a,h,r]);
    for (const [x1,z1,x2,z2] of [[a,l,b,l],[b,l,b,r],[b,r,a,r],[a,r,a,l]]) {
      const axis = x1===x2 ? 0 : 2;
      const normal = (axis===0 ? x1-x : z1-z) > 0 ? 1 : -1;
      const wall=(y:number,u:number,c:string)=>face(c,axis,normal,[x1,y,z1],[x1,u,z1],[x2,u,z2],[x2,y,z2]);
      wall(0,h,x1===x2?side:base);
      if(potato)continue;
      wall(h*.72,h*.79,top);
      wall(0,.15,'#635952');
      // Two inset diagonal boards give solid crates a readable silhouette when turning.
      if (base==='#a67450') {
        const at=(t:number,y:number):Point=>[x1+(x2-x1)*t,y,z1+(z2-z1)*t];
        face('#b98b62',axis,normal,at(.08,h*.18),at(.08,h*.25),at(.92,h*.68),at(.92,h*.61));
        face('#95724f',axis,normal,at(.08,h*.63),at(.08,h*.69),at(.92,h*.25),at(.92,h*.19));
      }
    }
  }
  for (const b of SOLID_BLOCKS) {
    const mid=b.x===0&&b.z===0;
    block(b.x,b.z,b.width,b.depth,b.height,mid?'#286278':'#a67450',mid?'#173e55':'#84543e',mid?'#72f0fe':'#deb783');
  }
  const edge=ARENA.halfExtent;
  // The perimeter only shows its inner walls. Segment them for correct depth ordering.
  for (const side of [-1,1]) {
    for(let start=-edge; start<edge; start+=5) {
      const end=Math.min(start+5,edge), boundary=side*edge;
      const alternate=Math.round((start+edge)/5)%2;
      function panel(bottom:number,top:number,paint:string) {
        face(paint,2,-side,[start,bottom,boundary],[start,top,boundary],[end,top,boundary],[end,bottom,boundary]);
        face(paint,0,-side,[boundary,bottom,start],[boundary,top,start],[boundary,top,end],[boundary,bottom,end]);
      }
      panel(0,4.1,alternate?'#b99872':'#c09f78');
      if(potato)continue;
      panel(4.1,4.35,'#e3c798');
      panel(4.35,5.2,'#a88765');
      // Vary the roof line behind the enclosing wall to help players orient themselves.
      panel(5.2,alternate?5.6:6.25,alternate?'#a99383':'#97867e');
    }
  }
  const grid:number[][]=[];
  if(!potato)for(let i=-24;i<=24;i+=4) {
    grid.push([[i,0,-25],[i+.03,0,-25],[i+.03,0,25],[i,0,25]].map(v=>vertexId(v as Point)));
    grid.push([[-25,0,i],[25,0,i],[25,0,i+.03],[-25,0,i+.03]].map(v=>vertexId(v as Point)));
  }
  vertexIds.clear();
  // Keep every solid and its top. Remove decorative trim and floor strips.
  const plain=surfaces.filter(face=>face.axis===1 ||
    (face.points[0][1]===0 && face.points[1][1]>.16));
  const simpleIndices=[...new Set(plain.flatMap(face=>face.corners))];
  const allIndices=vertices.map((_,i)=>i);
  let simple=potato;
  // Favor CPU drawing when WebGL is unavailable or hardware acceleration is slow.
  const frame=canvas.getContext('2d',{alpha:false,willReadFrequently:true})!;
  const backdrop=document.createElement('canvas');
  const background=backdrop.getContext('2d',{alpha:false,willReadFrequently:true})!;
  const previousView=new Float64Array(6);
  let cached=false;
  let ctx=frame;
  const projected=vertices.map(()=>[0,0,0] as Point);
  const visible:Face[]=[];
  let width=1,height=1,resolution=potato ? .5 : .72, stableSamples=0;
  let flash=0, refill=0;
  const view={
    trigger(){flash=performance.now()+90},
    beginReload(duration:number){refill=performance.now()+duration},
    setWeapon(_id:WeaponId){refill=flash=0},
    update(_dt:number){}
  };
  function resize(w:number,h:number) {
    width=w;height=h;
    const scale=Math.min(1,960/w,600/h)*resolution;
    if(canvas.width===Math.max(1,Math.round(w*scale)) && canvas.height===Math.max(1,Math.round(h*scale)) && backdrop.width===canvas.width) return;
    canvas.width=backdrop.width=Math.max(1,Math.round(w*scale));
    canvas.height=backdrop.height=Math.max(1,Math.round(h*scale));
    cached=false;
  }
  function tune(fps:number,targetInterval:number) {
    if(!simple && fps<22) {
      simple=true;
      cached=false;
      resolution=.5;
      resize(width,height);
      return;
    }
    if(simple) {
      if(fps<Math.min(33,1000/targetInterval*.86) && resolution>.375){
        resolution=Math.max(.375,resolution-.0625);
        resize(width,height);
      }
      return;
    }
    const target=1000/targetInterval;
    if(fps<target*.66 && resolution>.5) {
      resolution=Math.max(.5,resolution-.12);stableSamples=0;
      resize(width,height);
    } else if(fps>target*.92 && resolution<1) {
      if(++stableSamples>=3) {
        resolution=Math.min(1,resolution+.08);stableSamples=0;resize(width,height);
      }
    } else stableSamples=0;
  }
  function draw(cam:PerspectiveCamera,id:WeaponId,actors:{p:Vector3;color:string}[],pulses:Vector3[]) {
    const w=canvas.width,h=canvas.height, f=h*.5/Math.tan(cam.fov*Math.PI/360);
    const {x,y,z}=cam.position, co=Math.cos(cam.rotation.y),si=Math.sin(cam.rotation.y);
    const cp=Math.cos(cam.rotation.x),sp=Math.sin(cam.rotation.x);
    function eye([px,py,pz]:Point):Point {
      const front=(z-pz)*co+(x-px)*si;
      return [(px-x)*co-(pz-z)*si,(py-y)*cp-front*sp,front*cp+(py-y)*sp];
    }
    const prev=previousView;
    if (!cached || x!==prev[0] || y!==prev[1] || z!==prev[2] ||
        cam.rotation.x!==prev[3] || cam.rotation.y!==prev[4] || cam.fov!==prev[5]) {
      ctx=background;
      const horizon=h*.5+f*sp/cp;
      if(simple) {
        ctx.fillStyle='#91b9c9';ctx.fillRect(0,0,w,h);
        ctx.fillStyle='#d8be98';ctx.fillRect(0,horizon,w,h-horizon);
      }else{
        const sky=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));
        sky.addColorStop(0,'#5d91ae');sky.addColorStop(1,'#c8d9d4');
        ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
        const floor=ctx.createLinearGradient(0,horizon,0,horizon+h*.62);
        floor.addColorStop(0,'#e5cba4');floor.addColorStop(1,'#b29171');
        ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
      }
      for (const i of simple?simpleIndices:allIndices) {
        const world=vertices[i],q=projected[i];
        const dx=world[0]-x,dy=world[1]-y,dz=world[2]-z;
        const front=-dz*co-dx*si;
        q[0]=dx*co-dz*si;q[1]=dy*cp-front*sp;q[2]=front*cp+dy*sp;
      }
      function polygon(corners:number[],color:string) {
        ctx.beginPath();let prev=projected[corners[corners.length-1]];
        for (const index of corners) {
          const cur=projected[index];
          if ((cur[2]>.06)!==(prev[2]>.06)){
            const q=(.06-prev[2])/(cur[2]-prev[2]);
            ctx.lineTo(w/2+f*(prev[0]+(cur[0]-prev[0])*q)/.06,h/2-f*(prev[1]+(cur[1]-prev[1])*q)/.06);
          }
          if(cur[2]>.06)ctx.lineTo(w/2+f*cur[0]/cur[2],h/2-f*cur[1]/cur[2]);
          prev=cur;
        }
        ctx.closePath();ctx.fillStyle=color;ctx.fill();
      }
      if(!simple)for(const strip of grid) polygon(strip,'#7f674b77');
      visible.length=0;
      const origin:Point=[x,y,z];
      for(const surface of simple?plain:surfaces) {
        if ((origin[surface.axis]-surface.points[0][surface.axis])*surface.side<=0) continue;
        let clipMask=31, depth=0;
        for(const index of surface.corners) {
          const [px,py,pz]=projected[index];
          let mask=pz<.06?1:0;
          if(px*f>pz*w/2) mask|=2;
          if(-px*f>pz*w/2) mask|=4;
          if(py*f>pz*h/2) mask|=8;
          if(-py*f>pz*h/2) mask|=16;
          clipMask &= mask; depth+=pz;
        }
        if(clipMask) continue;
        surface.depth=depth;visible.push(surface);
      }
      visible.sort((a,b)=>b.depth-a.depth);
      for(const surface of visible) polygon(surface.corners,surface.color);
      prev[0]=x;prev[1]=y;prev[2]=z;
      prev[3]=cam.rotation.x;prev[4]=cam.rotation.y;prev[5]=cam.fov;cached=true;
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
  return {draw,resize,tune,view};
}
