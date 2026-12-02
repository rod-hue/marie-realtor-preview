#!/usr/bin/env python3
"""Build drag-to-turn room frame sets for a listing.

Usage: python3 tools/build_rooms.py listings/<slug>/rooms.json [--frames 64]

For each room: downloads the source clip (Pexels id, or a local path in "src"),
extracts N evenly spaced 1280x720 WebP frames to listings/<slug>/rooms/<id>/NN.webp
plus a 720w poster. Loops become small MP4s, stills become 2000w WebP.
Needs ffmpeg + cwebp.
"""
import json, os, subprocess, sys, urllib.request, tempfile, shutil

def src_for(item, cache):
    if item.get("src"): return item["src"]
    p = os.path.join(cache, f"{item['clip']}.mp4")
    if not os.path.exists(p):
        run("curl", "-sSL", "-A", "Mozilla/5.0", "-o", p, f"https://www.pexels.com/download/video/{item['clip']}/")
    return p

def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def webp(png, out, q=58): run("cwebp", "-quiet", "-q", str(q), "-m", "5", png, "-o", out)

def main():
    cfg_path = sys.argv[1]; n = int(sys.argv[sys.argv.index("--frames")+1]) if "--frames" in sys.argv else 64
    cfg = json.load(open(cfg_path)); base = os.path.dirname(cfg_path)
    cache = os.path.expanduser("~/.cache/listing-clips"); os.makedirs(cache, exist_ok=True)
    grade = "eq=contrast=1.05:saturation=1.06:gamma=0.97"
    for r in cfg.get("rooms", []):
        out = os.path.join(base, "rooms", r["id"]); os.makedirs(out, exist_ok=True)
        if os.path.exists(os.path.join(out, f"{n-1:02d}.webp")): print("skip", r["id"]); continue
        s = src_for(r, cache); dur = r["end"] - r["start"]
        with tempfile.TemporaryDirectory() as t:
            run("ffmpeg", "-y", "-ss", str(r["start"]), "-t", str(dur), "-i", s, "-vf", f"fps={n/dur},scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,{grade}", "-frames:v", str(n), os.path.join(t, "f%02d.png"))
            fs = sorted(os.listdir(t))
            for i, f in enumerate(fs): webp(os.path.join(t, f), os.path.join(out, f"{i:02d}.webp"))
            mid = os.path.join(t, fs[len(fs)//2])
            run("cwebp", "-quiet", "-q", "70", "-resize", "720", "0", mid, "-o", os.path.join(out, "poster.webp"))
        r["frames"] = len(fs); print("room", r["id"], len(fs))
    for l in cfg.get("loops", []):
        o = os.path.join(base, f"{l['id']}.mp4")
        if not os.path.exists(o):
            run("ffmpeg", "-y", "-ss", str(l["start"]), "-t", str(l["end"]-l["start"]), "-i", src_for(l, cache), "-an", "-vf", f"scale=1600:-2,{grade}", "-c:v", "libx264", "-crf", "27", "-preset", "slow", "-movflags", "+faststart", "-pix_fmt", "yuv420p", o)
        print("loop", l["id"])
    for st in cfg.get("stills", []):
        o = os.path.join(base, f"{st['id']}.webp")
        with tempfile.TemporaryDirectory() as t:
            png = os.path.join(t, "s.png"); run("ffmpeg", "-y", "-ss", str(st["t"]), "-i", src_for(st, cache), "-frames:v", "1", "-vf", f"scale=2000:-2,{grade}", png); webp(png, o, 74)
        print("still", st["id"])
    json.dump(cfg, open(cfg_path, "w"), indent=1)

if __name__ == "__main__": main()
