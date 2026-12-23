// Ngôn ngữ: tiếng Anh cho khách quốc tế, tiếng Việt khi trình duyệt là tiếng Việt hoặc người dùng chọn
let saved; try { saved = localStorage.getItem('connector-lang'); } catch {}
export const lang = saved ?? (navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en');
export const L = (vi, en) => lang === 'vi' ? vi : en;
const EN = {
  'Tùy biến đầu nối ống': 'Hose connector', 'Đầu vào': 'Input', 'Đầu ra': 'Output', 'Vành thân': 'Collar', 'Nắp': 'Cap', 'In thử': 'Fit test', 'Thông số': 'Specs',
  'đầu cắm O-ring': 'O-ring plug', 'đầu gắn ống mềm': 'hose barb', 'chỗ giữ tay khi siết nắp': 'hold here while tightening', 'Kiểu ngấn': 'Grip style', 'Tay cầm nắp': 'Cap grip',
  'In thử độ khít': 'Fit test print', 'Thông số tính ra': 'Resulting dimensions', 'Cả hai': 'Both',
  'Chỉ in đoạn ống thành mỏng, đúng Ø in thật, để thử vừa khít trước khi in cả bộ.': 'Thin tube sections at the real printed Ø. Check the fit before printing the full set.',
  'Tải STL thân': 'Body STL', 'Tải STL nắp': 'Cap STL', 'Về kích thước gốc': 'Reset to original size',
  'Tách nắp': 'Lift cap', 'Cắt đôi': 'Section', 'Ống mềm': 'Hose', 'Mẫu in thử': 'Fit test', 'Vừa khung': 'Fit view', 'Phóng 3D': 'Expand 3D', 'Hiện bảng chỉnh': 'Show controls',
  'Đường kính Ø (mm)': 'Diameter Ø (mm)', 'Chiều dài (mm)': 'Length (mm)', 'Độ dày thành ống mềm (mm)': 'Hose wall thickness (mm)', 'Chiều dài vành (mm)': 'Collar length (mm)',
  'Nới rộng mỗi bên (mm)': 'Extra width per side (mm)', 'Số ngấn / cạnh': 'Ridges / sides', 'Độ nổi ngấn (mm)': 'Ridge height (mm)', 'Bo gia cố gốc (mm)': 'Root fillet (mm)',
  'Khe hở ren (mm)': 'Thread clearance (mm)', 'Chiều dài tay cầm (mm)': 'Grip length (mm)', 'Chiều cao mẫu thử (mm)': 'Test piece height (mm)',
  'Múi lớn (gốc)': 'Large lobes (original)', 'Ngấn dọc': 'Vertical ridges', 'Khía chéo quả trám': 'Diamond knurl', 'Ngấn ngang': 'Horizontal rings', 'Lục giác (nut)': 'Hex nut',
  'Đa giác nhiều cạnh': 'Polygon', 'Lõm ngón tay': 'Finger scallops', 'Trơn': 'Smooth',
  'Lỗ thông đầu vào': 'Input bore', 'Lỗ thông đầu ra': 'Output bore', 'Ống mềm vừa': 'Fits hose (ID / OD)', 'Ren thân, bước 2': 'Body thread, 2 mm pitch', 'Đáy rãnh O-ring': 'O-ring groove base',
  'Rộng rãnh O-ring': 'O-ring groove width', 'Ø ngoài nắp': 'Cap outer Ø', 'Ren nắp, đỉnh': 'Cap thread, major', 'Ø ngoài vành thân': 'Collar outer Ø', 'Dài vành thân thực tế': 'Actual collar length', 'Dài toàn thân': 'Overall body length',
  'Rêu': 'Moss', 'Sáng': 'Light', 'Tối': 'Dark', 'Sân cỏ': 'Grass',
};
export const t = s => lang === 'vi' ? s : EN[s] ?? s;
export function translate(root) {
  if (lang === 'vi') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  for (const n of list) { const k = n.data.trim(); if (k && EN[k]) n.data = n.data.replace(k, EN[k]); }
}
export function setLang(l) { try { localStorage.setItem('connector-lang', l); } catch {} location.reload(); }
