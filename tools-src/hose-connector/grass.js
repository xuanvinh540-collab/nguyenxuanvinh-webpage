import * as THREE from 'three';
// Bầu trời + sân cỏ dạng HDR equirect, tự tạo nên không cần tải file ngoài
export function grassHDRI(W = 2048, H = 1024) {
  const data = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat, one = half(1);
  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
  };
  const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15 + noise(x * 8.7, y * 8.7) * .08;
  const sun = new THREE.Vector3(-.5, .62, .6).normalize(), mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < H; y++) {
    const el = ((y + .5) / H - .5) * Math.PI, sy = Math.sin(el), cy = Math.cos(el); // hàng 0 = dưới chân
    for (let x = 0; x < W; x++) {
      const az = ((x + .5) / W - .5) * 2 * Math.PI, dx = Math.cos(az) * cy, dz = Math.sin(az) * cy;
      const tree = .035 + .035 * fbm(Math.cos(az) * 14 + 40, Math.sin(az) * 14 + 40) + .012 * noise(x * .22, 3);
      let c;
      if (sy < 0) { // cỏ: chiếu xuống mặt đất, sọc cắt cỏ
        const gx = dx / -sy * 1.6, gz = dz / -sy * 1.6, far = Math.min(1, Math.hypot(gx, gz) / 45);
        const stripe = Math.sin(gx * 1.1) > 0 ? 1.14 : .88;
        const f = mix((.55 + .9 * fbm(gx * 9, gz * 9)) * (.75 + .5 * hash(x, y)), 1, far) * mix(stripe, 1, far * far);
        c = [mix(.085, .16, far) * f, mix(.25, .33, far) * f, mix(.035, .08, far) * f];
      } else if (sy < tree) { const f = .6 + .8 * noise(x * .15, y * .3); c = [.035 * f, .085 * f, .03 * f]; }
      else {
        const t = Math.pow(sy, .55), cl = Math.min(1, Math.max(0, (fbm(dx / (sy + .18) * 1.3 + 9, dz / (sy + .18) * 1.3 + 9) - .5) * 4.5)) * Math.min(1, sy * 6);
        c = [mix(mix(.62, .13, t), .95, cl), mix(mix(.78, .33, t), .96, cl), mix(mix(.92, .78, t), .98, cl)];
        const d = dx * sun.x + sy * sun.y + dz * sun.z;
        const g = d > .9985 ? 45 : Math.pow(Math.max(0, d), 220) * 1.2; c = [c[0] + g, c[1] + g * .95, c[2] + g * .85];
      }
      const o = (y * W + x) * 4; data[o] = half(c[0]); data[o + 1] = half(c[1]); data[o + 2] = half(c[2]); data[o + 3] = one;
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
