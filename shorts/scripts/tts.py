"""Open JTalk（pyopenjtalk）で1行ぶんのナレーションを合成する。

使い方: python tts.py <出力wav> <速度> <テキスト>
標準出力に秒数を1行で返す。
準備: pip install pyopenjtalk numpy scipy
"""
import sys

import numpy as np
import pyopenjtalk
from scipy.io import wavfile


def main() -> None:
    out, speed, text = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    x, sr = pyopenjtalk.tts(text, speed=speed)
    # 前後の無音を詰めて、出だしを文字の出現にぴったり合わせる
    thr = np.max(np.abs(x)) * 0.02
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx):
        x = x[max(idx[0] - int(sr * 0.01), 0) : idx[-1] + int(sr * 0.08)]
    peak = np.max(np.abs(x)) or 1.0
    x = x / peak * 32767 * 0.89  # 約 -1 dBFS に正規化
    wavfile.write(out, sr, x.astype(np.int16))
    print(f"{len(x) / sr:.3f}")


if __name__ == "__main__":
    main()
