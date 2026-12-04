# 火柴人 · 九重关 — 完整源码

当前版本：**v3.71**（82 关 · AI 立绘 + 15 角色 5×5 动作 + 九章 5×5 动画背景 + 5×5 技能特效 + 强度平衡）

前九章各 9 关，共 81 关；每关都有独立首领。通关第八十一重后开启第十章「万首回廊」：只有 1 关，81 位旧首领按顺序在 81 段路上连战，没有小怪、没有波次，只有首领才有血条。

游戏内还包含 15 套 AI 生成并去白底的立绘/战斗精灵：4 名主角、8 种敌兵、3 种终极首领。立绘位于 `portraits/`，待机/单帧战斗图位于 `sprites/`；全部 15 个角色都使用 5×5 精细动作表（`sprites/<角色>_anim5.webp`）：待机 5 帧、跑步 5 帧、攻击 5 帧、空中 5 帧、奥义 5 帧；2×2 表保留作回退。

强度平衡：章节大 Boss 生命 +35%、伤害 +22%；精英首领生命 +18%、伤害 +12%；小兵生命 +10%、伤害 +6%。

首页使用独立的 `backgrounds/home_anim5.webp` 5×5 背景；九个章节各有一张 2×2 与一张 5×5 的 AI 动画背景（`backgrounds/ch1.webp` … `ch9.webp` 以及 `ch1_anim5` … `ch9_anim5`），5×5 为 25 帧循环播放，按章节主题自动切换；第十章沿用无光背景。

技能/命中特效使用 `vfx/<角色>_anim5.webp` 五套 5×5 图集（chixiao/qinglan/xuantie/bailu/hit/boss），每行 5 帧。

## 直接运行

双击 `启动游戏.command`，或在终端里执行：

```bash
cd "火柴人九重关-源码"
python3 -m http.server 8000
```

然后打开 <http://localhost:8000/>。

不要直接双击 `index.html`：游戏的 PWA、Service Worker 和部分资源需要 HTTP 服务。

## 目录

```text
火柴人九重关-源码/
├─ index.html                页面入口与全部界面结构
├─ styles.css                UI / HUD / 触控 / 响应式样式
├─ manifest.json              PWA 清单
├─ sw.js                     Service Worker 离线缓存
├─ 启动游戏.command           macOS 一键本地启动
├─ js/
│  ├─ util.js                工具 / 存档 / 输入
│  ├─ audio.js               WebAudio 合成音效与配乐
│  ├─ fx.js                  粒子 / 残影 / 震屏
│  ├─ rig.js                 细线火柴人与重装首领绘制
│  ├─ data.js                角色 / 敌人 / 81 个首领 / 82 关
│  ├─ background.js          程序化视差场景
│  ├─ entities.js            玩家 / 敌人 / 首领 / 投射物
│  ├─ game.js                关卡流程 / 相机 / 战斗 / 渲染
│  ├─ ui.js                  菜单 / HUD / 地图 / 触控
│  └─ main.js                启动入口
├─ backgrounds/             9 章 AI 动画背景（2×2 四帧）
├─ portraits/               15 张 AI 立绘（透明 WebP）
├─ sprites/                 单帧图 + 4 套主角 5×5 动作表 + 15 套敌兵 2×2 动作表
├─ icons/                    PWA 图标
├─ vendor/qrcode.js          二维码生成依赖
├─ tools/
│  ├─ build_offline.py       生成单文件离线版
│  ├─ make_icons.py          重新生成 PWA 图标
│  └─ make_qr.py             重新生成二维码与扫码卡片
├─ docs/源码说明.md          玩法、系统与数值的详细说明
├─ build/火柴人九重关-离线版.html
└─ previews/                 预览图、第二奥义、白露重制、二维码
```

## 构建

### 单文件离线版

```bash
python3 tools/build_offline.py
```

输出：`build/火柴人九重关-离线版.html`。这个文件可以单独拷到平板/电脑，直接双击打开。

### 平板 / 手机离线版

```bash
python3 tools/build_offline.py --mobile
```

输出：`build/火柴人九重关-移动端离线版.html`。带更大的虚拟摇杆与技能键、触屏全屏入口，可单独拷到平板或手机直接打开。

### PWA 图标

```bash
python3 tools/make_icons.py
```

需要 Pillow，输出到 `icons/`。

### 二维码 / 扫码卡片

```bash
python3 tools/make_qr.py https://my-fa1icr1nre.brewpage.app/
```

需要 Pillow 和 Node（使用 `vendor/qrcode.js`），输出到 `previews/`。

## 代码结构说明

- 无构建步骤、无 npm 依赖，原生 HTML + CSS + Canvas 2D + JavaScript。
- 所有角色/首领/背景/特效都是 Canvas 程序化绘制，没有角色贴图。
- 存档在浏览器 `localStorage`：`stickquest.save.v1`。
- 关卡数据由 `js/data.js` 生成：前九章 9×9，第十章为 `bossRush` 特殊关。
- 第十章没有普通波次；`game.js` 的 `updateBossRush()` 负责逐段触发首领，`onBossDeath()` 负责在击败后进入下一位，直到第 81 位终焉。

## 线上地址

<https://my-fa1icr1nre.brewpage.app/>

二维码：`previews/火柴人九重关-扫码卡片.png`


### iPhone / iPad 离线

Safari 不能直接打开本地 HTML 文件。推荐用 GitHub Pages 安装成主屏幕 Web App：

1. 在 Safari 打开线上地址
2. 等待页面完全加载（首次会缓存约 40 MB 资源）
3. 分享 → 添加到主屏幕
4. 从主屏幕打开一次，之后断网也能玩
