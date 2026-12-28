# 06_variants · 对照件（等价实现 + 刻意违约）

六个变体都是 `03_reference/` 的完整副本，**只改 `src/film.js` 一处**（`index.html` / `src/data.js` /
`src/scenes.js` / `src/styles.css` 与参考成品逐字节相同），用来回答两个问题：

1. **断言是不是绑死了一套代码？** → `alt_1` 重写了 `film.js`（234 行 vs 251 行）和 `app.js`
   （102 行 vs 93 行），结构与命名都不同，但契约（`window.Film` 的方法、`getState()` 字段、
   `data-testid` 集合、公式）一致 → 仍 **52/52 GREEN**。证明考的是行为与数值，不是抄参考稿。
2. **断言真能抓住违约吗？** → `starter` + `m1`–`m4` 各注入一种**单点、真实会发生**的错误，
   每份都必须 **RED（exit 1，不抛异常）**，且红在全表预期的那几条上。

## 实测矩阵（2026-12-28，`bash evidence/run_evidence.sh` 复现）

| 变体 | 注入的改动 | 实测 | RED 断言（12 / 4 / 2 / 2 / 2 条） |
|---|---|---|---|
| `03_reference` | —（参考成品） | **52/52 GREEN** exit 0 | — |
| `alt_1` | 重写 `film.js` + `app.js`（等价另一套实现） | **52/52 GREEN** exit 0 | — |
| `starter` | 骨架版：段界写反、卡片/数字/柱高/进度条/字幕/导出计划都还是占位 | **40/52 RED** exit 1 | V11 V20 V21 V23 V24 V26 V28 V31 V45 V47 V49 V52 |
| `m1_boundary` | 段界归属写反：`if (ms < acc+dur)` → `if (ms <= acc+dur)` | **48/52 RED** exit 1 | V11 V21 V24 V45 |
| `m2_linear_count` | 数字滚动与进度条改线性：`EASE.outCubic(lt)` → `lt` | **50/52 RED** exit 1 | V23 V26 |
| `m3_export_offbyone` | 导出计划少一帧：`frames: FRAMES` → `FRAMES-1`（449） | **50/52 RED** exit 1 | V49 V52 |
| `m4_qr_fixed` | 二维码种子写死：`var r = q.seed` → `var r = 7`（填 222 而非 234） | **50/52 RED** exit 1 | V33 V34 |

每份原始输出：`evidence/verify_<name>.txt`（含 `date -Is` 与 `exit=`），JSON：`evidence/verify_<name>.json`。

## 逐份说明

- **starter** —— 一个没做完的学生稿长什么样：能打开、能播放、画面能出，但段界归上一段、
  卡片没算位移、数字不滚动、柱高不按缓动、字幕不随词亮、导出计划帧数对不上。它证明
  「能跑 ≠ 达标」：`exit 1` 但**不抛异常**，红得干净。
- **m1_boundary** —— 最容易犯的 off-by-one：`<=` 让 2400ms 归到第 1 段末（localT=1），
  于是段界 5 点全错、段首读到的也是上一段末态（V21/V24 连带红）、镜头列表跳转读到 5400ms 仍归段 2。
- **m2_linear_count** —— 数值看着"在动"，但不是设计的缓动：半程读数 10.5 而非 18.375，
  进度条半程 50 而非 87.5。这条守的是「定量」组的命门：慢慢对上不算对。
- **m3_export_offbyone** —— 导出少一帧，ffmpeg 合成直接短 33.33ms；面板读数 449 与按钮口径对不上。
- **m4_qr_fixed** —— 换种子后填格数从 234 变 222，且失去「按种子可复现」的承诺（V34 连红）。

## 怎么复跑单个变体

```bash
cd ~/work/b5/won/12375/pkg
python3 04_rubric/check_reference.py --target 06_variants/m2_linear_count --shots /tmp/shots_m2
echo $?    # 期望 1
```
