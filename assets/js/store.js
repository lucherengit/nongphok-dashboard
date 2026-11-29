// ตัวโหลดข้อมูลกลาง ใช้ร่วมกันทุกหน้า: โหลดครั้งเดียว ใช้ได้ทั้งวัน
//
// ลำดับการหาข้อมูลเมื่อเปิดหน้า
//   1) ข้อมูลที่เก็บไว้ในเบราว์เซอร์ (localStorage) ถ้ายังไม่หมดอายุ → ใช้เลย ไม่โหลดอะไร
//   2) ไฟล์ data/snapshot.json บนเซิร์ฟเวอร์ของเรา (งานอัตโนมัติสร้างทุกเช้า) ถ้าเป็นข้อมูลล่าสุด → ใช้และเก็บไว้
//   3) ดึงสดจาก HosXP Statistics API → ใช้และเก็บไว้
//   4) ถ้าเชื่อมต่อ API ไม่ได้ → ใช้ไฟล์ในข้อ 2 แม้ไม่ใช่ข้อมูลล่าสุด
// ปุ่ม "โหลดข้อมูลใหม่" เรียก load({ force: true }) = ข้ามไปข้อ 3 เสมอ
//
// อายุของข้อมูลที่เก็บไว้: ถึงสิ้นวัน (เวลาไทย) เมื่อข้อมูลครบถึงเมื่อวานแล้ว
// แต่ถ้าโรงพยาบาลยังไม่ส่งข้อมูลของเมื่อวาน จะเก็บไว้แค่ 30 นาที แล้วลองใหม่
// จำนวนผู้ป่วยในขณะนี้ (สถานะเตียง) ไม่เก็บ: ดึงสดทุกครั้งด้วย DataStore.beds()
const DataStore = (() => {
  const HCODE = '11068';
  const API = 'https://app101.moph.go.th:3006/api/';
  const KEY = 'np-data-v1';
  const EP = { opd: 'statistics/opd-daily', ipd: 'statistics/ipd-census', er: 'statistics/er', refer: 'statistics/refer', dental: 'statistics/dental',
    demo: 'statistics/opd-demographics', ins: 'statistics/opd-insurance', dept: 'statistics/opd-dept', hourly: 'statistics/hourly-load',
    erdx: 'statistics/er-diagnosis', revisit: 'statistics/er-revisit', wards: 'statistics/ipd-ward-census', dproc: 'statistics/dental-procedure' };
  // กลุ่มสิทธิการรักษาตามรหัสสิทธิ (pttype) ของโรงพยาบาล
  const G_UC = new Set(['89','90','71','73','74','76','81','82','87','88','75','80','V1','V5','35','TE','NN','X1','X2','Y1','Y2','PC','T1','14','FS','30']);
  const G_CS = new Set(['O1','O2','O3','O4','O5','26','UO']), G_SS = new Set(['S1','S2','S3','S6','S8','S9','08','44','09']);
  const G_LG = new Set(['L1','L2','L3','L5','L6','L9','34','B4']), G_SP = new Set(['10','11','12','13','23','MM','AS','E2']);
  const grp = (c) => G_UC.has(c) ? 0 : G_CS.has(c) ? 1 : G_SS.has(c) ? 2 : G_LG.has(c) ? 3 : G_SP.has(c) ? 4 : 5;
  const num = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
  const optionalNum = (v) => v == null || v === '' ? null : num(v);
  const d10 = (s) => String(s || '').slice(0, 10);
  const thNow = () => new Date(Date.now() + 7 * 3600e3);                      // เวลาไทยในรูป UTC
  const today = () => thNow().toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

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

  const wardRows = (rows) => rows.map((w) => ({ ward: w.ward, name: w.ward_name, grp: w.ward_gr_name, beds: num(w.bed_raw_count), occ: num(w.bed_occupied) }));
  // สถานะเตียงขณะนี้ (ส่งเข้าระบบทุกประมาณ 30 นาที): ดึงสดทุกครั้ง ถ้าไม่สำเร็จคืนรายการว่าง
  async function beds() {
    const rows = await getJSON('analytics/bed-ward-summary?province_code=45&group_by=ward&hospital_code=' + HCODE).catch(() => []);
    return { wards: wardRows(rows), at: new Date() };
  }

  // ดึงสดจาก API: ได้ข้อมูลรูปแบบเดียวกับ data/snapshot.json (tools/update_snapshot.py)
  async function fetchLive() {
    const q = '?hcode=' + HCODE + '&days=90&limit=10000';
    const keys = Object.keys(EP);
    const [got, bed] = await Promise.all([Promise.all(keys.map((k) => getJSON(EP[k] + q))), beds()]);
    const R = {}; keys.forEach((k, i) => (R[k] = got[i]));
    const D = { fetched: thNow().toISOString().slice(0, 19) + '+07:00', hcode: HCODE };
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
    D.bedsNow = bed.wards; D.bedsAt = bed.at.toISOString();
    const maxU = (rows) => rows.reduce((m, x) => (x.updated_at && x.updated_at > m ? x.updated_at : m), '') || null;
    D.updated = { 'opd-dept': maxU(R.dept), er: maxU(R.er), dental: maxU(R.dental), refer: maxU(R.refer), 'ipd-census': maxU(R.ipd), 'hourly-load': maxU(R.hourly) };
    if (!D.opd.length) throw new Error('API returned no OPD rows');
    return D;
  }

  // ข้อมูล "ล่าสุด" = โหลดวันนี้ และมีข้อมูลผู้ป่วยนอกครบถึงเมื่อวาน
  const latestDay = (D) => D.opd.reduce((m, r) => (r[0] < today() && r[0] > m ? r[0] : m), '');
  const isCurrent = (D) => d10(D.fetched) === today() && latestDay(D) === addDays(today(), -1);

  function readCache() {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null');
      return c && c.day === today() && c.exp > Date.now() && c.data && c.data.opd ? c : null;
    } catch (e) { return null; }
  }
  function writeCache(data, source) {
    // ข้อมูลครบถึงเมื่อวานแล้ว: เก็บถึงเที่ยงคืนเวลาไทย / ยังไม่ครบ: เก็บ 30 นาทีแล้วลองใหม่
    const midnight = new Date(addDays(today(), 1) + 'T00:00:00+07:00').getTime();
    const exp = isCurrent(data) ? midnight : Math.min(midnight, Date.now() + 30 * 60e3);
    try { localStorage.setItem(KEY, JSON.stringify({ day: today(), exp, source, at: Date.now(), data })); } catch (e) { try { localStorage.removeItem(KEY); } catch (e2) {} }
  }

  // คืน { data, source, at } โดย source = 'cache' (เก็บไว้ในเบราว์เซอร์) | 'server' (ไฟล์วันนี้บนเซิร์ฟเวอร์) | 'live' (API) | 'backup' (ไฟล์สำรอง ไม่ใช่ข้อมูลล่าสุด)
  async function load({ force = false } = {}) {
    if (!force) {
      const c = readCache();
      if (c) return { data: c.data, source: 'cache', origin: c.source, at: new Date(c.at) };
    }
    let snap = null;
    if (!force) {
      try { const r = await fetch('data/snapshot.json', { cache: 'no-cache' }); if (r.ok) snap = await r.json(); } catch (e) {}
      if (snap && snap.opd && isCurrent(snap)) { writeCache(snap, 'server'); return { data: snap, source: 'server', at: new Date() }; }
    }
    try {
      const live = await fetchLive();
      writeCache(live, 'live');
      return { data: live, source: 'live', at: new Date() };
    } catch (err) {
      if (snap && snap.opd) return { data: snap, source: 'backup', at: new Date(), error: err };
      throw err;
    }
  }

  // เริ่มหน้า: โหลดข้อมูล แสดงป้ายที่มา และผูกปุ่ม "โหลดข้อมูลใหม่" (ต้องมี #srcBadge และ #reloadBtn ในหน้า)
  function boot({ onData, onFail }) {
    const badge = document.getElementById('srcBadge'), btn = document.getElementById('reloadBtn');
    const LABEL = { cache: 'ข้อมูลวันนี้ · เก็บไว้ในเครื่อง', server: 'ข้อมูลวันนี้', live: 'ข้อมูลสดจาก API', backup: 'เชื่อมต่อ API ไม่ได้ · แสดงข้อมูลสำรอง' };
    const hhmm = (d) => d.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.';
    load().then((r) => {
      badge.className = 'badge' + (r.source === 'backup' ? ' off' : '');
      badge.textContent = LABEL[r.source];
      badge.title = r.source === 'cache' ? 'เก็บไว้ในเบราว์เซอร์เมื่อ ' + hhmm(r.at) + ' · กด “โหลดข้อมูลใหม่” เพื่อดึงสดจาก API' : r.error ? String(r.error.message || r.error) : '';
      onData(r.data, r);
    }).catch((err) => {
      badge.className = 'badge off'; badge.textContent = 'โหลดข้อมูลไม่สำเร็จ'; badge.title = String(err && err.message || err);
      if (onFail) onFail(err);
    });
    if (btn) btn.addEventListener('click', async () => {
      const label = btn.textContent; btn.disabled = true; btn.textContent = 'กำลังโหลด…';
      try { await load({ force: true }); location.reload(); }
      catch (err) { btn.disabled = false; btn.textContent = label; badge.className = 'badge off'; badge.textContent = 'โหลดใหม่ไม่สำเร็จ · ยังแสดงข้อมูลเดิม'; badge.title = String(err && err.message || err); }
    });
  }

  return { load, beds, boot, today };
})();

// ปุ่ม "หน้าแรกโรงพยาบาล" ในเมนู: มีหน้าแรกเฉพาะเมื่อแดชบอร์ดอยู่ในโฟลเดอร์ย่อยของเว็บโรงพยาบาล (เช่น www.nphosp.org/dashboard/)
// ซ่อนเมื่อเปิดจาก GitHub Pages หรือทดสอบในเครื่อง ซึ่งโฟลเดอร์ชั้นบนไม่ใช่หน้าแรกของโรงพยาบาล
if (/github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || location.protocol === 'file:') {
  document.querySelectorAll('[data-hospital-home]').forEach((a) => (a.hidden = true));
}
