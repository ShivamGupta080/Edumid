#!/usr/bin/env bash
# run74b: FULL mobile suite after repairing the stale sp_live_wiring Projects contract.
cd /d/EDUMID/03_SOURCE_CODE/mobile || exit 99
OUT=/d/EDUMID/03_SOURCE_CODE/mobile/run74b_mobile_full.txt
: > "$OUT"
echo "RUN74B FULL MOBILE START $(date '+%H:%M:%S')" >> "$OUT"
/c/flutter/bin/flutter test --no-pub --reporter compact > run74b_test.txt 2>&1
RC=$?
echo "=== tail ===" >> "$OUT"
tail -4 run74b_test.txt >> "$OUT"
echo "FULL_TEST_RC=$RC" >> "$OUT"
echo "RUN74B END $(date '+%H:%M:%S')" >> "$OUT"
rm -f run74b_test.txt
