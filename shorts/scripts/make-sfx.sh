#!/usr/bin/env bash
# 仮の効果音を ffmpeg で合成して public/sfx/ に作る（本番は好きな素材に差し替えてOK）
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/sfx
# pop：短い下降サイン波
ffmpeg -y -loglevel error -f lavfi \
  -i "aevalsrc='0.9*sin(2*PI*(900-5200*t)*t)*exp(-28*t)':s=48000:d=0.18" \
  -ac 2 public/sfx/pop.wav
# whoosh：帯域を動かしたノイズ
ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=d=0.6:c=pink:a=0.8:r=48000" \
  -af "highpass=f=300,lowpass=f=4000,afade=t=in:d=0.25,afade=t=out:st=0.3:d=0.3" \
  -ac 2 public/sfx/whoosh.wav
echo "public/sfx/pop.wav, public/sfx/whoosh.wav を作成しました"
