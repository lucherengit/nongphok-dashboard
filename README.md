# แดชบอร์ดบริการผู้ป่วย โรงพยาบาลหนองพอก

เว็บสรุปการให้บริการผู้ป่วยรายวันของโรงพยาบาลหนองพอก (รหัส 11068) จ.ร้อยเอ็ด
ดึงข้อมูลสดจาก HosXP Statistics API ของระบบ ERP Agent กระทรวงสาธารณสุขทุกครั้งที่เปิดหน้า

| หน้า | ไฟล์ |
|---|---|
| หน้าแรก: สรุปทุกแผนก | `index.html` |
| แดชบอร์ดเต็ม 7 แท็บ (ผู้ป่วยนอก ห้องฉุกเฉิน ทันตกรรม ผู้ป่วยใน ไตเทียม แพทย์แผนไทย กายภาพบำบัด) | `dashboard.html` |

เปิดแท็บของแผนกได้ตรงจากลิงก์: `dashboard.html#opd` `#er` `#dn` `#ipd` `#hd` `#ttm` `#pt`

## โครงสร้าง

```
index.html, dashboard.html   โครงหน้าเว็บ
assets/css/base.css          ธีม สี ฟอนต์ ที่ใช้ร่วมกัน
assets/css/landing.css       สไตล์หน้าแรก
assets/css/dashboard.css     สไตล์แดชบอร์ด
assets/js/landing.js         โหลดข้อมูลและวาดหน้าแรก
assets/js/dashboard.js       โหลดข้อมูล คำนวณ และวาดกราฟทุกแท็บ
data/snapshot.json           ข้อมูลสำรอง 90 วัน ใช้เมื่อเชื่อมต่อ API ไม่ได้
data/history/YYYY-MM.json    ข้อมูลรายวันสะสม (เก็บเกิน 90 วันที่ API ให้)
tools/update_snapshot.py     สคริปต์ดึงข้อมูลมาเขียน data/
.github/workflows/           งานดึงข้อมูลบน GitHub (ปิดอัตโนมัติไว้ เพราะเซิร์ฟเวอร์ GitHub เชื่อมต่อ API ไม่ได้)
```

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

เมื่อแก้ CSS/JS ให้เพิ่มเลข `?v=` ในไฟล์ HTML (เช่น `?v=1` → `?v=2`) เพื่อให้เบราว์เซอร์โหลดไฟล์ใหม่
