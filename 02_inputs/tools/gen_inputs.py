#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""12375 输入素材生成器：storyboard.json（数值真源）→ 03_reference/src/data.js + 6 张参考关键帧。

用法：
    python3 02_inputs/tools/gen_inputs.py            # 生成 data.js 与参考图
    python3 02_inputs/tools/gen_inputs.py --frames   # 只重画参考图
    python3 02_inputs/tools/gen_inputs.py --check    # 只校验三处数值一致（不写文件）
"""
import argparse
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(os.path.dirname(HERE))
SB = json.load(open(os.path.join(PKG, "02_inputs", "storyboard.json"), encoding="utf-8"))
REF = os.path.join(PKG, "03_reference")
FRAMES = os.path.join(PKG, "02_inputs", "参考图")

FPS = SB["fps"]
TOTAL = SB["total_ms"]
W, H = SB["canvas"]["w"], SB["canvas"]["h"]
SHOTS = SB["shots"]


def cum_bounds():
    acc = 0
    out = []
    for s in SHOTS:
        out.append((acc, acc + s["dur"]))
        acc += s["dur"]
    return out


def keyframe_ms():
    """每镜头取中段一帧（设计稿里指定的对照时刻）。"""
    b = cum_bounds()
    return [int((a + z) / 2) for a, z in b]


def is_finder(i, j, g):
    """与 03_reference 同构：三个 7x7 定位角，返回 True/False/None。"""
    for ci, cj in ((0, 0), (g - 7, 0), (0, g - 7)):
        if ci <= i < ci + 7 and cj <= j < cj + 7:
            li, lj = i - ci, j - cj
            ring = li in (0, 6) or lj in (0, 6)
            core = 2 <= li <= 4 and 2 <= lj <= 4
            return ring or core
    return None


def write_data_js():
    body = json.dumps(SB, ensure_ascii=False, indent=2)
    js = ("/* 由 02_inputs/tools/gen_inputs.py 从 storyboard.json 生成，请勿手改。*/\n"
          "window.FILM = " + body + ";\n")
    os.makedirs(os.path.join(REF, "src"), exist_ok=True)
    with open(os.path.join(REF, "src", "data.js"), "w", encoding="utf-8") as fh:
        fh.write(js)
    return len(js)


def ease_out_cubic(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def draw_frames():
    from PIL import Image, ImageDraw
    P = SB["palette"]
    os.makedirs(FRAMES, exist_ok=True)
    out = []
    for s, ms in zip(SHOTS, keyframe_ms()):
        im = Image.new("RGB", (W, H), s["bg"])
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([40, 40, W - 40, 120], 24, fill=P["white"])
        d.text((64, 66), "shot %d / %s" % (s["idx"], s["name"]), fill=P["ink"])
        if s["key"] == "s1":
            d.text((60, 300), s["title"], fill=P["ink"])
            d.rectangle([0, s["band"]["y0"], W, s["band"]["y0"] + s["band"]["h"]], fill=s["accent"])
            for b in s["bars"]:
                d.rounded_rectangle([60, b["y"], 60 + b["w"], b["y"] + b["h"]], 10, fill=P["white"])
        elif s["key"] == "s2":
            for c in s["cards"]:
                d.rounded_rectangle([c["to_x"], c["y"], c["to_x"] + c["w"], c["y"] + c["h"]], 28,
                                    fill=P["white"], outline=s["accent"], width=6)
                d.text((c["to_x"] + 40, c["y"] + 40), c["label"], fill=P["ink"])
        elif s["key"] == "s3":
            for st in s["stats"]:
                d.text((60, st["y"]), "%s %s" % (st["target"], st["label"]), fill=P["ink"])
            d.rounded_rectangle([60, s["bar"]["y"], 60 + s["bar"]["w"], s["bar"]["y"] + s["bar"]["h"]],
                                9, fill=s["accent"])
        elif s["key"] == "s4":
            by = s["baseline_y"]
            for b in s["bars"]:
                d.rectangle([b["x"], by - b["h"], b["x"] + b["w"], by], fill=s["accent"])
                d.text((b["x"], by + 20), "%s %sh" % (b["label"], b["hours"]), fill=P["ink"])
        elif s["key"] == "s5":
            d.rounded_rectangle([80, 380, W - 80, 900], 40, fill=P["white"], outline=P["coral"], width=8)
            d.text((140, 460), s["price"], fill=P["ink"])
            d.rounded_rectangle([160, 1060, 560, 1160], 50, fill=P["coral"])
            d.text((300, 1090), s["cta"], fill=P["white"])
        else:
            d.text((60, 220), SB["brand"]["zh"], fill=P["ink"])
            d.text((60, 300), SB["brand"]["en"], fill=P["mute"])
            q = s["qr"]
            r = q["seed"]
            g = q["grid"]
            fill = q["fill_pct"]
            for j in range(g):
                for i in range(g):
                    f = is_finder(i, j, g)
                    if f is None:
                        r = (r * 48271) % 2147483647
                        f = (r % 100) < fill
                    if f:
                        x = q["x"] + i * q["pitch"]
                        y = q["y"] + j * q["pitch"]
                        d.rectangle([x, y, x + q["cell"], y + q["cell"]], fill=s["accent"])
            d.text((60, 1160), s["cta"], fill=P["ink"])
        d.text((60, 1220), "t=%dms frame=%d" % (ms, min(int(TOTAL / 1000 * FPS) - 1, int(ms / 1000 * FPS))),
               fill=P["mute"])
        name = "frame_%s_%05dms.png" % (s["key"], ms)
        im.save(os.path.join(FRAMES, name))
        out.append(name)
    return out


def check_consistency():
    assert sum(s["dur"] for s in SHOTS) == TOTAL, "分镜时长合计 != total_ms"
    assert TOTAL % 1000 == 0 and (TOTAL * FPS) % 1000 == 0, "总帧数非整数"
    assert len(SHOTS) == 6 and [s["idx"] for s in SHOTS] == [1, 2, 3, 4, 5, 6]
    assert W * 16 == H * 9 or W * 16 == H * 9, "画幅非 9:16"
    assert 720 * 16 == 1280 * 9, "画幅 720x1280 不是 9:16"
    return {"total_ms": TOTAL, "frames": TOTAL * FPS // 1000, "shots": len(SHOTS)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    meta = check_consistency()
    if a.check:
        print("ok", json.dumps(meta, ensure_ascii=False))
        return 0
    if not a.frames:
        n = write_data_js()
        print("data.js bytes=%d" % n)
    names = draw_frames()
    print("frames=%d" % len(names), ",".join(names))
    print("ok total_ms=%d frames=%d shots=%d" % (meta["total_ms"], meta["frames"], meta["shots"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
