#!/bin/bash
# bake.sh <미술관> [라이트맵 표본수] [꼭짓점 표본수]
set -e; cd "$(dirname "$0")/.."; [ -x tools/bake ] || gcc -O3 -march=native -ffast-math -fopenmp -o tools/bake tools/bake.c -lm; node tools/export.mjs $1 /tmp/$1; tools/bake /tmp/$1.scene /tmp/$1.f32 ${2:-96} ${3:-160}; python3 tools/post.py /tmp/$1 public/museums/$1
