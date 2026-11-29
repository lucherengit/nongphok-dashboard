{
const API = 'https://app101.moph.go.th:3006/api/', HCODE = '11068', IPD_BEDS = 30;
const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const fmt = (v, d = 0) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const parse = (s) => new Date(s + 'T00:00:00Z');
const iso = (dt) => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const thDate = (s, o) => parse(s).toLocaleDateString('th-TH', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }, o || {}));
const thLong = (s) => parse(s).toLocaleDateString('th-TH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const d10 = (s) => String(s || '').slice(0, 10);
const num = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
const tip = $('tip');
const showTip = (ev, t) => { tip.textContent = t; tip.style.opacity = 1; const w = tip.offsetWidth; let x = ev.clientX + 12; if (x + w > innerWidth - 8) x = ev.clientX - w - 12; tip.style.left = x + 'px'; tip.style.top = (ev.clientY + 14) + 'px'; };
const hideTip = () => (tip.style.opacity = 0);

const PAGE_FILE = { opd: 'opd.html', er: 'er.html', dn: 'dental.html', ipd: 'ipd.html', hd: 'dialysis.html', ttm: 'thai-medicine.html', pt: 'physio.html' };
const DEPTS = [
  { k: 'opd', name: 'ผู้ป่วยนอก', ic: 'OP', c: 'var(--s1)', u: 'ครั้ง', d: 'ครั้งบริการรวมทั้งโรงพยาบาล' },
  { k: 'er', name: 'ห้องฉุกเฉิน', ic: 'ER', c: 'var(--tri-1)', u: 'ครั้ง', d: 'ผู้มารับบริการห้องฉุกเฉิน' },
  { k: 'dn', name: 'ทันตกรรม', ic: 'DT', c: 'var(--s3)', u: 'ครั้ง', d: 'ครั้งบริการทันตกรรม · ปิดวันอาทิตย์' },
  { k: 'ipd', name: 'ผู้ป่วยใน', ic: 'IP', c: 'var(--s5)', u: 'ราย', d: 'ผู้ป่วยคงพยาบาลสิ้นวัน (30 เตียง)' },
  { k: 'hd', name: 'ไตเทียม', ic: 'HD', c: 'var(--s6)', u: 'ครั้ง', d: 'ฟอกเลือดด้วยเครื่องไตเทียม', m: /ไตเทียม/ },
  { k: 'ttm', name: 'แพทย์แผนไทย', ic: 'TM', c: 'var(--s4)', u: 'ครั้ง', d: 'นวด อบ ประคบ และยาสมุนไพร', m: /แผนไทย/ },
  { k: 'pt', name: 'กายภาพบำบัด', ic: 'PT', c: 'var(--s2)', u: 'ครั้ง', d: 'งานกายภาพบำบัด', m: /กายภาพ/ },
];

async function getJSON(path) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch(API + path, { credentials: 'omit', signal: ctl.signal });
    if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
    const j = await r.json(); if (j && j.success === false) throw new Error(j.message || 'error');
    return Array.isArray(j.data) ? j.data : [];
  } finally { clearTimeout(to); }
}
async function loadLive() {
  const q = '?hcode=' + HCODE + '&days=45&limit=10000';
  const [opd, er, dn, ipd, dept, beds] = await Promise.all(['statistics/opd-daily', 'statistics/er', 'statistics/dental', 'statistics/ipd-census', 'statistics/opd-dept'].map((p) => getJSON(p + q)).concat([getJSON('analytics/bed-ward-summary?province_code=45&group_by=ward&hospital_code=' + HCODE).catch(() => [])]));
  const sum = (rows, dk, vk, f) => { const m = {}; rows.forEach((x) => { if (f && !f(x)) return; const d = d10(x[dk]); m[d] = (m[d] || 0) + num(x[vk]); }); return Object.entries(m).sort(); };
  const D = { fetched: new Date().toISOString(), live: true };
  D.opd = sum(opd, 'visit_date', 'total_vn'); D.er = sum(er, 'visit_date', 'er_visits'); D.dn = sum(dn, 'visit_date', 'total_vn');
  D.ipd = ipd.map((x) => [d10(x.census_date), num(x.remaining_eod), num(x.admission_count)]).sort();
  D.deptDays = [...new Set(dept.map((x) => d10(x.visit_date)))].sort();
  for (const t of DEPTS) if (t.m) D[t.k] = sum(dept, 'visit_date', 'total_vn', (x) => t.m.test(x.dept_name || ''));
  D.beds = beds.map((w) => ({ name: w.ward_name, grp: w.ward_gr_name, beds: num(w.bed_raw_count), occ: num(w.bed_occupied) }));
  if (!D.opd.length) throw new Error('no data');
  return D;
}

function sparkline(host, pts, color, unit) {
  const W = Math.max(200, host.clientWidth), H = 48, pad = 5;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'แนวโน้ม 14 วัน'); host.appendChild(svg);
  const vals = pts.filter((p) => p.v != null).map((p) => p.v); if (!vals.length) return;
  const mx = Math.max(...vals, 1), x = (i) => pad + (W - 2 * pad) * i / Math.max(1, pts.length - 1), y = (v) => H - pad - (H - 2 * pad) * v / mx;
  let d = '', on = false; pts.forEach((p, i) => { if (p.v != null) { d += (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1); on = true; } else on = false; });
  const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('fill', 'none'); path.setAttribute('style', `stroke: ${color}; stroke-width: 2; stroke-linejoin: round`); svg.appendChild(path);
  const li = pts.length - 1; if (pts[li].v != null) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x(li)); c.setAttribute('cy', y(pts[li].v)); c.setAttribute('r', 4); c.setAttribute('style', `fill: ${color}; stroke: var(--surface); stroke-width: 2`); svg.appendChild(c); }
  const hit = document.createElementNS(NS, 'rect'); hit.setAttribute('width', W); hit.setAttribute('height', H); hit.setAttribute('fill', 'transparent'); svg.appendChild(hit);
  hit.addEventListener('pointermove', (ev) => { const r = svg.getBoundingClientRect(); const i = Math.max(0, Math.min(li, Math.round((ev.clientX - r.left - pad) / ((W - 2 * pad) / Math.max(1, li))))); const p = pts[i]; showTip(ev, thDate(p.d, { year: undefined }) + ' · ' + (p.v == null ? 'ไม่มีข้อมูล' : fmt(p.v) + ' ' + unit)); });
  hit.addEventListener('pointerleave', hideTip);
}

// แปลงไฟล์ data/snapshot.json (รูปแบบเดียวกับที่แดชบอร์ดใช้) เป็นข้อมูลของหน้าแรก
function fromSnapshot(S) {
  const sum = (rows, vi, f) => { const m = {}; rows.forEach((r) => { if (f && !f(r)) return; m[r[0]] = (m[r[0]] || 0) + (+r[vi] || 0); }); return Object.entries(m).sort(); };
  const D = { fetched: S.fetched, live: false, opd: sum(S.opd, 1), er: sum(S.er, 2), dn: sum(S.dental, 1) };
  D.ipd = S.ipd.map((r) => [r[0], r[3], r[1]]).sort();
  D.deptDays = [...new Set(S.dept.map((r) => r[0]))].sort();
  for (const t of DEPTS) if (t.m) D[t.k] = sum(S.dept, 2, (r) => t.m.test(r[1]));
  D.beds = S.bedsNow || [];
  return D;
}

function start(D) {
  const TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const series = {};
  for (const t of DEPTS) {
    let rows = t.k === 'ipd' ? D.ipd.map((r) => [r[0], r[1]]) : D[t.k] || [];
    rows = rows.filter((r) => r[0] < TODAY);
    if (t.m) { const by = new Map(rows); rows = D.deptDays.filter((d) => d < TODAY).map((d) => [d, by.get(d) || 0]); }
    if (t.k === 'dn') { const by = new Map(rows); rows = D.opd.filter((r) => r[0] < TODAY).map((r) => [r[0], by.get(r[0]) || 0]); }
    series[t.k] = new Map(rows);
  }
  const LATEST = [...series.opd.keys()].sort().pop();
  $('asof').textContent = 'ข้อมูลครบถึง ' + thLong(LATEST);
  // headline strip
  const now = $('now'); now.replaceChildren();
  const ip = (D.beds || []).find((w) => /ผู้ป่วยใน/.test(w.name) && w.grp !== 'other');
  const item = (k, v, u, s, meter) => { const d = document.createElement('div'); const a = document.createElement('div'); a.className = 'k'; a.textContent = k; const b = document.createElement('div'); b.className = 'v'; b.textContent = v; if (u) { const sm = document.createElement('small'); sm.textContent = u; b.appendChild(sm); } d.append(a, b); if (meter != null) { const m = document.createElement('div'); m.className = 'meter'; m.setAttribute('role', 'meter'); m.setAttribute('aria-valuemin', 0); m.setAttribute('aria-valuemax', 100); m.setAttribute('aria-valuenow', Math.round(meter)); m.setAttribute('aria-label', k); const i = document.createElement('i'); i.style.width = Math.min(100, meter) + '%'; m.appendChild(i); d.appendChild(m); } if (s) { const c = document.createElement('div'); c.className = 's'; c.textContent = s; d.appendChild(c); } now.appendChild(d); };
  if (ip) item('ผู้ป่วยในขณะนี้', fmt(ip.occ), 'ราย', 'อัตราครองเตียง ' + (ip.occ / IPD_BEDS * 100).toFixed(1) + '% ของ ' + IPD_BEDS + ' เตียง · ' + new Date(D.fetched).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.', ip.occ / IPD_BEDS * 100);
  const o = series.opd.get(LATEST), e = series.er.get(LATEST);
  item('ผู้ป่วยนอก ' + thDate(LATEST, { year: undefined }), fmt(o), 'ครั้ง', 'รวมทุกจุดบริการ');
  item('ห้องฉุกเฉิน ' + thDate(LATEST, { year: undefined }), fmt(e), 'ครั้ง', '');
  const w7 = (m) => { let s = 0, n = 0; for (let i = 0; i < 7; i++) { const v = m.get(addDays(LATEST, -i)); if (v != null) { s += v; n++; } } return n ? s / n : null; };
  item('ผู้ป่วยนอกเฉลี่ย 7 วัน', fmt(w7(series.opd)), 'ครั้ง/วัน', thDate(addDays(LATEST, -6), { year: undefined }) + ' – ' + thDate(LATEST, { year: undefined }));
  // department cards
  const host = $('cards'); host.replaceChildren();
  for (const t of DEPTS) {
    const m = series[t.k];
    const a = document.createElement('a'); a.className = 'dept'; a.href = PAGE_FILE[t.k]; a.style.setProperty('--c', t.c);
    const top = document.createElement('div'); top.className = 'top';
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = t.ic;
    const hd = document.createElement('div'); const h3 = document.createElement('h3'); h3.textContent = t.name; const dd = document.createElement('div'); dd.className = 'd'; dd.textContent = t.d; hd.append(h3, dd); top.append(ic, hd);
    let lastD = LATEST; if (!m.has(lastD)) lastD = [...m.keys()].filter((d) => d <= LATEST).sort().pop();
    const val = document.createElement('div'); val.className = 'v'; val.textContent = lastD ? fmt(m.get(lastD)) : '—'; if (lastD) { const sm = document.createElement('small'); sm.textContent = t.u; val.appendChild(sm); }
    const sub = document.createElement('div'); sub.className = 's';
    const cur = (off) => { let s = 0, n = 0; for (let i = 0; i < 7; i++) { const v = m.get(addDays(LATEST, -i - off)); if (v != null) { s += v; n++; } } return n ? s / n : null; };
    const c7 = cur(0), p7 = cur(7);
    const parts = [lastD ? 'ของ ' + thDate(lastD, { year: undefined }) + (lastD !== LATEST ? ' (ข้อมูลล่าสุด)' : '') : 'ไม่มีข้อมูล'];
    if (t.k === 'ipd' && lastD) parts.push('ครองเตียง ' + (m.get(lastD) / IPD_BEDS * 100).toFixed(0) + '%');
    if (t.k === 'dn' && lastD && !m.get(lastD)) parts[0] += ' · ไม่มีบริการ';
    sub.textContent = parts.join(' · ');
    const sp = document.createElement('div'); sp.className = 'spark';
    const more = document.createElement('div'); more.className = 'more';
    const l1 = document.createElement('span'); l1.append(document.createTextNode('เฉลี่ย 7 วัน ')); const b1 = document.createElement('b'); b1.textContent = c7 != null ? fmt(c7, 1) : '—'; l1.appendChild(b1);
    if (c7 != null && p7) { const dlt = (c7 - p7) / p7 * 100; l1.append(document.createTextNode(' (' + (dlt >= 0 ? '▲ ' : '▼ ') + Math.abs(dlt).toFixed(0) + '% จาก 7 วันก่อน)')); }
    const l2 = document.createElement('span'); l2.className = 'go'; l2.textContent = 'ดูรายละเอียด →';
    more.append(l1, l2);
    a.append(top, val, sub, sp, more); host.appendChild(a);
    const pts = []; for (let i = 13; i >= 0; i--) { const d = addDays(LATEST, -i); pts.push({ d, v: m.has(d) ? m.get(d) : null }); }
    sparkline(sp, pts, t.c, t.u);
  }
  const lede = $('lede'); lede.replaceChildren(document.createTextNode('สรุปการให้บริการของ ' + thLong(LATEST) + ' จากข้อมูลที่โรงพยาบาลส่งเข้าระบบ HosXP Statistics ของกระทรวงสาธารณสุข · ผู้ป่วยนอก '));
  const b = document.createElement('b'); b.textContent = fmt(o) + ' ครั้ง'; lede.appendChild(b);
  lede.appendChild(document.createTextNode(' · ห้องฉุกเฉิน ')); const b2 = document.createElement('b'); b2.textContent = fmt(e) + ' ครั้ง'; lede.appendChild(b2);
}

$('themeBtn').addEventListener('click', () => { const cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark'); });
const badge = $('srcBadge'); let CUR = null;
loadLive().then((D) => { badge.textContent = 'ข้อมูลสด'; CUR = D; start(D); }).catch((err) => {
  badge.className = 'badge off'; badge.textContent = 'เชื่อมต่อระบบไม่ได้ · แสดงข้อมูลที่บันทึกไว้'; badge.title = String(err && err.message || err);
  fetch('data/snapshot.json').then((r) => r.json()).then((S) => { CUR = fromSnapshot(S); start(CUR); }).catch(() => { $('lede').textContent = 'โหลดข้อมูลไม่สำเร็จ'; });
});
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (CUR) start(CUR); }, 150); });
}
