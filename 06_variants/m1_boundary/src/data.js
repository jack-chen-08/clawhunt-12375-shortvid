/* 由 02_inputs/tools/gen_inputs.py 从 storyboard.json 生成，请勿手改。*/
window.FILM = {
  "pid": 12375,
  "slug": "halfslope-skate-15s",
  "brand": {
    "zh": "半坡滑板",
    "en": "HALFSLOPE SKATE",
    "city": "长沙"
  },
  "canvas": {
    "w": 720,
    "h": 1280
  },
  "fps": 30,
  "total_ms": 15000,
  "safe": {
    "top": 96,
    "bottom": 96,
    "side": 48
  },
  "palette": {
    "paper": "#FFF7EA",
    "cream": "#FFF1DC",
    "sand": "#FDEBC8",
    "peach": "#FFE9D2",
    "ink": "#2E2A24",
    "coral": "#F2825B",
    "amber": "#F6B93B",
    "sage": "#6FA88C",
    "white": "#FFFFFF",
    "mute": "#8A7F6C"
  },
  "shots": [
    {
      "key": "s1",
      "idx": 1,
      "name": "开场钩子",
      "dur": 2400,
      "ease": "outBack",
      "bg": "#FFF1DC",
      "accent": "#F2825B",
      "title": "15 秒学会 ollie",
      "stagger": 80,
      "char_dur": 240,
      "band": {
        "y0": 780,
        "h": 180
      },
      "bars": [
        {
          "w": 360,
          "h": 22,
          "y": 1010
        },
        {
          "w": 240,
          "h": 22,
          "y": 1058
        },
        {
          "w": 150,
          "h": 22,
          "y": 1106
        }
      ]
    },
    {
      "key": "s2",
      "idx": 2,
      "name": "三个卖点",
      "dur": 3000,
      "ease": "outCubic",
      "bg": "#FFF7EA",
      "accent": "#F6B93B",
      "cards": [
        {
          "label": "板面",
          "sub": "7 层加枫",
          "from_x": 792,
          "to_x": 60,
          "y": 250,
          "w": 600,
          "h": 190,
          "delay": 0.0,
          "span": 0.42
        },
        {
          "label": "轮子",
          "sub": "52mm 高回弹",
          "from_x": 792,
          "to_x": 60,
          "y": 470,
          "w": 600,
          "h": 190,
          "delay": 0.12,
          "span": 0.42
        },
        {
          "label": "桥",
          "sub": "5.25 英寸",
          "from_x": 792,
          "to_x": 60,
          "y": 690,
          "w": 600,
          "h": 190,
          "delay": 0.24,
          "span": 0.42
        }
      ],
      "subs": [
        "板面 7 层加枫",
        "轮子 52mm",
        "桥 5.25 英寸"
      ]
    },
    {
      "key": "s3",
      "idx": 3,
      "name": "数据滚动",
      "dur": 3000,
      "ease": "outCubic",
      "bg": "#FDEBC8",
      "accent": "#F2825B",
      "stats": [
        {
          "label": "天打卡",
          "target": 21,
          "dec": 0,
          "y": 300
        },
        {
          "label": "位滑手",
          "target": 480,
          "dec": 0,
          "y": 560
        },
        {
          "label": "评分",
          "target": 4.9,
          "dec": 1,
          "y": 820
        }
      ],
      "bar": {
        "w": 600,
        "h": 18,
        "y": 1160
      }
    },
    {
      "key": "s4",
      "idx": 4,
      "name": "前后对比",
      "dur": 2600,
      "ease": "outCubic",
      "bg": "#FFF7EA",
      "accent": "#6FA88C",
      "bars": [
        {
          "label": "自学",
          "hours": 12,
          "h": 420,
          "x": 180,
          "w": 120
        },
        {
          "label": "系统练",
          "hours": 3,
          "h": 105,
          "x": 420,
          "w": 120
        }
      ],
      "baseline_y": 1000,
      "caption": "同样每天 40 分钟，两条路的差距"
    },
    {
      "key": "s5",
      "idx": 5,
      "name": "报价卡",
      "dur": 2500,
      "ease": "outCubic",
      "bg": "#FFE9D2",
      "accent": "#F2825B",
      "price": "¥299 起",
      "cta": "领首月体验",
      "pulse": {
        "amp": 0.06,
        "cycles": 2
      },
      "subs": [
        "首月体验",
        "随时退"
      ]
    },
    {
      "key": "s6",
      "idx": 6,
      "name": "结尾字标",
      "dur": 1500,
      "ease": "outCubic",
      "bg": "#FFF1DC",
      "accent": "#2E2A24",
      "qr": {
        "grid": 21,
        "seed": 12375,
        "fill_pct": 45,
        "cell": 24,
        "pitch": 26,
        "x": 87,
        "y": 560
      },
      "cta": "扫码预约 15 秒体验课"
    }
  ]
};
