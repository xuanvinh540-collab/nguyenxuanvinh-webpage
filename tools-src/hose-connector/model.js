// Hình học tham số của đầu nối, theo "pipet hread tighten.FCStd". Đơn vị mm, trục Z.
// Đầu vào = đầu cắm O-ring (plug). Đầu ra = đầu gắn ống mềm (hose).
export const DEFAULTS = { plugD: 21, plugC: 0.2, plugL: 20, hoseD: 16, hoseC: 0.2, wall: 2, hoseL: 17,
  bodyL: 15, fl: 'scallop', flW: 0, flN: 8, flH: 3, flR: 0, clear: 0.8, capL: 34, grip: 'lobes', gripN: 4, gripH: 7, testH: 12 };
export const LIMITS = { plugD: [12, 60], plugC: [-1, 2], plugL: [10, 60], hoseD: [8, 60], hoseC: [-1, 2], wall: [1, 6], hoseL: [16, 60],
  bodyL: [6, 50], flW: [0, 20], flR: [0, 6], clear: [0.2, 1.6], capL: [28, 70], testH: [5, 30] };
// n / h: [mặc định, nhỏ nhất, lớn nhất]; thiếu = kiểu đó không dùng
export const GRIPS = {
  lobes: { name: 'Múi lớn (gốc)', n: [4, 3, 6], h: [7, 2, 12] },
  lines: { name: 'Ngấn dọc', n: [36, 12, 60], h: [1.5, .5, 4] },
  knurl: { name: 'Khía chéo quả trám', n: [30, 16, 48], h: [1.5, .5, 3] },
  rings: { name: 'Ngấn ngang', n: [6, 2, 10], h: [1.5, .5, 4] },
  nut: { name: 'Lục giác (nut)' },
  edges: { name: 'Đa giác nhiều cạnh', n: [8, 5, 16] },
  scallop: { name: 'Lõm ngón tay', n: [8, 4, 16], h: [3, 1, 6] },
  smooth: { name: 'Trơn' },
};
const isPoly = g => g === 'nut' || g === 'edges';
const reach = (g, R, n, h) => g === 'smooth' ? R : isPoly(g) ? (R + .6) / Math.cos(Math.PI / n) : R + h;
const PITCH = 2, TOP = -1.146, SEAT = 10.854;

export function derive(p) {
  const A = (p.hoseD - p.hoseC) / 2, ro = (p.plugD - p.plugC) / 2; // bán kính in thật
  const G = p.hoseD / 2 + p.wall;          // mặt trong vấu kẹp, theo ống danh nghĩa
  const T = G + 3.8;                       // bán kính đỉnh ren thân
  const rIn = Math.max(A - 2.4, A * .4), rOut = Math.max(ro - 4.5, ro * .3);
  const R1 = T + 1.8, R2 = Math.max(R1, ro + 2) + p.flW; // vành thân
  const fn = p.fl === 'nut' ? 6 : p.flN, flE = reach(p.fl, R2, fn, p.flH), wide = flE > R1 + .01;
  const H = Math.max(p.bodyL, Math.abs(rIn - rOut) + (wide ? 1.3 : 0)); // côn chuyển tiếp <= 45 độ
  const bot = TOP - H, tip = bot - p.plugL, barb = SEAT + p.hoseL;
  // Nắp: dài thêm về phía trên; ngắn đi thì bớt trên trước (tối đa 3 mm), rồi mới bớt dưới
  const zt = Math.max(29, p.capL - 2), zb = zt - p.capL, capR = G + 8.1;
  const n = p.grip === 'nut' ? 6 : p.gripN, gripR = reach(p.grip, capR, n, p.gripH);
  const grooves = p.plugL >= 14 ? [5.146, Math.min(15.146, p.plugL - 4.854)] : [5.146];
  // bo gia cố gốc: không lấn rãnh O-ring trên cùng, không vượt mặt dưới vành
  const flR = Math.max(0, Math.min(p.flR, R2 - 1.2 - ro, p.plugL - grooves.at(-1) - 1.5));
  return { A, G, ro, T, rIn, rOut, R1, R2, wide, H, bot, tip, barb, zt, zb, TOP, SEAT, capR, gripR, n, grooves, fn, flE, flR,
    capT: T + p.clear / 2, fingers: Math.max(6, Math.round(12 * (G + 1.2) / 11.6)), length: barb - tip };
}

const arc = (cx, cy, r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});

export function build(wasm, p, seg = 96) {
  const { Manifold, CrossSection } = wasm, d = derive(p), trash = [];
  const k = o => (trash.push(o), o);
  const rev = pts => k(k(new CrossSection([pts], 'NonZero')).revolve(seg));
  const cut = (a, b) => k(Manifold.difference(a, b));
  const add = (...l) => k(Manifold.union(l));
  const and = (a, b) => k(Manifold.intersection(a, b));
  // Ren phải: lưới bám theo đường xoắn, các hàng đỉnh nằm đúng trên cạnh của biên dạng ren
  const rod = (r, z0, z1) => {
    const row = [[-.125, r], [.125, r], [.75, r - 1.08], [1, r - 1.23], [1.25, r - 1.08]], nb = row.length;
    const base = 1 + PITCH * (Math.floor((z0 - 1) / PITCH) - 2), K = nb * Math.ceil((z1 - base) / PITCH + 2);
    const pos = [], tri = [], id = (i, j) => i === seg ? (j + nb) : i * (K + 1) + j;
    for (let i = 0; i < seg; i++) for (let j = 0; j <= K; j++) {
      const a = 2 * Math.PI * i / seg, [dz, q] = row[j % nb];
      pos.push(q * Math.cos(a), q * Math.sin(a), base + PITCH * (Math.floor(j / nb) + i / seg) + dz);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < (i === seg - 1 ? K - nb : K); j++) {
      const v = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
      tri.push(v[0], v[1], v[2], v[0], v[2], v[3]);
    }
    const lo = pos.length / 3, hi = lo + 1;
    pos.push(0, 0, base - 9, 0, 0, base + PITCH * (K / nb + 1) + 9);
    const low = [], up = [];
    for (let i = 0; i < seg; i++) { low.push(id(i, 0)); up.push(id(i, K)); }
    for (let j = nb; j > 0; j--) low.push(id(0, j));
    for (let j = K - 1; j >= K - nb; j--) up.push(id(seg - 1, j)); // id(seg-1,K-nb) kề id(0,K)
    low.forEach((v, n) => tri.push(lo, low[(n + 1) % low.length], v));
    up.forEach((v, n) => tri.push(hi, v, up[(n + 1) % up.length]));
    const mesh = new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(pos), triVerts: new Uint32Array(tri) });
    const m = k(new Manifold(mesh));
    return k(k(m.trimByPlane([0, 0, 1], z0)).trimByPlane([0, 0, -1], -z1));
  };
  const { A, G, ro, T, rIn, rOut, R1, R2, bot, tip, barb, zt, zb, flE } = d;

  // ---- Thân tay cầm dùng chung cho nắp và vành thân: bán kính lõi R, ngoài E, từ z0 đến z1
  const polar = (m, f) => Array.from({ length: m }, (_, i) => { const a = 2 * Math.PI * i / m, q = f(a, i); return [q * Math.cos(a), q * Math.sin(a)]; });
  const gripBody = (kind, R, E, n, h, z0, z1, ct, shell) => {
    const len = z1 - z0;
    const prism = (pts, twist = 0) => k(k(k(new CrossSection([pts], 'NonZero')).extrude(len + 2, twist ? 40 : 0, twist)).translate([0, 0, z0 - 1]));
    const plain = e => rev([[0, z0], [e - 1, z0], [e, z0 + 1], [e, z1 - ct], [e - ct, z1], [0, z1]]);
    const spin = o => Array.from({ length: n }, (_, i) => k(o.rotate([0, 0, 360 * i / n])));
    if (kind === 'lobes') {
      const half = Math.min(6 * R / 18.5, R * Math.sin(Math.PI / n) * .85), cx = E + .31 - half;
      const lobe = prism([[0, -half], ...arc(cx, 0, half, -Math.PI / 2, Math.PI / 2, 24), [0, half]]);
      return and(shell ?? plain(E), add(prism(polar(seg, () => R)), ...spin(lobe)));
    }
    if (kind === 'lines') return and(plain(E), prism(polar(n * 10, a => R + h * (.5 + .5 * Math.cos(n * a)))));
    if (kind === 'knurl') {
      const saw = polar(n * 2, (_, i) => i % 2 ? R : E), tw = len / Math.sqrt(3) / R * 180 / Math.PI;
      return add(and(plain(E), and(prism(saw, tw), prism(saw, -tw))), plain(R));
    }
    if (kind === 'rings') {
      const q = Math.min(2, len * .2), a = z0 + q, b = z1 - q, c = Math.max(1, Math.min(n, Math.floor(len / 2))), m = c * 16, t = Math.min(1, q);
      return rev([[0, z0], [R - t, z0], [R, z0 + t], ...Array.from({ length: m + 1 }, (_, i) =>
        [R + h * (.5 - .5 * Math.cos(2 * Math.PI * c * i / m)), a + (b - a) * i / m]), [R - Math.min(ct, q), z1], [0, z1]]);
    }
    if (isPoly(kind)) return and(plain(E), prism(polar(n, () => E)));
    if (kind === 'scallop') {
      const w = Math.PI * E / n * .7, c = Math.min(h, .8 * w), q = (w * w + c * c) / (2 * c);
      return add(cut(plain(E), add(...spin(prism(arc(E + q - c, 0, q, 0, 2 * Math.PI, 96).slice(0, -1))))), plain(R));
    }
    return plain(R);
  };

  // ---- Thân đầu nối
  const step = d.wide ? [[R2 - .5, TOP - 1.3], [R1, TOP - 1.3]] : [];
  const lo = d.wide ? TOP - 1.8 : TOP - 1;
  const outer = rev([[0, tip], [ro - 2, tip], ...arc(ro - 2, tip + 2, 2, -Math.PI / 2, 0, 12), 
    ...(d.flR > .05 ? arc(ro + d.flR, bot - d.flR, d.flR, Math.PI, Math.PI / 2, 12) : [[ro, bot]]), [R2 - 1, bot], [R2, bot + 1], [R2, lo], ...step, [R1, TOP - 1], [R1 - 1, TOP], [G + 2.4, TOP],
    [G + 2.4, 24.318], [G + 1.2, 26.318], [G, 26.318], [G, SEAT], [A, SEAT], [A, barb - 2], [A - .461, barb], [0, barb]]);
  const lead = rev([[0, TOP - .5], [T + 1, TOP - .5], [T + 1, SEAT - 2], [T, SEAT - 1], [T - 1, SEAT], [0, SEAT]]);
  const thread = and(rod(T, TOP - .4, SEAT + .5), lead);
  const bore = rev([[0, tip - 1], [rOut, tip - 1], [rOut, bot], [rIn, TOP - (d.wide ? 1.3 : 0)], [rIn, barb + 1], [0, barb + 1]]);
  const rings = d.grooves.map(z => rev(arc(ro - .25, tip + z, 1, 0, 2 * Math.PI, 32).slice(0, -1)));
  const slot2 = k(new CrossSection([[...arc(0, 13.5, 1.5, Math.PI, 2 * Math.PI, 12), [1.5, 32], [-1.5, 32]]], 'NonZero'));
  // mặt phẳng XY -> YZ, đùn theo X
  const slot = k(k(k(slot2.extrude(6)).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1])).translate([G - .4, 0, 0]));
  const slots = Array.from({ length: d.fingers }, (_, i) => k(slot.rotate([0, 0, 360 * i / d.fingers])));
  const conn = cut(add(outer, thread, ...(p.fl === 'smooth' ? [] : [gripBody(p.fl, R2, flE, d.fn, p.flH, bot, TOP - (d.wide ? 1.3 : 0), 1)])), add(bore, ...rings, ...slots));

  // ---- Nắp vặn
  const R = d.capR, s = G - 10.4, dn = zb + 2, up = zt - 32;
  const shell = p.grip === 'lobes' ? rev([[0, zb], [18.203 + s, zb], [18.203 + s, .846 + dn],
    ...arc(23.73 + s, .846 + dn, 5.527, Math.PI, Math.PI - 1.3764, 14).slice(1),
    ...arc(21.978 + s, 9.723 + dn, 3.522, -1.3764, 0, 10).slice(1),
    ...arc(16.5 + s, 23.119 + up, 9, 0, 1.4107, 20), [17.9 + s, zt], [0, zt]].filter(q => q[1] <= zt)
    .map(([x, z]) => [x > R ? R + (x - R) * p.gripH / 7 : x, z])) : undefined;
  const body = gripBody(p.grip, R, d.gripR, d.n, p.gripH, zb, zt, 2, shell);
  const cone = rev([[0, zb - 1], [G + 6.1, zb - 1], [G + 6.1, 13.099], [G + .1, 28.351], [G + .1, zt + 1], [0, zt + 1]]);
  const recess = rev([[0, zb - 1], [G + 6.1, zb - 1], [G + 6.1, zb + 1], [0, zb + 1]]);
  const top = rev([[0, 23], [G + 6.1, 23], [G + 6.1, zt + 1], [0, zt + 1]]);
  const cap = cut(body, and(add(rod(d.capT, zb + .5, 23.5), recess, top), cone));

  // ---- Mẫu in thử: chỉ đoạn ống, thành mỏng, mặt cắt phẳng nằm trên bàn in
  const t1 = Math.min(p.testH, p.plugL), t2 = Math.min(p.testH, p.hoseL);
  const pb = Math.max(rOut, ro - 2.85), hb = Math.max(rIn, A - 1.6);
  const pOuter = rev([[0, 0], [ro, 0], ...arc(ro - 2, t1 - 2, 2, 0, Math.PI / 2, 12), [0, t1]]);
  const pRings = d.grooves.filter(z => z + 1.5 < t1).map(z => rev(arc(ro - .25, t1 - z, 1, 0, 2 * Math.PI, 32).slice(0, -1)));
  const tPlug = cut(pOuter, add(rev([[0, -1], [pb, -1], [pb, t1 + 1], [0, t1 + 1]]), ...pRings));
  const tHose = cut(rev([[0, 0], [A, 0], [A, t2 - 2], [A - .461, t2], [0, t2]]), rev([[0, -1], [hb, -1], [hb, t2 + 1], [0, t2 + 1]]));
  const test = Manifold.union([k(tPlug.translate([-ro - 3, 0, 0])), k(tHose.translate([A + 3, 0, 0]))]);
  const keep = { conn, cap, tPlug, tHose, test };

  const kept = new Set(Object.values(keep));
  trash.forEach(o => kept.has(o) || o.delete());
  return { ...keep, d, free: () => kept.forEach(o => o.delete()) };
}

export function toSTL(man) {
  const m = man.getMesh(), n = m.numTri, buf = new ArrayBuffer(84 + 50 * n), v = new DataView(buf);
  v.setUint32(80, n, true);
  const P = i => { const o = i * m.numProp; return [m.vertProperties[o], m.vertProperties[o + 1], m.vertProperties[o + 2]]; };
  for (let t = 0, o = 84; t < n; t++, o += 50) {
    const [a, b, c] = [0, 1, 2].map(j => P(m.triVerts[3 * t + j]));
    const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]);
    const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1;
    [...N.map(x => x / l), ...a, ...b, ...c].forEach((x, i) => v.setFloat32(o + 4 * i, x, true));
  }
  return buf;
}
