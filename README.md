# แดชบอร์ดบริการผู้ป่วย โรงพยาบาลหนองพอก

เว็บสรุปการให้บริการผู้ป่วยรายวันของโรงพยาบาลหนองพอก (รหัส 11068) จ.ร้อยเอ็ด
ข้อมูลจาก HosXP Statistics API ของระบบ ERP Agent กระทรวงสาธารณสุข โหลดวันละครั้งแล้วเก็บไว้ในเบราว์เซอร์ใช้ทั้งวัน
(กด “โหลดข้อมูลใหม่” เพื่อดึงสด) ส่วนจำนวนผู้ป่วยในขณะนี้ดึงสดทุกครั้ง

| หน้า | ไฟล์ |
|---|---|
| ภาพรวม: สรุปทุกแผนก | `index.html` |
| ผู้ป่วยนอก | `opd.html` |
| ห้องฉุกเฉิน | `er.html` |
| ทันตกรรม | `dental.html` |
| ผู้ป่วยใน | `ipd.html` |
| ไตเทียม | `dialysis.html` |
| แพทย์แผนไทย | `thai-medicine.html` |
| กายภาพบำบัด | `physio.html` |

`dashboard.html` เป็นหน้าส่งต่อสำหรับลิงก์เดิม (`dashboard.html#er` → `er.html`)
ช่วงวันที่ที่เลือกจะจำไว้และใช้ต่อทุกหน้าแผนก

## โครงสร้าง

```
index.html                   หน้าภาพรวม (แก้ได้โดยตรง เมนูด้านบนสร้างโดย build_pages.py)
opd.html, er.html, ...       หน้าแผนก: สร้างจาก templates/ ห้ามแก้ตรง ให้แก้ template แล้วรัน build
templates/department.html    โครงหน้าแผนก (หัวหน้า การ์ดตัวเลข ตัวเลือกช่วงวันที่)
templates/panels/*.html      เนื้อหาเฉพาะแผนก (service.html ใช้กับไตเทียม แผนไทย กายภาพ)
templates/completeness.html  ตารางความครบถ้วนของข้อมูล
assets/css/base.css          ธีม สี ฟอนต์ เมนูด้านบน ที่ใช้ร่วมกัน
assets/css/landing.css       สไตล์หน้าภาพรวม
assets/css/dashboard.css     สไตล์หน้าแผนก
assets/js/landing.js         โหลดข้อมูลและวาดหน้าภาพรวม
assets/js/store.js           ตัวโหลดข้อมูลกลาง: โหลดครั้งเดียวเก็บในเบราว์เซอร์ใช้ทั้งวัน (ไฟล์เซิร์ฟเวอร์ → API → ไฟล์สำรอง)
assets/js/datepicker.js      ตัวเลือกวันที่ (วันเดียว/ช่วงวันที่) ใช้ร่วมกันทุกหน้า
templates/controls.html      โครงตัวเลือกวันที่ ใส่ให้ทุกหน้าโดย build_pages.py
assets/js/dashboard.js       โหลดข้อมูล (เฉพาะที่แผนกนั้นใช้) คำนวณ และวาดกราฟ ตาม <body data-page="...">
data/snapshot.json           ข้อมูลสำรอง 90 วัน ใช้เมื่อเชื่อมต่อ API ไม่ได้
data/history/YYYY-MM.json    ข้อมูลรายวันสะสม (เก็บเกิน 90 วันที่ API ให้)
home/index.html              หน้าแรกของ www.nphosp.org (ไฟล์เดียวจบ วางที่โฟลเดอร์หลักของเว็บ ลิงก์ไป /dashboard/)
tools/build_pages.py         สร้างหน้าแผนกจาก templates/ และใส่เมนู + เลขเวอร์ชันไฟล์
tools/update_snapshot.py     ดึงข้อมูลมาเขียน data/
tools/setup_vps.sh, daily_update.sh   ติดตั้งและอัปเดตข้อมูลรายวันบน VPS
```

หลังแก้ template, CSS หรือ JS ให้เพิ่ม `VERSION` ใน `tools/build_pages.py` แล้วรัน `python3 tools/build_pages.py`

## แก้ไขและทดสอบในเครื่อง

```bash
python3 -m http.server 8000      # แล้วเปิด http://localhost:8000
python3 tools/update_snapshot.py --archive   # อัปเดตข้อมูลสำรองและข้อมูลสะสม แล้ว git commit + push
```

ต้องเปิดผ่าน http (ไม่ใช่ดับเบิลคลิกไฟล์) เพราะข้อมูลสำรองโหลดด้วย fetch

ค่าที่ปรับบ่อย อยู่ต้นไฟล์ `assets/js/dashboard.js` และ `assets/js/landing.js`:
`IPD_BEDS` (จำนวนเตียงผู้ป่วยใน = 30), `HCODE` (รหัสโรงพยาบาล), รายชื่อแผนกในแท็บไตเทียม/แผนไทย/กายภาพ (`SVC`, `DEPTS`)

## ข้อมูล

- โรงพยาบาลส่งสถิติของแต่ละวันในเช้าวันถัดไป (ราว 07:00–08:15 น.) หน้าเว็บจึงแสดงถึงวันล่าสุดที่ข้อมูลครบ
- วันที่ยอดรวมขาด เติมยอดผู้ป่วยนอก ห้องฉุกเฉิน ทันตกรรม จากสถิติรายชั่วโมง (hourly-load) และแสดงเครื่องหมาย ≈
- อัตราครองเตียง = ผู้ป่วยคงพยาบาลสิ้นวัน ÷ 30 เตียงผู้ป่วยใน
- ข้อมูลเป็นตัวเลขสรุปรายวัน ไม่มีข้อมูลระบุตัวผู้ป่วย

## ติดตั้งบน VPS (CloudPanel)

1. CloudPanel → Sites → Add Site → **Create a Static HTML Site** (เช่น `dashboard.example.go.th`) และชี้ DNS มาที่ VPS
2. SSH ด้วย Site User ของ site นั้น แล้วรัน
   ```bash
   curl -fsSL https://raw.githubusercontent.com/lucherengit/nongphok-dashboard/main/tools/setup_vps.sh | bash -s -- dashboard.example.go.th
   ```
   สคริปต์จะ clone โค้ด ทดสอบการเชื่อมต่อ API ดึงข้อมูลครั้งแรก และบอกค่าที่ต้องใส่ในขั้นถัดไป
3. ใส่ Cron Job (`tools/daily_update.sh` ทุกวัน 08:45 น.) และบรรทัด Vhost ตามที่สคริปต์แสดง แล้วออกใบรับรอง Let's Encrypt
4. log ของงานรายวันอยู่ที่ `~/logs/nongphok-update.log`

เมื่อแก้ CSS/JS ให้เพิ่ม `VERSION` ใน `tools/build_pages.py` แล้วรันใหม่ เพื่อให้เบราว์เซอร์โหลดไฟล์ใหม่
