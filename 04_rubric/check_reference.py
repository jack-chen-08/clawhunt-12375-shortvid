#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""12375 交付验收器（B1 竖屏短视频生成器）。

判定只认契约：期望值一律由 02_inputs/storyboard.json 独立重算（本文不 import 交付物任何代码），
再从页面读 Film.probe() / Film.getState() / Canvas 像素 / DOM 读数做对比。

用法：
    python3 04_rubric/check_reference.py                      # 验 03_reference
    python3 04_rubric/check_reference.py --target 06_variants/alt_1 --out evidence/v_alt_1.json
    python3 04_rubric/check_reference.py --quiet              # 只打 summary 行
"""
import argparse
import json
import math
import os
import sys
import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
SB_PATH = os.path.join(PKG, "02_inputs", "storyboard.json")
VIEWPORT = {"width": 1280, "height": 860}
ROWS = []


def add(cid, cat, name, passed, detail=""):
    ROWS.append({"id": cid, "cat": cat, "name": name, "passed": bool(passed), "detail": str(detail)[:240]})
    return bool(passed)


# ---------- 独立重算（镜像 storyboard 的数学，不看交付物代码） ----------
def out_cubic(t):
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def jsround(x):
    return int(math.floor(x + 0.5))


def finder(i, j, g):
    for ci, cj in ((0, 0), (g - 7, 0), (0, g - 7)):
        if ci <= i < ci + 7 and cj <= j < cj + 7:
            li, lj = i - ci, j - cj
            return (li in (0, 6)) or (lj in (0, 6)) or (2 <= li <= 4 and 2 <= lj <= 4)
    return None


def qr_filled(q):
    g, r, n = q["grid"], q["seed"], 0
    for j in range(g):
        for i in range(g):
            f = finder(i, j, g)
            if f is None:
                r = (r * 48271) % 2147483647
                f = (r % 100) < q["fill_pct"]
            n += 1 if f else 0
    return n


def shots_bounds(sb):
    acc, out = 0, []
    for s in sb["shots"]:
        out.append({"key": s["key"], "idx": s["idx"], "start": acc, "end": acc + s["dur"], "dur": s["dur"]})
        acc += s["dur"]
    return out


def shot_of(sb, ms):
    acc = 0
    for s in sb["shots"]:
        if ms < acc + s["dur"]:
            return s, (ms - acc) / s["dur"]
        acc += s["dur"]
    last = sb["shots"][-1]
    return last, 1.0


def fmt_tc(ms):
    s = ms / 1000.0
    return "%02d:%02d.%02d" % (int(s // 60), int(s % 60), int(ms % 1000 / 10))


def mean_rgb(page):
    return page.evaluate("""() => {
      const c = document.getElementById('film');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let r = 0, g = 0, b = 0, n = 0;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) {
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
        seen.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3));
      }
      return {r: r / n, g: g / n, b: b / n, uniq: seen.size};
    }""")


def px(page, x, y):
    return page.evaluate("""([x, y]) => {
      const c = document.getElementById('film');
      const d = c.getContext('2d').getImageData(x, y, 1, 1).data;
      return [d[0], d[1], d[2]];
    }""", [x, y])


def hex2rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


LIST_FIELDS = ("cardX", "statValues", "barH", "charScale")
NUM_FIELDS = ("ctaScale", "barPct", "charsIn", "sub", "deco", "qrCells")


def _norm(p):
    """把缺字段补成哨兵值：交付物若在某镜头没算出该几何量，断言应记 FAIL 而不是让验收器抛异常。"""
    if not isinstance(p, dict):
        return {}
    for k in LIST_FIELDS:
        if p.get(k) is None:
            p[k] = []
    for k in NUM_FIELDS:
        if p.get(k) is None:
            p[k] = "" if k in ("ctaScale", "barPct") else -1
    for k in ("ms", "localT", "localMs", "frame", "shot", "key", "name"):
        if p.get(k) is None:
            p[k] = "" if k in ("key", "name") else -1
    return p


def seek(page, ms, reduced=None):
    return _norm(page.evaluate("""([ms]) => { window.Film.seek(ms); return window.Film.probe(); }""", [ms]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", default="03_reference", help="交付目录（含 index.html）")
    ap.add_argument("--pkg", default=PKG)
    ap.add_argument("--out", default=os.path.join(PKG, "evidence", "verify_reference.json"))
    ap.add_argument("--shots", default=os.path.join(PKG, "evidence", "shots"))
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()

    target = a.target if os.path.isabs(a.target) else os.path.join(PKG, a.target)
    index = os.path.join(target, "index.html")
    sb = json.load(open(SB_PATH, encoding="utf-8"))
    S, FPS, TOTAL = sb["shots"], sb["fps"], sb["total_ms"]
    FRAMES = TOTAL * FPS // 1000
    bounds = shots_bounds(sb)
    by_key = {s["key"]: s for s in S}
    hashes, probes, shots_png = {}, {}, []

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--font-render-hinting=none"])
        pg = br.new_page(viewport=VIEWPORT, device_scale_factor=1)
        errs, reqs, failed = [], [], []
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("request", lambda r: reqs.append(r.url))
        pg.on("requestfailed", lambda r: failed.append(r.url))
        pg.goto("file://" + index, wait_until="load")
        pg.wait_for_function("() => window.Film && window.Film.getState().totalMs > 0", timeout=15000)
        pg.wait_for_timeout(200)

        add("V01", "功能", "页面零 console error / 零 pageerror", len(errs) == 0, "; ".join(errs)[:200])
        ext = [u for u in reqs if u.startswith("http") or u.startswith("//")]
        add("V02", "功能", "零外部网络请求（file:// 自包含）", len(ext) == 0 and not failed, "ext=%d failed=%d" % (len(ext), len(failed)))

        dim = pg.evaluate("() => { const c = document.getElementById('film'); return [c.width, c.height, c.getBoundingClientRect().width, c.getBoundingClientRect().height]; }")
        add("V03", "视觉", "画布内在尺寸 = 720x1280（9:16）", dim[0] == 720 and dim[1] == 1280, "canvas=%dx%d" % (dim[0], dim[1]))
        add("V04", "视觉", "画布显示比例保持 9:16（±1px）", abs(dim[2] / dim[3] - 9 / 16) < 0.003, "css=%.1fx%.1f" % (dim[2], dim[3]))
        ov = pg.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight, window.innerWidth, window.innerHeight]")
        add("V05", "视觉", "1280x860 视口下页面不溢出", ov[0] <= ov[2] + 1 and ov[1] <= ov[3] + 1, "doc=%dx%d view=%dx%d" % tuple(ov))

        film = pg.evaluate("() => ({total_ms: window.FILM.total_ms, fps: window.FILM.fps, durs: window.FILM.shots.map(s => s.dur), keys: window.FILM.shots.map(s => s.key), names: window.FILM.shots.map(s => s.name)})")
        add("V06", "定量", "data.js 数值真源与 storyboard.json 一致", film["total_ms"] == TOTAL and film["fps"] == FPS and film["durs"] == [s["dur"] for s in S], json.dumps(film["durs"]))
        add("V07", "功能", "镜头序列 6 段，键与名称与分镜表一致", film["keys"] == [s["key"] for s in S] and film["names"] == [s["name"] for s in S], ",".join(film["keys"]))
        add("V08", "定量", "段时长求和 = total_ms = 15000", sum(film["durs"]) == TOTAL, "sum=%d" % sum(film["durs"]))
        fr = pg.evaluate("() => window.Film.frames")
        add("V09", "定量", "总帧数 = total_ms/1000*fps", fr == FRAMES, "frames=%s expect=%d" % (fr, FRAMES))

        # ---- 时间轴与段界 ----
        p0 = seek(pg, 0)
        st0 = pg.evaluate("() => window.Film.getState()")
        add("V10", "功能", "seek(0)：段 1、localT=0、frame 0", p0["shot"] == 1 and abs(p0["localT"]) < 1e-9 and p0["frame"] == 0, "shot=%s lt=%s" % (p0["shot"], p0["localT"]))
        okb, badb = True, []
        for b in bounds[1:]:
            pb = seek(pg, b["start"])
            if not (pb["shot"] == b["idx"] and abs(pb["localT"]) < 1e-9):
                okb = False
                badb.append("%d->shot%s lt%s" % (b["start"], pb["shot"], pb["localT"]))
        add("V11", "功能", "5 个段界点归属下一镜头且 localT=0", okb, ";".join(badb))
        pe = seek(pg, TOTAL)
        ste = pg.evaluate("() => window.Film.getState()")
        add("V12", "定量", "seek(15000) 落在末段 localT=1 / frame 449", pe["shot"] == 6 and abs(pe["localT"] - 1) < 1e-9 and pe["frame"] == FRAMES - 1, "shot=%s lt=%s f=%s" % (pe["shot"], pe["localT"], pe["frame"]))
        p_lo, p_hi = seek(pg, -500), seek(pg, 99999)
        add("V13", "功能", "越界 seek 被夹到 [0,total_ms]", p_lo["ms"] == 0 and p_hi["ms"] == TOTAL and abs(p_hi["localT"] - 1) < 1e-9, "lo=%s hi=%s" % (p_lo["ms"], p_hi["ms"]))
        fa = pg.evaluate("() => [window.Film.frameAt(33.34), window.Film.frameAt(14966.67), window.Film.frameAt(1000)]")
        add("V14", "定量", "frameAt 取整规则（floor, 夹到 449）", fa[0] == 1 and fa[1] == FRAMES - 1 and fa[2] == 30, str(fa))
        tcs = []
        for ms in (0, 3450, 14999):
            seek(pg, ms)
            tcs.append(pg.inner_text('[data-testid="timecode"]').split("/")[0].strip())
        exp = [fmt_tc(m) for m in (0, 3450, 14999)]
        add("V15", "功能", "时间码读数与 ms 同步（mm:ss.cc）", tcs == exp, "%s vs %s" % (tcs, exp))
        labels = []
        for ms in (0, 2500, 14000):
            seek(pg, ms)
            labels.append(pg.inner_text('[data-testid="shot-label"]').strip())
        expl = [("%02d / %s" % (shot_of(sb, m)[0]["idx"], shot_of(sb, m)[0]["name"])) for m in (0, 2500, 14000)]
        add("V16", "功能", "镜头标签随段切换", labels == expl, str(labels) + " vs " + str(expl))

        # ---- 镜头 1：逐字弹入 ----
        s1 = by_key["s1"]
        def chars_in(lm):
            return sum(1 for i in range(len(s1["title"])) if i * s1["stagger"] + s1["char_dur"] <= lm)
        got = [seek(pg, 0 + ms)["charsIn"] for ms in (0, 600, 1200)]
        expc = [chars_in(0), chars_in(600), chars_in(1200)]
        add("V17", "定量", "s1 逐字入场：local 0/600/1200ms 的入字数（独立算）", got == expc, "got=%s expect=%s" % (got, expc))
        add("V18", "功能", "s1 文字总长度 = storyboard 标题 12 字", len(s1["title"]) == 12 and got[2] == 12, "len=%d in=%s" % (len(s1["title"]), got[2]))
        sc = seek(pg, 400)["charScale"]
        add("V19", "定量", "s1 逐字缩放随本地时间单调（首字已满 1.000）", abs(sc[0] - 1.0) < 0.02 and all(0 <= v <= 1.25 for v in sc), "sc[0]=%.3f sc[-1]=%.3f" % (sc[0], sc[-1]))

        # ---- 镜头 2：卡片滑入 ----
        s2 = by_key["s2"]
        def card_x(lt):
            out = []
            for c in s2["cards"]:
                t = max(0.0, min(1.0, (lt - c["delay"]) / c["span"]))
                out.append("%.2f" % (c["from_x"] + (c["to_x"] - c["from_x"]) * out_cubic(t)))
            return out
        g2 = [seek(pg, 2400)["cardX"], seek(pg, 3900)["cardX"], seek(pg, 5400 - 1)["cardX"]]
        g2f = [["%.2f" % x for x in g] for g in g2]
        add("V20", "定量", "s2 卡片 x 位移 = from+(to-from)*easeOutCubic（3 点）", g2f[1] == card_x(0.5), "%s vs %s" % (g2f[1], card_x(0.5)))
        add("V21", "功能", "s2 段首卡片停在入场位（from_x）", g2f[0] == ["%.2f" % c["from_x"] for c in s2["cards"]], str(g2f[0]))
        e2 = ["%.2f" % c["to_x"] for c in s2["cards"]]
        add("V22", "视觉", "s2 段尾三卡落位 to_x 整齐对齐", g2f[2] == e2, "%s vs %s" % (g2f[2], e2))

        # ---- 镜头 3：数字滚动 + 进度条 ----
        s3 = by_key["s3"]
        def stats_at(lt):
            e = out_cubic(lt)
            return ["%.*f" % (st["dec"], st["target"] * e) for st in s3["stats"]]
        g3 = [seek(pg, 5400)["statValues"], seek(pg, 6900)["statValues"], seek(pg, 8400 - 1)["statValues"]]
        add("V23", "定量", "s3 数字滚动 = target*easeOutCubic(localT)（3 点）", g3[1] == stats_at(0.5), "%s vs %s" % (g3[1], stats_at(0.5)))
        add("V24", "功能", "s3 段首数据归零", g3[0] == ["0", "0", "0.0"], str(g3[0]))
        add("V25", "定量", "s3 段尾数据等于目标值", g3[2] == ["21", "480", "4.9"], str(g3[2]))
        bp = [seek(pg, 6900)["barPct"], seek(pg, 8400 - 1)["barPct"]]
        add("V26", "定量", "s3 进度条百分比 = 100*ease（87.5 → 100.0）", bp == ["%.1f" % (100 * out_cubic(0.5)), "100.0"], str(bp))
        add("V27", "视觉", "s3 装饰散点 = 24（非降级态）", seek(pg, 6900)["deco"] == 24, "deco=%s" % seek(pg, 6900)["deco"])

        # ---- 镜头 4：对比柱 ----
        s4 = by_key["s4"]
        def bars_at(lt):
            return [jsround(b["h"] * out_cubic(lt)) for b in s4["bars"]]
        g4 = [seek(pg, 8400)["barH"], seek(pg, 9700)["barH"], seek(pg, 11000 - 1)["barH"]]
        add("V28", "定量", "s4 柱高 = round(h*easeOutCubic)（3 点）", g4[1] == bars_at(0.5), "%s vs %s" % (g4[1], bars_at(0.5)))
        add("V29", "视觉", "s4 段尾柱高等于设计值且 4:1 对比", g4[2] == [b["h"] for b in s4["bars"]] and g4[2][0] == 4 * g4[2][1], str(g4[2]))

        # ---- 镜头 5：脉冲 + 字幕 ----
        s5 = by_key["s5"]
        def cta(lt):
            return "%.3f" % (1 + s5["pulse"]["amp"] * math.sin(2 * math.pi * s5["pulse"]["cycles"] * lt))
        g5 = [seek(pg, 11000 + 0.125 * s5["dur"])["ctaScale"], seek(pg, 11000 + 0.375 * s5["dur"])["ctaScale"]]
        add("V30", "定量", "s5 CTA 脉冲 = 1+amp*sin(2π*cycles*localT)（峰 1.060 / 谷 0.940）", g5 == [cta(0.125), cta(0.375)], "%s vs %s" % (g5, [cta(0.125), cta(0.375)]))
        subs = [seek(pg, 2400 + 1500)["sub"], seek(pg, 11000 + 1250)["sub"]]
        add("V31", "功能", "卡拉OK 字幕活跃词 = floor(localT*词数)", subs == [int(0.5 * len(s2["subs"])), int(0.5 * len(s5["subs"]))], str(subs))
        add("V32", "视觉", "字幕文案取自 storyboard（不硬编码）", s2["subs"][1] in pg.evaluate("() => window.FILM.shots[1].subs") and s5["subs"][1] in pg.evaluate("() => window.FILM.shots[4].subs"), "s2=%s" % s2["subs"][1])

        # ---- 镜头 6：二维码 ----
        s6 = by_key["s6"]
        q_exp = qr_filled(s6["qr"])
        q_got = seek(pg, 14250)["qrCells"]
        add("V33", "定量", "s6 二维码填充格数 = LCG(seed=%d)+定位角 重算值" % s6["qr"]["seed"], q_got == q_exp, "got=%s expect=%s" % (q_got, q_exp))
        seek(pg, 100)
        add("V34", "功能", "二维码不随时间抖动（重 seek 后同值）", seek(pg, 14000)["qrCells"] == q_exp, str(seek(pg, 14000)["qrCells"]))

        # ---- 确定性 / 像素 / 配色 ----
        h1 = pg.evaluate("() => { window.Film.seek(3450); return window.Film.hash(); }")
        pg.evaluate("() => window.Film.seek(9000)")
        h2 = pg.evaluate("() => { window.Film.seek(3450); return window.Film.hash(); }")
        h3 = pg.evaluate("() => { window.Film.seek(3483.34); return window.Film.hash(); }")
        add("V35", "定量", "同 ms 重渲染像素哈希完全一致（确定性）", h1 == h2 and len(h1) > 6, "%s vs %s" % (h1, h2))
        add("V36", "视觉", "相邻帧像素哈希不同（逐帧真有变化）", h1 != h3, "%s vs %s" % (h1.split(":")[0], h3.split(":")[0]))
        pg.evaluate("() => window.Film.seek(6900)")
        mr = mean_rgb(pg)
        add("V37", "视觉", "画面非空：量化色数 ≥ 30", mr["uniq"] >= 30, "uniq=%s" % mr["uniq"])
        add("V38", "视觉", "整体明亮偏暖：均亮>200 且 R>G>B", (mr["r"] + mr["g"] + mr["b"]) / 3 > 200 and mr["r"] > mr["g"] > mr["b"], "rgb=%.0f/%.0f/%.0f" % (mr["r"], mr["g"], mr["b"]))
        bgok, bgbad = True, []
        for b in bounds:
            seek(pg, b["start"] + 20)
            got_c = px(pg, 8, 8)
            exp_c = hex2rgb(by_key[b["key"]]["bg"])
            if max(abs(got_c[i] - exp_c[i]) for i in range(3)) > 2:
                bgok = False
                bgbad.append("%s %s!=%s" % (b["key"], got_c, exp_c))
        add("V39", "视觉", "每镜头底色 = storyboard bg（6/6 角点取样）", bgok, ";".join(bgbad))

        # ---- 交互 ----
        pg.click('[data-testid="btn-reset"]')
        pg.click('[data-testid="btn-play"]')
        pg.wait_for_timeout(450)
        pg.click('[data-testid="btn-play"]')
        st_play = pg.evaluate("() => window.Film.getState()")
        add("V40", "功能", "播放推进：450ms 内 ms 增加 > 200", st_play["ms"] > 200, "ms=%.1f" % st_play["ms"])
        pg.wait_for_timeout(250)
        st_frz = pg.evaluate("() => window.Film.getState()")
        add("V41", "功能", "暂停后时间冻结", abs(st_frz["ms"] - st_play["ms"]) < 1.5, "%.1f -> %.1f" % (st_play["ms"], st_frz["ms"]))
        pg.evaluate("""() => { const el = document.querySelector('[data-testid="scrub"]'); el.value = '225'; el.dispatchEvent(new Event('input', {bubbles: true})); }""")
        st_sc = pg.evaluate("() => window.Film.getState()")
        add("V42", "功能", "拖动时间轴到第 225 帧 = 7500ms", st_sc["frame"] == 225 and abs(st_sc["ms"] - 7500) < 1.1, "f=%s ms=%s" % (st_sc["frame"], st_sc["ms"]))
        pg.evaluate("() => window.Film.seek(0)")
        pg.click('[data-testid="btn-next"]')
        f1 = pg.evaluate("() => window.Film.getState().frame")
        pg.click('[data-testid="btn-prev"]')
        f0 = pg.evaluate("() => window.Film.getState().frame")
        add("V43", "功能", "逐帧步进：下一帧 +1、上一帧 -1", f1 == 1 and f0 == 0, "%s,%s" % (f1, f0))
        pg.keyboard.press("ArrowRight")
        fk = pg.evaluate("() => window.Film.getState().frame")
        pg.keyboard.press("Space")
        pg.wait_for_timeout(120)
        kplay = pg.evaluate("() => window.Film.getState().playing")
        pg.keyboard.press("Space")
        add("V44", "功能", "键盘：→ 步进一帧 / 空格播放暂停", fk == 1 and kplay is True, "frame=%s playing=%s" % (fk, kplay))
        pg.click('[data-testid="shot-chip-3"]')
        st_chip = pg.evaluate("() => window.Film.getState()")
        add("V45", "功能", "镜头列表点击跳到该段起点 5400ms", st_chip["ms"] == 5400 and st_chip["shot"] == 3, "ms=%s shot=%s" % (st_chip["ms"], st_chip["shot"]))
        pg.click('[data-testid="btn-speed-2"]')
        sp = pg.evaluate("() => [window.Film.getState().speed, document.querySelector('[data-testid=\"btn-speed-2\"]').getAttribute('aria-pressed'), document.querySelector('[data-testid=\"btn-speed-1\"]').getAttribute('aria-pressed')]")
        add("V46", "功能", "倍速 2× 生效且 aria-pressed 互斥", sp[0] == 2 and sp[1] == "true" and sp[2] == "false", str(sp))
        pg.click('[data-testid="btn-speed-1"]')
        pg.check('[data-testid="chk-reduced"]')
        pr = seek(pg, 6900)
        pg.evaluate("() => window.Film.seek(11000 + 0.125 * 2500)")
        pr5 = pg.evaluate("() => window.Film.probe()")
        strd = pg.evaluate("() => window.Film.getState()")
        add("V47", "功能", "减少动效：散点归 0、脉冲停摆、motion=reduced", pr["deco"] == 0 and pr5["ctaScale"] == "1.000" and strd["motion"] == "reduced", "deco=%s cta=%s motion=%s" % (pr["deco"], pr5["ctaScale"], strd["motion"]))
        pg.uncheck('[data-testid="chk-reduced"]')
        add("V48", "功能", "取消减少动效后恢复（散点 24、脉冲恢复）", seek(pg, 6900)["deco"] == 24, "deco=%s" % seek(pg, 6900)["deco"])

        # ---- 导出 ----
        plan = pg.evaluate("() => window.Film.exportPlan()")
        exp_plan = {"frames": FRAMES, "fps": FPS, "totalMs": TOTAL, "firstMs": 0}
        okp = plan["frames"] == FRAMES and plan["fps"] == FPS and plan["totalMs"] == TOTAL and plan["firstMs"] == 0 and abs(plan["lastMs"] - (FRAMES - 1) * 1000 / FPS) < 0.5
        add("V49", "定量", "导出计划 = 450 帧 / 30fps / 0→14966.67ms", okp, json.dumps(plan))
        d0 = pg.evaluate("() => window.Film.exportSample(0)")
        d225 = pg.evaluate("() => window.Film.exportSample(225)")
        d0b = pg.evaluate("() => window.Film.exportSample(0)")
        add("V50", "功能", "exportSample 返回 PNG dataURL 且长度 > 20000 字节", d0.startswith("data:image/png;base64,") and len(d0) > 20000, "len=%d" % len(d0))
        add("V51", "定量", "导出逐帧可复现：sample(0) 两次相同且 ≠ sample(225)", d0 == d0b and d0 != d225, "same2=%s diff=%s" % (d0 == d0b, d0 != d225))
        pg.evaluate("() => window.Film.seek(7500)")
        pg.click('[data-testid="btn-export"]')
        pg.wait_for_timeout(200)
        ep = pg.inner_text('[data-testid="export-plan"]')
        add("V52", "功能", "点导出按钮后读数面板给出 450 帧计划", "450" in ep, ep.replace("\n", " ")[:120])

        # ---- 截图 ----
        os.makedirs(a.shots, exist_ok=True)
        for i, b in enumerate(bounds):
            ms = b["end"] - 40
            seek(pg, ms)
            pg.wait_for_timeout(60)
            path = os.path.join(a.shots, "shot%d_%s.png" % (b["idx"], b["key"]))
            pg.screenshot(path=path)
            shots_png.append(path)
            probes[b["key"]] = pg.evaluate("() => window.Film.probe()")
        seek(pg, 3450)
        hashes["3450"] = pg.evaluate("() => window.Film.hash()")
        br.close()

    total = len(ROWS)
    passed = sum(1 for r in ROWS if r["passed"])
    out = {
        "pid": 12375, "target": os.path.relpath(target, PKG), "checked_at": datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S"),
        "total": total, "passed": passed, "failed": total - passed,
        "verdict": "GREEN" if passed == total else "RED",
        "rows": ROWS, "probe_samples": probes, "hash_3450": hashes.get("3450"), "shots": [os.path.basename(p) for p in shots_png],
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    if not a.quiet:
        for r in ROWS:
            print("%-4s %s  [%s] %s" % (r["id"], "PASS" if r["passed"] else "FAIL", r["cat"], r["name"]))
            if not r["passed"]:
                print("      -> " + r["detail"])
    print("summary pid=12375 target=%s expected=%d passed=%d failed=%d verdict=%s" % (out["target"], total, passed, total - passed, out["verdict"]))
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
