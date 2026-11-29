{
const NS = 'http://www.w3.org/2000/svg';
const fmt = (v, d = 0) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => v == null || isNaN(v) || !isFinite(v) ? '—' : v.toFixed(d) + '%';
const parse = (s) => new Date(s + 'T00:00:00Z');
const iso = (dt) => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const span = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1;
const thDate = (s, opt) => parse(s).toLocaleDateString('th-TH', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }, opt || {}));
const thDay = (s) => parse(s).toLocaleDateString('th-TH', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const thLong = (s) => parse(s).toLocaleDateString('th-TH', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const txt = (parent, x, y, s, attrs = {}) => { const t = el('text', Object.assign({ x, y }, attrs), parent); t.textContent = s; return t; };
const measure = (svg, list, cls) => { let m = 0; const g = el('g', {}, svg); for (const s of list) { const t = txt(g, 0, 0, s, cls ? { class: cls } : {}); m = Math.max(m, t.getComputedTextLength()); } g.remove(); return m; };
const niceMax = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
const $ = (id) => document.getElementById(id);
const DOW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const DOWS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const AGES = ['<1','1-4','5-9','10-14','15-19','20-24','25-29','30-34','35-39','40-44','45-49','50-54','55-59','60-64','65-69','70-74','75+'];
const GROUPS = ['บัตรทอง (UC)', 'ข้าราชการ/เบิกได้', 'ประกันสังคม', 'อปท./กทม.', 'ชำระเงิน/พ.ร.บ.', 'อื่น ๆ'];
const GC = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const TRI_C = { '1': 'var(--tri-1)', '2': 'var(--tri-2)', '3': 'var(--tri-3)', '4': 'var(--tri-4)', '5': 'var(--tri-5)', '0': 'var(--tri-0)' };
const REF = { out: 'ส่งออก', in: 'รับเข้า', back: 'ส่งกลับ' };
const IPD_BEDS = 30; // เตียงผู้ป่วยในตามที่โรงพยาบาลแจ้ง

const tip = $('tip');
function showTip(ev, title, rows) {
  tip.replaceChildren();
  const t = document.createElement('div'); t.className = 't'; t.textContent = title; tip.appendChild(t);
  for (const r of rows) {
    const d = document.createElement('div'); d.className = 'r';
    if (r.c) { const i = document.createElement('i'); i.style.background = r.c; d.appendChild(i); }
    const l = document.createElement('span'); l.textContent = r.l; d.appendChild(l);
    if (r.v != null) { const b = document.createElement('b'); b.textContent = r.v; d.appendChild(b); }
    tip.appendChild(d);
  }
  tip.style.opacity = 1;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
  if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
const hideTip = () => { tip.style.opacity = 0; };
const emptyMsg = (host, msg) => { host.replaceChildren(); const p = document.createElement('p'); p.className = 'empty'; p.textContent = msg; host.appendChild(p); };

const utcToTh = (u) => { if (!u) return null; const d = new Date(String(u).replace(' ', 'T') + (/[zZ+]/.test(String(u).slice(10)) ? '' : 'Z')); return isNaN(d) ? null : d; };
const thTime = (d) => d ? d.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' น.' : '—';

const PAGE_ID = document.body.dataset.page || 'opd';
const PAGE_COLOR = { opd: 'var(--s1)', er: 'var(--tri-1)', dn: 'var(--s3)', ipd: 'var(--s5)', hd: 'var(--s6)', ttm: 'var(--s4)', pt: 'var(--s2)' };

function start(DATA) {
  const PAGE = PAGE_ID;
  for (const k of ['triage', 'pttype', 'chapters']) DATA[k] = DATA[k] || {};
  const FETCH_DAY = DATA.fetched.slice(0, 10);
  const TODAY = FETCH_DAY;
  // statistics rows dated today are a snapshot taken before the day ended: keep them out of every count
  const STATK = ['opd', 'ipd', 'er', 'refer', 'dental', 'demo', 'ins', 'dept', 'hourly', 'erdx', 'revisit', 'wards', 'dproc'];
  for (const k of STATK) DATA[k] = (DATA[k] || []).filter((r) => r[0] < TODAY);
  // days whose daily totals are missing or cut short: rebuild OPD / ER / dental totals from hourly-load (same visits, counted per hour)
  const HR = {}; for (const r of DATA.hourly) { const h = HR[r[0]] || (HR[r[0]] = { opd: 0, er: 0, dental: 0 }); h[r[1]] = (h[r[1]] || 0) + (+r[3] || 0); }
  const perDay = (rows, i) => { const m = {}; for (const r of rows) m[r[0]] = (m[r[0]] || 0) + (+r[i] || 0); return m; };
  const opd0 = perDay(DATA.opd, 1), er0 = perDay(DATA.er, 2), dn0 = perDay(DATA.dental, 1);
  const EST = { opd: new Set(), er: new Set(), dental: new Set() };
  for (const d of Object.keys(HR)) {
    const h = HR[d], tot = h.opd + h.er + h.dental;
    if (tot > 0 && (opd0[d] == null || opd0[d] < 0.9 * tot)) { DATA.opd = DATA.opd.filter((r) => r[0] !== d); DATA.opd.push([d, tot, null, null, null]); EST.opd.add(d); }
    if (h.er > 0 && (er0[d] == null || er0[d] < 0.9 * h.er)) { DATA.er = DATA.er.filter((r) => r[0] !== d); DATA.er.push([d, '?', h.er]); EST.er.add(d); }
    if (h.dental > 0 && (dn0[d] == null || dn0[d] < 0.9 * h.dental)) { DATA.dental = DATA.dental.filter((r) => r[0] !== d); DATA.dental.push([d, h.dental, null]); EST.dental.add(d); }
  }
  const byD = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  for (const k of STATK) DATA[k].sort(byD);
  DATA.triage['?'] = 'ไม่ทราบระดับ (วันที่เติมจากสถิติรายชั่วโมง)';
  const opdDates = [...new Set(DATA.opd.map((r) => r[0]))].sort();
  const allDates = [...new Set(STATK.flatMap((k) => DATA[k].map((r) => r[0])))].sort();
  const MIN = allDates[0];
  const LATEST = opdDates[opdDates.length - 1];
  const SYNC = utcToTh(DATA.updated && DATA.updated['opd-dept']);
  const currentBed = (wards = []) => {
    const ip = wards.find((x) => /ผู้ป่วยใน/.test(x.name) && x.grp !== 'other') || wards.find((x) => x.ward === '01');
    return ip ? { occ: ip.occ, others: wards.filter((x) => x !== ip) } : null;
  };
  let bedNow = currentBed(DATA.bedsNow);
  let bedAt = new Date(DATA.bedsAt || DATA.fetched);
  // per-day completeness
  const opdD = perDay(DATA.opd, 1), insD = perDay(DATA.ins, 2), erD0 = perDay(DATA.er, 2), dnD = perDay(DATA.dental, 1), ipdSet = new Set(DATA.ipd.map((r) => r[0]));
  const lastIPD = DATA.ipd.reduce((m, r) => (r[0] > m ? r[0] : m), '');
  const CQ = [
    { l: 'ผู้ป่วยนอก (ยอดรวม)', f: (d) => EST.opd.has(d) ? ['est', opdD[d]] : opdD[d] != null ? ['ok', opdD[d]] : ['miss'] },
    { l: 'ผู้ป่วยนอก (สิทธิ แผนก อายุ)', f: (d) => insD[d] != null && opdD[d] && insD[d] >= 0.9 * opdD[d] ? ['ok', insD[d]] : insD[d] ? ['miss', insD[d], 'มีเพียงบางส่วน ' + fmt(insD[d]) + ' จาก ' + fmt(opdD[d]) + ' ครั้ง'] : ['miss'] },
    { l: 'ห้องฉุกเฉิน', f: (d) => EST.er.has(d) ? ['est', erD0[d]] : erD0[d] != null ? ['ok', erD0[d]] : ['miss'] },
    { l: 'ทันตกรรม', f: (d) => EST.dental.has(d) ? ['est', dnD[d]] : dnD[d] != null ? ['ok', dnD[d]] : (HR[d] && !HR[d].dental) ? ['none'] : ['miss'] },
    { l: 'ผู้ป่วยใน', f: (d) => ipdSet.has(d) ? ['ok', (DATA.ipd.find((r) => r[0] === d) || [])[1]] : d > lastIPD ? ['wait'] : ['miss'] },
  ];
  const cqStatus = (row, d) => d >= TODAY ? ['wait'] : d < MIN ? ['none'] : row.f(d);
  const lastOf = (rows) => rows.reduce((m, r) => (r[0] > m ? r[0] : m), '');
  const fetchedAt = new Date(DATA.fetched);
  $('fetched').textContent = fetchedAt.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.';

  // วันสุดท้ายของตัวเลือกช่วงวันที่: หน้าผู้ป่วยในใช้วันล่าสุดที่มีข้อมูลผู้ป่วยใน (มักส่งช้ากว่าแผนกอื่น 1 วัน)
  const END = PAGE === 'ipd' && lastIPD ? lastIPD : LATEST;
  // เลือกได้ 2 แบบ: วันเดียว (k = 'latest' ติดตามวันล่าสุดเสมอ หรือ 'day' วันที่กำหนด) หรือช่วงวันที่ (k = '7' | '30' | '90' | 'custom')
  const PRESETS = [
    { k: '7', l: '7 วัน', r: () => [addDays(END, -6), END] },
    { k: '30', l: '30 วัน', r: () => [addDays(END, -29), END] },
    { k: '90', l: 'ทั้งหมด', r: () => [MIN, END] },
  ];
  const validRange = (x) => { if (!x) return null; const p = PRESETS.find((q) => q.k === x.k); if (p) { const [s, e] = p.r(); return { k: p.k, s, e }; } return x.k === 'custom' && x.s >= MIN && x.e <= END && x.s <= x.e ? { k: 'custom', s: x.s, e: x.e } : null; };
  let state = { k: 'latest', s: END, e: END };
  let lastRange = validRange({ k: '7' });
  try {
    const saved = JSON.parse(localStorage.getItem('np-range5') || 'null') || {};
    const st = saved.state || {};
    if (st.k === 'day' && st.s >= MIN && st.s <= END) state = { k: 'day', s: st.s, e: st.s };
    else if (st.k !== 'latest') state = validRange(st) || state;
    lastRange = validRange(saved.lastRange) || lastRange;
  } catch (e) {}
  const isDay = () => state.k === 'latest' || state.k === 'day';

  const pres = $('presets');
  for (const p of PRESETS) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = p.l; b.dataset.k = p.k;
    b.addEventListener('click', () => { const [s, e] = p.r(); setRange(s, e, p.k); });
    pres.appendChild(b);
  }
  const dd = $('dDay'), ds = $('dStart'), de = $('dEnd');
  for (const i of [dd, ds, de]) { i.min = MIN; i.max = END; }
  $('dayLatest').textContent = 'วันล่าสุด (' + thDate(END, { year: undefined }) + ')';
  const setDay = (d) => { d = d < MIN ? MIN : d > END ? END : d; setRange(d, d, d === END ? 'latest' : 'day'); };
  dd.addEventListener('change', () => { if (dd.value && dd.validity.valid) setDay(dd.value); });
  $('dayPrev').addEventListener('click', () => setDay(addDays(state.s, -1)));
  $('dayNext').addEventListener('click', () => setDay(addDays(state.s, 1)));
  $('dayLatest').addEventListener('click', () => setDay(END));
  $('modeDay').addEventListener('click', () => { if (!isDay()) setDay(state.e); });
  $('modeRange').addEventListener('click', () => { if (isDay()) setRange(lastRange.s, lastRange.e, lastRange.k); });
  const onDate = () => {
    if (!ds.value || !de.value || !ds.validity.valid || !de.validity.valid) return;
    let s = ds.value, e = de.value; if (s > e) [s, e] = [e, s];
    if (s === e) setDay(s); else setRange(s, e, 'custom');
  };
  ds.addEventListener('change', onDate); de.addEventListener('change', onDate);
  const TAB = PAGE;
  function setRange(s, e, k) {
    state = { s, e, k };
    if (!isDay()) lastRange = { s, e, k };
    try { localStorage.setItem('np-range5', JSON.stringify({ state, lastRange })); } catch (err) {}
    render();
  }

  const inR = (d, s, e) => d >= s && d <= e;
  const sumBy = (rows, s, e, idx) => rows.reduce((a, r) => a + (inR(r[0], s, e) ? +r[idx] || 0 : 0), 0);
  const daysWith = (rows, s, e) => new Set(rows.filter((r) => inR(r[0], s, e)).map((r) => r[0])).size;

  function detailMetric(detail, totals, value, total, s, e) {
    const rows = detail.filter((r) => inR(r[0], s, e) && r[value] != null);
    const dates = new Set(rows.map((r) => r[0]));
    return {
      value: rows.length ? sumBy(rows, s, e, value) : null,
      days: dates.size,
      visits: sumBy(totals.filter((r) => dates.has(r[0])), s, e, total),
    };
  }

  function metrics(s, e) {
    const m = {};
    m.opdDays = daysWith(DATA.opd, s, e);
    m.opd = m.opdDays ? sumBy(DATA.opd, s, e, 1) : null;
    m.appt = m.opdDays ? sumBy(DATA.opd, s, e, 2) : null;
    m.opdKnown = sumBy(DATA.opd.filter((r) => r[2] != null), s, e, 1);
    m.ipdDays = daysWith(DATA.ipd, s, e);
    m.adm = m.ipdDays ? sumBy(DATA.ipd, s, e, 1) : null;
    m.dis = m.ipdDays ? sumBy(DATA.ipd, s, e, 2) : null;
    m.census = m.ipdDays ? sumBy(DATA.ipd, s, e, 3) / m.ipdDays : null;
    m.occ = m.census != null ? m.census / IPD_BEDS * 100 : null;
    m.erDays = daysWith(DATA.er, s, e);
    m.er = m.erDays ? sumBy(DATA.er, s, e, 2) : null;
    m.severe = sumBy(DATA.er.filter((r) => r[1] === '1' || r[1] === '2'), s, e, 2);
    m.erKnown = sumBy(DATA.er.filter((r) => r[1] !== '?'), s, e, 2);
    m.refDays = daysWith(DATA.refer, s, e);
    m.refOut = m.refDays ? sumBy(DATA.refer.filter((r) => r[1] === 'out'), s, e, 3) : (m.opdDays ? 0 : null);
    m.dentDays = daysWith(DATA.dental, s, e);
    m.dental = m.dentDays ? sumBy(DATA.dental, s, e, 1) : null;
    const income = detailMetric(DATA.opd, DATA.opd, 4, 1, s, e);
    m.inc = income.value; m.incDays = income.days; m.incVisits = income.visits;
    m.nonU = sumBy(DATA.er.filter((r) => r[1] === '5'), s, e, 2);
    const newPatients = detailMetric(DATA.dental, DATA.dental, 2, 1, s, e);
    m.dnNew = newPatients.value; m.dnNewDays = newPatients.days; m.dnNewVisits = newPatients.visits;
    const procedures = detailMetric(DATA.dproc, DATA.dental, 2, 1, s, e);
    m.proc = procedures.value; m.procDays = procedures.days; m.procVisits = procedures.visits;
    const rv = DATA.revisit.filter((r) => inR(r[0], s, e) && !EST.er.has(r[0]));
    m.rvT = rv.reduce((a, r) => a + r[1], 0); m.rvN = rv.reduce((a, r) => a + r[2], 0);
    return m;
  }
  function baseline(s, e) {
    if (s === e) {
      const prev = [7, 14, 21, 28].map((k) => addDays(s, -k)).filter((d) => d >= MIN);
      const ms = prev.map((d) => metrics(d, d));
      const avg = (k) => { const v = ms.map((m) => m[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
      const o = {}; Object.keys(metrics(s, s)).forEach((k) => (o[k] = avg(k)));
      return { label: 'ค่าเฉลี่ยวัน' + DOW[parse(s).getUTCDay()] + ' 4 สัปดาห์ก่อน', m: o };
    }
    const n = span(s, e), ps = addDays(s, -n), pe = addDays(s, -1);
    if (ps < MIN) return null;
    return { label: 'ค่าเฉลี่ยต่อวันของช่วง ' + n + ' วันก่อนหน้า', m: metrics(ps, pe), perDay: true };
  }
  const DAYS = { opd: 'opdDays', inc: 'incDays', adm: 'ipdDays', dis: 'ipdDays', er: 'erDays', severe: 'erDays', refOut: 'refDays', dental: 'dentDays', dnNew: 'dnNewDays', proc: 'procDays' };
  const rate = (m, k, perDay) => { if (m[k] == null) return null; if (!perDay || !DAYS[k]) return m[k]; const d = m[DAYS[k]]; return d ? m[k] / d : null; };
  const deltaText = (cur, base) => {
    if (cur == null || base == null || base === 0) return null;
    const d = (cur - base) / base * 100;
    return (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(0) + '%';
  };

  function kpis(m, b, s, e, view) {
    const host = $('kpis'); host.replaceChildren();
    const single = s === e;
    const expect = view.today ? 1 : span(s, e < TODAY ? e : addDays(TODAY, -1));
    const cover = (n) => !view.today && n != null && n < expect ? ' · มีข้อมูล ' + n + ' จาก ' + expect + ' วัน' : '';
    const onDay = view.today ? 'ของ ' + thDate(s) + ' (วันนี้ยังไม่เข้าระบบ)' : '';
    let occV = m.occ, occNote, occLabel = 'อัตราครองเตียง (IPD ' + IPD_BEDS + ' เตียง)', occK = m.occ != null ? 'occ' : null;
    if (occV != null) occNote = single ? 'ผู้ป่วยคงพยาบาลสิ้นวัน ' + fmt(m.census) + ' จาก ' + IPD_BEDS + ' เตียง' : 'คงพยาบาลเฉลี่ย ' + fmt(m.census, 1) + ' ราย/วัน จาก ' + IPD_BEDS + ' เตียง';
    else { const last = DATA.ipd.filter((r) => r[0] <= e).sort((a, b) => (a[0] < b[0] ? -1 : 1)).pop(); if (last) { occV = last[3] / IPD_BEDS * 100; occNote = 'ข้อมูล ณ ' + thDate(last[0]) + ' · คงพยาบาล ' + fmt(last[3]) + ' จาก ' + IPD_BEDS + ' เตียง'; } }
    if (occNote && m.occ != null) occNote += cover(m.ipdDays);
    if (view.today && bedNow) { occV = bedNow.occ / IPD_BEDS * 100; occK = null; occLabel = 'อัตราครองเตียงขณะนี้ (IPD ' + IPD_BEDS + ' เตียง)'; occNote = 'ผู้ป่วยใน ' + fmt(bedNow.occ) + ' ราย จาก ' + IPD_BEDS + ' เตียง · ' + thTime(bedAt) + (bedNow.others.length ? ' · ' + bedNow.others.map((w) => w.name + ' ' + fmt(w.occ) + '/' + fmt(w.beds)).join(' · ') : ''); }
    const ipLast = DATA.ipd.filter((r) => r[0] <= e).pop();
    const j = (...a) => a.filter(Boolean).join(' · ');
    const estN = (set) => [...set].filter((d) => inR(d, s, e)).length;
    const estTxt = (set) => { const n = estN(set); return n ? (single ? 'ยอดรวมเติมจากสถิติรายชั่วโมง' : 'เติมจากสถิติรายชั่วโมง ' + n + ' วัน') : ''; };
    const C = PAGE_COLOR[PAGE];
    const LISTS = {
      opd: [
        { c: C, i: 'OP', l: 'ครั้งบริการ', v: fmt(m.opd), u: 'ครั้ง', k: 'opd', s: j(single ? '' : m.opdDays ? 'เฉลี่ย ' + fmt(m.opd / m.opdDays) + ' ครั้งต่อวัน' : '', cover(m.opdDays), estTxt(EST.opd)) },
        { c: 'var(--s2)', i: 'AP', l: 'มาตามนัด', v: m.opdKnown ? pct(m.appt / m.opdKnown * 100) : '—', u: '', k: null, s: m.opdKnown ? fmt(m.appt) + ' จาก ' + fmt(m.opdKnown) + ' ครั้ง' : '' },
        { c: 'var(--s4)', i: '฿', l: 'รายได้ผู้ป่วยนอก', v: fmt(m.inc), u: 'บาท', k: 'inc', s: j(m.incVisits ? 'เฉลี่ย ' + fmt(m.inc / m.incVisits) + ' บาทต่อครั้ง' : '', cover(m.incDays).replace(/^ · /, '')) },
        { c: 'var(--s6)', i: 'RF', l: 'ส่งต่อออก', v: fmt(m.refOut), u: 'ราย', k: 'refOut', s: 'ทั้งโรงพยาบาล' },
      ],
      er: [
        { c: C, i: 'ER', l: 'ครั้งบริการ', v: fmt(m.er), u: 'ครั้ง', k: 'er', s: j(single ? '' : m.erDays ? 'เฉลี่ย ' + fmt(m.er / m.erDays, 1) + ' ครั้งต่อวัน' : '', cover(m.erDays), estTxt(EST.er)) },
        { c: 'var(--tri-1)', i: '1–2', l: 'วิกฤต/ฉุกเฉิน (ระดับ 1–2)', v: m.erKnown ? fmt(m.severe) : '—', u: 'ครั้ง', k: 'severe', s: m.erKnown ? pct(m.severe / m.erKnown * 100) + ' ของผู้มาห้องฉุกเฉิน' : '' },
        { c: 'var(--s2)', i: 'RV', l: 'มาซ้ำที่ห้องฉุกเฉิน*', v: m.rvT ? pct(m.rvN / m.rvT * 100) : '—', u: '', k: null, s: m.rvT ? fmt(m.rvN) + ' จาก ' + fmt(m.rvT) + ' ครั้ง' : '' },
        { c: 'var(--tri-0)', i: 'W', l: 'ไม่เร่งด่วน (ขาว)', v: m.erKnown ? pct(m.nonU / m.erKnown * 100) : '—', u: '', k: null, s: m.erKnown ? fmt(m.nonU) + ' ครั้ง · ควรรับบริการที่ผู้ป่วยนอก' : '' },
      ],
      dn: [
        { c: C, i: 'DT', l: 'ครั้งบริการ', v: m.dentDays ? fmt(m.dental) : '—', u: 'ครั้ง', k: 'dental', s: m.dentDays ? estTxt(EST.dental) : 'ไม่มีบริการทันตกรรมในวันที่เลือก' },
        { c: 'var(--s2)', i: 'NP', l: 'ผู้ป่วยใหม่', v: fmt(m.dnNew), u: 'คน', k: 'dnNew', s: j(m.dnNewVisits ? pct(m.dnNew / m.dnNewVisits * 100, 0) + ' ของครั้งบริการ' : '', cover(m.dnNewDays).replace(/^ · /, '')) },
        { c: 'var(--s4)', i: 'PR', l: 'หัตถการ', v: fmt(m.proc), u: 'รายการ', k: 'proc', s: j(m.procVisits ? 'เฉลี่ย ' + fmt(m.proc / m.procVisits, 1) + ' รายการต่อครั้ง' : '', cover(m.procDays).replace(/^ · /, '')) },
        { c: C, i: 'AV', l: 'เฉลี่ยต่อวันที่เปิดบริการ', v: m.dentDays ? fmt(m.dental / m.dentDays, 1) : '—', u: 'ครั้ง/วัน', k: null, s: m.dentDays ? 'เปิดบริการ ' + m.dentDays + ' วัน' : '' },
      ],
      ipd: [
        { c: C, i: 'IN', l: 'รับใหม่', v: m.ipdDays ? fmt(m.adm) : '—', u: 'ราย', k: 'adm', s: m.ipdDays ? cover(m.ipdDays).replace(/^ · /, '') : ipLast ? 'ไม่มีข้อมูลในช่วงนี้ · ล่าสุด ' + thDate(ipLast[0]) : '' },
        { c: 'var(--s2)', i: 'DC', l: 'จำหน่าย', v: m.ipdDays ? fmt(m.dis) : '—', u: 'ราย', k: 'dis', s: m.ipdDays ? 'คงพยาบาล ' + fmt(m.census, single ? 0 : 1) + (single ? ' ราย สิ้นวัน' : ' ราย/วัน โดยเฉลี่ย') : '' },
        { c: 'var(--s4)', i: 'BD', l: occLabel, v: pct(occV), u: '', k: occK, s: occNote || '' },
        { c: C, i: 'RT', l: 'ผู้ป่วยในขณะนี้', v: bedNow ? fmt(bedNow.occ) : '—', u: 'ราย', k: null, s: bedNow ? pct(bedNow.occ / IPD_BEDS * 100) + ' ของ ' + IPD_BEDS + ' เตียง · ' + thTime(bedAt) : '' },
        { c: 'var(--s6)', i: 'RF', l: 'ส่งต่อออก', v: fmt(m.refOut), u: 'ราย', k: 'refOut', s: 'ทั้งโรงพยาบาล' },
      ],
    };
    const list = LISTS[PAGE] || [];
    for (const k of list) {
      const d = document.createElement('div'); d.className = 'kpi'; d.style.setProperty('--c', k.c);
      const l = document.createElement('div'); l.className = 'l';
      const dot = document.createElement('span'); dot.className = 'dot'; dot.textContent = k.i; l.append(dot, document.createTextNode(k.l));
      const v = document.createElement('div'); v.className = 'v'; v.textContent = k.v;
      if (k.u && k.v !== '—') { const sm = document.createElement('small'); sm.textContent = k.u; v.appendChild(sm); }
      d.append(l, v);
      if (k.s) { const sEl = document.createElement('div'); sEl.className = 's'; sEl.textContent = k.s; d.appendChild(sEl); }
      if (k.k && b) {
        const cur = rate(m, k.k, b.perDay), base = rate(b.m, k.k, b.perDay);
        const dt = k.k === 'occ' ? (cur != null && base != null ? (cur >= base ? '▲ ' : '▼ ') + Math.abs(cur - base).toFixed(1) + ' จุด' : null) : deltaText(cur, base);
        if (dt && k.k === 'occ') { const x = document.createElement('div'); x.className = 'delta'; const bb = document.createElement('b'); bb.textContent = dt; x.append(bb, document.createTextNode(' จาก' + b.label + ' (' + pct(base) + ')')); d.appendChild(x); }
        else if (dt) { const x = document.createElement('div'); x.className = 'delta'; const bb = document.createElement('b'); bb.textContent = dt; x.append(bb, document.createTextNode(' จาก' + b.label + ' (' + fmt(base, b.perDay ? 1 : 0) + ')')); d.appendChild(x); }
      }
      host.appendChild(d);
    }
  }

  let trendWin = null;
  function trend(host, rows, keys, s, e, aria) {
    host.replaceChildren();
    let ws = s, we = trendWin ? trendWin[1] : e;
    if (span(s, we) < 14) { ws = addDays(we, -29); if (ws < MIN) ws = MIN; }
    const byDate = new Map(rows.map((r) => [r[0], r]));
    const D = []; for (let d = ws; d <= we; d = addDays(d, 1)) D.push({ date: d, r: byDate.get(d) });
    const pts = D.filter((x) => x.r);
    if (!pts.length) { emptyMsg(host, 'ไม่มีข้อมูลในช่วงนี้ · ข้อมูลล่าสุด ' + thDate(lastOf(rows))); return; }
    const W = Math.max(280, host.clientWidth), H = 250, top = 10, bottom = 26;
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': aria }, host);
    const ymax = niceMax(Math.max(...pts.flatMap((x) => keys.map((k) => +x.r[k.i] || 0))));
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ymax * f);
    const left = Math.ceil(measure(svg, ticks.map((t) => fmt(t)))) + 12, right = 10;
    const n = Math.max(1, D.length - 1);
    const x = (i) => left + (W - left - right) * i / n;
    const y = (v) => top + (H - top - bottom) * (1 - v / ymax);
    const step = (W - left - right) / n;
    D.forEach((d, i) => { if (d.date >= TODAY) { el('rect', { x: x(i) - step / 2 + 1, y: top + 1, width: Math.max(2, step - 2), height: H - top - bottom - 2, style: 'fill: none; stroke: var(--text-3); stroke-dasharray: 3 3' }, svg); if (step > 22) txt(svg, x(i), top + 14, 'รอ', { 'text-anchor': 'middle', style: 'fill: var(--text-3)' }); } });
    D.forEach((d, i) => { if (inR(d.date, s, e)) el('rect', { x: x(i) - step / 2, y: top, width: step, height: H - top - bottom, style: 'fill: color-mix(in oklab, var(--s1) 14%, var(--surface))' }, svg); });
    for (const t of ticks) { el('line', { x1: left, x2: W - right, y1: y(t), y2: y(t), class: 'gridline' }, svg); txt(svg, left - 8, y(t) + 4, fmt(t), { 'text-anchor': 'end' }); }
    el('line', { x1: left, x2: W - right, y1: y(0), y2: y(0), class: 'axisline' }, svg);
    const every = Math.max(1, Math.ceil(D.length / Math.max(2, Math.floor((W - left) / 64))));
    D.forEach((d, i) => { if (i % every === 0) { const dt = parse(d.date); txt(svg, x(i), H - 8, dt.getUTCDate() + '/' + (dt.getUTCMonth() + 1), { 'text-anchor': 'middle' }); } });
    for (const k of keys) {
      let p = '', on = false;
      D.forEach((d, i) => { if (d.r && d.r[k.i] != null) { p += (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(+d.r[k.i]).toFixed(1); on = true; } else if (!(k.join && !d.r)) on = false; });
      if (k.est) D.forEach((d, i) => { if (d.r && k.est.has(d.date)) el('circle', { cx: x(i), cy: y(+d.r[k.i]), r: 3.5, style: `fill: var(--surface); stroke: ${k.c}; stroke-width: 2` }, svg); });
      el('path', { d: p, fill: 'none', style: `stroke: ${k.c}; stroke-width: 2; stroke-linejoin: round` }, svg);
      if (span(s, e) <= 2) D.forEach((d, i) => { if (d.r && inR(d.date, s, e)) el('circle', { cx: x(i), cy: y(+d.r[k.i]), r: 4.5, style: `fill: ${k.c}; stroke: var(--surface); stroke-width: 2` }, svg); });
    }
    const rule = el('line', { y1: top, y2: H - bottom, style: 'stroke: var(--text-3); stroke-dasharray: 3 3; opacity: 0' }, svg);
    const dots = keys.map((k) => el('circle', { r: 4.5, style: `fill: ${k.c}; stroke: var(--surface); stroke-width: 2; opacity: 0` }, svg));
    const hit = el('rect', { x: left, y: 0, width: W - left - right, height: H, fill: 'transparent' }, svg);
    hit.addEventListener('pointermove', (ev) => {
      const rr = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(D.length - 1, Math.round((ev.clientX - rr.left - left) / step)));
      const d = D[i];
      rule.setAttribute('x1', x(i)); rule.setAttribute('x2', x(i)); rule.style.opacity = 1;
      keys.forEach((k, j) => { if (d.r && d.r[k.i] != null) { dots[j].setAttribute('cx', x(i)); dots[j].setAttribute('cy', y(+d.r[k.i])); dots[j].style.opacity = 1; } else dots[j].style.opacity = 0; });
      const estNote = keys[0].est && keys[0].est.has(d.date) ? [{ l: 'ยอดรวมเติมจากสถิติรายชั่วโมง (ไม่มีรายละเอียดนัด/สิทธิ/รายได้)' }] : [];
      showTip(ev, thDay(d.date), d.r ? keys.map((k) => ({ c: k.c, l: k.l, v: fmt(d.r[k.i]) })).concat(keys[0].extra ? keys[0].extra(d.r) : [], estNote) : [{ l: d.date >= TODAY ? 'รอโรงพยาบาลส่งข้อมูล (เข้าระบบเช้าวันถัดไป)' : 'ไม่มีข้อมูลในระบบ' }]);
    });
    hit.addEventListener('pointerleave', () => { rule.style.opacity = 0; dots.forEach((d) => (d.style.opacity = 0)); hideTip(); });
  }

  function hbar(host, rows, o) {
    host.replaceChildren();
    if (!rows.length) { emptyMsg(host, o.empty || 'ไม่มีข้อมูลในช่วงนี้'); return; }
    const W = Math.max(260, host.clientWidth), bh = o.bh || 20, gap = 8, H = rows.length * (bh + gap);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.aria }, host);
    const left = Math.ceil(measure(svg, rows.map(o.label))) + 12;
    const right = Math.ceil(measure(svg, rows.map(o.valueText), 'val')) + 12;
    const max = Math.max(...rows.map(o.value)) || 1;
    const sx = (v) => Math.max(6, (W - left - right) * v / max);
    rows.forEach((r, i) => {
      const y0 = i * (bh + gap), g = el('g', {}, svg), w = sx(o.value(r)), col = o.color(r);
      txt(g, left - 8, y0 + bh / 2 + 4, o.label(r), { 'text-anchor': 'end' });
      el('path', { d: `M${left},${y0}h${w - 4}a4,4 0 0 1 4,4v${bh - 8}a4,4 0 0 1 -4,4h-${w - 4}z`, style: `fill: ${col}` + (o.stroke ? `; stroke: ${o.stroke(r)}; stroke-width: 1` : '') }, g);
      txt(g, left + w + 6, y0 + bh / 2 + 4, o.valueText(r), { class: 'val' });
      const hit = el('rect', { x: 0, y: y0 - gap / 2, width: W, height: bh + gap, fill: 'transparent' }, g);
      hit.addEventListener('pointermove', (ev) => showTip(ev, o.tipTitle ? o.tipTitle(r) : o.label(r), o.tip(r, col)));
      hit.addEventListener('pointerleave', hideTip);
    });
  }

  let HP = { id: 'opdHour', series: 'opd', name: 'ผู้ป่วยนอก', excl: ' (ไม่รวม ER และทันตกรรม)' };
  function hours(s, e) {
    const host = $(HP.id); host.replaceChildren();
    const rows = DATA.hourly.filter((r) => r[1] === HP.series);
    const leg = $(HP.id + 'Legend'); leg.replaceChildren();
    if (s === e) {
      $(HP.id + 'Title').textContent = HP.name + 'รายชั่วโมง';
      const prev = [7, 14, 21, 28].map((k) => addDays(s, -k));
      const day = rows.filter((r) => r[0] === s);
      const prevDays = prev.filter((d) => rows.some((r) => r[0] === d));
      $(HP.id + 'Note').textContent = 'จำนวนครั้งบริการแต่ละชั่วโมง เทียบค่าเฉลี่ยวัน' + DOW[parse(s).getUTCDay()] + ' ' + prevDays.length + ' สัปดาห์ก่อน' + HP.excl;
      if (!day.length) { const le = lastOf(rows); return heatmap(host, rows, addDays(le, -27), le, 'ยังไม่มีข้อมูลรายชั่วโมงของวันที่เลือก (ข้อมูลรายชั่วโมงล่าสุด ' + thDate(le) + ') จึงแสดงความหนาแน่นเฉลี่ย 4 สัปดาห์ล่าสุดแทน · สีเข้มคือหนาแน่นมาก'); }
      [['var(--s1)', thDate(s, { year: undefined }), ''], ['var(--s2)', 'ค่าเฉลี่ยวัน' + DOW[parse(s).getUTCDay()] + 'ก่อนหน้า', 'line']].forEach(([c, l, cls]) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.style.background = c; if (cls) i.className = cls; sp.append(i, document.createTextNode(l)); leg.appendChild(sp); });
      const cur = Array(24).fill(0), base = Array(24).fill(0);
      day.forEach((r) => (cur[r[2]] += r[3]));
      rows.filter((r) => prevDays.includes(r[0])).forEach((r) => (base[r[2]] += r[3] / prevDays.length));
      const hs = []; for (let h = 0; h < 24; h++) if (cur[h] > 0 || base[h] >= 0.5) hs.push(h);
      const h0 = Math.min(...hs), h1 = Math.max(...hs), HR = []; for (let h = h0; h <= h1; h++) HR.push(h);
      const W = Math.max(280, host.clientWidth), H = 240, top = 10, bottom = 26;
      const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'ผู้ป่วยนอกรายชั่วโมงเทียบค่าเฉลี่ย' }, host);
      const ymax = niceMax(Math.max(...HR.map((h) => Math.max(cur[h], base[h]))));
      const ticks = [0, 0.5, 1].map((f) => ymax * f);
      const left = Math.ceil(measure(svg, ticks.map((t) => fmt(t)))) + 12;
      const bw = (W - left - 8) / HR.length;
      const y = (v) => top + (H - top - bottom) * (1 - v / ymax);
      for (const t of ticks) { el('line', { x1: left, x2: W - 8, y1: y(t), y2: y(t), class: 'gridline' }, svg); txt(svg, left - 8, y(t) + 4, fmt(t), { 'text-anchor': 'end' }); }
      HR.forEach((h, i) => {
        const x0 = left + i * bw, hgt = y(0) - y(cur[h]);
        if (cur[h] > 0) el('path', { d: `M${x0 + 2},${y(0)}v-${Math.max(0, hgt - 4)}a4,4 0 0 1 4,-4h${Math.max(0, bw - 12)}a4,4 0 0 1 4,4v${Math.max(0, hgt - 4)}z`, style: 'fill: var(--s1)' }, svg);
        if (i % (bw < 26 ? 2 : 1) === 0) txt(svg, x0 + bw / 2, H - 8, String(h).padStart(2, '0'), { 'text-anchor': 'middle' });
        const hit = el('rect', { x: x0, y: 0, width: bw, height: H, fill: 'transparent' }, svg);
        hit.addEventListener('pointermove', (ev) => showTip(ev, String(h).padStart(2, '0') + ':00–' + String(h).padStart(2, '0') + ':59 น.', [{ c: 'var(--s1)', l: thDate(s, { year: undefined }), v: fmt(cur[h]) }, { c: 'var(--s2)', l: 'ค่าเฉลี่ยก่อนหน้า', v: fmt(base[h], 1) }]));
        hit.addEventListener('pointerleave', hideTip);
      });
      el('path', { d: HR.map((h, i) => (i ? 'L' : 'M') + (left + i * bw + bw / 2).toFixed(1) + ',' + y(base[h]).toFixed(1)).join(''), fill: 'none', style: 'stroke: var(--s2); stroke-width: 2; pointer-events: none' }, svg);
      return;
    }
    heatmap(host, rows, s, e, 'จำนวนครั้งบริการเฉลี่ยต่อชั่วโมง แยกวันในสัปดาห์' + HP.excl + ' · สีเข้มคือหนาแน่นมาก');
  }

  function heatmap(host, rows, s, e, note) {
    host.replaceChildren(); $(HP.id + 'Legend').replaceChildren();
    $(HP.id + 'Title').textContent = 'ช่วงเวลาที่' + HP.name + 'หนาแน่น';
    $(HP.id + 'Note').textContent = note;
    const inr = rows.filter((r) => inR(r[0], s, e));
    if (!inr.length) { emptyMsg(host, 'ไม่มีข้อมูลรายชั่วโมงในช่วงนี้'); return; }
    const dates = [...new Set(inr.map((r) => r[0]))];
    const cnt = Array(7).fill(0); dates.forEach((d) => cnt[parse(d).getUTCDay()]++);
    const grid = {}; inr.forEach((r) => { const k = parse(r[0]).getUTCDay() + '-' + r[2]; grid[k] = (grid[k] || 0) + r[3]; });
    const avg = (dw, h) => cnt[dw] ? (grid[dw + '-' + h] || 0) / cnt[dw] : 0;
    const hs = inr.map((r) => r[2]); const h0 = Math.min(...hs), h1 = Math.max(...hs); const HR = []; for (let h = h0; h <= h1; h++) HR.push(h);
    let max = 0; for (let dw = 0; dw < 7; dw++) for (const h of HR) max = Math.max(max, avg(dw, h));
    const W = Math.max(300, host.clientWidth), left = 34, top = 4, ch = 28;
    const cw = Math.max(14, Math.floor((W - left - 4) / HR.length));
    const width = Math.max(W, left + cw * HR.length + 4), height = top + ch * 7 + 58;
    const svg = el('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'แผนภาพความหนาแน่นผู้ป่วยนอกตามวันและชั่วโมง' }, host);
    [1, 2, 3, 4, 5, 6, 0].forEach((dw, r) => {
      txt(svg, left - 8, top + r * ch + ch / 2 + 4, DOWS[dw], { 'text-anchor': 'end' });
      HR.forEach((h, c) => {
        const v = avg(dw, h), share = v <= 0 ? 0 : 8 + 92 * Math.sqrt(v / max);
        const rect = el('rect', { x: left + c * cw + 1, y: top + r * ch + 1, width: cw - 2, height: ch - 2, rx: 4, style: v <= 0 ? 'fill: var(--surface-2)' : `fill: color-mix(in oklab, var(--s1) ${share.toFixed(0)}%, var(--surface))` }, svg);
        rect.addEventListener('pointermove', (ev) => showTip(ev, 'วัน' + DOW[dw] + ' ' + String(h).padStart(2, '0') + ':00 น.', [{ c: 'var(--s1)', l: 'เฉลี่ยต่อชั่วโมง', v: fmt(v, 1) + ' ครั้ง' }, { l: 'จำนวนวัน' + DOW[dw] + 'ในช่วง', v: fmt(cnt[dw]) }]));
        rect.addEventListener('pointerleave', hideTip);
      });
    });
    const every = cw < 22 ? 3 : cw < 30 ? 2 : 1;
    HR.forEach((h, c) => { if ((h - h0) % every === 0) txt(svg, left + c * cw + cw / 2, top + ch * 7 + 16, String(h).padStart(2, '0'), { 'text-anchor': 'middle' }); });
    const ly = top + ch * 7 + 28, lw = 180;
    txt(svg, left, ly + 12, 'น้อย');
    for (let i = 0; i < 7; i++) el('rect', { x: left + 32 + i * (lw / 7), y: ly + 2, width: lw / 7 - 2, height: 12, rx: 2, style: `fill: color-mix(in oklab, var(--s1) ${(8 + 92 * Math.sqrt((i + 1) / 7)).toFixed(0)}%, var(--surface))` }, svg);
    txt(svg, left + 40 + lw, ly + 12, 'มาก (สูงสุด ' + fmt(max, 0) + ' ครั้ง/ชม.)');
  }

  function pyramid(s, e) {
    const host = $('pyramid'); host.replaceChildren();
    const ag = {}; AGES.forEach((a) => (ag[a] = { M: 0, F: 0 }));
    DATA.demo.forEach((r) => { if (inR(r[0], s, e) && ag[r[2]]) ag[r[2]][r[1]] += r[3]; });
    const rows = AGES.map((a) => ({ age: a, M: ag[a].M, F: ag[a].F })).reverse();
    const totM = rows.reduce((a, r) => a + r.M, 0), totF = rows.reduce((a, r) => a + r.F, 0);
    if (!totM && !totF) { emptyMsg(host, 'ไม่มีข้อมูลอายุและเพศในช่วงนี้'); return; }
    const W = Math.max(280, host.clientWidth), bh = 15, gap = 4, labW = 46, H = rows.length * (bh + gap) + 22;
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'พีระมิดอายุและเพศของผู้ป่วยนอก' }, host);
    const max = Math.max(...rows.flatMap((r) => [r.M, r.F])) || 1;
    const valW = Math.ceil(measure(svg, [fmt(max)], 'val')) + 8, half = (W - labW) / 2 - valW, cx = W / 2;
    const sx = (v) => (v > 0 ? Math.max(1.5, half * v / max) : 0);
    rows.forEach((r, i) => {
      const y0 = i * (bh + gap);
      if (r.M) el('rect', { x: cx - labW / 2 - sx(r.M), y: y0, width: sx(r.M), height: bh, rx: 3, style: 'fill: var(--s1)' }, svg);
      if (r.F) el('rect', { x: cx + labW / 2, y: y0, width: sx(r.F), height: bh, rx: 3, style: 'fill: var(--s2)' }, svg);
      txt(svg, cx, y0 + bh / 2 + 4, r.age, { 'text-anchor': 'middle' });
      const hit = el('rect', { x: 0, y: y0 - gap / 2, width: W, height: bh + gap, fill: 'transparent' }, svg);
      hit.addEventListener('pointermove', (ev) => showTip(ev, 'อายุ ' + r.age + ' ปี', [{ c: 'var(--s1)', l: 'ชาย', v: fmt(r.M) + ' ครั้ง' }, { c: 'var(--s2)', l: 'หญิง', v: fmt(r.F) + ' ครั้ง' }]));
      hit.addEventListener('pointerleave', hideTip);
    });
    const big = rows.reduce((a, b) => (b.M + b.F > a.M + a.F ? b : a)), yb = rows.indexOf(big) * (bh + gap);
    txt(svg, cx - labW / 2 - sx(big.M) - 6, yb + bh / 2 + 4, fmt(big.M), { 'text-anchor': 'end', class: 'val' });
    txt(svg, cx + labW / 2 + sx(big.F) + 6, yb + bh / 2 + 4, fmt(big.F), { class: 'val' });
    txt(svg, cx - labW / 2 - 4, H - 4, 'ชาย ' + fmt(totM) + ' (' + pct(totM / (totM + totF) * 100, 0) + ')', { 'text-anchor': 'end' });
    txt(svg, cx + labW / 2 + 4, H - 4, 'หญิง ' + fmt(totF) + ' (' + pct(totF / (totM + totF) * 100, 0) + ')');
  }

  function insurance(s, e) {
    const host = $('insDonut'), list = $('insList'); host.replaceChildren(); list.replaceChildren();
    const g = GROUPS.map((name, i) => ({ name, i, vn: 0, codes: {} }));
    DATA.ins.forEach((r) => { if (!inR(r[0], s, e)) return; const c = DATA.pttype[r[1]] || ['ไม่ทราบ', 5]; const gg = g[c[1]]; gg.vn += r[2]; gg.codes[c[0]] = (gg.codes[c[0]] || 0) + r[2]; });
    const total = g.reduce((a, x) => a + x.vn, 0);
    if (!total) { emptyMsg(host, 'ไม่มีข้อมูลสิทธิในช่วงนี้'); return; }
    const S = 220, R = 100, r0 = 64, cx = S / 2, cy = S / 2;
    const svg = el('svg', { width: S, height: S, viewBox: `0 0 ${S} ${S}`, role: 'img', 'aria-label': 'สัดส่วนสิทธิการรักษาผู้ป่วยนอก' }, host);
    let a = -Math.PI / 2;
    g.forEach((it) => {
      if (!it.vn) return;
      const da = 2 * Math.PI * it.vn / total, a2 = a + Math.min(da, 2 * Math.PI - 1e-4), large = da > Math.PI ? 1 : 0;
      const p = (rr, ang) => [cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)];
      const [x1, y1] = p(R, a), [x2, y2] = p(R, a2), [x3, y3] = p(r0, a2), [x4, y4] = p(r0, a);
      const top3 = Object.entries(it.codes).sort((u, v) => v[1] - u[1]).slice(0, 3);
      const path = el('path', { d: `M${x1},${y1}A${R},${R} 0 ${large} 1 ${x2},${y2}L${x3},${y3}A${r0},${r0} 0 ${large} 0 ${x4},${y4}Z`, style: `fill: ${GC[it.i]}; stroke: var(--surface); stroke-width: 2` }, svg);
      path.addEventListener('pointermove', (ev) => showTip(ev, it.name, [{ c: GC[it.i], l: 'ครั้งบริการ', v: fmt(it.vn) + ' (' + pct(it.vn / total * 100) + ')' }].concat(top3.map(([n, v]) => ({ l: n.length > 34 ? n.slice(0, 34) + '…' : n, v: fmt(v) })))));
      path.addEventListener('pointerleave', hideTip);
      a += da;
    });
    txt(svg, cx, cy - 2, pct(g[0].vn / total * 100, 0), { 'text-anchor': 'middle', class: 'val', style: 'font-size: 26px; font-weight: 700' });
    txt(svg, cx, cy + 20, 'บัตรทอง', { 'text-anchor': 'middle' });
    g.forEach((it) => {
      const row = document.createElement('div'); row.className = 'ins-row';
      const i = document.createElement('i'); i.style.background = GC[it.i];
      const n = document.createElement('span'); n.textContent = it.name;
      const v = document.createElement('span'); v.className = 'n'; v.textContent = fmt(it.vn);
      const p = document.createElement('span'); p.className = 'p'; p.textContent = pct(it.vn / total * 100);
      row.append(i, n, v, p); list.appendChild(row);
    });
    return g[0].vn / total * 100;
  }

  const topN = (rows, s, e, ki, vi, n) => { const m = {}; rows.forEach((r) => { if (inR(r[0], s, e)) m[r[ki]] = (m[r[ki]] || 0) + r[vi]; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n); };

  const CQ_TXT = { ok: 'ครบ', est: 'ยอดรวมขาด เติมจากสถิติรายชั่วโมง', miss: 'ไม่มีข้อมูล', none: 'ไม่มีบริการ', wait: 'รอโรงพยาบาลส่ง' };
  const CQ_FILL = { ok: 'var(--st-ok)', est: 'url(#cqHatch)', miss: 'var(--st-miss)', none: 'var(--surface-2)', wait: 'var(--surface)' };
  function completeness(s, e) {
    const host = $('cq'); host.replaceChildren();
    const ROWS = SVC[PAGE] ? [{ l: SVC[PAGE].name + ' (ข้อมูลรายแผนก)', f: (d) => DEPT_DAYS.has(d) ? ['ok', (SVC[PAGE].by.get(d) || [])[1]] : ['miss'] }] : { opd: [0, 1], er: [2], dn: [3], ipd: [4] }[PAGE].map((i) => CQ[i]);
    let ws = s, we = e; if (span(s, e) < 30) { ws = addDays(e, -29); }
    if (ws < MIN) ws = MIN;
    const D = []; for (let d = ws; d <= we; d = addDays(d, 1)) D.push(d);
    const W = Math.max(300, host.clientWidth), rowH = 22, gap = 5, top = 2;
    const svg = el('svg', { width: W, height: 10, role: 'img', 'aria-label': 'ตารางสีความครบถ้วนของข้อมูลรายวัน' }, host);
    const defs = el('defs', {}, svg); const pat = el('pattern', { id: 'cqHatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { width: 6, height: 6, style: 'fill: color-mix(in oklab, var(--st-est) 45%, var(--surface))' }, pat); el('rect', { width: 3, height: 6, style: 'fill: var(--st-est)' }, pat);
    const left = Math.ceil(measure(svg, ROWS.map((r) => r.l))) + 12;
    const counts = ROWS.map((row) => { const c = { ok: 0, est: 0, miss: 0, none: 0, wait: 0 }; D.forEach((d) => c[cqStatus(row, d)[0]]++); return c; });
    const sumTxt = counts.map((c) => [c.est ? 'เติม ' + c.est : '', c.miss ? 'ขาด ' + c.miss : '', c.wait ? 'รอ ' + c.wait : ''].filter(Boolean).join(' · ') || 'ครบทุกวัน');
    const right = Math.ceil(measure(svg, sumTxt)) + 14;
    const cw = (W - left - right) / D.length, H = top + ROWS.length * (rowH + gap) + 22;
    svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    ROWS.forEach((row, ri) => {
      const y0 = top + ri * (rowH + gap);
      txt(svg, left - 10, y0 + rowH / 2 + 4, row.l, { 'text-anchor': 'end', style: 'fill: var(--text-2)' });
      txt(svg, W - right + 10, y0 + rowH / 2 + 4, sumTxt[ri], { style: 'fill: var(--text-2)' });
      D.forEach((d, i) => {
        const st = cqStatus(row, d), x0 = left + i * cw;
        const r = el('rect', { x: x0 + 1, y: y0, width: Math.max(1, cw - 2), height: rowH, rx: Math.min(3, cw / 4), style: `fill: ${CQ_FILL[st[0]]}` + (st[0] === 'wait' ? '; stroke: var(--text-3); stroke-dasharray: 2 2' : st[0] === 'none' ? '; stroke: var(--border)' : '') }, svg);
        if (inR(d, s, e)) r.style.opacity = 1; else r.style.opacity = 0.45;
        const hit = el('rect', { x: x0, y: y0 - 2, width: cw, height: rowH + 4, fill: 'transparent' }, svg);
        hit.addEventListener('pointermove', (ev) => showTip(ev, thDay(d) + ' · ' + row.l, [{ l: st[2] || CQ_TXT[st[0]], v: st[1] != null ? fmt(st[1]) : null }]));
        hit.addEventListener('pointerleave', hideTip);
      });
    });
    const every = Math.max(1, Math.ceil(D.length / Math.max(2, Math.floor((W - left - right) / 56))));
    D.forEach((d, i) => { if (i % every === 0 || d === TODAY) { const dt = parse(d); txt(svg, left + i * cw + cw / 2, H - 6, d === TODAY ? 'วันนี้' : dt.getUTCDate() + '/' + (dt.getUTCMonth() + 1), { 'text-anchor': 'middle' }); } });
    $('cqNote').textContent = 'สถานะข้อมูลแต่ละวัน ' + thDate(ws) + ' – ' + thDate(we) + (span(s, e) < 30 ? ' (30 วันถึงวันที่เลือก ช่องสีเข้มคือช่วงที่เลือก)' : '') + ' · ชี้ที่ช่องเพื่อดูรายละเอียด';
  }

  function tableFill(id, head, rows, numCols) {
    const t = $(id); t.replaceChildren();
    const thead = document.createElement('thead'), tr = document.createElement('tr');
    head.forEach((h, i) => { const th = document.createElement('th'); th.textContent = h; if (numCols.includes(i)) th.className = 'n'; tr.appendChild(th); });
    thead.appendChild(tr); t.appendChild(thead);
    const tb = document.createElement('tbody');
    rows.forEach((r) => { const tr2 = document.createElement('tr'); r.forEach((c, i) => { const td = document.createElement('td'); td.textContent = c; if (numCols.includes(i)) td.className = 'n'; tr2.appendChild(td); }); tb.appendChild(tr2); });
    t.appendChild(tb);
  }

  const SVC = {
    hd: { name: 'ไตเทียม', match: /ไตเทียม/, c: 'var(--s6)', note: 'ฟอกเลือดด้วยเครื่องไตเทียม' },
    ttm: { name: 'แพทย์แผนไทย', match: /แผนไทย/, c: 'var(--s4)', note: 'นวด อบ ประคบ และยาสมุนไพร' },
    pt: { name: 'กายภาพบำบัด', match: /กายภาพ/, c: 'var(--s2)', note: 'งานกายภาพบำบัด' },
  };
  const DEPT_DAYS = new Set(DATA.dept.map((r) => r[0]));
  // per-day rows for one department: [date, visits, persons, walk-in, income, admit]; a day with opd-dept data but no row = 0 (closed)
  for (const k in SVC) {
    const by = {}; DATA.dept.forEach((r) => { if (!SVC[k].match.test(r[1])) return; const x = by[r[0]] || (by[r[0]] = [r[0], 0, 0, 0, 0, 0]); for (let i = 2; i <= 6; i++) x[i - 1] += +r[i] || 0; });
    SVC[k].rows = [...DEPT_DAYS].sort().map((d) => by[d] || [d, 0, 0, 0, 0, 0]);
    SVC[k].by = new Map(SVC[k].rows.map((r) => [r[0], r]));
  }
  function svcSum(v, s, e) {
    const o = { vn: 0, hn: 0, walk: 0, inc: 0, adm: 0, days: 0, open: 0 };
    for (const r of v.rows) if (inR(r[0], s, e)) { o.days++; if (r[1] > 0) o.open++; o.vn += r[1]; o.hn += r[2]; o.walk += r[3]; o.inc += r[4]; o.adm += r[5]; }
    return o;
  }
  function svcTab(v, s, e, n, single) {
    document.querySelectorAll('#p-svc .svc-c').forEach((c) => c.style.setProperty('--c', v.c));
    const cur = svcSum(v, s, e);
    let base = null, bl = '';
    if (single) {
      const prev = [7, 14, 21, 28].map((k) => addDays(s, -k)).filter((d) => v.by.has(d));
      if (prev.length) { base = { vn: 0, hn: 0, inc: 0 }; prev.forEach((d) => { const r = v.by.get(d); base.vn += r[1] / prev.length; base.hn += r[2] / prev.length; base.inc += r[4] / prev.length; }); bl = 'ค่าเฉลี่ยวัน' + DOW[parse(s).getUTCDay()] + ' ' + prev.length + ' สัปดาห์ก่อน'; }
    } else {
      const b = svcSum(v, addDays(s, -n), addDays(s, -1));
      if (b.days && cur.days) base = { vn: b.vn / b.days * cur.days, hn: b.hn / b.days * cur.days, inc: b.inc / b.days * cur.days, perDay: b }, bl = 'ช่วง ' + n + ' วันก่อนหน้า (เทียบเฉลี่ยต่อวัน)';
    }
    const host = $('kpis'); host.replaceChildren();
    const cover = !single && cur.days < n ? 'มีข้อมูล ' + cur.days + ' จาก ' + n + ' วัน' : '';
    const tiles = [
      { i: 'VN', l: 'ครั้งบริการ', v: cur.days ? fmt(cur.vn) : '—', u: 'ครั้ง', k: 'vn', s: [single ? (cur.days && !cur.open ? 'ไม่มีบริการวันนี้' : '') : '', cover].filter(Boolean).join(' · ') },
      { i: 'HN', l: 'ผู้รับบริการ', v: cur.days ? fmt(cur.hn) : '—', u: 'คน', k: 'hn', s: single ? '' : 'นับรายวัน (คนเดียวมาหลายวันนับหลายครั้ง)' },
      { i: 'AV', l: 'เฉลี่ยต่อวันที่เปิดบริการ', v: cur.open ? fmt(cur.vn / cur.open, 1) : '—', u: 'ครั้ง/วัน', k: null, s: single ? '' : 'เปิดบริการ ' + cur.open + ' จาก ' + cur.days + ' วันที่มีข้อมูล' },
      { i: '฿', l: 'รายได้', v: cur.days ? fmt(cur.inc) : '—', u: 'บาท', k: 'inc', s: cur.vn ? 'เฉลี่ย ' + fmt(cur.inc / cur.vn) + ' บาท/ครั้ง' : '' },
    ];
    for (const t of tiles) {
      const d = document.createElement('div'); d.className = 'kpi'; d.style.setProperty('--c', v.c);
      const l = document.createElement('div'); l.className = 'l'; const dot = document.createElement('span'); dot.className = 'dot'; dot.textContent = t.i; l.append(dot, document.createTextNode(t.l));
      const val = document.createElement('div'); val.className = 'v'; val.textContent = t.v; if (t.v !== '—') { const sm = document.createElement('small'); sm.textContent = t.u; val.appendChild(sm); }
      d.append(l, val);
      if (t.s) { const x = document.createElement('div'); x.className = 's'; x.textContent = t.s; d.appendChild(x); }
      if (t.k && base && cur.days && base[t.k] > 0) { const dd = (cur[t.k] - base[t.k]) / base[t.k] * 100; const x = document.createElement('div'); x.className = 'delta'; const b = document.createElement('b'); b.textContent = (dd >= 0 ? '▲ ' : '▼ ') + Math.abs(dd).toFixed(0) + '%'; x.append(b, document.createTextNode(' จาก' + bl + ' (' + fmt(single ? base[t.k] : base.perDay[t.k] / base.perDay.days, 1) + (single ? '' : '/วัน') + ')')); d.appendChild(x); }
      host.appendChild(d);
    }
    const winNote = (n < 14 ? 'แสดง 30 วันล่าสุดถึงวันที่เลือก แถบสีคือช่วงที่เลือก' : 'ช่วงที่เลือก') + ' · ช่องว่างคือวันที่ไม่มีข้อมูลรายแผนกในระบบ · ชี้ที่กราฟเพื่อดูค่ารายวัน';
    $('svcTitle').textContent = v.name + 'รายวัน';
    $('svcNote').textContent = v.note + ' · ' + winNote;
    trend($('svcLine'), v.rows, [{ i: 1, l: 'ครั้งบริการ', c: 'var(--s1)', extra: (r) => [{ l: 'walk-in', v: fmt(r[3]) }, { l: 'รายได้ (บาท)', v: fmt(r[4]) }] }, { i: 2, l: 'ผู้รับบริการ (คน)', c: 'var(--s2)' }], s, e, 'กราฟเส้น' + v.name + 'รายวัน');
    trend($('svcInc'), v.rows, [{ i: 4, l: 'รายได้ (บาท)', c: 'var(--s1)', extra: (r) => [{ l: 'ครั้งบริการ', v: fmt(r[1]) }] }], s, e, 'กราฟเส้นรายได้' + v.name + 'รายวัน');
    $('svcIncNote').textContent = 'รายได้ที่บันทึกในแผนก' + v.name + 'ต่อวัน · ' + winNote;
    // weekday profile over the chosen range (at least 4 weeks so every weekday has data)
    let ws = s; if (span(s, e) < 28) ws = addDays(e, -27);
    const dw = Array.from({ length: 7 }, () => ({ v: 0, n: 0 }));
    v.rows.forEach((r) => { if (inR(r[0], ws, e)) { const k = parse(r[0]).getUTCDay(); dw[k].v += r[1]; dw[k].n++; } });
    const order = [1, 2, 3, 4, 5, 6, 0];
    hbar($('svcDow'), order.filter((k) => dw[k].n).map((k) => [DOW[k], dw[k].v / dw[k].n, dw[k].n]), { aria: 'แผนภูมิแท่งค่าเฉลี่ยตามวันในสัปดาห์', label: (r) => r[0], value: (r) => r[1], valueText: (r) => fmt(r[1], 1), color: () => v.c, tip: (r, c) => [{ c, l: 'เฉลี่ยต่อวัน', v: fmt(r[1], 1) + ' ครั้ง' }, { l: 'จำนวนวันที่นับ', v: fmt(r[2]) }], empty: 'ไม่มีข้อมูลในช่วงนี้' });
    const days = []; for (let d = e; d >= s; d = addDays(d, -1)) days.push(d);
    $('svcTableSum').textContent = 'ตาราง' + v.name + 'รายวัน';
    tableFill('svcTable', ['วันที่', 'ครั้งบริการ', 'ผู้รับบริการ', 'walk-in', 'รายได้ (บาท)', 'รับไว้นอน'], days.map((d) => { const r = v.by.get(d); return r ? [thDay(d), fmt(r[1]), fmt(r[2]), fmt(r[3]), fmt(r[4]), fmt(r[5])] : [thDay(d), 'ไม่มีข้อมูล', '', '', '', '']; }), [1, 2, 3, 4, 5]);
  }

  function render() {
    const { s: s0, e: e0 } = state;
    const view = { today: s0 === TODAY && e0 === TODAY };
    // 'today' shows real-time beds plus the latest complete day; other ranges count only days the hospital has sent
    const s = view.today ? LATEST : s0, e = view.today ? LATEST : e0;
    const dayMode = isDay();
    $('modeDay').setAttribute('aria-pressed', String(dayMode)); $('modeRange').setAttribute('aria-pressed', String(!dayMode));
    $('pickDay').hidden = !dayMode; $('pickRange').hidden = dayMode;
    for (const b of pres.children) b.setAttribute('aria-pressed', String(b.dataset.k === state.k));
    $('dayLatest').setAttribute('aria-pressed', String(state.k === 'latest'));
    dd.value = s0; ds.value = s0; de.value = e0;
    $('dayPrev').disabled = s0 <= MIN; $('dayNext').disabled = s0 >= END;
    const n = span(s, e), single = s === e;
    $('showing').replaceChildren();
    const sh = $('showing'), sb = document.createElement('b');
    sb.textContent = view.today ? thLong(TODAY) : single ? thLong(s) : thDate(s) + ' – ' + thDate(e);
    sh.append(document.createTextNode('กำลังแสดง: '), sb, document.createTextNode(view.today ? ' · ตัวเลขบริการของ ' + thDate(LATEST) : single ? '' : ' (' + n + ' วัน)'));

    const banner = $('banner'); banner.replaceChildren();
    const msgs = [];
    if (e0 >= TODAY) msgs.push((view.today ? 'วันนี้ (' + thDate(TODAY) + ') ยังไม่มีสถิติบริการ: ' : 'ไม่นับวันนี้ (' + thDate(TODAY) + '): ') + 'โรงพยาบาลส่งสถิติของแต่ละวันในเช้าวันถัดไป (รอบล่าสุด ' + thTime(SYNC) + ') ' + (view.today ? 'ตัวเลขและกราฟด้านล่างจึงเป็นของวันล่าสุดที่ข้อมูลครบ คือ ' + thLong(LATEST) + ' ส่วนอัตราครองเตียงเป็นสถานะเตียงขณะนี้' : 'ตัวเลขในช่วงนี้นับถึง ' + thDate(LATEST)));
    const ce = e < TODAY ? e : addDays(TODAY, -1);
    const gap = [];
    const estSet = { opd: EST.opd, er: EST.er, dn: EST.dental }[PAGE];
    if (estSet) { const n1 = [...estSet].filter((d) => inR(d, s, ce)).length; if (n1) gap.push('ยอดรวม ' + n1 + ' วันเติมจากสถิติรายชั่วโมง เพราะยอดรายวันขาดหรือส่งไม่ครบ ' + { opd: '(วันเหล่านี้ไม่มีรายละเอียดนัด สิทธิ แผนก อายุ และรายได้)', er: '(วันเหล่านี้ไม่มีรายละเอียดระดับความเร่งด่วนและกลุ่มโรค)', dn: '(วันเหล่านี้ไม่มีรายละเอียดผู้ป่วยใหม่)' }[PAGE]); }
    if (PAGE === 'ipd') {
      const ipdMiss = []; for (let d = s; d <= ce && d <= lastIPD; d = addDays(d, 1)) if (!ipdSet.has(d)) ipdMiss.push(d);
      const ipdWait = ce > lastIPD ? span(lastIPD > s ? addDays(lastIPD, 1) : s, ce) : 0;
      if (ipdMiss.length) gap.push('ไม่มีข้อมูลผู้ป่วยใน ' + ipdMiss.length + ' วัน ค่าเฉลี่ยคิดจากวันที่มีข้อมูล');
      if (ipdWait > 0) gap.push('โรงพยาบาลยังไม่ส่งข้อมูลผู้ป่วยใน ' + ipdWait + ' วันล่าสุด (ข้อมูลล่าสุด ' + thDate(lastIPD) + ')');
    }
    if (SVC[PAGE]) { let n2 = 0; for (let d = s; d <= ce; d = addDays(d, 1)) if (!DEPT_DAYS.has(d)) n2++; if (n2) gap.push('ไม่มีข้อมูลรายแผนก ' + n2 + ' วันในช่วงนี้'); }
    if (gap.length) msgs.push('ข้อมูลไม่ครบในช่วงนี้: ' + gap.join(' · ') + ' — ดูรายละเอียดในตาราง “ความครบถ้วนของข้อมูลรายวัน”');
    banner.hidden = !msgs.length;
    for (const t of msgs) { const p = document.createElement('p'); p.textContent = t; banner.appendChild(p); }

    const m = metrics(s, e), b = baseline(s, e < TODAY ? e : addDays(TODAY, -1));
    if (!SVC[PAGE]) kpis(m, b, s, e, view);
    completeness(s0, e0);
    trendWin = [s, e0];
    const winNote = (n < 14 ? 'แสดง 30 วันล่าสุดถึงวันที่เลือก แถบสีคือช่วงที่เลือก' : 'ช่วงที่เลือก') + ' · ชี้ที่กราฟเพื่อดูค่ารายวัน';
    const pre = (set, d) => (set.has(d) ? '≈' : '');
    const days = []; for (let d = e; d >= s; d = addDays(d, -1)) days.push(d);
    const idx = (rows) => new Map(rows.map((r) => [r[0], r]));

    if (SVC[TAB]) svcTab(SVC[TAB], s, e, n, single);

    if (TAB === 'opd') {
      const opdRows = DATA.opd.map((r) => [r[0], r[1], r[2], r[3], r[4]]);
      trend($('opdLine'), opdRows, [{ i: 1, l: 'รวมทั้งหมด', c: 'var(--s1)', est: EST.opd, extra: (r) => [{ l: 'walk-in', v: fmt(r[3]) }, { l: 'รายได้ (บาท)', v: fmt(r[4]) }] }, { i: 2, l: 'มาตามนัด', c: 'var(--s2)' }], s, e, 'กราฟเส้นผู้ป่วยนอกรายวัน');
      $('opdNote').textContent = 'จำนวนครั้งบริการ (VN) ต่อวัน รวม ER และทันตกรรม · ' + winNote;
      insurance(s, e);
      HP = { id: 'opdHour', series: 'opd', name: 'ผู้ป่วยนอก', excl: ' (ไม่รวม ER และทันตกรรม)' }; hours(s, e);
      pyramid(s, e);
      hbar($('dept'), topN(DATA.dept, s, e, 1, 2, 10), { aria: 'แผนภูมิแท่งครั้งบริการตามแผนก', label: (r) => r[0].length > 30 ? r[0].slice(0, 30) + '…' : r[0], tipTitle: (r) => r[0], value: (r) => r[1], valueText: (r) => fmt(r[1]), color: () => 'var(--s3)', tip: (r, c) => [{ c, l: 'ครั้งบริการ', v: fmt(r[1]) }] });
      const O = idx(DATA.opd);
      tableFill('opdTable', ['วันที่', 'รวม', 'มาตามนัด', 'walk-in', 'รายได้ (บาท)'], days.map((d) => { const o = O.get(d); return [thDay(d), o ? pre(EST.opd, d) + fmt(o[1]) : '—', o && o[2] != null ? fmt(o[2]) : '—', o && o[3] != null ? fmt(o[3]) : '—', o && o[4] != null ? fmt(o[4]) : '—']; }), [1, 2, 3, 4]);
    }

    if (TAB === 'er') {
      const erDay = {}; DATA.er.forEach((r) => { const x = erDay[r[0]] || (erDay[r[0]] = { t: 0, sev: 0, u3: 0, lo: 0 }); x.t += r[2]; if (r[1] === '1' || r[1] === '2') x.sev += r[2]; else if (r[1] === '3') x.u3 += r[2]; else if (r[1] === '4' || r[1] === '5') x.lo += r[2]; });
      const RV = idx(DATA.revisit);
      const erRows = Object.keys(erDay).sort().map((d) => [d, erDay[d].t, EST.er.has(d) ? null : erDay[d].sev, RV.get(d) ? RV.get(d)[2] : null]);
      trend($('erLine'), erRows, [{ i: 1, l: 'รวมทั้งหมด', c: 'var(--s1)', est: EST.er, extra: (r) => r[3] != null ? [{ l: 'มาซ้ำ*', v: fmt(r[3]) }] : [] }, { i: 2, l: 'ระดับ 1–2', c: 'var(--s2)' }], s, e, 'กราฟเส้นห้องฉุกเฉินรายวัน');
      $('erNote').textContent = 'จำนวนครั้งที่มาห้องฉุกเฉินต่อวัน · ' + winNote;
      const tri = topN(DATA.er, s, e, 1, 2, 9).map(([lv, v]) => ({ lv, v, name: DATA.triage[lv] || lv })).sort((a, b) => (a.lv === '?') - (b.lv === '?') || (a.lv === '0') - (b.lv === '0') || a.lv.localeCompare(b.lv));
      const erT = tri.reduce((a, x) => a + x.v, 0);
      hbar($('triage'), tri, { aria: 'แผนภูมิแท่งห้องฉุกเฉินตามระดับ', label: (r) => r.name.length > 28 ? r.name.slice(0, 28) + '…' : r.name, tipTitle: (r) => r.name, value: (r) => r.v, valueText: (r) => fmt(r.v) + ' (' + pct(r.v / erT * 100, 0) + ')', color: (r) => TRI_C[r.lv] || 'var(--tri-0)', stroke: (r) => (r.lv === '5' ? 'var(--axis)' : 'none'), tip: (r, c) => [{ c, l: 'ครั้ง', v: fmt(r.v) }], empty: 'ไม่มีข้อมูลห้องฉุกเฉินในช่วงนี้' });
      HP = { id: 'erHour', series: 'er', name: 'ห้องฉุกเฉิน', excl: '' }; hours(s, e);
      hbar($('erdx'), topN(DATA.erdx, s, e, 1, 2, 8), { aria: 'แผนภูมิแท่งกลุ่มโรคห้องฉุกเฉิน', label: (r) => DATA.chapters[r[0]] || r[0], value: (r) => r[1], valueText: (r) => fmt(r[1]), color: () => 'var(--s3)', tip: (r, c) => [{ c, l: 'ICD-10 หมวด ' + r[0], v: fmt(r[1]) + ' ครั้ง' }] });
      tableFill('erTable', ['วันที่', 'รวม', 'ระดับ 1–2', 'ระดับ 3', 'ระดับ 4–5', 'มาซ้ำ*'], days.map((d) => { const x = erDay[d], r = RV.get(d), est = EST.er.has(d); return [thDay(d), x ? pre(EST.er, d) + fmt(x.t) : '—', x && !est ? fmt(x.sev) : '—', x && !est ? fmt(x.u3) : '—', x && !est ? fmt(x.lo) : '—', r && !est ? fmt(r[2]) : '—']; }), [1, 2, 3, 4, 5]);
    }

    if (TAB === 'dn') {
      trend($('dnLine'), DATA.dental, [{ i: 1, l: 'ครั้งบริการ', c: 'var(--s1)', est: EST.dental, join: true }, { i: 2, l: 'ผู้ป่วยใหม่', c: 'var(--s2)', join: true }], s, e, 'กราฟเส้นทันตกรรมรายวัน');
      $('dnNote').textContent = 'จำนวนครั้งบริการทันตกรรมต่อวัน (ไม่มีบริการวันอาทิตย์) · ' + winNote;
      hbar($('dental'), topN(DATA.dproc, s, e, 1, 2, 8), { aria: 'แผนภูมิแท่งหัตถการทันตกรรม', label: (r) => r[0].length > 22 ? r[0].slice(0, 22) + '…' : r[0], tipTitle: (r) => r[0], value: (r) => r[1], valueText: (r) => fmt(r[1]), color: () => 'var(--s4)', bh: 18, tip: (r, c) => [{ c, l: 'จำนวนหัตถการ', v: fmt(r[1]) }], empty: 'ไม่มีข้อมูลหัตถการในช่วงนี้' });
      HP = { id: 'dnHour', series: 'dental', name: 'ทันตกรรม', excl: '' }; hours(s, e);
      const Dn = idx(DATA.dental), pr = {}; DATA.dproc.forEach((r) => (pr[r[0]] = (pr[r[0]] || 0) + r[2]));
      tableFill('dnTable', ['วันที่', 'ครั้งบริการ', 'ผู้ป่วยใหม่', 'หัตถการ'], days.map((d) => { const x = Dn.get(d); return [thDay(d), x ? pre(EST.dental, d) + fmt(x[1]) : '—', x && x[2] != null ? fmt(x[2]) : '—', pr[d] != null ? fmt(pr[d]) : '—']; }), [1, 2, 3]);
    }

    if (TAB === 'ipd') {
      trend($('occLine'), DATA.ipd, [{ i: 3, l: 'คงพยาบาลสิ้นวัน', c: 'var(--s1)', extra: (r) => [{ l: 'อัตราครองเตียง', v: pct(r[3] / IPD_BEDS * 100) }] }], s, e, 'กราฟเส้นผู้ป่วยคงพยาบาลรายวัน');
      $('occNote').textContent = 'อัตราครองเตียง = คงพยาบาล ÷ ' + IPD_BEDS + ' เตียง · ' + winNote;
      trend($('ipdLine'), DATA.ipd, [{ i: 1, l: 'รับใหม่', c: 'var(--s1)' }, { i: 2, l: 'จำหน่าย', c: 'var(--s2)' }], s, e, 'กราฟเส้นผู้ป่วยในรับใหม่และจำหน่าย');
      $('ipdNote').textContent = 'จำนวนผู้ป่วยที่รับไว้และจำหน่ายในแต่ละวัน · ข้อมูลล่าสุด ' + thDate(lastOf(DATA.ipd));
      const wd = {}; DATA.wards.forEach((r) => { if (!inR(r[0], s, e)) return; const w = wd[r[1]] || (wd[r[1]] = { adm: 0, dis: 0, rem: 0, n: 0 }); w.adm += r[2]; w.dis += r[3]; w.rem += r[4]; w.n++; });
      const wRows = Object.entries(wd);
      $('wardsBox').querySelectorAll('.empty').forEach((x) => x.remove());
      if (wRows.length) { $('wards').hidden = false; tableFill('wards', ['หอผู้ป่วย', 'รับ', 'จำหน่าย', 'คงเฉลี่ย'], wRows.map(([w, v]) => [w, fmt(v.adm), fmt(v.dis), fmt(v.rem / v.n, 1)]), [1, 2, 3]); }
      else { $('wards').hidden = true; const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'ไม่มีข้อมูลหอผู้ป่วยในช่วงนี้ · ข้อมูลล่าสุด ' + thDate(lastOf(DATA.wards)); $('wardsBox').appendChild(p); }
      const rz = {}; DATA.refer.forEach((r) => { if (inR(r[0], s, e)) { const k = r[1] + '|' + r[2]; rz[k] = (rz[k] || 0) + r[3]; } });
      hbar($('refer'), Object.entries(rz).sort((a, b) => b[1] - a[1]), { aria: 'แผนภูมิแท่งการส่งต่อ', label: (r) => (REF[r[0].split('|')[0]] || r[0].split('|')[0]) + ' · ' + r[0].split('|')[1], value: (r) => r[1], valueText: (r) => fmt(r[1]) + ' ราย', color: () => 'var(--s6)', tip: (r, c) => [{ c, l: 'ผู้ป่วย', v: fmt(r[1]) + ' ราย' }], empty: 'ไม่มีการส่งต่อในช่วงนี้' });
      const I = idx(DATA.ipd), roD = {}; DATA.refer.forEach((r) => { if (r[1] === 'out') roD[r[0]] = (roD[r[0]] || 0) + r[3]; });
      tableFill('ipdTable', ['วันที่', 'รับใหม่', 'จำหน่าย', 'คงพยาบาล', 'ครองเตียง', 'ส่งต่อออก'], days.map((d) => { const ip = I.get(d); return [thDay(d), ip ? fmt(ip[1]) : '—', ip ? fmt(ip[2]) : '—', ip ? fmt(ip[3]) : '—', ip ? pct(ip[3] / IPD_BEDS * 100) : '—', roD[d] != null ? fmt(roD[d]) : '—']; }), [1, 2, 3, 4, 5]);
    }
  }

  $('themeBtn').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark');
  });
  render();
  if (DATA.live && PAGE === 'ipd') {
    loadBeds().then(({ wards, at }) => {
      bedNow = currentBed(wards);
      bedAt = at;
      render();
    });
  }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
}

/* ---------- live data from the HosXP Statistics API ---------- */
const HCODE = '11068';
const API = 'https://app101.moph.go.th:3006/api/';
const EP = { opd: 'statistics/opd-daily', ipd: 'statistics/ipd-census', er: 'statistics/er', refer: 'statistics/refer', dental: 'statistics/dental',
  demo: 'statistics/opd-demographics', ins: 'statistics/opd-insurance', dept: 'statistics/opd-dept', hourly: 'statistics/hourly-load',
  erdx: 'statistics/er-diagnosis', revisit: 'statistics/er-revisit', wards: 'statistics/ipd-ward-census', dproc: 'statistics/dental-procedure' };
const G_UC = new Set(['89','90','71','73','74','76','81','82','87','88','75','80','V1','V5','35','TE','NN','X1','X2','Y1','Y2','PC','T1','14','FS','30']);
const G_CS = new Set(['O1','O2','O3','O4','O5','26','UO']), G_SS = new Set(['S1','S2','S3','S6','S8','S9','08','44','09']);
const G_LG = new Set(['L1','L2','L3','L5','L6','L9','34','B4']), G_SP = new Set(['10','11','12','13','23','MM','AS','E2']);
const grp = (c) => G_UC.has(c) ? 0 : G_CS.has(c) ? 1 : G_SS.has(c) ? 2 : G_LG.has(c) ? 3 : G_SP.has(c) ? 4 : 5;
const num = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
const optionalNum = (v) => v == null || v === '' ? null : num(v);
const d10 = (s) => String(s || '').slice(0, 10);

async function getJSON(path) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch(API + path, { credentials: 'omit', signal: ctl.signal });
    if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
    const j = await r.json();
    if (j && j.success === false) throw new Error(path + ' ' + (j.message || 'error'));
    return Array.isArray(j.data) ? j.data : [];
  } finally { clearTimeout(to); }
}

async function loadBeds() {
  const wards = await getJSON('analytics/bed-ward-summary?province_code=45&group_by=ward&hospital_code=' + HCODE).catch(() => []);
  return {
    wards: wards.map((w) => ({ ward: w.ward, name: w.ward_name, grp: w.ward_gr_name, beds: num(w.bed_raw_count), occ: num(w.bed_occupied) })),
    at: new Date(),
  };
}

async function loadLive() {
  const q = '?hcode=' + HCODE + '&days=90&limit=10000';
  const NEED = { opd: ['opd', 'ins', 'demo', 'dept', 'hourly', 'refer'], er: ['opd', 'er', 'erdx', 'revisit', 'hourly'], dn: ['opd', 'dental', 'dproc', 'hourly'],
    ipd: ['opd', 'ipd', 'wards', 'refer'], hd: ['opd', 'dept'], ttm: ['opd', 'dept'], pt: ['opd', 'dept'] };
  const keys = Object.keys(EP).filter((k) => (NEED[PAGE_ID] || Object.keys(EP)).includes(k));
  const got = await Promise.all(keys.map((k) => getJSON(EP[k] + q)));
  const R = {}; Object.keys(EP).forEach((k) => (R[k] = [])); keys.forEach((k, i) => (R[k] = got[i]));
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19) + '+07:00';
  const D = { fetched: now, hcode: HCODE, live: true };
  D.opd = R.opd.map((x) => [d10(x.visit_date), num(x.total_vn), num(x.appointment_vn), num(x.walk_in_vn), optionalNum(x.total_income)]);
  D.ipd = R.ipd.map((x) => [d10(x.census_date), num(x.admission_count), num(x.discharge_count), num(x.remaining_eod)]);
  D.triage = {}; D.er = R.er.map((x) => { const lv = x.er_emergency_level_id || '0'; D.triage[lv] = x.triage_name; return [d10(x.visit_date), lv, num(x.er_visits)]; });
  D.refer = R.refer.map((x) => [d10(x.refer_date), x.refer_type, x.refer_zone, num(x.person_count)]);
  D.dental = R.dental.map((x) => [d10(x.visit_date), num(x.total_vn), optionalNum(x.new_patients)]);
  D.demo = R.demo.filter((x) => x.sex === 'M' || x.sex === 'F').map((x) => [d10(x.visit_date), x.sex, x.age_group, num(x.total_vn)]);
  D.pttype = {}; D.ins = R.ins.map((x) => { D.pttype[x.pttype] = [x.pttype_name, grp(x.pttype)]; return [d10(x.visit_date), x.pttype, num(x.total_vn)]; });
  D.dept = R.dept.map((x) => [d10(x.visit_date), x.dept_name || 'ไม่ระบุ', num(x.total_vn), num(x.total_hn), num(x.walk_in_vn), num(x.total_income), num(x.admit_count)]);
  D.hourly = R.hourly.map((x) => [d10(x.visit_date), x.series, parseInt(x.hour_of_day, 10), num(x.total_vn)]);
  D.chapters = {}; D.erdx = R.erdx.map((x) => { D.chapters[x.icd10_chapter] = x.chapter_name; return [d10(x.visit_date), x.icd10_chapter, num(x.visit_count)]; });
  D.revisit = R.revisit.map((x) => [d10(x.visit_date), num(x.total_er_visits), num(x.revisit_er_count)]);
  D.wards = R.wards.map((x) => [d10(x.census_date), x.ward_name, num(x.admission_count), num(x.discharge_count), num(x.remaining_count)]);
  D.dproc = R.dproc.map((x) => [d10(x.visit_date), x.dtm_group_name, num(x.procedure_count)]);
  const maxU = (rows) => rows.reduce((m, x) => (x.updated_at && x.updated_at > m ? x.updated_at : m), '') || null;
  D.updated = { 'opd-dept': maxU(R.dept), er: maxU(R.er), dental: maxU(R.dental), refer: maxU(R.refer), 'ipd-census': maxU(R.ipd), 'hourly-load': maxU(R.hourly) };
  if (!D.opd.length) throw new Error('API returned no OPD rows');
  return D;
}

document.getElementById('reloadBtn').addEventListener('click', () => location.reload());
const badge = document.getElementById('srcBadge');
loadLive().then((D) => {
  badge.textContent = 'ข้อมูลสดจาก API';
  start(D);
}).catch((err) => {
  badge.className = 'badge off';
  badge.textContent = 'เชื่อมต่อ API ไม่ได้ · แสดงข้อมูลสำรองที่บันทึกไว้';
  badge.title = String(err && err.message || err);
  fetch('data/snapshot.json').then((r) => r.json()).then(start).catch(() => { document.getElementById('lede').textContent = 'โหลดข้อมูลไม่สำเร็จ'; });
});
}
