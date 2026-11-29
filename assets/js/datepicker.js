// ชื่อที่ใช้แสดงแทนชื่อจุดบริการในระบบ HosXP: เพิ่ม/แก้ได้ที่นี่ที่เดียว มีผลทุกหน้า
const DEPT_ALIAS = { 'จุดซักประวัติผู้ป่วยนอก(OPD)': 'ผู้ป่วยนอก', 'ห้องตรวจโรคER': 'ห้องฉุกเฉิน', 'ฝ่ายทันตสาธารณสุข': 'ทันตกรรม' };
const deptName = (n) => DEPT_ALIAS[n] || n;

// ตัวเลือกวันที่ที่ใช้ร่วมกันทุกหน้า (ภาพรวมและหน้าแผนก)
// โหมดวันเดียว: k = 'latest' (ติดตามวันล่าสุดเสมอ) หรือ 'day' (วันที่กำหนด)
// โหมดช่วงวันที่: k = '7' | '30' | '90' | 'custom'
// ค่าที่เลือกจำไว้ใน localStorage จึงใช้ต่อได้ทุกหน้า
// ต้องมี markup จาก templates/controls.html ในหน้า
function DatePicker({ min, end, onChange }) {
  const $ = (id) => document.getElementById(id);
  const parse = (s) => new Date(s + 'T00:00:00Z');
  const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const short = (s) => parse(s).toLocaleDateString('th-TH', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  const KEY = 'np-range5';
  const PRESETS = [
    { k: '7', l: '7 วัน', r: () => [addDays(end, -6), end] },
    { k: '30', l: '30 วัน', r: () => [addDays(end, -29), end] },
    { k: '90', l: 'ทั้งหมด', r: () => [min, end] },
  ];
  const validRange = (x) => {
    if (!x) return null;
    const p = PRESETS.find((q) => q.k === x.k);
    if (p) { const [s, e] = p.r(); return { k: p.k, s, e }; }
    return x.k === 'custom' && x.s >= min && x.e <= end && x.s <= x.e ? { k: 'custom', s: x.s, e: x.e } : null;
  };
  let state = { k: 'latest', s: end, e: end };
  let lastRange = validRange({ k: '7' });
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    const st = saved.state || {};
    if (st.k === 'day' && st.s >= min && st.s <= end) state = { k: 'day', s: st.s, e: st.s };
    else if (st.k !== 'latest') state = validRange(st) || state;
    lastRange = validRange(saved.lastRange) || lastRange;
  } catch (e) {}
  const isDay = () => state.k === 'latest' || state.k === 'day';

  const pres = $('presets'); pres.replaceChildren();
  for (const p of PRESETS) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = p.l; b.dataset.k = p.k;
    b.addEventListener('click', () => { const [s, e] = p.r(); set(s, e, p.k); });
    pres.appendChild(b);
  }
  const dd = $('dDay'), ds = $('dStart'), de = $('dEnd');
  for (const i of [dd, ds, de]) { i.min = min; i.max = end; }
  $('dayLatest').textContent = 'วันล่าสุด (' + short(end) + ')';
  const setDay = (d) => { d = d < min ? min : d > end ? end : d; set(d, d, d === end ? 'latest' : 'day'); };
  dd.onchange = () => { if (dd.value && dd.validity.valid) setDay(dd.value); };
  $('dayPrev').onclick = () => setDay(addDays(state.s, -1));
  $('dayNext').onclick = () => setDay(addDays(state.s, 1));
  $('dayLatest').onclick = () => setDay(end);
  $('modeDay').onclick = () => { if (!isDay()) setDay(state.e); };
  $('modeRange').onclick = () => { if (isDay()) set(lastRange.s, lastRange.e, lastRange.k); };
  ds.onchange = de.onchange = () => {
    if (!ds.value || !de.value || !ds.validity.valid || !de.validity.valid) return;
    let s = ds.value, e = de.value; if (s > e) [s, e] = [e, s];
    if (s === e) setDay(s); else set(s, e, 'custom');
  };

  function sync() {
    const day = isDay();
    $('modeDay').setAttribute('aria-pressed', String(day)); $('modeRange').setAttribute('aria-pressed', String(!day));
    $('pickDay').hidden = !day; $('pickRange').hidden = day;
    for (const b of pres.children) b.setAttribute('aria-pressed', String(b.dataset.k === state.k));
    $('dayLatest').setAttribute('aria-pressed', String(state.k === 'latest'));
    dd.value = state.s; ds.value = state.s; de.value = state.e;
    $('dayPrev').disabled = state.s <= min; $('dayNext').disabled = state.s >= end;
  }
  function set(s, e, k) {
    state = { s, e, k };
    if (!isDay()) lastRange = { s, e, k };
    try { localStorage.setItem(KEY, JSON.stringify({ state, lastRange })); } catch (err) {}
    sync();
    onChange(state);
  }
  sync();
  return { get state() { return state; }, isDay };
}
