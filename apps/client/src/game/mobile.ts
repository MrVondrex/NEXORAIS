export const touchMode = matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches);
export function arenaSize() {
  const root = document.getElementById('app')!;
  return {width:root.clientWidth,height:root.clientHeight};
}
export function finger(event:PointerEvent) {
  const app=document.getElementById('app')!;
  const rect=app.getBoundingClientRect();
  const rotated=document.body.classList.contains('sideways');
  const x=rotated?event.clientY-rect.top:event.clientX-rect.left;
  const y=rotated?rect.right-event.clientX:event.clientY-rect.top;
  return {x,y,fx:x/app.clientWidth,fy:y/app.clientHeight};
}
type ScreenLock=ScreenOrientation & {lock?:(dir:'landscape')=>Promise<void>};
let playing=false;
let ownsFull=false;
export function orient() {
  const portrait=innerHeight>innerWidth;
  document.body.classList.toggle('sideways',touchMode&&playing&&portrait);
}
export async function enterArena(){
  if(!touchMode)return;
  playing=true;orient();
  try {
    if(!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({navigationUI:'hide'});
      ownsFull=true;
    }
    if(playing)await (screen.orientation as ScreenLock|undefined)?.lock?.('landscape');
    else exitArena();
  }catch { /* CSS rotation also works in mobile browsers without orientation permission. */ }
  orient();
}
export function exitArena(){
  if(!touchMode)return;
  playing=false;
  try{screen.orientation?.unlock?.()}catch{/* optional */}
  if(ownsFull&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
  ownsFull=false;orient();
}
export function saved(key:string, def=''){
  try{return localStorage.getItem('nexora_'+key)??def}catch{return def}
}
export function save(key:string,value:string){
  try{localStorage.setItem('nexora_'+key,value)}catch{/* private browsing */}
}
