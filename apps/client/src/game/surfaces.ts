import * as THREE from 'three';

export function seeded(seed: number): () => number {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Tileable grain at several scales combines fine grit with larger patches of wear.
export function surface(kind: 'flags' | 'stone' | 'stucco' | 'wood'): THREE.CanvasTexture {
  const rng = seeded(187 + kind.length);
  return paint(512, c => {
    c.fillStyle = { flags: '#b7a487', stone: '#ccac84', stucco: '#e1c39a', wood: '#a7784b' }[kind];
    c.fillRect(0, 0, 512, 512);
    if (kind !== 'stucco') {
      const rows = kind === 'flags' ? 8 : kind === 'wood' ? 10 : 12;
      const h = 512 / rows, w = kind === 'flags' ? 85.33333 : kind === 'wood' ? 512 : 102.4;
      for (let row = 0; row < rows; row++) {
        const shift = kind === 'wood' ? 0 : rng() * w;
        for (let x = -shift; x < 511; x += w) {
          const y = row * h;
          c.fillStyle = 'rgba(53,35,25,0.45)';
          c.fillRect(x, y, w + 0.4, h);
          c.fillStyle = 'rgba(255,249,225,.66)';
          c.fillRect(x + 1.5, y + 1.6, w - 2.3, h - 2.2);
          const shade = rng() * 32 - 16;
          const color = kind === 'flags' ? [190, 170, 141] : kind === 'stone' ? [208, 179, 140] : [163, 117, 74];
          c.fillStyle = 'rgb(' + color.map(v => v + shade).join(',') + ')';
          c.fillRect(x + 2.4, y + 3, w - 3, h - 4);
          if (kind === 'wood') {
            for (let j = 0; j < 60; j++) {
              c.fillStyle = rng() > 0.5 ? '#3d221420' : '#fff4bb20';
              c.fillRect(rng() * 512, y + rng() * h, 20 + rng() * 250, rng() * 2);
            }
          }
        }
      }
    }
    const image = c.getImageData(0, 0, 512, 512);
    const data = image.data;
    for (let n = 4; n <= 512; n *= 2) {
      const field = Float32Array.from({ length: n * n }, () => (rng() - 0.5) * (n < 32 ? 27 : n === 512 ? 39 : 16));
      for (let y = 0; y < 512; y++) {
        const v = y * n / 512, j = Math.floor(v), b = v - j;
        const top = j * n, bottom = ((j + 1) % n) * n;
        for (let x = 0; x < 512; x++) {
          const u = x * n / 512, i = Math.floor(u), k = (i + 1) % n, a = u - i;
          const noise = (field[top + i] * (1 - a) + field[top + k] * a) * (1 - b)
            + (field[bottom + i] * (1 - a) + field[bottom + k] * a) * b;
          const offset = (y * 512 + x) * 4;
          for (let channel = 0; channel < 3; channel++) data[offset + channel] += noise;
        }
      }
    }
    c.putImageData(image, 0, 0);
    for (let i = 0; i < 950; i++) {
      c.fillStyle = 'rgba(56,34,13,' + rng() * 0.32 + ')';
      c.fillRect(rng() * 512, rng() * 512, 0.5 + rng() * 3, rng() * 2);
    }
  });
}

export function stencil(text: string, ink: string): THREE.MeshStandardMaterial {
  const map = paint(256, c => {
    c.translate(128, 128);
    c.rotate(-0.055);
    c.fillStyle = ink;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = '900 222px Arial, sans-serif';
    c.fillText(text, 0, 8, 232);
    c.globalCompositeOperation = 'destination-out';
    const random = seeded(4242);
    for (let i = 0; i < 3100; i++) c.fillRect(random() * 256 - 128, random() * 256 - 128, random() * 3, random() * 4);
  });
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, opacity: 0.91 });
}
