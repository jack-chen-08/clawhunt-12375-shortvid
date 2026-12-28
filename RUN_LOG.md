# RUN_LOG · pid 12375（B1 代码生成视频 · 社交短视频 · 专家）

- 实跑时间：2026-12-28 21:30–21:36（+08:00），本机 WSL，Python 3.13.18 + Playwright(Chromium)，
  视口 1280×860，页面以 `file://` 直接打开（不起 http 服务）。
- 参考成品零依赖（无 node_modules，无 CDN，无外部字体/图片），只有**验收器**要 Playwright。
- 所有原始输出落 `evidence/verify_<name>.txt`，文件头带 `### date=`、文件尾带 `### exit=`；
  截图落 `evidence/shots/`。

## 1. 七目标实测矩阵（`bash evidence/run_evidence.sh`）

| # | 目标 | 期望 | passed/52 | verdict | exit | 原始输出 |
|---|---|---|---|---|---|---|
| 1 | `03_reference` | GREEN | 52 | GREEN | 0 | `evidence/verify_reference.txt` |
| 2 | `06_variants/alt_1` | GREEN | 52 | GREEN | 0 | `evidence/verify_alt_1.txt` |
| 3 | `06_variants/starter` | RED | 40 | RED | 1 | `evidence/verify_starter.txt` |
| 4 | `06_variants/m1_boundary` | RED | 48 | RED | 1 | `evidence/verify_m1_boundary.txt` |
| 5 | `06_variants/m2_linear_count` | RED | 50 | RED | 1 | `evidence/verify_m2_linear_count.txt` |
| 6 | `06_variants/m3_export_offbyone` | RED | 50 | RED | 1 | `evidence/verify_m3_export_offbyone.txt` |
| 7 | `06_variants/m4_qr_fixed` | RED | 50 | RED | 1 | `evidence/verify_m4_qr_fixed.txt` |

退出码口径：GREEN=0，RED=1。**五个 RED 全部是断言 FAIL 后正常退出（7 份文件里 `Traceback` 计数 = 0）**，
不是脚本崩溃——starter / m1 的边界口径由 `_norm` 兜住，不会抛异常。

## 2. 红在哪（每条都指到 rubric 行）

| 目标 | 红断言 | 原因（一行） | 覆盖 rubric |
|---|---|---|---|
| `starter` | V11 V20 V21 V23 V24 V26 V28 V31 V45 V47 V49 V52（12） | 骨架版：段界用 `<=` 且不驱动动画，卡片/滚动/柱高/脉冲/导出计划都是占位 | R06 R08 R17–R22 |
| `m1_boundary` | V11 V21 V24 V45（4） | 段界写成 `ms <= acc + dur`：界点 5400ms 仍归 s2，段首态读到 localT=1 | R06 R08 R11 |
| `m2_linear_count` | V23 V26（2） | 数字滚动/进度条改线性（半程 10.5 而非 18.375、50% 而非 87.5%） | R18 |
| `m3_export_offbyone` | V49 V52（2） | 导出计划少一帧（449 帧 / 0→14966.67ms 变 448 项） | R22 |
| `m4_qr_fixed` | V33 V34（2） | 二维码种子写死 7（填 222 格）而不是按 storyboard 的 12375 重算（234 格） | R09 R21 |

`alt_1` 是**另一套实现**（`film.js` 换写法、功能等价），52/52 绿——证明断言绑的是契约，不是某一份代码。

## 3. 截图取证（`evidence/shots/`）

`check_reference.py` 跑参考成品时用 Playwright 对画布截图，取每段中点 ms：

| 文件 | 段 | 取帧 ms | 字节 |
|---|---|---|---|
| `shot1_s1.png` | s1 开场钩子 | 1200 | 109171 |
| `shot2_s2.png` | s2 三个卖点 | 3900 | 116341 |
| `shot3_s3.png` | s3 数据滚动 | 6900 | 115288 |
| `shot4_s4.png` | s4 前后对比 | 9700 | 116791 |
| `shot5_s5.png` | s5 报价卡 | 12250 | 117623 |
| `shot6_s6.png` | s6 结尾字标 | 14250 | 115538 |

浏览器在本轮**可用**，6 张都是本次 7 目标实跑时新截的（不是复用旧图，也不是
`02_inputs/参考图/` 那 6 张 Pillow 示意图）。
`evidence/verify_reference.json` 是同一趟的机读结果（52 行，含 id/cat/name/ok/detail）。

## 4. 数值真源一致性

```
$ python3 02_inputs/tools/gen_inputs.py --check     # exit 0
```
校验 storyboard.json ↔ 03_reference/src/data.js ↔ 02_inputs/参考图 三处一致（段时长序列、
累计界点、二维码 234 格）。6 个变体的 `src/data.js` 与参考成品逐字节相同——变体只能改 `film.js`。

## 5. 清单自校验

```
$ python3 verify_sources.py        # 见 evidence/verify_sources.txt
```
`source-manifest.json` 逐文件 bytes + sha256（由 `finish_pkg.py --pid 12375` 生成），
`verify_sources.py` 做「缺文件 / 改字节 / 多文件」三向核对，期望 `missing=0 mismatch=0 extra=0`。

## 6. 收尾说明（如实记）

- `finish_pkg.py --pid 12375` 已跑（rc=0），产出 `source-manifest.json` + `verify_sources.py`。
  它自动拼的 README 四态表 / RUN_LOG 骨架是照 20414 那族（`04_verifier/run_all.sh`、`patch_chain`、
  `build_ladder`）写的，本题没有这些件，所以**README 的「四态结果」段与整份 RUN_LOG 已按本题
  `04_rubric` 的 7 目标实测结果重写**；manifest 随后重算，再跑 `verify_sources.py` 复核。
- 包壳补齐：`01_requirement/原始需求.md`（三轮演进 + 5 条验收口径逐条对到 rubric 行）、
  `04_rubric/rubric.md`（22 行 / 100 分）、`05_license/LICENSE` + `来源说明.md`、
  `02_inputs/REPRO.md`、`03_reference/BUILD.md`、`06_variants/README.md`、`README.md`、`.gitignore`。
- `01_requirement` 里 5 条验收口径 ↔ rubric 的对照表写在需求文档第 5 节，逐条给了行号与断言 ID。

## 7. 没做的事（已知缺口）

- **没有合成 mp4**。本包的验收对象是「可计算时间轴 + 450 帧导出计划 + 单帧 PNG」，不含视频编码；
  `03_reference/BUILD.md` 给了 ffmpeg 合成命令，需要本机有 ffmpeg，本轮未跑，不写进结论。
- 没有真机/移动端视口测试，只在 1280×860 验收视口（V03–V05 覆盖画幅与不溢出）。
- 二维码是 LCG 占位图（不可扫，按需求就是占位），未接入任何真实链接。
