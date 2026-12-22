"""Thu giọng kể tiếng Việt của «Chuyện trời Việt» bằng VieNeu-TTS (chạy trên máy, không cần mạng sau khi đã tải mô hình).

    python scripts/build-story-voice.py doc  <thư mục làm việc> [phần/tổng]   đọc từng đoạn, lưu bản thô (chạy lại thì chỉ đọc đoạn mới)
    python scripts/build-story-voice.py ghep <thư mục làm việc>               chỉnh nhịp, tìm mốc phụ đề, ghi tệp vào src/

Ghi: src/assets/story/voice/<chặng>-<nhịp>.mp3 và src/data/storyVoice.json. Đừng sửa tay hai thứ này: sửa lời trong
src/i18n/story.vi.json rồi chạy lại (src/story/voice.test.ts báo khi lời và giọng lệch nhau).
Cần: pip install vieneu soundfile, và mô hình VieNeu-TTS v3 Turbo (Apache 2.0).
"""
import glob
import hashlib
import json
import os
import re
import sys

import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, OUT_SR = 48000, 24000
VOICE, RATE, PAUSE = 'Đức Trí', 1.22, 1.1
# Cách đọc những chữ máy đọc sai.
SAY = [('bituk bingu rung', 'bi túc bi ngu rung'), ('bituk lingal', 'bi túc ling gan'), ('bituk caow', 'bi túc cao')]
STOPS = json.load(open(f'{ROOT}/src/i18n/story.vi.json', encoding='utf-8'))['stops']


def spoken(t):
    for a, b in SAY:
        t = t.replace(a, b)
    return re.sub(r'(\d+)°(\d+)′(?:(\d+)″)?', lambda m: f'{m[1]} độ {m[2]} phút' + (f' {m[3]} giây' if m[3] else ''), t)


def clauses(s, mx=118):  # như clauses() trong src/story/text.ts
    if len(s) <= mx:
        return [s]
    cut, best = 0, 1e9
    for m in re.finditer(r'[,;:]\s+', s):
        at = m.start() + 1
        off = abs(at - len(s) / 2) * (1 if m[0][0] == ',' else .5)
        if at >= 28 and len(s) - at >= 28 and off < best:
            cut, best = at, off
    return clauses(s[:cut], mx) + clauses(s[cut:].lstrip(), mx) if cut else [s]


def captions(para, mx=92):  # như captions(), cho một đoạn
    out, cur, i = [], '', 0
    cuts = [m.start() for m in re.finditer(r'(?<=[.?!…])\s+(?=[^\s])', para) if para[m.end()].isupper() or para[m.end()].isdigit() or para[m.end()] in '«“「']
    parts = []
    for c in cuts:
        parts.append(para[i:c].strip())
        i = c
    parts.append(para[i:].strip())
    for s in parts:
        p = clauses(s)
        if len(p) > 1:
            out += ([cur] if cur else []) + p
            cur = ''
        elif cur and len(cur) + len(s) + 1 > mx:
            out.append(cur)
            cur = s
        else:
            cur = f'{cur} {s}' if cur else s
    return out + ([cur] if cur else [])


def segments(b):
    """(tên, [đoạn văn]) theo thứ tự nằm trong tệp: lời kể, trích dẫn, câu hỏi, rồi các câu đáp."""
    a = b.get('act') or {}
    out = [('t', b['t'].split('\n'))]
    if b.get('quote'):
        out.append(('quote', [b['quote']['text']]))
    out += [(k, [a[k]]) for k in ('q', 'ok', 'far') if a.get(k)]
    return out + [(f'r{i}', [o['r']]) for i, o in enumerate(a.get('options') or []) if o.get('r')]


BEATS = [(f'{s}-{i}', segments(b)) for s, v in STOPS.items() for i, b in enumerate(v['beats'])]
name = lambda p, k: hashlib.sha1(f'{VOICE}|{spoken(p)}'.encode()).hexdigest()[:16] + f'-{k}.wav'


def trim(x, thr=.008):
    k = np.flatnonzero(abs(x) > thr)
    return x[max(0, k[0] - 1200):k[-1] + 4800] if len(k) else x


def read(work, part):
    from vieneu import Vieneu
    i, n = map(int, part.split('/'))
    paras = sorted({p for _, ss in BEATS for _, ps in ss for p in ps}, key=lambda p: (len(p), p))[i::n]
    tts = Vieneu(backend='onnx')
    def take(p, k):
        f = f'{work}/{name(p, k)}'
        if not os.path.exists(f):
            sf.write(f, trim(np.asarray(tts.infer(spoken(p), voice=VOICE), np.float32).ravel()), SR, subtype='FLOAT')
        return sf.info(f).duration
    for j, p in enumerate(paras):
        # Hai lần đọc phải dài gần bằng nhau; lệch nhiều là dấu hiệu nuốt chữ hoặc đọc thừa, khi đó đọc thêm.
        d = [take(p, 0), take(p, 1)]
        if max(d) / min(d) > 1.12:
            d += [take(p, 2), take(p, 3), take(p, 4)]
        if j % 10 == 0:
            print(part, j, '/', len(paras), flush=True)
    print(part, 'xong', len(paras), flush=True)


def wsola(x, rate, win=1920, tol=480):
    """Đổi nhịp mà giữ cao độ (rate > 1 là nhanh hơn)."""
    hs, w, n = win // 2, np.hanning(win + 1)[:win].astype(np.float32), int(len(x) / rate)
    y = np.zeros(n + 2 * win, np.float32)
    g = np.zeros_like(y)
    X = np.concatenate([np.zeros(tol, np.float32), x, np.zeros(win * 3 + tol, np.float32)])
    pos = k = 0
    while k * hs < n:
        a = int(k * hs * rate)
        if k:
            ref, seg = X[tol + pos + hs:tol + pos + hs + win], X[a:a + win + 2 * tol]
            L = len(seg) + win
            c = np.fft.irfft(np.fft.rfft(seg, L) * np.conj(np.fft.rfft(ref, L)), L)[:2 * tol + 1]
            e = np.cumsum(np.concatenate([[0], seg.astype(np.float64) ** 2]))
            a += int(np.argmax(c / np.sqrt(e[win:win + 2 * tol + 1] - e[:2 * tol + 1] + 1e-6))) - tol
        y[k * hs:k * hs + win] += X[tol + a:tol + a + win] * w
        g[k * hs:k * hs + win] += w
        pos = a
        k += 1
    return (y / np.maximum(g, 1e-3))[:n]


H = 240  # 5 ms


def quiet(x):
    e = np.array([np.sqrt((x[i:i + H] ** 2).mean()) for i in range(0, len(x) - H + 1, H)])
    return e < .012


def runs(q):
    d = np.flatnonzero(np.diff(np.concatenate([[0], q.astype(int), [0]])))
    return [(a, b) for a, b in zip(d[::2], d[1::2]) if a > 0 and b < len(q)]


def pauses(x):
    out, last = [], 0
    for a, b in runs(quiet(x)):
        d = (b - a) * H / SR
        if d >= .16:
            m = (a + b) // 2 * H
            out += [x[last:m], np.zeros(int(min(d * (PAUSE - 1), .55) * SR), np.float32)]
            last = m
    return np.concatenate(out + [x[last:]])


def marks(x, caps):
    """Mốc (giây) giữa các phụ đề trong một đoạn: chọn khoảng lặng gần chỗ dự kiến theo số chữ, ưu tiên khoảng dài."""
    if len(caps) == 1:
        return [], 0
    from vieneu_utils.phonemize_text import normalize_to_chunks
    w = np.cumsum([len(' '.join(normalize_to_chunks(spoken(c), max_chars=256))) for c in caps])
    q = quiet(x)
    voiced = np.cumsum(~q)
    S = [((a + b) / 2 * H / SR, voiced[a] / voiced[-1], (b - a) * H / SR) for a, b in runs(q) if (b - a) * H / SR >= .06]
    T, n = voiced[-1] * H / SR, len(caps) - 1
    cost = lambda j, k: ((S[k][1] - w[j] / w[-1]) * T / .55) ** 2 - 5 * min(S[k][2], .45)
    best = [[(cost(0, k), None) for k in range(len(S))]]
    for j in range(1, n):
        row, m = [], (1e9, None)
        for k in range(len(S)):
            row.append((m[0] + cost(j, k), m[1]))
            if best[-1][k][0] < m[0]:
                m = (best[-1][k][0], k)
        best.append(row)
    k = min(range(len(S)), key=lambda k: best[-1][k][0])
    ks = [k]
    for j in range(n - 1, 0, -1):
        k = best[j][k][1]
        ks.insert(0, k)
    return [S[k][0] for k in ks], max(abs(S[k][1] - w[j] / w[-1]) * T for j, k in enumerate(ks))


def pack(work):
    dst = f'{ROOT}/src/assets/story/voice'
    os.makedirs(dst, exist_ok=True)
    data, total, odd = {}, 0, []
    for key, segs in BEATS:
        buf, t, times = [np.zeros(int(.12 * SR), np.float32)], .12, {}
        for seg, paras in segs:
            ts = [round(t, 2)]
            for p in paras:
                fs = [f'{work}/{name(p, k)}' for k in range(5) if os.path.exists(f'{work}/{name(p, k)}')]
                ds = [sf.info(f).duration for f in fs]
                f = fs[int(np.argmin([abs(d - np.median(ds)) for d in ds]))]
                raw = sf.read(f, dtype='float32')[0]
                x = pauses(wsola(raw, RATE))
                x *= min(.1 / np.sqrt((x[abs(x) > .01] ** 2).mean()), .95 / abs(x).max())
                caps = captions(p) if seg == 't' else [p]
                m, off = marks(x, caps)
                cps = len(' '.join(spoken(p).split())) / (len(raw) / SR)
                if off > .8 or not 9.5 < cps < 17.5 or max(ds) / min(ds) > 1.12:
                    odd.append(f'{key}.{seg} lệch mốc {off:.2f}s, {cps:.1f} ký tự/s, các lần đọc {[round(d, 1) for d in ds]}: {p[:70]}')
                gap = .5
                ts += [round(t + v, 2) for v in m] + [round(t + len(x) / SR + gap, 2)]
                buf += [x, np.zeros(int(gap * SR), np.float32)]
                t += len(x) / SR + gap
            times[seg] = ts
        x = np.concatenate(buf)
        # 48 → 24 kHz với bộ lọc chống gấp phổ.
        k = np.sinc((np.arange(-48, 49)) * .47) * np.hanning(97)
        x = np.convolve(x, k / k.sum(), 'same')[::2].astype(np.float32)
        sf.write(f'{dst}/{key}.mp3', np.clip(x, -1, 1), OUT_SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.68)
        total += len(x) / OUT_SR
        text = '|'.join('\n'.join(ps) for _, ps in segs)
        data[key] = {'h': hashlib.sha1(text.encode()).hexdigest()[:8], **times}
    for f in glob.glob(f'{dst}/*.mp3'):
        if os.path.basename(f)[:-4] not in data:
            os.remove(f)
    with open(f'{ROOT}/src/data/storyVoice.json', 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in data.items()) + '\n}\n')
    size = sum(os.path.getsize(f) for f in glob.glob(f'{dst}/*.mp3'))
    print(f'{len(data)} tệp, {total / 60:.1f} phút, {size / 1e6:.1f} MB; cần nghe lại {len(odd)}:', *odd, sep='\n  ')


if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    if sys.argv[1] == 'doc':
        read(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '0/1')
    else:
        pack(sys.argv[2])
