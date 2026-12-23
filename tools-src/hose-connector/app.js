import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Module from 'manifold-3d';
import wasmBinary from 'manifold-3d/manifold.wasm';
import { grassHDRI } from './grass.js';
import { L, t, lang, translate, setLang } from './i18n.js';
import { build, toSTL, DEFAULTS, LIMITS, GRIPS } from './model.js';

const $ = id => document.getElementById(id), keys = Object.keys(LIMITS);
const vn = (x, n = 1) => x.toLocaleString(L('vi-VN', 'en-US'), { minimumFractionDigits: n, maximumFractionDigits: 2 });
const state = { ...DEFAULTS };
const query = new URLSearchParams(location.hash.slice(1)), shot = query.has('shot'); // #shot: chỉ render hình, dùng làm ảnh bìa
const host = document.querySelector('main');
let wasm, cur, timer, dirty = true, touched = false;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
host.prepend(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 3000);
cam.up.set(0, 0, 1); cam.position.set(95, -190, 85);
const ctl = new OrbitControls(cam, renderer.domElement);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7f8d92, 1.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2); cam.add(sun); sun.position.set(-60, 90, 40); scene.add(cam);
const cutOn = { value: 0 }, pitch = { value: 1.6 };
// Mặt cắt y = 0: tô sáng và kẻ gạch 45 độ; hai chi tiết gạch ngược chiều nhau
const mat = (c, dir) => {
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: .05 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { cutOn, pitch });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP; varying vec3 vO;\nvoid main() { vP = position; vO = normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float cutOn, pitch; varying vec3 vP; varying vec3 vO;\nvoid main() {')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (cutOn > .5 && vO.y < -.999 && vP.y < .001) {
          float u = (vP.x ${dir} vP.z) / (pitch * 1.4142), a = abs(fract(u) - .5), w = fwidth(u);
          float ln = (1. - smoothstep(w * .3, w * 1.1, a)) * .8; // nét ~1 px, không đổi khi phóng to
          gl_FragColor.rgb = mix(vec3(.97, .96, .92), vec3(.1, .16, .19), ln);
        }`);
  };
  m.customProgramCacheKey = () => 'hatch' + dir;
  return m;
};
const conn = new THREE.Mesh(undefined, mat(0xc4cdd0, '+')), cap = new THREE.Mesh(undefined, mat(0x4d626b, '-'));
const tP = new THREE.Mesh(undefined, mat(0x6fa9ae, '+')), tH = new THREE.Mesh(undefined, mat(0xd39a78, '-'));
const hose = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ color: 0x3d8f68, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
const ring = c => new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: c, depthTest: false }));
const rin = ring(0xb4480f), rplug = ring(0x00707a);
scene.add(conn, cap, tP, tH, hose, rin, rplug);

function geom(man, cutHalf) {
  const src = cutHalf ? man.trimByPlane([0, 1, 0], 0) : man, n = src.calculateNormals(0, 35), m = n.getMesh();
  const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(m.vertProperties, m.numProp);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
  g.setIndex(new THREE.BufferAttribute(m.triVerts, 1));
  g.computeBoundingBox(); if (src !== man) src.delete(); n.delete(); return g;
}
const swap = (o, g) => { o.geometry.dispose(); o.geometry = g; };
const testing = () => $('vtest').checked;
const lift = () => $('vopen').checked ? Math.max(34, cur.d.barb - cur.d.zb + 4) : 0;
const edge = 4; // khoảng hở giữa hai mẫu thử
const circle = (r, z) => new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(r * Math.cos(i * Math.PI / 48), r * Math.sin(i * Math.PI / 48), z)));

function show() {
  if (!cur) return; dirty = true; const d = cur.d, c = $('vcut').checked;
  swap(conn, geom(cur.conn, c)); swap(cap, geom(cur.cap, c));
  const t = testing(); cutOn.value = c ? 1 : 0; pitch.value = Math.max(1.2, d.G * .13);
  swap(tP, geom(cur.tPlug, c)); swap(tH, geom(cur.tHose, c));
  tP.position.x = -d.ro - edge; tH.position.x = d.A + edge; tP.visible = tH.visible = t;
  conn.visible = !t; cap.visible = !t && $('vcap').checked; cap.position.z = lift();
  $('vopen').disabled = !cap.visible; $('vcap').disabled = $('vhose').disabled = t;
  const pts = [[d.A, d.SEAT], [d.G, d.SEAT], [d.G, d.barb + 60], [d.A, d.barb + 60], [d.A, d.SEAT]].map(q => new THREE.Vector2(...q));
  swap(hose, new THREE.LatheGeometry(pts, 64, c ? Math.PI / 2 : 0, c ? Math.PI : 2 * Math.PI).rotateX(Math.PI / 2));
  hose.visible = !t && $('vhose').checked;
  swap(rin, circle(d.A, t ? tH.geometry.boundingBox.max.z - 2 : d.barb - 2)); swap(rplug, circle(d.ro, t ? 1 : (d.tip + d.bot) / 2));
  rin.position.x = t ? tH.position.x : 0; rplug.position.x = t ? tP.position.x : 0;
}
function fit() {
  touched = false; dirty = true;
  const d = cur.d, t0 = testing(), low = t0 ? 0 : d.tip, top = t0 ? state.testH : Math.max(d.barb, $('vcap').checked ? d.zt + lift() : 0);
  const c = new THREE.Vector3(t0 ? d.A - d.ro : 0, 0, (top + low) / 2);
  const r = Math.hypot((top - low) / 2, t0 ? d.A + d.ro + edge : Math.max($('vcap').checked ? d.gripR : 0, d.flE)), t = Math.tan(cam.fov * Math.PI / 360);
  const h = host.clientHeight, bar = $('view').offsetHeight + 12, free = h < 620 ? (h - bar) / h : 1; // chừa chỗ cho hàng nút
  const dist = r / Math.sin(Math.atan(t * Math.min(free, cam.aspect))) * 1.03;
  if (free < 1) cam.setViewOffset(host.clientWidth, h, 0, -bar / 2, host.clientWidth, h); else cam.clearViewOffset();
  const dir = cam.position.clone().sub(ctl.target).normalize();
  ctl.target.copy(c); cam.position.copy(c).addScaledVector(dir, dist);
}
const lock = v => ['s1', 's2', 't1', 't2', 't3'].forEach(i => { $(i).disabled = v; });
function rebuild(refit) {
  if (!wasm) return;
  try {
    const next = build(wasm, state, 128); cur?.free(); cur = next;
  } catch (e) { $('msg').textContent = L('Không dựng được hình với kích thước này: ', 'Cannot build this size: ') + e.message; lock(true); return; }
  show(); if (refit && !touched) fit();
  const d = cur.d, bore = 2 * Math.min(d.rIn, d.rOut), w = [];
  if (bore < 5) w.push(L(`Lỗ thông chỉ còn Ø${vn(bore)} mm, nước chảy sẽ yếu.`, `The bore is only Ø${vn(bore)} mm, so water flow will be weak.`));
  if (d.H > state.bodyL + .01) w.push(L(`Vành thân tự dài thành ${vn(d.H)} mm để đoạn côn bên trong không quá dốc.`, `Collar extended to ${vn(d.H)} mm to keep the inner taper printable.`));
  if (state.flR - d.flR > .05) w.push(L(`Bo gốc giới hạn ở ${vn(d.flR)} mm để không lấn rãnh O-ring và mép vành.`, `Root fillet limited to ${vn(d.flR)} mm to clear the O-ring groove and collar edge.`));
  if (state.clear < .4) w.push(L('Khe hở ren dưới 0,4 mm dễ bị kẹt khi in FDM.', 'Thread clearance below 0.4 mm tends to seize on FDM prints.'));
  $('msg').textContent = w.join(' ');
  $('info').innerHTML = [['Lỗ thông đầu vào', 'Ø' + vn(2 * d.rOut)], ['Lỗ thông đầu ra', 'Ø' + vn(2 * d.rIn)], ['Ống mềm vừa', `${vn(state.hoseD)} / ${vn(2 * d.G)}`],
    ['Ren thân, bước 2', 'Ø' + vn(2 * d.T)], ['Đáy rãnh O-ring', 'Ø' + vn(2 * d.ro - 2.5)], ['Rộng rãnh O-ring', vn(2)], ['Ø ngoài nắp', 'Ø' + vn(2 * d.gripR)], ['Ren nắp, đỉnh', 'Ø' + vn(2 * d.capT)], ['Ø ngoài vành thân', 'Ø' + vn(2 * d.flE)], ['Dài vành thân thực tế', vn(d.H)], ['Dài toàn thân', vn(d.length)]]
    .map(([a, b]) => `<dt>${t(a)}</dt><dd>${b}</dd>`).join('');
  $('tin').textContent = L('Vào', 'In') + ` Ø${vn(2 * d.ro)}`; $('tout').textContent = L('Ra', 'Out') + ` Ø${vn(2 * d.A)}`;
  const calc = (D, c) => L('Ø in thật', 'Printed Ø') + `: ${vn(D)} ${c < 0 ? '+' : '−'} ${vn(Math.abs(c))} = ${vn(D - c)} mm`;
  $('realIn').textContent = calc(state.plugD, state.plugC); $('realOut').textContent = calc(state.hoseD, state.hoseC);
  const g = m => vn(m.volume() * 1.24e-3); // PLA đặc 1,24 g/cm3
  const all = vn((cur.conn.volume() + cur.cap.volume()) * 1.24e-3);
  $('tinfo').textContent = L(`Nhựa PLA: đầu vào ${g(cur.tPlug)} g, đầu ra ${g(cur.tHose)} g. Cả bộ thật in đặc: ${all} g.`, `PLA: input ${g(cur.tPlug)} g, output ${g(cur.tHose)} g. Full set, solid: ${all} g.`);
  saveURL();
  lock(false);
}
const later = () => { clearTimeout(timer); timer = setTimeout(() => rebuild(true), 60); };

const FIELDS = {
  'g-in': [['plugD', 'Đường kính Ø (mm)', .1], ['plugC', 'Clearance (mm)', .05], ['plugL', 'Chiều dài (mm)', .5]],
  'g-out': [['hoseD', 'Đường kính Ø (mm)', .1], ['hoseC', 'Clearance (mm)', .05], ['wall', 'Độ dày thành ống mềm (mm)', .1], ['hoseL', 'Chiều dài (mm)', .5]],
  'g-body': [['bodyL', 'Chiều dài vành (mm)', .5], ['flW', 'Nới rộng mỗi bên (mm)', .5], ['flN', 'Số ngấn / cạnh', 1], ['flH', 'Độ nổi ngấn (mm)', .1], ['flR', 'Bo gia cố gốc (mm)', .1], ['clear', 'Khe hở ren (mm)', .05]],
  'g-cap': [['gripN', 'Số ngấn / cạnh', 1], ['gripH', 'Độ nổi ngấn (mm)', .1], ['capL', 'Chiều dài tay cầm (mm)', .5]],
  'g-test': [['testH', 'Chiều cao mẫu thử (mm)', 1]] };
for (const g of ['grip', 'fl']) { LIMITS[g + 'N'] = [3, 60]; LIMITS[g + 'H'] = [.5, 12]; keys.push(g + 'N', g + 'H'); }
// Cấu hình nằm trong địa chỉ: tải lại không mất, gửi link là người khác mở đúng kích thước
for (const g of ['grip', 'fl']) if (GRIPS[query.get(g)]) {
  state[g] = query.get(g); const { n, h } = GRIPS[state[g]];
  if (n) { state[g + 'N'] = n[0]; LIMITS[g + 'N'] = n.slice(1); } if (h) { state[g + 'H'] = h[0]; LIMITS[g + 'H'] = h.slice(1); }
}
for (const key of keys) {
  const v = parseFloat(query.get(key)); if (!Number.isFinite(v)) continue;
  const [lo, hi] = LIMITS[key]; state[key] = Math.min(hi, Math.max(lo, key.endsWith('N') ? Math.round(v) : v));
}
function saveURL() {
  if (shot) return;
  const q = new URLSearchParams(); for (const k in state) if (state[k] !== DEFAULTS[k]) q.set(k, state[k]);
  history.replaceState(null, '', q.size ? '#' + q : location.pathname + location.search);
}
for (const [box, list] of Object.entries(FIELDS)) $(box).innerHTML = list.map(([id, label, step]) =>
  `<div class="f" id="f-${id}"><label for="${id}">${t(label)}</label><button class="st" data-k="${id}" data-d="-1" aria-label="${L('Giảm', 'Decrease')} ${t(label)}">−</button><input type="number" inputmode="decimal" id="${id}" step="${step}"><button class="st" data-k="${id}" data-d="1" aria-label="${L('Tăng', 'Increase')} ${t(label)}">+</button><input type="range" data-for="${id}" step="${step}" aria-label="${t(label)}"></div>`).join('');
$('grip').innerHTML = $('fl').innerHTML = Object.entries(GRIPS).map(([k, g]) => `<option value="${k}">${t(g.name)}</option>`).join('');
function gripUI(reset, which = ['grip', 'fl']) { // mỗi kiểu có khoảng số ngấn / độ nổi riêng
  for (const w of which) for (const [key, r] of [[w + 'N', GRIPS[state[w]].n], [w + 'H', GRIPS[state[w]].h]]) {
    $(w).value = state[w];
    $('f-' + key).hidden = !r; if (!r) continue;
    LIMITS[key] = [r[1], r[2]]; if (reset) state[key] = r[0];
    for (const el of [$(key), document.querySelector(`[data-for=${key}]`)]) { el.min = r[1]; el.max = r[2]; el.value = state[key]; }
  }
}
for (const g of ['grip', 'fl']) $(g).onchange = () => { state[g] = $(g).value; gripUI(true, [g]); rebuild(true); };

for (const key of keys) {
  const num = $(key), rng = document.querySelector(`[data-for=${key}]`);
  const [lo0, hi0] = LIMITS[key];
  for (const el of [num, rng]) { el.min = lo0; el.max = hi0; el.value = state[key]; }
  rng.oninput = () => { state[key] = +rng.value; num.value = rng.value; later(); };
  num.oninput = () => { const v = num.valueAsNumber, [lo, hi] = LIMITS[key]; if (v >= lo && v <= hi) { state[key] = v; rng.value = v; later(); } };
  num.onchange = () => { const [lo, hi] = LIMITS[key], raw = num.valueAsNumber, v = key.endsWith('N') ? Math.round(raw) : raw; state[key] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : state[key]; num.value = rng.value = state[key]; later(); };
}
gripUI();
$('lang').textContent = L('English', 'Tiếng Việt'); $('lang').onclick = () => setLang(L('en', 'vi'));
document.documentElement.lang = lang; translate(document.body); document.title = L('Tùy biến đầu nối ống', 'Parametric hose connector') + ' — Nguyen Xuan Vinh';
if (shot) { document.documentElement.classList.add('shot'); $('vcut').checked = query.has('cut'); $('vopen').checked = !query.has('cut'); rin.visible = rplug.visible = false; }
document.querySelectorAll('.st').forEach(b => { b.onclick = () => {
  const n = $(b.dataset.k), s = +n.step; n.value = +(Math.round((state[n.id] + s * b.dataset.d) / s) * s).toFixed(2); n.onchange();
}; });
const secs = [...document.querySelectorAll('section[data-tab]')];
$('tabs').innerHTML = secs.map((s, i) => `<button role="tab" data-i="${i}">${t(s.dataset.tab)}</button>`).join('');
const openTab = i => { secs.forEach((s, j) => s.classList.toggle('on', i === j)); [...$('tabs').children].forEach((b, j) => b.setAttribute('aria-selected', i === j)); $('scroll').scrollTop = 0; $('tabs').children[i].scrollIntoView({ block: 'nearest', inline: 'center' }); };
$('tabs').onclick = e => { const i = e.target.dataset.i; if (i !== undefined) openTab(+i); }; openTab(0);
$('full').onclick = () => { const f = document.body.classList.toggle('full'); $('full').textContent = t(f ? 'Hiện bảng chỉnh' : 'Phóng 3D'); $('full').setAttribute('aria-pressed', f); };
$('fitv').onclick = fit;

const BG = { moss: ['Rêu', 0x262b1f, 0xa57c56, 0xe9e7dc], light: ['Sáng', 0xdfe4e6], dark: ['Tối', 0x1a2023], grass: ['Sân cỏ'] }; let sky;
function setBG(m) {
  if (!BG[m]) m = 'moss';
  document.documentElement.dataset.bg = m; $('bg').textContent = L('Nền: ', 'Scene: ') + t(BG[m][0]);
  const g = m === 'grass';
  if (g && !sky) sky = grassHDRI(innerWidth < 761 ? 1024 : 2048, innerWidth < 761 ? 512 : 1024);
  scene.background = g ? sky : new THREE.Color(BG[m][1]); scene.environment = g ? sky : null;
  scene.backgroundBlurriness = g ? .06 : 0; scene.backgroundRotation.x = scene.environmentRotation.x = Math.PI / 2; // trục Z hướng lên
  hemi.intensity = g ? .35 : m === 'dark' || m === 'moss' ? 1.3 : 1.7; sun.intensity = g ? 1.5 : 2.2; scene.environmentIntensity = .9;
  conn.material.color.set(BG[m][3] ?? 0xc4cdd0); cap.material.color.set(BG[m][2] ?? 0x4d626b);
  rin.material.color.set({ dark: 0xf2965f, moss: 0xe8b07c }[m] ?? 0xb4480f); rplug.material.color.set({ dark: 0x55c4cc, moss: 0xd4ff00 }[m] ?? 0x00707a);
  try { localStorage.setItem('connector-bg', m); } catch {} dirty = true;
}
$('bg').onclick = () => { const k = Object.keys(BG); setBG(k[(k.indexOf(document.documentElement.dataset.bg) + 1) % k.length]); };
let saved; try { saved = localStorage.getItem('connector-bg'); } catch {} setBG(shot ? 'moss' : saved);
// Người dùng đã tự zoom/dời thì giữ nguyên góc nhìn khi kéo thanh trượt
let d0, p0 = new THREE.Vector3();
ctl.addEventListener('change', () => { dirty = true; });
ctl.addEventListener('start', () => { d0 = cam.position.distanceTo(ctl.target); p0.copy(ctl.target); });
ctl.addEventListener('end', () => { if (Math.abs(cam.position.distanceTo(ctl.target) - d0) > .5 || p0.distanceTo(ctl.target) > .5) touched = true; });
renderer.domElement.addEventListener('wheel', () => { touched = true; }, { passive: true });
$('reset').onclick = () => { touched = false; Object.assign(state, DEFAULTS); keys.forEach(x => { $(x).value = document.querySelector(`[data-for=${x}]`).value = state[x]; }); gripUI(); rebuild(true); };
$('vcut').onchange = $('vhose').onchange = show;
$('vcap').onchange = $('vtest').onchange = $('vopen').onchange = () => { show(); fit(); };

function save(part, label) {
  clearTimeout(timer);
  const r = build(wasm, state, 256), a = document.createElement('a'); // lưới mịn khi xuất
  a.href = URL.createObjectURL(new Blob([toSTL(r[part])], { type: 'model/stl' }));
  a.download = `${label}_vao${+(state.plugD - state.plugC).toFixed(2)}_ra${+(state.hoseD - state.hoseC).toFixed(2)}${part === 'cap' ? '_' + state.grip : ''}.stl`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); r.free();
}
$('s1').onclick = () => save('conn', 'than'); $('s2').onclick = () => save('cap', 'nap');
$('t1').onclick = () => save('tPlug', 'thu-dau-vao'); $('t2').onclick = () => save('tHose', 'thu-dau-ra'); $('t3').onclick = () => save('test', 'thu-ca-hai');

function size() { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (cur) fit(); }
new ResizeObserver(size).observe(host); size();
const right = new THREE.Vector3();
function tag(el, r, z, x0 = 0) { // bám mép phải của vòng tròn kích thước
  right.setFromMatrixColumn(cam.matrixWorld, 0).setZ(0).normalize().multiplyScalar(r).setZ(z); right.x += x0; right.project(cam);
  const x = Math.min((right.x + 1) / 2 * host.clientWidth + 14, host.clientWidth - el.offsetWidth - 6);
  el.style.transform = `translate(${x}px,${(1 - right.y) / 2 * host.clientHeight - 14}px)`;
}
renderer.setAnimationLoop(() => { // chỉ vẽ khi có thay đổi, đỡ tốn pin
  ctl.update(); if (!dirty) return; dirty = false; renderer.render(scene, cam); if (cur) { tag($('tout'), cur.d.A, rin.geometry.attributes.position.getZ(0), rin.position.x); tag($('tin'), cur.d.ro, rplug.geometry.attributes.position.getZ(0), rplug.position.x); } });

Module({ wasmBinary, locateFile: f => f }).then(m => { m.setup(); wasm = m; rebuild(true); }).catch(e => { $('msg').textContent = L('Không khởi động được bộ dựng hình: ', 'The 3D engine failed to start: ') + e.message; });
