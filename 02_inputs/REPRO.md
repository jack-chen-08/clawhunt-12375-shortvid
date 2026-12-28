# REPRO.md · 输入素材怎么来的、怎么复现

## 目录

```
02_inputs/
├─ storyboard.json            # ★ 唯一真源：6 段时长/文案/坐标/数值/色板/二维码参数
├─ tools/gen_inputs.py        # 生成器：json → src/data.js（+ 可选重画 参考图/），纯确定性无随机
└─ 参考图/frame_s{1..6}_*.png # 6 张示意关键帧（Pillow 按 json 画的版式参考，非渲染截图）
```

## 生成 / 校验

```bash
cd ~/work/b5/won/12375/pkg
python3 02_inputs/tools/gen_inputs.py            # 生成 src/data.js 与 参考图/*.png
python3 02_inputs/tools/gen_inputs.py --check    # 只校验一致性（json ↔ data.js ↔ 参考图），期望 exit 0
```

`--check` 检的是三处数值/几何一致：段时长序列、累计界点、二维码填充格数；任何一处被改得不一致就报错。

## storyboard.json 里有什么（改动点一览）

| 字段 | 值 | 谁用它 |
|---|---|---|
| `canvas` / `fps` / `total_ms` | 720×1280 / 30 / 15000 | 全片；帧数 = 450（rubric R14） |
| `safe` | top 96 / bottom 96 / side 48 | 各镜头排版安全区（R01） |
| `palette` | paper `#FFF7EA`、cream `#FFF1DC`、sand `#FDEBC8`、peach `#FFE9D2`、ink `#2E2A24`、coral `#F2825B`、amber `#F6B93B`、sage `#6FA88C`、white/mute | 明亮暖色主题（R02/R37–V39）|
| `shots[0]` 开场钩子 | 2400ms，ease outBack，标题「15 秒学会 ollie」12 字逐字入场（stagger 80ms / char_dur 240ms），3 条信息条 360×22 / 240×22 / 150×22 | R16 / R04 |
| `shots[1]` 三个卖点 | 3000ms，3 张卡片 792→60、y 250/470/690、delay 0/0.12/0.24、span 0.42 | R17 / R03 |
| `shots[2]` 数据滚动 | 3000ms，21 天 / 480 位 / 4.9 分，进度条 barY=1160 | R18 |
| `shots[3]` 前后对比 | 2600ms，自学 12h→420px、系统练 3h→105px，baseline_y=1000 | R19 / R03 |
| `shots[4]` 报价卡 | 2500ms，¥299 起，CTA「领首月体验」amp 0.06 / cycles 2，卡拉OK字幕 | R20 / R08 |
| `shots[5]` 结尾 | 1500ms，字标 + 二维码 grid 21 / seed 12375 / fill_pct 45（填 234 格）+ CTA | R21 / R09 |

## 参考图的定位（说清楚，别误会）

`02_inputs/参考图/*.png` 是**给做的人看的版式示意图**——由 `gen_inputs.py` 用 Pillow 按
`storyboard.json` 画的 6 张关键帧（各取该段中点 ms：1200 / 3900 / 6900 / 9700 / 12250 / 14250）。
它们**不是** `03_reference` 的实际渲染截图；真实渲染截图在 `evidence/shots/`，由
`check_reference.py` 用 Playwright 打开参考成品截画布得到（见 `evidence/verify_reference.txt`）。

## 数值真源纪律

代码里不许再抄一遍数值（rubric R14/R04）：`03_reference/src/data.js` 是生成物，
`06_variants/*` 的 `data.js` 与参考成品逐字节相同——所以变体只能改 `film.js`，改不了数值。
