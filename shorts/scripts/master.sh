#!/usr/bin/env bash
# 最終ミックスを -14 LUFS / True Peak -1.5 dBTP 以下に整える（ギミック⑤）。
# loudnorm は目標を少し超えることがあるので TP は -2.0 で余裕を持たせる
# 使い方: bash scripts/master.sh out/opening.mp4 out/opening_master.mp4
set -euo pipefail
in="$1"; out="${2:-${1%.mp4}_master.mp4}"
ffmpeg -y -loglevel error -i "$in" -c:v copy \
  -af "loudnorm=I=-14:TP=-2.0:LRA=11" -ar 48000 -c:a aac -b:a 192k "$out"
echo "→ $out"
ffmpeg -hide_banner -nostats -i "$out" -af ebur128=peak=true -f null - 2>&1 | tail -12
