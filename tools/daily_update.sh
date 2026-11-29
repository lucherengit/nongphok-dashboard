#!/usr/bin/env bash
# งานรายวันบน VPS: ดึงโค้ดล่าสุดจาก GitHub แล้วดึงข้อมูลจาก API มาเขียน data/
# ใช้ใน Cron Job ของ CloudPanel:  bash ~/htdocs/<โดเมน>/tools/daily_update.sh
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOG="${HOME}/logs/nongphok-update.log"           # เก็บ log นอกโฟลเดอร์เว็บ
mkdir -p "$(dirname "$LOG")"
exec >>"$LOG" 2>&1
echo "=== $(TZ=Asia/Bangkok date '+%Y-%m-%d %H:%M:%S') ==="
if command -v flock >/dev/null; then
  exec 9>"${HOME}/.nongphok-update.lock"
  flock -n 9 || { echo "งานก่อนหน้ายังไม่จบ ข้ามรอบนี้"; exit 0; }
fi
cd "$DIR"
git pull -q --rebase --autostash || echo "git pull ไม่สำเร็จ ใช้โค้ดเดิมต่อ"
result=0
for i in 1 2 3; do
  if python3 tools/update_snapshot.py --archive; then
    result=0
    break
  else
    result=$?
  fi
  echo "ดึงข้อมูลไม่สำเร็จ (ครั้งที่ $i)"
  if [ "$i" -lt 3 ]; then
    echo "รอ 5 นาทีแล้วลองใหม่"
    sleep 300
  fi
done
tail -n 2000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"   # ไม่ให้ log โตเกินไป
exit "$result"
