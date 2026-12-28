# 12375 · B1 代码生成视频 · 社交短视频 · 专家

**题名**：半坡滑板（长沙）· 15 秒 ollie 招生短视频 —— 720×1280 @30fps 的**可计算时间轴**视频生成器

一句话题面：给一条 15 秒竖屏招生短片（6 段：2400/3000/3000/2600/2500/1500 ms，共 450 帧），
用 **HTML + Canvas 2D 代码**把它画出来，且每一段的逐字入场、卡片位移、数字滚动、柱高、CTA 脉冲、
二维码格数都**按公式可复算**，能 seek 到任意毫秒、逐帧步进、导出 450 帧计划与单帧 PNG。
评分不看嘴：52 条断言 + 22 行 rubric / 100 分。

## 包里有什么

```
01_requirement/原始需求.md     委托来件（三轮演进）+ 5 条验收口径 ↔ rubric 逐条对照
02_inputs/storyboard.json      ★ 数值真源（6 段时长/文案/坐标/色板/二维码种子）
02_inputs/参考图/*.png          6 张示意关键帧（Pillow 画的版式参考，非渲染截图）
02_inputs/REPRO.md              素材怎么来、怎么复现、哪些字段能改
02_inputs/tools/gen_inputs.py   json → src/data.js（+参考图）确定性生成器，--check 校验一致
03_reference/                   ★ 参考成品：零依赖 HTML+Canvas，file:// 直接可开（52/52 GREEN）
03_reference/BUILD.md           启动天梯、页面交互与 rubric 对照、合成命令
04_rubric/rubric.md             ★ 评分表：22 行 / 100 分（视觉 25 + 功能 35 + 定量 40）
04_rubric/check_reference.py    ★ 验收器：只读契约、独立重算期望值、52 条断言
05_license/LICENSE + 来源说明.md MIT + 逐项来源与合规自查
06_variants/README.md + alt_1 + starter + m1–m4（等价实现 GREEN / 单点违约 RED）
evidence/                       verify_*.txt/json（带 date -Is 与 exit=）、shots/*.png、run_evidence.sh
source-manifest.json            逐文件 bytes + sha256
verify_sources.py               清单 ↔ 磁盘 双向校验
RUN_LOG.md                      本轮实测矩阵与取证说明
```

## 四条命令

```bash
cd ~/work/b5/won/12375/pkg

# 1) 一键复跑 7 个目标（约 1 分钟，逐个落 evidence/verify_<name>.txt）
bash evidence/run_evidence.sh

# 2) 只跑参考成品
python3 04_rubric/check_reference.py --quiet     # 期望 passed=52 failed=0 verdict=GREEN, exit 0

# 3) 数值真源一致性（json ↔ data.js ↔ 参考图）
python3 02_inputs/tools/gen_inputs.py --check    # 期望 exit 0

# 4) 来源清单自校验
python3 verify_sources.py                        # 期望 missing=0 mismatch=0 extra=0
```

验收器需要 Python 3.9+ 与 Playwright(Chromium)；参考成品本身**零依赖**，双击 `03_reference/index.html` 即可。

## 四态结果（2026-12-28 实跑）

| 目标 | 期望 | passed/52 | verdict | 原始输出 |
| --- | --- | --- | --- | --- |
| `03_reference` | GREEN | 52 | GREEN | `evidence/verify_reference.txt` |
| `06_variants/alt_1` | GREEN | 52 | GREEN | `evidence/verify_alt_1.txt` |
| `06_variants/starter` | RED | 40 | RED | `evidence/verify_starter.txt` |
| `06_variants/m1_boundary` | RED | 48 | RED | `evidence/verify_m1_boundary.txt` |
| `06_variants/m2_linear_count` | RED | 50 | RED | `evidence/verify_m2_linear_count.txt` |
| `06_variants/m3_export_offbyone` | RED | 50 | RED | `evidence/verify_m3_export_offbyone.txt` |
| `06_variants/m4_qr_fixed` | RED | 50 | RED | `evidence/verify_m4_qr_fixed.txt` |

复跑：`bash evidence/run_evidence.sh`（7 个目标串行、约 1 分钟，重写 `evidence/verify_*.{txt,json}`
与 `evidence/shots/*.png`）。退出码口径：GREEN=0，RED=1；五个 RED 都是**断言 FAIL 后正常退出**，
没有抛异常（starter 12 条红、m1 4 条、m2/m3/m4 各 2 条）。

## 判分口径（22 行 / 100 分）

| 组 | 分值 | 行 | 守什么 |
|---|---|---|---|
| 视觉 | 25 | R01–R04 | 画幅与安全区、六段底色与明亮暖色主题、关键帧落位、逐帧真变化 |
| 功能 | 35 | R05–R13 | 自包含零错、段界与 seek、读数同步、段首态与字幕节奏、二维码稳定、播放/暂停/时间轴、逐帧与键盘、倍速与减少动效、导出与面板 |
| 定量 | 40 | R14–R22 | 数值真源与 450 帧、段界点 localT、逐字公式、卡片位移、滚动与进度条、柱高 4:1、CTA 脉冲、二维码 234 格、导出行数与像素哈希 |

52 条断言分布：视觉 11 + 功能 24 + 定量 17。逐行「是/否」判据与断言 ID 对应见
`04_rubric/rubric.md`；可执行版本是 `04_rubric/check_reference.py`（`--quiet` 只打 summary，
`--target` 换对象，`--out` 落 JSON）。

## 交付物契约（一句话版）

页面必须暴露 `window.Film`（`init/seek/draw/getState/probe/play/pause/setSpeed/setReduced/
exportPlan/exportSample/frames/fps/totalMs`），DOM 必须有 `data-testid` 的播控与读数控件
（`btn-play` / `scrub` / `btn-prev` / `btn-next` / `shot-list` / `shot-label` / `timecode` /
`btn-speed-1|2` / `chk-reduced` / `btn-export` / `export-plan`），口径细节见
`01_requirement/原始需求.md` 第 4–5 节。

## 许可

MIT（`05_license/LICENSE`），并授权用于 AI 模型训练与评测。素材全部自产，无第三方图片/字体/库/
数据集；无真实经营数据、无有效凭证，二维码为不可扫占位图（详见 `05_license/来源说明.md`）。
