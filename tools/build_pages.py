#!/usr/bin/env python3
"""สร้างหน้าแผนกทั้ง 7 หน้าจาก templates/ และใส่เมนูด้านบนให้ทุกหน้า (รวม index.html)

แก้โครงหน้าที่ templates/department.html, เนื้อหาแต่ละแผนกที่ templates/panels/*.html
แล้วรัน:  python3 tools/build_pages.py
เมื่อแก้ CSS/JS ให้เพิ่มค่า VERSION ด้านล่าง เพื่อให้เบราว์เซอร์โหลดไฟล์ใหม่
"""
import os, re

VERSION = "11"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = lambda p: open(os.path.join(ROOT, "templates", p), encoding="utf-8").read()

# key, ไฟล์, ชื่อ, สีประจำแผนก, คำอธิบาย, ไฟล์เนื้อหา
PAGES = [
    ("opd", "opd.html", "ผู้ป่วยนอก", "var(--s1)", "ครั้งบริการผู้ป่วยนอกรายวัน สิทธิการรักษา ช่วงเวลาหนาแน่น อายุและเพศ และจุดบริการ", "opd"),
    ("er", "er.html", "ห้องฉุกเฉิน", "var(--tri-1)", "ผู้มารับบริการห้องฉุกเฉิน ระดับความเร่งด่วน การมาซ้ำ ช่วงเวลาหนาแน่น และกลุ่มโรค", "er"),
    ("dn", "dental.html", "ทันตกรรม", "var(--s3)", "ครั้งบริการทันตกรรม ผู้ป่วยใหม่ หัตถการ และช่วงเวลาหนาแน่น", "dn"),
    ("ipd", "ipd.html", "ผู้ป่วยใน", "var(--s5)", "รับใหม่ จำหน่าย ผู้ป่วยคงพยาบาล อัตราครองเตียง (30 เตียง) หอผู้ป่วย และการส่งต่อ", "ipd"),
    ("hd", "dialysis.html", "ไตเทียม", "var(--s6)", "ครั้งบริการฟอกเลือดด้วยเครื่องไตเทียม ผู้รับบริการ และรายได้", "service"),
    ("ttm", "thai-medicine.html", "แพทย์แผนไทย", "var(--s4)", "ครั้งบริการแพทย์แผนไทย ผู้รับบริการ และรายได้", "service"),
    ("pt", "physio.html", "กายภาพบำบัด", "var(--s2)", "ครั้งบริการกายภาพบำบัด ผู้รับบริการ และรายได้", "service"),
]


def nav(current):
    # ลิงก์กลับหน้าแรกของเว็บโรงพยาบาล (โฟลเดอร์ชั้นบน): store.js ซ่อนให้เมื่อเปิดจากที่ที่ไม่มีหน้าแรก เช่น GitHub Pages
    a = ['  <a class="home" href="../" data-hospital-home>‹ หน้าแรกโรงพยาบาล</a>',
         '  <a href="index.html"%s style="--c: var(--text)">ภาพรวม</a>' % (' aria-current="page"' if current == "index" else "")]
    for key, f, name, color, *_ in PAGES:
        a.append('  <a href="%s"%s style="--c: %s"><i></i>%s</a>' % (f, ' aria-current="page"' if current == key else "", color, name))
    return '<nav class="sitenav" aria-label="เมนูหลัก"><div class="wrap">\n' + "\n".join(a) + "\n</div></nav>"


shell, cq, controls = T("department.html"), T("completeness.html"), T("controls.html")
for key, f, name, color, desc, panel in PAGES:
    html = shell
    for k, v in {"{{NAV}}": nav(key), "{{PANEL}}": T("panels/%s.html" % panel).rstrip("\n"), "{{COMPLETENESS}}": cq.rstrip("\n"), "{{CONTROLS}}": controls.rstrip("\n"),
                 "{{KEY}}": key, "{{NAME}}": name, "{{DESC}}": desc, "{{V}}": VERSION}.items():
        html = html.replace(k, v)
    assert "{{" not in html, f
    open(os.path.join(ROOT, f), "w", encoding="utf-8").write(html)

# หน้าภาพรวม: ใส่เมนูและเลขเวอร์ชันไฟล์
p = os.path.join(ROOT, "index.html")
s = open(p, encoding="utf-8").read()
s = re.sub(r"<!--CONTROLS-->.*?<!--/CONTROLS-->", lambda m: "<!--CONTROLS-->\n" + controls.rstrip("\n") + "\n<!--/CONTROLS-->", s, flags=re.S)
s = re.sub(r"<!--NAV-->.*?<!--/NAV-->", lambda m: "<!--NAV-->\n" + nav("index") + "\n<!--/NAV-->", s, flags=re.S)
s = re.sub(r'(assets/(?:css|js)/[\w-]+\.(?:css|js))\?v=\w+', r"\1?v=" + VERSION, s)
open(p, "w", encoding="utf-8").write(s)
print("built", [f for _, f, *_ in PAGES] + ["index.html"])
