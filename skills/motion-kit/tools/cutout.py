"""Cut the person out of a clip, for the animations that put graphics BEHIND the speaker
(ProfileCard's card, PhotoPopCaption's big word, the glowing outline in PixelTitle / PillBoost).

    python tools/cutout.py <clip.mp4> <out-prefix> [--from 2.5] [--to 7] [--width 1080]

Writes two files that line up frame for frame:
    <out-prefix>.mp4          the clip itself (only the chosen part, re-encoded)
    <out-prefix>.cutout.webm  the same frames, everything but the person transparent (VP9 with alpha)
Pass them to the animation as  src: "<out-prefix>.mp4"  and  cutout: "<out-prefix>.cutout.webm"  (paths in public/).

Needs rembg and its person model (u2net_human_seg.onnx, ~176 MB, downloaded once into ~/.u2net).
"""
import argparse
import json
import subprocess
import sys

import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate",
         "-show_entries", "format=duration", "-of", "json", path],
        capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    s = j["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), float(num) / float(den), float(j["format"]["duration"])


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("clip")
    ap.add_argument("prefix")
    ap.add_argument("--from", dest="start", type=float, default=0.0)
    ap.add_argument("--to", dest="end", type=float, default=None)
    ap.add_argument("--width", type=int, default=1080)
    ap.add_argument("--smooth", type=float, default=0.25, help="0 = no temporal smoothing, 0.6 = strong (keep low for fast moves)")
    a = ap.parse_args()

    w0, h0, fps, dur = probe(a.clip)
    end = min(a.end if a.end is not None else dur, dur)
    w = min(a.width, w0) // 2 * 2
    h = round(h0 * w / w0) // 2 * 2
    n_expected = int(round((end - a.start) * fps))

    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-ss", f"{a.start}", "-t", f"{end - a.start}", "-i", a.clip,
         "-vf", f"scale={w}:{h}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE)
    enc_rgb = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", f"{fps}", "-i", "-",
         "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
         f"{a.prefix}.mp4"], stdin=subprocess.PIPE)
    enc_a = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", f"{fps}", "-i", "-",
         "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "30", "-row-mt", "1",
         "-deadline", "good", "-cpu-used", "4", "-auto-alt-ref", "0", f"{a.prefix}.cutout.webm"], stdin=subprocess.PIPE)

    session = new_session("u2net_human_seg")
    prev = None
    size = w * h * 3
    k = 0
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        rgb = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        m = remove(Image.fromarray(rgb), session=session, only_mask=True)
        m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.2)), np.float32)
        if prev is not None and a.smooth > 0:
            m = (1 - a.smooth) * m + a.smooth * prev  # calms flicker at the edges
        prev = m
        alpha = np.clip((m - 18) * (255 / 220), 0, 255).astype(np.uint8)  # firmer edge, clean background
        enc_rgb.stdin.write(rgb.tobytes())
        enc_a.stdin.write(np.dstack([rgb, alpha]).tobytes())
        k += 1
        if k % 25 == 0:
            print(f"{k}/{n_expected} frames", flush=True)
    for p in (enc_rgb, enc_a):
        p.stdin.close()
        p.wait()
    dec.wait()
    print(f"done: {k} frames, {w}x{h} @ {fps:g} fps -> {a.prefix}.mp4 + {a.prefix}.cutout.webm")


if __name__ == "__main__":
    main()
