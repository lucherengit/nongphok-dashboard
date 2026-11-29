#!/usr/bin/env bash
# ติดตั้งแดชบอร์ดบน VPS ที่ใช้ CloudPanel (Static HTML Site)
# รันด้วย Site User ของ site นั้น:
#   curl -fsSL https://raw.githubusercontent.com/lucherengit/nongphok-dashboard/main/tools/setup_vps.sh | bash -s -- dashboard.example.go.th
# ติดตั้งเป็นโฟลเดอร์ย่อยของเว็บที่มีอยู่ (ไม่แตะไฟล์อื่นของเว็บนั้น) ให้ใส่ชื่อโฟลเดอร์เป็นค่าที่สอง:
#   ... | bash -s -- www.nphosp.org dashboard        → https://www.nphosp.org/dashboard/
set -euo pipefail
DOMAIN="${1:?ใส่โดเมนของ site เช่น: bash setup_vps.sh dashboard.example.go.th}"
REPO="https://github.com/lucherengit/nongphok-dashboard.git"
SUB="${2:-}"
SITE="${HOME}/htdocs/${DOMAIN}"
ROOT="${SITE}${SUB:+/$SUB}"
URL="https://${DOMAIN}${SUB:+/$SUB}"
API="https://app101.moph.go.th:3006/api/statistics/opd-daily?hcode=11068&days=1"
ok() { printf '\033[32m✓\033[0m %s\n' "$*"; }
bad() { printf '\033[31m✗\033[0m %s\n' "$*"; }

[ -d "$SITE" ] || { bad "ไม่พบ $SITE — สร้าง Static HTML Site ใน CloudPanel และรันสคริปต์นี้ด้วย Site User ของ site นั้น"; exit 1; }
for c in git python3 curl flock; do command -v "$c" >/dev/null || { bad "ไม่มีคำสั่ง $c (ให้ผู้ดูแลติดตั้ง: apt install $c)"; exit 1; }; done
ok "พบโฟลเดอร์ $SITE และมี git python3 curl"
mkdir -p "$ROOT"

cd "$ROOT"
if [ -d .git ]; then
  git pull -q --rebase --autostash && ok "อัปเดตโค้ดจาก GitHub แล้ว"
else
  # ย้ายไฟล์ตัวอย่างที่ CloudPanel สร้างไว้ออกก่อน clone
  if [ -n "$(ls -A)" ]; then
    [ -z "$SUB" ] || { bad "โฟลเดอร์ $ROOT มีไฟล์อยู่แล้วและไม่ใช่โค้ดจาก GitHub — ย้ายหรือเปลี่ยนชื่อโฟลเดอร์ก่อน"; exit 1; }
    BK="${HOME}/backup-htdocs-$(date +%Y%m%d%H%M%S)"; mkdir -p "$BK"
    shopt -s dotglob; mv ./* "$BK"/; shopt -u dotglob
    ok "ย้ายไฟล์เดิมใน htdocs ไปไว้ที่ $BK"
  fi
  git clone -q "$REPO" . && ok "clone โค้ดจาก GitHub แล้ว"
fi

echo "ทดสอบเชื่อมต่อ API ของกระทรวง…"
# ใช้สคริปต์ Python ทดสอบ เพราะแนบใบรับรองตัวกลางที่เซิร์ฟเวอร์กระทรวงไม่ได้ส่งมา (curl บน Linux จะตรวจใบรับรองไม่ผ่าน)
if python3 tools/update_snapshot.py --archive; then
  ok "เชื่อมต่อ API ได้ และดึงข้อมูลครั้งแรกสำเร็จ"
  CAN_UPDATE=1
else
  bad "เชื่อมต่อ API ไม่ได้ — หน้าเว็บยังใช้งานได้ (เบราว์เซอร์ดึงข้อมูลเอง) แต่ตั้งงานดึงข้อมูลรายวันไม่ได้"
  CAN_UPDATE=0
fi

if [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "${URL}/.git/config")" = "200" ]; then
  bad "โฟลเดอร์ .git เปิดให้ดาวน์โหลดได้ — เพิ่มใน Vhost (ดูขั้นถัดไป)"
fi

TZNOW="$(date +%Z)"
if [ "$TZNOW" = "+07" ] || [ "$TZNOW" = "ICT" ]; then CRON="45 8 * * *"; else CRON="45 1 * * *"; fi
echo
echo "──────── ขั้นถัดไปใน CloudPanel ────────"
if [ "$CAN_UPDATE" = 1 ]; then
  echo "1) Sites → ${DOMAIN} → Cron Jobs → Add Cron Job (08:45 น. เวลาไทย, เวลาเครื่อง ${TZNOW}):"
  echo "     ${CRON}   bash ${ROOT}/tools/daily_update.sh"
fi
echo "2) Sites → ${DOMAIN} → Vhost → เพิ่มในบล็อก server { ... } แล้วกด Save:"
echo '     location ~ /\.(?!well-known) { deny all; }'
echo '     location ~* \.json$ { add_header Cache-Control "no-cache"; }'
echo "3) SSL/TLS → Actions → New Let's Encrypt Certificate (ถ้ายังไม่ได้ทำ)"
echo "เปิดเว็บ: ${URL}/"
