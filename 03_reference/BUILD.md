# BUILD.md · 参考成品怎么跑起来

## 需要什么

- 一个现代浏览器（Chrome / Edge / Chromium / Safari 16+）。**不需要** Node、npm、打包器、联网、服务器。
- 本包代码零依赖：`index.html` 用 `<script src="src/...">` 直接加载，`file://` 协议可用。
- 只有跑验收脚本时需要 Python 3.9+ 与 Playwright（Chromium）。

## 三步启动

```bash
# 1) 直接打开（最省事）
xdg-open ~/work/b5/won/12375/pkg/03_reference/index.html     # WSL
#   ←→ 或 Windows: 双击 03_reference\index.html

# 2) 想用本地静态服务器（可选，行为一致）
cd ~/work/b5/won/12375/pkg/03_reference && python3 -m http.server 8099
#   浏览器开 http://127.0.0.1:8099/

# 3) 跑验收（自动开浏览器、逐条断言、必要时落截图）
cd ~/work/b5/won/12375/pkg
python3 04_rubric/check_reference.py            # 期望 52/52 passed, exit 0
```

## 目录与各文件职责

```
03_reference/
├─ index.html        # 页面骨架：舞台 canvas、时间轴、镜头列表、倍速/减少动效开关、导出面板
├─ src/styles.css    # 明亮暖色主题（米黄底 / 珊瑚橙 / 琥珀 / 灰绿 / 深墨字）
├─ src/data.js       # ⚠ 由 02_inputs/tools/gen_inputs.py 从 storyboard.json 生成的常量表
├─ src/film.js       # 时间轴引擎：段表、seek、缓动、逐段探针、二维码 LCG、导出计划、像素哈希
├─ src/scenes.js     # 6 个镜头的绘制函数（纯 Canvas 2D 图元，无外部图片/字体文件）
└─ src/app.js        # 交互层：播放/暂停、逐帧步进、键盘、倍速、减少动效、导出按钮与读数
```

**唯一真源是 `02_inputs/storyboard.json`**（rubric R14/R04 的要求）。要改文案/时长/坐标/色板：

```bash
cd ~/work/b5/won/12375/pkg
python3 02_inputs/tools/gen_inputs.py            # 重写 src/data.js（并可选重画 参考图/）
python3 02_inputs/tools/gen_inputs.py --check    # 只校验 json ↔ data.js ↔ 参考图 一致，不写盘
python3 04_rubric/check_reference.py --quiet     # 再验一遍：52/52
```

> `src/data.js` 是生成物，**手改会被下一次生成覆盖**；改数值请改 `storyboard.json`。

## 页面怎么用（对照 rubric）

- 时间轴：拖到任意毫秒，读数 `mm:ss.cc` + 当前镜头标签 `01 / 开场钩子`（R07）。
- 段界：5 个界点归**下一**段（2400 / 5400 / 8400 / 11000 / 13500 ms），界点读到 localT=0（R06）。
- 逐帧：`上一帧` / `下一帧` 各 ±1 帧（33.33ms），键盘 `→` 步进、空格播放/暂停（R11）。
- 镜头列表：点任意一行跳到该段起点（s3 = 5400ms）（R11）。
- 倍速：1× / 2×，当前档 `aria-pressed="true"`（R12）；「减少动效」开关 → 散点归 0、CTA 脉冲停摆（R12）。
- 导出：点「导出」出计划（450 帧 / 30fps / 0→14966.67ms / 步进 33.33ms / 720×1280），
  控制台 `Film.exportSample(225)` 取单帧 `data:image/png;base64,...`（R13/R22）。

## 合成成片（参考，不在本包跑）

```bash
# 取 450 帧 PNG 再合成（示意；sample() 返回 dataURL，按需落盘命名 0000.png…0449.png）
ffmpeg -y -framerate 30 -start_number 0 -i frames/%04d.png \
       -vf "format=yuv420p" -c:v libx264 -crf 18 -movflags +faststart out_15s_720x1280.mp4
```

## 依赖与许可

零第三方依赖（无 npm、无 CDN、无外部字体/图片）。代码 MIT，见 `05_license/LICENSE`；
来源与授权逐项取证见 `05_license/来源说明.md`。

## 已知环境注意

- 验收脚本用 Playwright；本机是 WSL，Chromium 走 `executable_path`（系统 Chrome 或 Playwright 自带
  均可）。若 `check_reference.py` 报找不到浏览器，先 `python3 -m playwright install chromium`。
- 视口固定 1280×860（`VIEWPORT`），页面在此尺寸下 `scrollWidth <= innerWidth`（R01 的 V05）；
  缩放到「贴合窗口」时显示框仍保持 720:1280 比例（V04）。
