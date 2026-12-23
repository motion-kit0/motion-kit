"""Frame-by-frame motion probe for a motion-graphics clip.

Usage: python -I motion_probe.py <video> <out_dir> [label]

Per frame it measures, at half resolution:
  - background colour (dominant colour) and the content mask (pixels that differ from it)
  - content bounding box, centroid and area
  - optical flow (Farneback) on moving pixels: mean dx, dy, speed, and a similarity fit
    (scale = zoom per frame, rotation per frame) of the moving pixels
  - blur anisotropy (which way the motion blur streaks)
Then it groups moving frames into events and reports, for each event: time, where it happens,
direction of travel, distance, peak speed, zoom and rotation, and the easing shape.
Audio (if any): onsets, RMS, a rough whoosh / hit label, and tempo.
"""
import json
import math
import os
import subprocess
import sys

import cv2
import numpy as np

video, out_dir = sys.argv[1], sys.argv[2]
label = sys.argv[3] if len(sys.argv) > 3 else "clip"
os.makedirs(out_dir, exist_ok=True)

cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
frames = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    frames.append(cv2.resize(f, (f.shape[1] // 2, f.shape[0] // 2), interpolation=cv2.INTER_AREA))
cap.release()
if not frames:
    sys.exit("could not decode video")
H, W = frames[0].shape[:2]


def bg_colour(img):
    # dominant colour from the frame border (backgrounds fill the edges)
    border = np.concatenate([img[:6].reshape(-1, 3), img[-6:].reshape(-1, 3), img[:, :6].reshape(-1, 3), img[:, -6:].reshape(-1, 3)])
    q = (border // 16).astype(np.int32)
    keys = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
    k = np.bincount(keys).argmax()
    sel = border[keys == k]
    return sel.mean(axis=0)


def name_bg(c):
    b, g, r = c
    if r > 200 and g > 200 and b > 200:
        return "white"
    if r > 200 and g > 140 and b < 90:
        return "yellow"
    if r < 40 and g < 40 and b < 40:
        return "black"
    return f"rgb({int(r)},{int(g)},{int(b)})"


rows = []
prev_gray = None
prev_mask = None
for i, img in enumerate(frames):
    bg = bg_colour(img)
    diff = np.abs(img.astype(np.int16) - bg[None, None, :]).sum(axis=2)
    mask = (diff > 60).astype(np.uint8)
    ys, xs = np.nonzero(mask)
    area = len(xs) / (W * H)
    box = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if len(xs) > 50 else None
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    row = {
        "f": i,
        "t": round(i / fps, 3),
        "bg": name_bg(bg),
        "area": round(area, 4),
        "box": box,
        "cx": round(float(xs.mean()) / W, 3) if len(xs) > 50 else None,
        "cy": round(float(ys.mean()) / H, 3) if len(ys) > 50 else None,
    }
    if prev_gray is not None:
        flow = cv2.calcOpticalFlowFarneback(prev_gray, gray, None, 0.5, 4, 21, 3, 7, 1.5, 0)
        mag = np.hypot(flow[..., 0], flow[..., 1])
        region = (mask | prev_mask).astype(bool) & (mag > 0.8)
        n = int(region.sum())
        row["moving"] = round(n / (W * H), 4)
        if n > 200:
            fx, fy = flow[..., 0][region], flow[..., 1][region]
            py, px = np.nonzero(region)
            row["dx"] = round(float(np.median(fx)) * 2, 2)  # back to full-res px/frame
            row["dy"] = round(float(np.median(fy)) * 2, 2)
            row["speed"] = round(float(np.median(mag[region])) * 2, 2)
            mb = [int(px.min()), int(py.min()), int(px.max()), int(py.max())]
            row["mbox"] = [round(mb[0] / W, 3), round(mb[1] / H, 3), round(mb[2] / W, 3), round(mb[3] / H, 3)]
            # similarity fit of the moving pixels: zoom and rotation
            idx = np.random.default_rng(i).choice(n, size=min(n, 3000), replace=False)
            src = np.stack([px[idx], py[idx]], 1).astype(np.float32)
            dst = src + np.stack([fx[idx], fy[idx]], 1).astype(np.float32)
            M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=2.0)
            if M is not None:
                s = math.hypot(M[0, 0], M[1, 0])
                row["zoom"] = round(s, 4)
                row["rot"] = round(math.degrees(math.atan2(M[1, 0], M[0, 0])), 3)
        # blur direction: weak gradients along the streak
        if box:
            x0, y0, x1, y1 = box
            crop = gray[y0 : y1 + 1, x0 : x1 + 1].astype(np.float32)
            if crop.size > 400:
                gx = np.abs(cv2.Sobel(crop, cv2.CV_32F, 1, 0)).mean()
                gy = np.abs(cv2.Sobel(crop, cv2.CV_32F, 0, 1)).mean()
                row["sharp"] = round(float(gx + gy), 2)
                row["blur_axis"] = "horizontal streak" if gx < gy * 0.6 else "vertical streak" if gy < gx * 0.6 else "even"
    rows.append(row)
    prev_gray, prev_mask = gray, mask

# ---------- events: runs of motion ----------
def direction(dx, dy):
    if abs(dx) < 0.5 and abs(dy) < 0.5:
        return "still"
    a = math.degrees(math.atan2(-dy, dx)) % 360  # 0 = moving right, 90 = moving up
    names = ["→ right", "↗ up-right", "↑ up", "↖ up-left", "← left", "↙ down-left", "↓ down", "↘ down-right"]
    return names[int(((a + 22.5) % 360) // 45)]


events = []
cur = None
for r in rows[1:]:
    moving = r.get("speed", 0) > 2.0 or abs(1 - r.get("zoom", 1)) > 0.006 or abs(r.get("rot", 0)) > 0.4
    if moving:
        if cur is None:
            cur = []
        cur.append(r)
    elif cur is not None:
        if len(cur) >= 2:
            events.append(cur)
        cur = None
if cur and len(cur) >= 2:
    events.append(cur)


def summarise(ev):
    dx = sum(r.get("dx", 0) for r in ev)
    dy = sum(r.get("dy", 0) for r in ev)
    speeds = [r.get("speed", 0) for r in ev]
    zoom = float(np.prod([r.get("zoom", 1) for r in ev]))
    rot = sum(r.get("rot", 0) for r in ev)
    # easing: share of the path covered by 25 / 50 / 75 % of the time
    steps = np.array([math.hypot(r.get("dx", 0), r.get("dy", 0)) for r in ev])
    cum = np.cumsum(steps) / max(steps.sum(), 1e-6)
    q = lambda p: round(float(cum[min(len(cum) - 1, int(round(p * (len(cum) - 1))))]), 2)
    peak_at = int(np.argmax(speeds)) / max(1, len(ev) - 1)
    shape = "ease-out (fast start, slow end)" if q(0.25) > 0.45 else "ease-in (slow start, fast end)" if q(0.75) < 0.55 else "ease-in-out / linear"
    mboxes = [r["mbox"] for r in ev if "mbox" in r]
    where = None
    if mboxes:
        mb = np.array(mboxes)
        where = [round(float(mb[:, 0].min()), 2), round(float(mb[:, 1].min()), 2), round(float(mb[:, 2].max()), 2), round(float(mb[:, 3].max()), 2)]
    return {
        "start": ev[0]["t"],
        "end": ev[-1]["t"],
        "frames": len(ev),
        "bg": ev[-1]["bg"],
        "direction": direction(dx / len(ev), dy / len(ev)),
        "travel_px": [round(dx), round(dy)],
        "peak_speed": round(max(speeds), 1),
        "zoom_total": round(zoom, 3),
        "rotation_deg": round(rot, 1),
        "easing": shape,
        "path_at_25_50_75": [q(0.25), q(0.5), q(0.75)],
        "peak_speed_at": round(peak_at, 2),
        "region": where,
        "blur": max(set(r.get("blur_axis", "even") for r in ev), key=lambda v: sum(1 for r in ev if r.get("blur_axis") == v)),
    }


summary = [summarise(e) for e in events]

# holds: slow zoom between events
holds = []
for a, b in zip(events, events[1:] + [None]):
    s = a[-1]["f"] + 1
    e = b[0]["f"] - 1 if b else len(rows) - 1
    seg = [r for r in rows[s : e + 1] if "zoom" in r]
    if e - s >= 6:
        z = float(np.prod([r["zoom"] for r in seg])) if seg else 1.0
        holds.append({"start": rows[s]["t"], "end": rows[e]["t"], "seconds": round((e - s + 1) / fps, 2), "zoom_total": round(z, 4), "zoom_per_s": round(z ** (fps / max(1, e - s + 1)), 4)})

# background changes (floods, cuts)
bg_changes = [{"t": r["t"], "from": rows[i - 1]["bg"], "to": r["bg"]} for i, r in enumerate(rows) if i and r["bg"] != rows[i - 1]["bg"]]

# ---------- audio ----------
audio = None
wav = os.path.join(out_dir, f"{label}.wav")
if subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", video, "-vn", "-ac", "1", "-ar", "22050", wav]).returncode == 0 and os.path.getsize(wav) > 1000:
    import librosa

    y, sr = librosa.load(wav, sr=22050)
    if np.abs(y).max() > 1e-4:
        onset_env = librosa.onset.onset_strength(y=y, sr=sr)
        onsets = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, units="time", backtrack=False)
        tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
        cent = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
        flat = librosa.feature.spectral_flatness(y=y)[0]
        rms = librosa.feature.rms(y=y)[0]
        times = librosa.frames_to_time(np.arange(len(rms)), sr=sr)
        hits = []
        for t in onsets:
            k = int(np.searchsorted(times, t))
            win = slice(max(0, k - 2), min(len(rms), k + 8))
            kind = "whoosh / noise sweep" if flat[win].mean() > 0.12 else "hit / beat" if cent[win].mean() < 2500 else "click / tick"
            hits.append({"t": round(float(t), 3), "kind": kind, "loud": round(float(rms[win].max()), 3)})
        audio = {"tempo_bpm": round(float(np.atleast_1d(tempo)[0]), 1), "beats": [round(float(b), 2) for b in beats], "onsets": hits, "peak_rms": round(float(rms.max()), 3)}
    else:
        audio = {"note": "audio track is silent"}

# ---------- plot ----------
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

t = [r["t"] for r in rows]
fig, ax = plt.subplots(4, 1, figsize=(16, 9), sharex=True)
ax[0].plot(t, [r.get("speed", 0) for r in rows], color="k")
ax[0].set_ylabel("speed px/f")
ax[1].plot(t, [r.get("dx", 0) for r in rows], label="dx (+ right)")
ax[1].plot(t, [-r.get("dy", 0) for r in rows], label="dy (+ up)")
ax[1].legend(loc="upper right")
ax[1].set_ylabel("direction")
ax[2].plot(t, [(r.get("zoom", 1) - 1) * 100 for r in rows], color="tab:orange", label="zoom %/frame")
ax[2].plot(t, [r.get("rot", 0) for r in rows], color="tab:purple", label="rotation °/frame")
ax[2].legend(loc="upper right")
ax[3].plot(t, [r["area"] for r in rows], color="tab:green", label="content area")
ax[3].legend(loc="upper right")
if audio and "onsets" in audio:
    for h in audio["onsets"]:
        for a in ax:
            a.axvline(h["t"], color="red", alpha=0.25, lw=1)
for c in bg_changes:
    for a in ax:
        a.axvline(c["t"], color="gold", alpha=0.9, lw=2)
ax[3].set_xlabel("seconds (red = audio onsets, gold = background change)")
fig.suptitle(label)
fig.tight_layout()
fig.savefig(os.path.join(out_dir, f"{label}-motion.png"), dpi=80)

json.dump({"fps": fps, "size": [W * 2, H * 2], "events": summary, "holds": holds, "bg_changes": bg_changes, "audio": audio}, open(os.path.join(out_dir, f"{label}-summary.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
json.dump(rows, open(os.path.join(out_dir, f"{label}-frames.json"), "w", encoding="utf-8"))
print(json.dumps({"events": len(summary), "holds": len(holds), "bg_changes": bg_changes, "audio": (audio or {}).get("tempo_bpm")}, ensure_ascii=False))
