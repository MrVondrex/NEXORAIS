import { ARENA, SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';
import { MATCH_RULES } from '../../../../packages/shared/src/match.js';
import type { PlayerSnapshot } from '../net/session.js';

// North stays fixed. Only team members are shared, never unseen opponents.
export function createRadar() {
  const canvas = document.createElement('canvas');
  canvas.className = 'arena-radar';
  canvas.width = canvas.height = 320;
  canvas.setAttribute('aria-label', 'Dustline 09 · merkez ve takım arkadaşları');
  document.getElementById('game-hud')!.append(canvas);
  const c = canvas.getContext('2d', {willReadFrequently:true})!;
  const scale = 144 / ARENA.halfExtent;
  c.translate(160, 160);
  c.scale(scale, scale);
  let previous = -Infinity;
  return (time: number, x: number, z: number, yaw: number, own?: PlayerSnapshot, players?: Map<string, PlayerSnapshot>) => {
    if (time - previous < 100 || !canvas.offsetWidth) return;
    previous = time;
    c.clearRect(-28,-28,56,56);
    c.lineWidth = 0.26;
    c.strokeStyle = '#d2cfaf88';
    c.strokeRect(-25,-25,50,50);
    c.beginPath();
    c.arc(0,0,MATCH_RULES.relayRadius,0,2*Math.PI);
    c.fillStyle = '#d3943d48';
    c.fill();
    c.strokeStyle = '#f4c46c';
    c.stroke();
    c.fillStyle = '#e6dabcaa';
    for (const b of SOLID_BLOCKS) c.fillRect(b.x-b.width/2, b.z-b.depth/2, b.width, b.depth);
    c.font = 'bold 4px Arial';
    c.fillStyle = '#ffca8a';
    c.fillText('A',-1.4,-17);
    c.fillStyle = '#89e4ea';
    c.fillText('B',-1.4,20);
    if (own && players) for (const p of players.values()) {
      if (p.id === own.id || p.team !== own.team || p.isRespawning) continue;
      c.beginPath();
      c.arc(p.x,p.z,1.08,0,2*Math.PI);
      c.fillStyle = '#79e6ff';
      c.fill();
    }
    c.save();
    c.translate(x,z);
    c.rotate(-yaw);
    c.beginPath();
    c.moveTo(0,0);
    c.arc(0,0,11,-2.24,-0.90);
    c.fillStyle='#f1ffbc40';
    c.fill();
    c.beginPath();
    c.moveTo(0,-2.4); c.lineTo(1.55,1.65); c.lineTo(0,1); c.lineTo(-1.55,1.65); c.closePath();
    c.fillStyle = '#c5ff87';
    c.fill();
    c.strokeStyle = '#101b16';
    c.stroke();
    c.restore();
  };
}
