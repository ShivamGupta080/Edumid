#!/usr/bin/env bash
# run74: fresh MOBILE verification covering newly-committed d240f21 (ODR-3 Owner+SP Projects wiring).
# Read-only: analyze + test only, never modifies source. Captures exit codes for evidence.
cd /d/EDUMID/03_SOURCE_CODE/mobile || exit 99
OUT=/d/EDUMID/03_SOURCE_CODE/mobile/run74_mobile.txt
: > "$OUT"
echo "RUN74 MOBILE VERIFY START $(date '+%Y-%m-%d %H:%M:%S %z')" >> "$OUT"
echo "HEAD: $(git -C /d/EDUMID rev-parse --short HEAD)" >> "$OUT"

echo "=== flutter analyze (whole lib+test) ===" >> "$OUT"
/c/flutter/bin/flutter analyze --no-pub > run74_analyze.txt 2>&1
ANA_RC=$?
tail -5 run74_analyze.txt >> "$OUT"
echo "ANALYZE_RC=$ANA_RC" >> "$OUT"

echo "=== flutter test (full suite) ===" >> "$OUT"
/c/flutter/bin/flutter test --no-pub --reporter compact > run74_test.txt 2>&1
TEST_RC=$?
tail -15 run74_test.txt >> "$OUT"
echo "TEST_RC=$TEST_RC" >> "$OUT"
echo "RUN74 MOBILE VERIFY END $(date '+%Y-%m-%d %H:%M:%S %z')" >> "$OUT"
rm -f run74_analyze.txt run74_test.txt
