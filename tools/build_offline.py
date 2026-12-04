#!/usr/bin/env python3
"""把《火柴人 · 九重关》打包成一个完全离线的 HTML 文件。"""
from pathlib import Path
import argparse
import base64
import re

parser = argparse.ArgumentParser()
parser.add_argument('--mobile', action='store_true', help='生成平板/手机触屏离线版')
ARGS = parser.parse_args()
MOBILE = ARGS.mobile

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'build' / ('火柴人九重关-苹果平板手机离线版.html' if MOBILE else '火柴人九重关-离线版.html')
OUT.parent.mkdir(parents=True, exist_ok=True)

html = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'styles.css').read_text(encoding='utf-8')
if MOBILE:
    css += '\n\n/* ── 移动端离线版触屏补丁 ── */\n' + (ROOT / 'styles-mobile.css').read_text(encoding='utf-8')
favicon = (ROOT / 'icons' / 'favicon.svg').read_bytes()
favicon_uri = 'data:image/svg+xml;base64,' + base64.b64encode(favicon).decode('ascii')

# 移除需要外部文件的 PWA 声明，替换图标
html = re.sub(r'\n\s*<link rel="manifest"[^>]*>', '', html)
html = re.sub(r'\n\s*<link rel="apple-touch-icon"[^>]*>', '', html)
html = re.sub(r'<link rel="icon"[^>]*>', f'<link rel="icon" href="{favicon_uri}">', html)

# 内联样式
html = re.sub(
    r'<link rel="stylesheet" href="styles\.css(?:\?[^"]*)?">',
    '<style>\n/* 火柴人 · 九重关 — 单文件离线版 */\n' + css + '\n</style>',
    html, count=1
)

# 依次内联脚本
SCRIPTS = [
    'util.js', 'audio.js', 'fx.js', 'rig.js', 'data.js',
    'background.js', 'entities.js', 'game.js', 'ui.js', 'main.js'
]
for name in SCRIPTS:
    source = (ROOT / 'js' / name).read_text(encoding='utf-8')
    source = source.replace('</script>', '<\\/script>')
    pattern = re.compile(rf'<script src="js/{re.escape(name)}(?:\?[^"]*)?"></script>')
    if not pattern.search(html):
        raise SystemExit(f'找不到脚本引用：{name}')
    html = pattern.sub(lambda m: f'<script>\n/* {name} */\n{source}\n</script>', html, count=1)

if MOBILE:
    mobile_js = (ROOT / 'js' / 'mobile.js').read_text(encoding='utf-8').replace('</script>', '<\\/script>')
    html = html.replace('</body>', f'<script>\n/* mobile.js — 平板/手机触屏补丁 */\n{mobile_js}\n</script>\n</body>', 1)

# 内联 portraits/ 中的立绘（如果用户已放入）
PORTRAITS_DIR = ROOT / 'portraits'
inline_portraits = {}
if PORTRAITS_DIR.exists():
    mime_map = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}
    for p in sorted(PORTRAITS_DIR.iterdir()):
        ext = p.suffix.lower()
        if p.is_file() and ext in mime_map:
            b64 = base64.b64encode(p.read_bytes()).decode('ascii')
            inline_portraits[p.stem] = f'data:{mime_map[ext]};base64,{b64}'
if inline_portraits:
    import json
    port_js = '<script>window.SQ_INLINE_PORTRAITS = ' + json.dumps(inline_portraits, ensure_ascii=False) + ';</script>\n'
    html = html.replace('</head>', port_js + '</head>', 1)

# 内联 sprites/ 中的战斗全身精灵图（如果用户已放入）
SPRITES_DIR = ROOT / 'sprites'
inline_sprites = {}
if SPRITES_DIR.exists():
    mime_map = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}
    for p in sorted(SPRITES_DIR.iterdir()):
        ext = p.suffix.lower()
        if p.is_file() and ext in mime_map:
            b64 = base64.b64encode(p.read_bytes()).decode('ascii')
            inline_sprites[p.stem] = f'data:{mime_map[ext]};base64,{b64}'
if inline_sprites:
    import json
    sp_js = '<script>window.SQ_INLINE_SPRITES = ' + json.dumps(inline_sprites, ensure_ascii=False) + ';</script>\n'
    html = html.replace('</head>', sp_js + '</head>', 1)

# 内联 backgrounds/ 中的逐帧动画背景（移动端每章精选 3 张 2×2=12 帧，兼顾流畅动态与 iOS/iPadOS 文件 App 内存限制）
BGS_DIR = ROOT / 'backgrounds'
inline_bgs = {}
if BGS_DIR.exists():
    mime_map = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}
    for p in sorted(BGS_DIR.iterdir()):
        ext = p.suffix.lower()
        if p.is_file() and ext in mime_map:
            if MOBILE and '_2x2_' in p.stem:
                idx_str = p.stem.rsplit('_2x2_', 1)[-1]
                if idx_str.isdigit() and int(idx_str) >= 3:
                    continue
            b64 = base64.b64encode(p.read_bytes()).decode('ascii')
            inline_bgs[p.stem] = f'data:{mime_map[ext]};base64,{b64}'
if inline_bgs:
    import json
    bg_js = '<script>window.SQ_INLINE_BGS = ' + json.dumps(inline_bgs, ensure_ascii=False) + ';</script>\n'
    html = html.replace('</head>', bg_js + '</head>', 1)

# 内联 vfx/ 中的 5×5 技能与普攻逐帧特效贴图（如果用户已放入）
VFX_DIR = ROOT / 'vfx'
inline_vfx = {}
if VFX_DIR.exists():
    mime_map = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}
    for p in sorted(VFX_DIR.iterdir()):
        ext = p.suffix.lower()
        if p.is_file() and ext in mime_map:
            b64 = base64.b64encode(p.read_bytes()).decode('ascii')
            inline_vfx[p.stem] = f'data:{mime_map[ext]};base64,{b64}'
if inline_vfx:
    import json
    vfx_js = '<script>window.SQ_INLINE_VFX = ' + json.dumps(inline_vfx, ensure_ascii=False) + ';</script>\n'
    html = html.replace('</head>', vfx_js + '</head>', 1)

# 离线文件不需要 Service Worker
html = html.replace('    registerServiceWorker();', '    // 单文件离线版不注册 Service Worker')
html = html.replace('<title>火柴人 · 九重关｜2D 横版闯关</title>',
                    '<title>火柴人 · 九重关｜2D 横版闯关 · ' + ('平板手机离线版' if MOBILE else '离线版') + '</title>')
html = html.replace('</head>', '  <script>window.SQ_OFFLINE = true;' + (' window.SQ_MOBILE_EDITION = true;' if MOBILE else '') + '</script>\n  <!-- 单文件离线版：不依赖外网、不依赖本机服务 -->\n</head>')

OUT.write_text(html, encoding='utf-8')
print(f'已生成：{OUT}')
print(f'内联立绘：{len(inline_portraits)} 张，内联战斗精灵：{len(inline_sprites)} 张，内联逐帧背景：{len(inline_bgs)} 张，内联技能特效：{len(inline_vfx)} 张')
print(f'大小：{OUT.stat().st_size / 1024:.1f} KB')
