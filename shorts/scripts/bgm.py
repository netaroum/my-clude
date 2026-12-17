"""オリジナルBGMをコードで合成する（外部素材なし・著作権の心配なし）。

使い方: python bgm.py <出力wav> '<区間JSON>'
区間JSON: {"end": 秒, "crisis": 秒, "badges": 秒, "hero": 秒, "body": 秒, "cta": 秒}
映像のビートに合わせて曲の展開を切り替える:
  フック   : キック＋ハイハット＋ベース＋プラック（明るく）
  危機感   : ドラムを抜いてマイナーのパッドだけ（緊張）
  解決     : 4つ打ちとライザーで盛り上げる
  決め     : クラッシュ＋全パート（サビ）
  本編     : ナレーションの邪魔をしない軽めのグルーヴ
  誘導     : 再び全パート → 最後0.4秒でフェードアウト
準備: pip install numpy scipy
"""
import json
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter

SR = 48000
BPM = 125.0
BEAT = 60.0 / BPM
rng = np.random.default_rng(7)  # 固定シード：毎回同じ音になる


def env_exp(n, decay):
    return np.exp(-np.arange(n) / SR / decay)


def note_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def lowpass(x, cutoff):
    """1次のローパス（軽量）"""
    a = np.exp(-2 * np.pi * cutoff / SR)
    return lfilter([1 - a], [1, -a], x)


def saw(freq, n, detune=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in (-detune, 0.0, detune) if detune else (0.0,):
        f = freq * (1 + d)
        out += 2 * ((t * f) % 1.0) - 1
    return out / (3 if detune else 1)


def kick(n=int(0.35 * SR)):
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.12)


def clap(n=int(0.2 * SR)):
    x = rng.standard_normal(n)
    x = x - lowpass(x, 900)  # ハイパス的に
    return x * env_exp(n, 0.05) * 0.6


def hat(n=int(0.06 * SR), open_=False):
    if open_:
        n = int(0.22 * SR)
    x = rng.standard_normal(n)
    x = x - lowpass(x, 6000)
    return x * env_exp(n, 0.08 if open_ else 0.018) * 0.35


def crash(n=int(1.8 * SR)):
    x = rng.standard_normal(n)
    x = x - lowpass(x, 3500)
    return x * env_exp(n, 0.6) * 0.45


def riser(n):
    x = rng.standard_normal(n)
    ramp = np.linspace(0, 1, n) ** 2
    out = np.zeros(n)
    # 時間とともにカットオフを上げる（区切って近似）
    seg = n // 16
    for k in range(16):
        s = slice(k * seg, (k + 1) * seg if k < 15 else n)
        out[s] = x[s] - lowpass(x[s], 300 + 600 * k)
    return out * ramp * 0.5


# コード進行（C - G - Am - F をベースにした明るい進行）とマイナーのパッド
PROGRESSION = [(48, [60, 64, 67, 72]), (43, [59, 62, 67, 71]), (45, [57, 60, 64, 69]), (41, [57, 60, 65, 69])]
CRISIS_CHORD = (45, [57, 60, 64])  # Am


def place(buf, sig, at_sec, gain=1.0):
    i = int(at_sec * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def main():
    out_path, sec = sys.argv[1], json.loads(sys.argv[2])
    end = sec["end"]
    total = int((end + 0.05) * SR)
    drums = np.zeros(total)
    bass = np.zeros(total)
    keys = np.zeros(total)
    fx = np.zeros(total)

    def section(t):
        if t < sec["crisis"]:
            return "hook"
        if t < sec["badges"]:
            return "crisis"
        if t < sec["hero"]:
            return "build"
        if t < sec["body"]:
            return "hero"
        if t < sec["cta"]:
            return "body"
        return "cta"

    n_beats = int(end / BEAT) + 1
    for b in range(n_beats):
        t = b * BEAT
        s = section(t)
        bar = b // 4
        root, chord = PROGRESSION[bar % 4]
        if s == "crisis":
            continue
        # ドラム
        place(drums, kick(), t, 1.0 if s != "body" else 0.85)
        if s in ("hero", "body", "cta", "hook") and b % 2 == 1:
            place(drums, clap(), t, 0.8)
        place(drums, hat(), t + BEAT / 2, 0.9)
        if s in ("hero", "cta"):
            place(drums, hat(open_=True), t + BEAT / 2, 0.5)
        if s == "build" and b % 1 == 0:
            place(drums, hat(), t + BEAT / 4, 0.6)
            place(drums, hat(), t + 3 * BEAT / 4, 0.6)
        # ベース（8分音符・オクターブ跳ね）
        for k in range(2):
            n = int(BEAT / 2 * SR * 0.9)
            m = root + (12 if k == 1 else 0)
            sig = lowpass(saw(note_hz(m - 12), n), 500) * env_exp(n, 0.12)
            place(bass, sig, t + k * BEAT / 2, 0.9 if s != "body" else 0.7)
        # プラック（裏拍のコード刻み）
        if s in ("hook", "hero", "cta", "build") or (s == "body" and b % 2 == 1):
            n = int(0.22 * SR)
            sig = sum(saw(note_hz(m), n, detune=0.004) for m in chord) / len(chord)
            sig = lowpass(sig, 2600 if s != "body" else 1600) * env_exp(n, 0.07)
            place(keys, sig, t + BEAT / 2, 0.8 if s != "body" else 0.5)

    # 危機感パート：マイナーのパッド＋低いうなり
    c0, c1 = sec["crisis"], sec["badges"]
    n = int((c1 - c0) * SR)
    pad = sum(saw(note_hz(m), n, detune=0.006) for m in CRISIS_CHORD[1]) / 3
    pad = lowpass(pad, 900) * np.minimum(1, np.linspace(0, 6, n)) * np.minimum(1, np.linspace(5, 0, n))
    place(keys, pad, c0, 0.9)
    sub = np.sin(2 * np.pi * note_hz(CRISIS_CHORD[0] - 12) * np.arange(n) / SR) * 0.6
    place(bass, sub * np.minimum(1, np.linspace(0, 4, n)) * np.minimum(1, np.linspace(4, 0, n)), c0)

    # ライザーとクラッシュ（決めタイトルと誘導の頭）
    r = int((sec["hero"] - sec["badges"]) * SR)
    place(fx, riser(r), sec["badges"], 0.9)
    place(fx, crash(), sec["hero"])
    place(fx, crash(), sec["cta"], 0.7)

    mix = drums * 0.9 + bass * 0.8 + keys * 0.55 + fx * 0.7
    # 最後0.4秒でフェードアウト
    f = int(0.4 * SR)
    mix[-f:] *= np.linspace(1, 0, f)
    mix = np.tanh(mix * 1.2) / np.tanh(1.2)  # ソフトクリップ
    mix /= np.max(np.abs(mix)) or 1
    # ほんの少しのステレオ感（右chを数ms遅らせる）
    d = int(0.006 * SR)
    right = np.concatenate([np.zeros(d), mix[:-d]])
    stereo = np.stack([mix, 0.85 * right + 0.15 * mix], axis=1) * 0.89
    wavfile.write(out_path, SR, (stereo * 32767).astype(np.int16))


if __name__ == "__main__":
    main()
