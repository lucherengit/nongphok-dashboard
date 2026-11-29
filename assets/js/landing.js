{
const API = 'https://app101.moph.go.th:3006/api/', HCODE = '11068', IPD_BEDS = 30;
const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const fmt = (v, d = 0) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const parse = (s) => new Date(s + 'T00:00:00Z');
const iso = (dt) => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const span = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1;
const thDate = (s, o) => parse(s).toLocaleDateString('th-TH', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }, o || {}));
const thLong = (s) => parse(s).toLocaleDateString('th-TH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const DOW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const d10 = (s) => String(s || '').slice(0, 10);
const num = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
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

// ข้อมูลของหน้าภาพรวม: opd [วันที่, ครั้ง, รายได้], er/dn [วันที่, ครั้ง], ipd [วันที่, คงพยาบาล, รับใหม่], dept [วันที่, จุดบริการ, ครั้ง, รายได้]
async function loadLive() {
  const q = '?hcode=' + HCODE + '&days=90&limit=10000';
  const [opd, er, dn, ipd, dept, beds] = await Promise.all(['statistics/opd-daily', 'statistics/er', 'statistics/dental', 'statistics/ipd-census', 'statistics/opd-dept'].map((p) => getJSON(p + q)).concat([getJSON('analytics/bed-ward-summary?province_code=45&group_by=ward&hospital_code=' + HCODE).catch(() => [])]));
  const sum = (rows, dk, vk) => { const m = {}; rows.forEach((x) => { const d = d10(x[dk]); m[d] = (m[d] || 0) + num(x[vk]); }); return Object.entries(m).sort(); };
  const D = { fetched: new Date().toISOString(), live: true };
  D.opd = opd.map((x) => [d10(x.visit_date), num(x.total_vn), x.total_income == null || x.total_income === '' ? null : num(x.total_income)]).sort();
  D.er = sum(er, 'visit_date', 'er_visits'); D.dn = sum(dn, 'visit_date', 'total_vn');
  D.ipd = ipd.map((x) => [d10(x.census_date), num(x.remaining_eod), num(x.admission_count)]).sort();
  D.dept = dept.map((x) => [d10(x.visit_date), x.dept_name || 'ไม่ระบุ', num(x.total_vn), num(x.total_income)]);
  D.beds = beds.map((w) => ({ name: w.ward_name, grp: w.ward_gr_name, beds: num(w.bed_raw_count), occ: num(w.bed_occupied) }));
  if (!D.opd.length) throw new Error('no data');
  return D;
}

// แปลงไฟล์ data/snapshot.json (รูปแบบเดียวกับที่หน้าแผนกใช้) เป็นข้อมูลของหน้าภาพรวม
function fromSnapshot(S) {
  const sum = (rows, vi) => { const m = {}; rows.forEach((r) => (m[r[0]] = (m[r[0]] || 0) + (+r[vi] || 0))); return Object.entries(m).sort(); };
  return {
    fetched: S.fetched, live: false,
    opd: S.opd.map((r) => [r[0], r[1], r[4] == null ? null : r[4]]).sort(), er: sum(S.er, 2), dn: sum(S.dental, 1),
    ipd: S.ipd.map((r) => [r[0], r[3], r[1]]).sort(),
    dept: S.dept.map((r) => [r[0], r[1], r[2], r[5] || 0]),
    beds: S.bedsNow || [],
  };
}

function sparkline(host, pts, color, unit, s, e) {
  const W = Math.max(200, host.clientWidth), H = 48, pad = 5;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'แนวโน้มรายวัน'); host.appendChild(svg);
  const vals = pts.filter((p) => p.v != null).map((p) => p.v); if (!vals.length) return;
  const mx = Math.max(...vals, 1), x = (i) => pad + (W - 2 * pad) * i / Math.max(1, pts.length - 1), y = (v) => H - pad - (H - 2 * pad) * v / mx;
  const step = (W - 2 * pad) / Math.max(1, pts.length - 1);
  // แถบจางคือช่วงที่เลือก เมื่อกราฟยาวกว่าช่วงที่เลือก
  const sel = pts.map((p, i) => (p.d >= s && p.d <= e ? i : -1)).filter((i) => i >= 0);
  if (sel.length && sel.length < pts.length) { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', Math.max(0, x(sel[0]) - step / 2)); r.setAttribute('y', 0); r.setAttribute('width', Math.max(6, x(sel[sel.length - 1]) - x(sel[0]) + step)); r.setAttribute('height', H); r.setAttribute('style', `fill: color-mix(in oklab, ${color} 13%, transparent)`); svg.appendChild(r); }
  let d = '', on = false; pts.forEach((p, i) => { if (p.v != null) { d += (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1); on = true; } else on = false; });
  const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('fill', 'none'); path.setAttribute('style', `stroke: ${color}; stroke-width: 2; stroke-linejoin: round`); svg.appendChild(path);
  const li = pts.length - 1; if (pts[li].v != null) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x(li)); c.setAttribute('cy', y(pts[li].v)); c.setAttribute('r', 4); c.setAttribute('style', `fill: ${color}; stroke: var(--surface); stroke-width: 2`); svg.appendChild(c); }
  const hit = document.createElementNS(NS, 'rect'); hit.setAttribute('width', W); hit.setAttribute('height', H); hit.setAttribute('fill', 'transparent'); svg.appendChild(hit);
  hit.addEventListener('pointermove', (ev) => { const r = svg.getBoundingClientRect(); const i = Math.max(0, Math.min(li, Math.round((ev.clientX - r.left - pad) / step))); const p = pts[i]; showTip(ev, thDate(p.d, { year: undefined }) + ' · ' + (p.v == null ? 'ไม่มีข้อมูล' : fmt(p.v) + ' ' + unit)); });
  hit.addEventListener('pointerleave', hideTip);
}

let picker = null;
function start(D) {
  const TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const opdRows = D.opd.filter((r) => r[0] < TODAY);
  const deptRows = D.dept.filter((r) => r[0] < TODAY);
  const deptDays = [...new Set(deptRows.map((r) => r[0]))].sort();
  const series = {};
  for (const t of DEPTS) {
    let rows;
    if (t.k === 'opd') rows = opdRows.map((r) => [r[0], r[1]]);
    else if (t.k === 'ipd') rows = D.ipd.filter((r) => r[0] < TODAY).map((r) => [r[0], r[1]]);
    else if (t.m) { const by = {}; deptRows.forEach((r) => { if (t.m.test(r[1])) by[r[0]] = (by[r[0]] || 0) + r[2]; }); rows = deptDays.map((d) => [d, by[d] || 0]); }
    else if (t.k === 'dn') { const by = new Map(D.dn); rows = opdRows.map((r) => [r[0], by.get(r[0]) || 0]); }
    else rows = D[t.k].filter((r) => r[0] < TODAY);
    series[t.k] = new Map(rows);
  }
  const income = new Map(opdRows.filter((r) => r[2] != null).map((r) => [r[0], r[2]]));
  const admit = new Map(D.ipd.map((r) => [r[0], r[2]]));
  const MIN = opdRows[0][0], LATEST = opdRows[opdRows.length - 1][0];
  $('asof').textContent = 'ข้อมูลครบถึง ' + thLong(LATEST);

  // สรุปค่าในช่วง [s, e]: ผลรวม จำนวนวันที่มีข้อมูล และค่าเฉลี่ยต่อวัน
  const agg = (m, s, e) => { let v = 0, n = 0; for (let d = s; d <= e; d = addDays(d, 1)) if (m.has(d)) { v += m.get(d); n++; } return { v: n ? v : null, n, avg: n ? v / n : null }; };
  // ค่าเทียบ: วันเดียวเทียบค่าเฉลี่ยวันเดียวกัน 4 สัปดาห์ก่อน / หลายวันเทียบค่าเฉลี่ยต่อวันของช่วงก่อนหน้าที่ยาวเท่ากัน
  const baseOf = (m, s, e) => {
    if (s === e) { const v = [7, 14, 21, 28].map((k) => m.get(addDays(s, -k))).filter((x) => x != null); return v.length ? { avg: v.reduce((a, b) => a + b, 0) / v.length, label: 'ค่าเฉลี่ยวัน' + DOW[parse(s).getUTCDay()] + ' 4 สัปดาห์ก่อน' } : null; }
    const n = span(s, e), b = agg(m, addDays(s, -n), addDays(s, -1));
    return b.n ? { avg: b.avg, label: 'ช่วง ' + n + ' วันก่อนหน้า' } : null;
  };
  const delta = (cur, base) => (cur == null || !base || !base.avg ? null : (cur >= base.avg ? '▲ ' : '▼ ') + Math.abs((cur - base.avg) / base.avg * 100).toFixed(0) + '%');

  function render() {
    const { s, e } = picker.state, single = s === e, n = span(s, e);
    const period = single ? thLong(s) : thDate(s) + ' – ' + thDate(e) + ' (' + n + ' วัน)';
    $('showing').replaceChildren(document.createTextNode('กำลังแสดง: '), el('b', null, period));

    // แถบสรุปบนสุด
    const now = $('now'); now.replaceChildren();
    const item = (k, v, u, sub, meter) => {
      const d = el('div'); d.append(el('div', 'k', k)); const b = el('div', 'v', v); if (u && v !== '—') b.appendChild(el('small', null, u)); d.appendChild(b);
      if (meter != null) { const m = el('div', 'meter'); m.setAttribute('role', 'meter'); m.setAttribute('aria-valuemin', 0); m.setAttribute('aria-valuemax', 100); m.setAttribute('aria-valuenow', Math.round(meter)); m.setAttribute('aria-label', k); const i = el('i'); i.style.width = Math.min(100, meter) + '%'; m.appendChild(i); d.appendChild(m); }
      if (sub) d.appendChild(el('div', 's', sub)); now.appendChild(d);
    };
    const ip = (D.beds || []).find((w) => /ผู้ป่วยใน/.test(w.name) && w.grp !== 'other');
    if (ip) item('ผู้ป่วยในขณะนี้', fmt(ip.occ), 'ราย', 'อัตราครองเตียง ' + (ip.occ / IPD_BEDS * 100).toFixed(1) + '% ของ ' + IPD_BEDS + ' เตียง · ' + new Date(D.fetched).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.', ip.occ / IPD_BEDS * 100);
    const cover = (a) => (!single && a.n < n ? 'มีข้อมูล ' + a.n + ' จาก ' + n + ' วัน' : '');
    const o = agg(series.opd, s, e), er = agg(series.er, s, e), inc = agg(income, s, e);
    const incVisits = agg(new Map(opdRows.filter((r) => income.has(r[0])).map((r) => [r[0], r[1]])), s, e);
    item('ผู้ป่วยนอก', fmt(o.v), 'ครั้ง', [single ? '' : o.n ? 'เฉลี่ย ' + fmt(o.avg) + ' ครั้งต่อวัน' : '', cover(o)].filter(Boolean).join(' · '));
    item('ห้องฉุกเฉิน', fmt(er.v), 'ครั้ง', [single ? '' : er.n ? 'เฉลี่ย ' + fmt(er.avg, 1) + ' ครั้งต่อวัน' : '', cover(er)].filter(Boolean).join(' · '));
    item('รายได้ผู้ป่วยนอก', fmt(inc.v), 'บาท', [incVisits.v ? 'เฉลี่ย ' + fmt(inc.v / incVisits.v) + ' บาทต่อครั้ง' : '', cover(inc)].filter(Boolean).join(' · '));

    // การ์ดแผนก
    $('deptNote').textContent = 'ตัวเลขของ' + (single ? 'วันที่เลือก' : 'ช่วงที่เลือก') + ' · เส้นเล็กคือแนวโน้มรายวัน' + (n < 14 ? ' 14 วันถึงวันที่เลือก' : '') + ' · คลิกการ์ดเพื่อดูรายละเอียด';
    const host = $('cards'); host.replaceChildren();
    for (const t of DEPTS) {
      const m = series[t.k], a = agg(m, s, e);
      const card = el('a', 'dept'); card.href = PAGE_FILE[t.k]; card.style.setProperty('--c', t.c);
      const top = el('div', 'top'); const hd = el('div'); hd.append(el('h3', null, t.name), el('div', 'd', t.d)); top.append(el('span', 'ic', t.ic), hd);
      // ผู้ป่วยใน: วันเดียวแสดงคงพยาบาลสิ้นวัน หลายวันแสดงค่าเฉลี่ยต่อวัน ส่วนแผนกอื่นแสดงผลรวม
      const isIpd = t.k === 'ipd';
      const shown = isIpd ? a.avg : a.v;
      const val = el('div', 'v', shown == null ? '—' : fmt(shown, isIpd && !single ? 1 : 0)); if (shown != null) val.appendChild(el('small', null, isIpd && !single ? 'ราย/วัน' : t.u));
      const parts = [];
      if (a.n === 0) { const last = [...m.keys()].filter((d) => d <= e).pop(); parts.push(last ? 'ไม่มีข้อมูลในช่วงนี้ · ล่าสุด ' + thDate(last, { year: undefined }) : 'ไม่มีข้อมูล'); }
      else {
        if (isIpd) { parts.push('ครองเตียง ' + (a.avg / IPD_BEDS * 100).toFixed(0) + '%'); const ad = agg(admit, s, e); if (ad.n) parts.push('รับใหม่ ' + fmt(ad.v) + ' ราย'); }
        else if (!single) parts.push('เฉลี่ย ' + fmt(a.avg, 1) + ' ' + t.u + 'ต่อวัน');
        else if (a.v === 0) parts.push('ไม่มีบริการในวันนี้');
        if (cover(a) && t.k !== 'dn') parts.push(cover(a));
      }
      const sub = el('div', 's', parts.join(' · '));
      const sp = el('div', 'spark');
      const more = el('div', 'more');
      const base = baseOf(m, s, e), dl = delta(single ? a.v : a.avg, base);
      const l1 = el('span'); if (dl) { l1.appendChild(el('b', null, dl)); l1.append(document.createTextNode(' จาก' + base.label)); }
      more.append(l1, el('span', 'go', 'ดูรายละเอียด →'));
      card.append(top, val, sub, sp, more); host.appendChild(card);
      const ws = n < 14 ? addDays(e, -13) : s; const pts = []; for (let d = ws; d <= e; d = addDays(d, 1)) pts.push({ d, v: m.has(d) ? m.get(d) : null });
      sparkline(sp, pts, t.c, t.u, s, e);
    }

    // รายได้แยกรายแผนก (จุดบริการผู้ป่วยนอก)
    const by = {}; let total = 0, visits = 0; const days = new Set();
    deptRows.forEach((r) => { if (r[0] < s || r[0] > e) return; days.add(r[0]); const k = deptName(r[1]); const x = by[k] || (by[k] = { inc: 0, vn: 0 }); x.inc += r[3]; x.vn += r[2]; total += r[3]; visits += r[2]; });
    const rows = Object.entries(by).filter(([, x]) => x.inc > 0).sort((p, q) => q[1].inc - p[1].inc);
    const TOP = 10; const shownRows = rows.slice(0, TOP);
    if (rows.length > TOP) { const rest = rows.slice(TOP).reduce((acc, [, x]) => ({ inc: acc.inc + x.inc, vn: acc.vn + x.vn }), { inc: 0, vn: 0 }); shownRows.push(['อื่น ๆ (' + (rows.length - TOP) + ' จุดบริการ)', rest]); }
    $('revTotal').textContent = days.size ? 'รวม ' + fmt(total) + ' บาท จาก ' + fmt(visits) + ' ครั้ง' + (!single && days.size < n ? ' · มีข้อมูล ' + days.size + ' จาก ' + n + ' วัน' : '') : '';
    const list = $('revList'); list.replaceChildren();
    if (!shownRows.length) list.appendChild(el('p', 'empty', 'ไม่มีข้อมูลรายได้รายแผนกในช่วงนี้'));
    const max = shownRows.length ? Math.max(...shownRows.map(([, x]) => x.inc)) : 1;
    for (const [name, x] of shownRows) {
      const row = el('div', 'rev-row');
      row.appendChild(el('div', 'rev-name', name));
      const bar = el('div', 'rev-bar'); const i = el('i'); i.style.width = (x.inc / max * 100).toFixed(1) + '%'; bar.appendChild(i); row.appendChild(bar);
      row.appendChild(el('div', 'rev-v', fmt(x.inc)));
      row.appendChild(el('div', 'rev-p', (x.inc / total * 100).toFixed(1) + '%'));
      row.appendChild(el('div', 'rev-n', fmt(x.vn) + ' ครั้ง · ' + fmt(x.inc / x.vn) + ' บาท/ครั้ง'));
      row.addEventListener('pointermove', (ev) => showTip(ev, name + ' · ' + fmt(x.inc) + ' บาท · ' + fmt(x.vn) + ' ครั้ง'));
      row.addEventListener('pointerleave', hideTip);
      list.appendChild(row);
    }

    const lede = $('lede'); lede.replaceChildren(document.createTextNode('สรุปการให้บริการของ' + (single ? ' ' + thLong(s) : 'ช่วง ' + period) + ' · ผู้ป่วยนอก '));
    lede.appendChild(el('b', null, fmt(o.v) + ' ครั้ง')); lede.appendChild(document.createTextNode(' · ห้องฉุกเฉิน ')); lede.appendChild(el('b', null, fmt(er.v) + ' ครั้ง'));
    if (inc.v != null) { lede.appendChild(document.createTextNode(' · รายได้ผู้ป่วยนอก ')); lede.appendChild(el('b', null, fmt(inc.v) + ' บาท')); }
  }
  picker = DatePicker({ min: MIN, end: LATEST, onChange: render });
  render();
  return render;
}

$('themeBtn').addEventListener('click', () => { const cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark'); });
const badge = $('srcBadge'); let redraw = null;
loadLive().then((D) => { badge.textContent = 'ข้อมูลสด'; redraw = start(D); }).catch((err) => {
  badge.className = 'badge off'; badge.textContent = 'เชื่อมต่อระบบไม่ได้ · แสดงข้อมูลที่บันทึกไว้'; badge.title = String(err && err.message || err);
  fetch('data/snapshot.json').then((r) => r.json()).then((S) => { redraw = start(fromSnapshot(S)); }).catch(() => { $('lede').textContent = 'โหลดข้อมูลไม่สำเร็จ'; });
});
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (redraw) redraw(); }, 150); });
}
