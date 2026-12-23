"""Follows each piece of text through every move.

Usage: python -I element_tracker.py <video> <out_dir> <label>

For every "move" (a run of frames where the picture changes), it compares each frame with the frame where
the move settles. Pixels that are already in place are ignored; what is left is the element still travelling.
It reports where that element starts (offset from its final place, as a share of the frame), its size at the
start compared with the end (zoom), how many frames the move takes and its easing (share of the way done by
25 / 50 / 75 % of the time). Elements that leave are tracked the same way against the frame before they go.
It also saves a strip of the frames of each move so a person can check the numbers.
"""
import json
import os
import sys

import cv2
import numpy as np

video, out_dir, label = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out_dir, exist_ok=True)
cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
F = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    F.append(cv2.resize(f, (f.shape[1] // 3, f.shape[0] // 3), interpolation=cv2.INTER_AREA).astype(np.int16))
cap.release()
H, W = F[0].shape[:2]
N = len(F)

change = [0.0] + [float((np.abs(F[i] - F[i - 1]).sum(axis=2) > 40).mean()) for i in range(1, N)]
# moves = runs of changing frames (allow 1 quiet frame inside a run)
moves, cur, quiet = [], None, 0
for i, c in enumerate(change):
    if c > 0.0015:
        if cur is None:
            cur = [i, i]
        cur[1] = i
        quiet = 0
    elif cur is not None:
        quiet += 1
        if quiet > 1:
            if cur[1] - cur[0] >= 1:
                moves.append(tuple(cur))
            cur, quiet = None, 0
if cur:
    moves.append(tuple(cur))


def blob(mask):
    ys, xs = np.nonzero(mask)
    if len(xs) < 15:
        return None
    return {"cx": xs.mean() / W, "cy": ys.mean() / H, "w": (np.percentile(xs, 98) - np.percentile(xs, 2)) / W, "h": (np.percentile(ys, 98) - np.percentile(ys, 2)) / H, "n": len(xs)}


def side(dx, dy):
    if abs(dx) < 0.02 and abs(dy) < 0.02:
        return "in place"
    if abs(dx) > abs(dy) * 1.6:
        return "from the left" if dx < 0 else "from the right"
    if abs(dy) > abs(dx) * 1.6:
        return "from above" if dy < 0 else "from below"
    return ("from upper " if dy < 0 else "from lower ") + ("left" if dx < 0 else "right")


report = []
for a, b in moves:
    before, after = F[max(0, a - 1)], F[min(N - 1, b + 1)]
    gone = (np.abs(before - after).sum(axis=2) > 60)
    # pixels that will be content at the end but are not there before: arriving element
    bg_after = np.median(after.reshape(-1, 3), axis=0)
    bg_before = np.median(before.reshape(-1, 3), axis=0)
    content_after = np.abs(after - bg_after).sum(axis=2) > 80
    content_before = np.abs(before - bg_before).sum(axis=2) > 80
    arriving_final = content_after & gone
    leaving_first = content_before & gone
    track_in, track_out = [], []
    for i in range(a, b + 1):
        fr = F[i]
        bg_i = np.median(fr.reshape(-1, 3), axis=0)
        content = np.abs(fr - bg_i).sum(axis=2) > 80
        not_settled = np.abs(fr - after).sum(axis=2) > 60
        not_left = np.abs(fr - before).sum(axis=2) > 60
        moving_in = content & not_settled & ~content_before  # new pixels that are not yet in place
        still_old = content & content_before & not_left == False  # unused, kept for clarity
        track_in.append(blob(moving_in))
        track_out.append(blob(content & ~content_after & not_left))
    fin = blob(arriving_final)
    first = blob(leaving_first)
    item = {"start_s": round(a / fps, 2), "end_s": round((b + 1) / fps, 2), "frames": b - a + 1}
    if fin and any(track_in):
        t0 = next(t for t in track_in if t)
        dx, dy = t0["cx"] - fin["cx"], t0["cy"] - fin["cy"]
        path = []
        for t in track_in:
            if t:
                path.append(np.hypot(t["cx"] - fin["cx"], t["cy"] - fin["cy"]))
        d0 = max(path[0], 1e-6)
        done = [1 - p / d0 for p in path]
        q = lambda f: round(float(done[min(len(done) - 1, int(round(f * (len(done) - 1))))]), 2)
        item["arrives"] = {
            "where": [round(fin["cx"], 2), round(fin["cy"], 2)],
            "size": [round(fin["w"], 2), round(fin["h"], 2)],
            "comes": side(dx, dy),
            "offset": [round(dx, 2), round(dy, 2)],
            "start_size_vs_end": round(float(np.sqrt((t0["w"] * t0["h"] + 1e-6) / (fin["w"] * fin["h"] + 1e-6))), 2),
            "way_done_25_50_75": [q(0.25), q(0.5), q(0.75)],
        }
    if first and any(track_out):
        tl = [t for t in track_out if t]
        if tl:
            last = tl[-1]
            dx, dy = last["cx"] - first["cx"], last["cy"] - first["cy"]
            goes = side(dx, dy).replace("from the", "to the").replace("from above", "up").replace("from below", "down").replace("from upper", "to upper").replace("from lower", "to lower")
            item["leaves"] = {
                "from": [round(first["cx"], 2), round(first["cy"], 2)],
                "goes": goes,
                "offset": [round(dx, 2), round(dy, 2)],
                "end_size_vs_start": round(float(np.sqrt((last["w"] * last["h"] + 1e-6) / (first["w"] * first["h"] + 1e-6))), 2),
            }
    report.append(item)
    # strip of the move for a human check
    idx = list(range(max(0, a - 1), min(N, b + 2)))
    if len(idx) > 12:
        idx = [idx[int(round(k * (len(idx) - 1) / 11))] for k in range(12)]
    strip = np.concatenate([cv2.resize(F[i].astype(np.uint8), (W // 2, H // 2)) for i in idx], axis=1)
    cv2.imwrite(os.path.join(out_dir, f"{label}-move-{len(report):02d}.png"), strip)

json.dump({"fps": fps, "moves": report}, open(os.path.join(out_dir, f"{label}-moves.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
sys.stdout.reconfigure(encoding="utf-8")
for k, m in enumerate(report, 1):
    s = f"{k:02d} {m['start_s']:5.2f}-{m['end_s']:5.2f}s {m['frames']:2d}f"
    if "arrives" in m:
        r = m["arrives"]
        s += f" | IN {r['comes']:<18} off {r['offset']} size×{r['start_size_vs_end']} ease {r['way_done_25_50_75']} at {r['where']}"
    if "leaves" in m:
        r = m["leaves"]
        s += f" | OUT {r['goes']:<16} off {r['offset']} size×{r['end_size_vs_start']}"
    print(s)
