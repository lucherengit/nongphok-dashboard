#!/usr/bin/env python3
"""ดึงข้อมูล 90 วันล่าสุดของโรงพยาบาลหนองพอกจาก HosXP Statistics API แล้วเขียนเป็น data/snapshot.json

หน้าเว็บดึงข้อมูลสดเองทุกครั้งที่เปิด ไฟล์นี้เป็นข้อมูลสำรองเมื่อเชื่อมต่อ API ไม่ได้
และ (ถ้าใส่ --archive) เก็บข้อมูลรายวันสะสมไว้ใน data/history/ เพื่อให้มีข้อมูลย้อนหลังเกิน 90 วัน

ใช้งาน:  python3 tools/update_snapshot.py [--archive]
ไม่ต้องติดตั้งไลบรารีเพิ่ม (ใช้แค่ไลบรารีมาตรฐานของ Python 3.8+)
"""
import json, os, ssl, stat, sys, tempfile, urllib.request, datetime as dt
from concurrent.futures import ThreadPoolExecutor

HCODE = "11068"
HOSPITAL = "โรงพยาบาลหนองพอก"
API = "https://app101.moph.go.th:3006/api/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAT = ["opd-daily", "ipd-census", "er", "refer", "dental", "opd-demographics", "opd-insurance", "opd-dept",
        "hourly-load", "er-diagnosis", "er-revisit", "ipd-ward-census", "dental-procedure"]

UC = {"89","90","71","73","74","76","81","82","87","88","75","80","V1","V5","35","TE","NN","X1","X2","Y1","Y2","PC","T1","14","FS","30"}
CS = {"O1","O2","O3","O4","O5","26","UO"}; SS = {"S1","S2","S3","S6","S8","S9","08","44","09"}
LG = {"L1","L2","L3","L5","L6","L9","34","B4"}; SP = {"10","11","12","13","23","MM","AS","E2"}
grp = lambda c: 0 if c in UC else 1 if c in CS else 2 if c in SS else 3 if c in LG else 4 if c in SP else 5


def tls_context():
    """ตรวจใบรับรองตามปกติ แต่เพิ่มใบรับรองตัวกลางของ Sectigo ที่เซิร์ฟเวอร์กระทรวงไม่ได้ส่งมา (Linux จึงตรวจไม่ผ่านถ้าไม่มี)"""
    ctx = ssl.create_default_context()
    extra = os.path.join(ROOT, "tools", "certs", "sectigo-dv-r36.pem")
    if os.path.exists(extra):
        ctx.load_verify_locations(cafile=extra)
    return ctx


TLS = None


def get(path):
    global TLS
    if TLS is None:
        TLS = tls_context()
    req = urllib.request.Request(API + path, headers={"User-Agent": "nongphok-dashboard"})
    with urllib.request.urlopen(req, timeout=90, context=TLS) as r:
        j = json.load(r)
    if j.get("success") is False:
        raise RuntimeError(path + ": " + str(j.get("message")))
    return j.get("data") or []


def n(v):
    if v in (None, ""):
        return 0
    f = float(v)
    return int(f) if f.is_integer() else round(f, 2)


def optional_number(value):
    return None if value in (None, "") else n(value)


def build():
    q = "?hcode=%s&days=90&limit=10000" % HCODE
    with ThreadPoolExecutor(6) as ex:
        res = dict(zip(STAT, ex.map(lambda e: get("statistics/" + e + q), STAT)))
    beds = get("analytics/bed-ward-summary?province_code=45&group_by=hospital&hospital_code=" + HCODE)
    wards = get("analytics/bed-ward-summary?province_code=45&group_by=ward&hospital_code=" + HCODE)
    J = res.get
    d10 = lambda s: str(s)[:10]
    now = dt.datetime.now(dt.timezone(dt.timedelta(hours=7)))
    data = {"fetched": now.isoformat(timespec="seconds"), "hcode": HCODE, "hospital": HOSPITAL}
    data["opd"] = [[d10(x["visit_date"]), n(x["total_vn"]), n(x["appointment_vn"]), n(x["walk_in_vn"]), optional_number(x["total_income"])] for x in J("opd-daily")]
    data["ipd"] = [[d10(x["census_date"]), n(x["admission_count"]), n(x["discharge_count"]), n(x["remaining_eod"])] for x in J("ipd-census")]
    tri, data["er"] = {}, []
    for x in J("er"):
        lv = x["er_emergency_level_id"] or "0"; tri[lv] = x["triage_name"]
        data["er"].append([d10(x["visit_date"]), lv, n(x["er_visits"])])
    data["triage"] = tri
    data["refer"] = [[d10(x["refer_date"]), x["refer_type"], x["refer_zone"], n(x["person_count"])] for x in J("refer")]
    data["dental"] = [[d10(x["visit_date"]), n(x["total_vn"]), optional_number(x["new_patients"])] for x in J("dental")]
    data["demo"] = [[d10(x["visit_date"]), x["sex"], x["age_group"], n(x["total_vn"])] for x in J("opd-demographics") if x["sex"] in ("M", "F")]
    codes, data["ins"] = {}, []
    for x in J("opd-insurance"):
        codes[x["pttype"]] = [x["pttype_name"], grp(x["pttype"])]
        data["ins"].append([d10(x["visit_date"]), x["pttype"], n(x["total_vn"])])
    data["pttype"] = codes
    data["dept"] = [[d10(x["visit_date"]), x["dept_name"] or "ไม่ระบุ", n(x["total_vn"]), n(x.get("total_hn")), n(x.get("walk_in_vn")),
                     n(x.get("total_income")), n(x.get("admit_count"))] for x in J("opd-dept")]
    data["hourly"] = [[d10(x["visit_date"]), x["series"], int(x["hour_of_day"]), n(x["total_vn"])] for x in J("hourly-load")]
    chap, data["erdx"] = {}, []
    for x in J("er-diagnosis"):
        chap[x["icd10_chapter"]] = x["chapter_name"]
        data["erdx"].append([d10(x["visit_date"]), x["icd10_chapter"], n(x["visit_count"])])
    data["chapters"] = chap
    data["revisit"] = [[d10(x["visit_date"]), n(x["total_er_visits"]), n(x["revisit_er_count"])] for x in J("er-revisit")]
    data["wards"] = [[d10(x["census_date"]), x["ward_name"], n(x["admission_count"]), n(x["discharge_count"]), n(x["remaining_count"])] for x in J("ipd-ward-census")]
    data["dproc"] = [[d10(x["visit_date"]), x["dtm_group_name"], n(x["procedure_count"])] for x in J("dental-procedure")]
    b = beds[0] if beds else {}
    data["beds"] = {"beds": n(b.get("bed_raw_count")), "occupied": n(b.get("bed_occupied")), "wards": n(b.get("ward_count"))}
    data["bedsNow"] = [{"ward": w["ward"], "name": w["ward_name"], "grp": w["ward_gr_name"], "beds": n(w["bed_raw_count"]), "occ": n(w["bed_occupied"])} for w in wards]
    data["bedsAt"] = now.astimezone(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    upd = {}
    for name in ["opd-dept", "er", "dental", "refer", "ipd-census", "hourly-load"]:
        u = [x.get("updated_at") for x in J(name) if x.get("updated_at")]
        upd[name] = max(u) if u else None
    data["updated"] = upd
    if not data["opd"]:
        raise RuntimeError("API returned no OPD rows; keeping the old snapshot")
    return data


def write_json(path, data):
    mode = stat.S_IMODE(os.stat(path).st_mode) if os.path.exists(path) else 0o644
    tmp = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=os.path.dirname(path), delete=False)
    try:
        with tmp:
            json.dump(data, tmp, ensure_ascii=False, separators=(",", ":"))
            os.fchmod(tmp.fileno(), mode)
        os.replace(tmp.name, path)
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)


def archive(data):
    """รวมแถวรายวันลง data/history/YYYY-MM.json โดยแทนที่วันที่ซ้ำด้วยข้อมูลล่าสุด (ไม่เก็บวันนี้ที่ยังไม่ครบ)"""
    today = data["fetched"][:10]
    hist = os.path.join(ROOT, "data", "history"); os.makedirs(hist, exist_ok=True)
    keys = [k for k, v in data.items() if isinstance(v, list) and v and isinstance(v[0], list)]
    months = sorted({r[0][:7] for k in keys for r in data[k] if r[0] < today})
    for m in months:
        p = os.path.join(hist, m + ".json")
        old = {}
        if os.path.exists(p):
            with open(p, encoding="utf-8") as f:
                old = json.load(f)
        for k in keys:
            new = [r for r in data[k] if r[0][:7] == m and r[0] < today]
            dates = {r[0] for r in new}
            old[k] = sorted([r for r in old.get(k, []) if r[0] not in dates] + new, key=lambda r: r[0])
        for k in ("triage", "pttype", "chapters"):
            old[k] = {**old.get(k, {}), **data[k]}
        write_json(p, old)
    return months


if __name__ == "__main__":
    d = build()
    out = os.path.join(ROOT, "data", "snapshot.json")
    write_json(out, d)
    print("snapshot", d["fetched"], os.path.getsize(out), "bytes", {k: len(v) for k, v in d.items() if isinstance(v, list)})
    if "--archive" in sys.argv:
        print("history months", archive(d))
