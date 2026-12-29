#!/bin/bash
# 모든 미술관의 조명을 최종 품질로 계산한다: bake-all.sh [라이트맵 표본수] [꼭짓점 표본수] [미술관...]
cd "$(dirname "$0")/.."; a=${1:-128}; b=${2:-176}; shift 2 2>/dev/null; for m in ${@:-moma orangerie guggenheim dia chichu kanazawa mmca tate louvre orsay}; do echo "== $m $(date +%H:%M:%S)"; nice -n 5 tools/bake.sh $m $a $b 2>&1; done; echo done
