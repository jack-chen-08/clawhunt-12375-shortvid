# 评分表 · 12375（B1 代码生成视频 · 社交短视频 · 专家）

题名：**半坡滑板（长沙）· 15 秒 ollie 招生短视频 · 720×1280 @30fps 代码生成器**

- 满分 **100**：视觉 25 + 功能 35 + 定量 40；共 **22 行**判据，每行只答「是 / 否」。
- 每一行都写了「怎么判」——判据落到 `04_rubric/check_reference.py` 的断言号（V01–V52 共 52 条），
  跑一次 `python3 04_rubric/check_reference.py` 即得全部行的是/否。**V 号全绿 = 100 分**。
- 参考成品实测：**52 / 52 通过，exit 0**（`evidence/verify_reference.txt`）。

## 一、视觉 25 分

| 行 | 分 | 判据（是/否） | 怎么判 | 断言号 |
|---|---|---|---|---|
| R01 画幅与视口 | 6 | 画布内在尺寸恰为 720×1280（9:16），显示框不拉伸（±1px），1280×860 视口下页面无滚动溢出 | 读 `canvas.width/height` 与 `getBoundingClientRect`；比 `scrollWidth<=innerWidth` | V03 V04 V05 |
| R02 画面基调 | 7 | 画面非空（量化色数 ≥ 30）、整体明亮偏暖（平均亮度 > 200 且 R>G>B）、六个镜头各自的底角取样色 = 分镜表 `bg` | 定格各段中点，截画布算直方图与均值；四角 8×8 采样比色 | V37 V38 V39 |
| R03 关键帧落位 | 6 | s2 三卡收在 `to_x=60` 整齐对齐；s4 末帧两柱高 = 420 / 105 且首柱恰为次柱 4 倍 | `Film.probe()` 取 `cardX` / `barH`，比设计值 | V22 V29 |
| R04 逐帧变化与图形元素 | 6 | 相邻帧像素哈希不同（不是静止画）；非降级态装饰散点 = 24；s5 字幕文案取自分镜表而非硬编码 | 比对相邻 ms 的 `Film.hash()`，读 `probe().deco` / `probe().sub` | V36 V27 V32 |

## 二、功能 35 分

| 行 | 分 | 判据（是/否） | 怎么判 | 断言号 |
|---|---|---|---|---|
| R05 自包含零错 | 3 | 全程 0 条 console error / 0 条 pageerror；0 个外部网络请求（`file://` 直接可跑） | 挂 console / pageerror / request 监听器计数 | V01 V02 |
| R06 镜头表与 seek | 5 | `Film` 报 6 段，键与名称与分镜表一致；`seek(0)` → 段 1 / localT 0 / frame 0；5 个段界点归**下一**镜头且 localT=0；越界 seek 被夹到 [0,15000] | 逐点 `seek` 后读 `getState()`/`probe()` | V07 V10 V11 V13 |
| R07 读数同步 | 4 | 时间码恒等 `mm:ss.cc`（0 / 3450 / 14999 ms 三点）；镜头标签随段切换（`01 / 开场钩子`）；s1 标题 12 字 | 读 `[data-testid=timecode]` `[data-testid=shot-label]` 与 `probe().charsIn` | V15 V16 V18 |
| R08 段首态与字幕节奏 | 4 | s2 段首卡片停在入场位 `from_x=792`；s3 段首三个数字归零；s5 卡拉OK活跃词 = `floor(localT*词数)` | `seek(段起点)` 后读 `cardX` / `statValues` / `sub` | V21 V24 V31 |
| R09 二维码稳定 | 2 | s6 二维码重 seek 后填充格数不变（不随时间为随机数抖动） | 同 ms 两次采样比 `qrCells` | V34 |
| R10 播放与时间轴 | 5 | `play()` 450ms 内 `ms` 增加 > 200；`pause()` 后 `ms` 冻结；时间轴拖到第 225 帧 = 7500ms | 真等 450ms 比 `getState().ms`；读 scrub 值 | V40 V41 V42 |
| R11 步进与键盘 | 4 | 下一帧 +1、上一帧 −1；键盘 `→` 步进一帧、空格播放/暂停；点镜头列表跳到该段起点（s3 = 5400ms） | 点按钮/发按键后读 `frame` / `ms` | V43 V44 V45 |
| R12 倍速与减少动效 | 4 | 2× 档 `aria-pressed` 与 1× 互斥（只亮一档）；开「减少动效」后散点归 0、CTA 脉冲停摆、`motion=reduced`；关掉恢复 | 读属性与 `getState()`，开关各测一次 | V46 V47 V48 |
| R13 导出 | 4 | `exportSample(k)` 返 `data:image/png;base64,` 且长 > 20000 字节；点导出按钮后读数面板给出「450 帧」计划 | 调 API 读前缀与长度；读 `[data-testid=export-plan]` | V50 V52 |

## 三、定量 40 分（逐位对表，不接受「大概像」）

| 行 | 分 | 判据（是/否） | 怎么判 | 断言号 |
|---|---|---|---|---|
| R14 数值真源 | 8 | `data.js` 段时长 = `storyboard.json`（[2400,3000,3000,2600,2500,1500]）；求和 = 15000；总帧数 = `total_ms/1000*fps` = 450；`frameAt` = `floor` 且夹到 449 | 由 `storyboard.json` 独立重算后比 `Film.frames/fps/totalMs` 与 `frameAt(33.34/14966.67/1000)` | V06 V08 V09 V14 |
| R15 末帧 | 2 | `seek(15000)` → 末段、localT=1、frame 449 | 读 `probe()` | V12 |
| R16 s1 逐字入场 | 5 | local 0/600/1200ms 的入字数 = 独立算的 `#{i*80+240<=localMs}`；首字缩放已满 1.000 且全体 ∈[0,1.25] | 独立公式重算比 `charsIn` / `charScale` | V17 V19 |
| R17 s2 卡片位移 | 4 | `x = from+(to−from)*easeOutCubic(localT)`，三点（段首/半程/段尾）逐位对 | 独立重算比 `cardX`（两位小数） | V20 |
| R18 s3 滚动与进度条 | 6 | 数字 = `target*easeOutCubic(localT)`（21 / 480 / 4.9，1 位小数）；进度条百分比 = `100*ease`（半程 87.5 → 段尾 100.0） | 独立重算比 `statValues` / `barPct` | V23 V25 V26 |
| R19 s4 柱高 | 3 | `round(h*easeOutCubic(localT))`，三点逐位对，段尾 = [420,105] | 独立重算比 `barH` | V28 |
| R20 s5 CTA 脉冲 | 3 | `ctaScale = 1+amp*sin(2π*cycles*localT)`，amp 0.06 / cycles 2，峰 1.060 谷 0.940 | `seek(localT=0.125/0.375)` 读 `ctaScale` | V30 |
| R21 s6 二维码 | 4 | 21×21 格的填充数 = `LCG(seed=12375, a=48271, m=2147483647)` 判 `r%100<45` + 三个 7×7 定位角，独立重算 = 234 格（定位角 99 + 随机 135，随机共抽 294 次） | 独立重算比 `probe().qrCells` | V33 |
| R22 确定性与导出计划 | 5 | 同 ms 重渲染像素哈希完全一致；`exportPlan()` = 450 帧 / 30fps / firstMs 0 / lastMs 14966.67 / stepMs 33.33 / size [720,1280]；`sample(0)` 两次相同且 ≠ `sample(225)` | 比 `Film.hash()` / `exportPlan()` / `exportSample()` 返回串 | V35 V49 V51 |

## 四、判分与扣分红线

1. 每行是 **二值**：全绿得该行分，任一条断言红则整行 0 分（不按条数折算比例）。
2. `check_reference.py` 退出码为 0 ⟺ 52 条全过 ⟺ 100 分；退出码 1 时按上表扣对应行分。
3. 交付物若删改 `04_rubric/check_reference.py` 的断言（放松阈值、跳过条数），本表分值不成立，
   该交付视为不合格——判定必须能被第三方用同一脚本复跑。
4. 缺件红线（不扣分，直接不予接收）：无 `03_reference/` 可运行成品、无 rubric、无来源授权说明、
   参考成品需联网或需构建才能跑。

## 五、反例（必须红，用于校准判分松紧）

| 变体 | 发生了什么 | 应红在哪 | 实测 |
|---|---|---|---|
| `06_variants/starter` | 只搭骨架：段界归属错、卡片/数字/进度条未按公式 | V11 V20 V21 V23 V24 V26 + 6 条 | 40/52 RED |
| `06_variants/m1_boundary` | 段界归上一段（`ms<=acc+dur` 写反）| V11 V21 V24 V45 | 48/52 RED |
| `06_variants/m2_linear_count` | 数字与进度条用线性代替 easeOutCubic | V23 V26 | 50/52 RED |
| `06_variants/m3_export_offbyone` | 导出计划少一帧（449 而非 450）| V49 V52 | 50/52 RED |
| `06_variants/m4_qr_fixed` | 二维码种子写死 7（不按 `storyboard.json` 的 12375 重算，填 222 格而非 234）| V33 V34 | 50/52 RED |
| `06_variants/alt_1` | 另一套等价实现（不同代码结构、同契约）| 全绿 | 52/52 GREEN |

> alt_1 与 m1–m4 是「同契约不同实现」与「单点违约」的对照件：前者证明断言不绑死某一套代码，
> 后者证明每条断言真的能抓住对应违约。判据详见 `04_rubric/check_reference.py` 与
> `06_variants/README.md`。
