#!/usr/bin/env bash
# 12375 证据采集：7 个目标逐个跑 check_reference.py，逐个落 evidence/verify_<name>.txt
# 每份 .txt 头部带 date -Is，尾部带 exit=<rc>，内容为该目标的逐条断言原文。
set -u
PKG="$(cd "$(dirname "$0")/.." && pwd)"
EV="$PKG/evidence"
cd "$PKG" || exit 1

echo "== 12375 证据采集 =="
echo "host: $(uname -sr)"
echo "python: $(python3 -V 2>&1)"
echo "start: $(date -Is)"

run() {
  NAME="$1"; TARGET="$2"; SHOTS="$3"
  {
    echo "### target=$TARGET"
    echo "### date=$(date -Is)"
    python3 04_rubric/check_reference.py --target "$TARGET" \
      --out "$EV/verify_$NAME.json" --shots "$SHOTS" > "/tmp/chk_12375_$NAME.txt" 2>&1
    RC=$?
    echo "### exit=$RC"
    echo "### date_end=$(date -Is)"
    echo "----- output -----"
    cat "/tmp/chk_12375_$NAME.txt"
  } > "$EV/verify_$NAME.txt"
  echo "-- $NAME  exit=$RC  $(grep '^summary' "/tmp/chk_12375_$NAME.txt")"
}

run reference 03_reference "$EV/shots"
run alt_1 06_variants/alt_1 /tmp/shots_12375_alt_1
run starter 06_variants/starter /tmp/shots_12375_starter
run m1_boundary 06_variants/m1_boundary /tmp/shots_12375_m1
run m2_linear_count 06_variants/m2_linear_count /tmp/shots_12375_m2
run m3_export_offbyone 06_variants/m3_export_offbyone /tmp/shots_12375_m3
run m4_qr_fixed 06_variants/m4_qr_fixed /tmp/shots_12375_m4

echo "-- shots: $(ls "$EV/shots" | wc -l) png in evidence/shots"
echo "end: $(date -Is)"
