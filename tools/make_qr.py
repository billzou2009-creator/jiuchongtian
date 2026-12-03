#!/usr/bin/env python3
"""生成《火柴人 · 九重关》的二维码与扫码卡片。
用法：python3 stick-quest/make_qr.py https://xxx.brewpage.app/
"""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'previews'
OUT.mkdir(parents=True, exist_ok=True)
URL = (sys.argv[1] if len(sys.argv) > 1 else 'https://my-fa1icr1nre.brewpage.app/').rstrip('/') + '/'
NODE = os.environ.get('NODE') or shutil.which('node') or '/Users/jiataozou/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node'
SONGTI = ('/System/Library/Fonts/Supplemental/Songti.ttc', 0)
SANS = ('/System/Library/Fonts/Hiragino Sans GB.ttc', 0)


def font(candidates, size):
    for path, index in candidates:
        try:
            return ImageFont.truetype(path, size, index=index)
        except Exception:
            continue
    return ImageFont.load_default()


def qr_matrix(text):
    script = """
const qrcode = require(%s);
const qr = qrcode(0, 'M');
qr.addData(%s);
qr.make();
const n = qr.getModuleCount();
const rows = [];
for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += qr.isDark(r, c) ? '1' : '0'; rows.push(s); }
console.log(JSON.stringify(rows));
""" % (json.dumps(str(ROOT / 'vendor' / 'qrcode.js')), json.dumps(text))
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
        f.write(script)
        path = f.name
    try:
        out = subprocess.run([NODE, path], capture_output=True, text=True, check=True).stdout
    finally:
        Path(path).unlink(missing_ok=True)
    return json.loads(out)


def draw_qr(d, rows, left, top, size, dark, bg):
    n = len(rows)
    cell = size // (n + 8)
    qr_size = cell * (n + 8)
    ox = left + (size - qr_size) // 2 + cell * 4
    oy = top + (size - qr_size) // 2 + cell * 4
    d.rectangle((left, top, left + size, top + size), fill=bg)
    for r, line in enumerate(rows):
        for c, ch in enumerate(line):
            if ch == '1':
                x = ox + c * cell
                y = oy + r * cell
                d.rectangle((x, y, x + cell - 1, y + cell - 1), fill=dark)
    return qr_size


def glow(card, center, radius, color, alpha, blur=40):
    layer = Image.new('RGBA', card.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(layer)
    g.ellipse((center[0] - radius, center[1] - radius, center[0] + radius, center[1] + radius),
              fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return Image.alpha_composite(card.convert('RGBA'), layer).convert('RGB')


def main():
    rows = qr_matrix(URL)

    # ── 纯二维码 ──
    W = 1024
    plain = Image.new('RGB', (W, W), '#f3ecdd')
    d = ImageDraw.Draw(plain)
    d.rectangle((56, 56, W - 56, W - 56), outline=(195, 155, 88), width=2)
    draw_qr(d, rows, 104, 84, W - 208, '#11161b', '#f3ecdd')
    f = font([SONGTI], 30)
    label = '火柴人 · 九重关'
    tw = d.textlength(label, font=f)
    d.text(((W - tw) / 2, W - 100), label, font=f, fill=(80, 58, 30))
    plain.save(OUT / '火柴人九重关-二维码.png')

    # ── 扫码卡片 ──
    W, H = 900, 1240
    card = Image.new('RGB', (W, H), '#060a10')
    d = ImageDraw.Draw(card)
    # 冷蓝与火星光
    card = glow(card, (450, 300), 430, (54, 118, 150), 70, 60)
    card = glow(card, (250, 980), 320, (170, 105, 55), 45, 50)
    d = ImageDraw.Draw(card)
    # 细边与四角
    d.rectangle((26, 26, W - 27, H - 27), outline=(64, 82, 96), width=1)
    d.rectangle((34, 34, W - 35, H - 35), outline=(28, 38, 50), width=1)
    for x, y, dx, dy in [(50, 50, 1, 1), (W - 50, 50, -1, 1), (50, H - 50, 1, -1), (W - 50, H - 50, -1, -1)]:
        d.line((x, y, x + 44 * dx, y), fill=(226, 190, 125), width=1)
        d.line((x, y, x, y + 44 * dy), fill=(226, 190, 125), width=1)

    d.text((76, 78), 'STICKMAN  /  NINE REALMS', font=font([SANS], 13), fill=(135, 153, 168))
    d.text((76, 106), '火柴人', font=font([SONGTI], 80), fill=(240, 230, 208))
    d.text((312, 126), '·', font=font([SONGTI], 40), fill=(200, 78, 52))
    d.text((348, 106), '九重关', font=font([SONGTI], 80), fill=(112, 226, 236))
    d.text((80, 212), '四角色 · 九重关 · 九个镇关首领', font=font([SONGTI], 23), fill=(152, 168, 180))
    d.line((80, 262, W - 80, 262), fill=(40, 54, 68))

    # 二维码
    qx, qy, qs = 178, 310, 544
    d.rectangle((qx - 15, qy - 15, qx + qs + 15, qy + qs + 15), fill='#f3ecdd')
    d.rectangle((qx - 22, qy - 22, qx + qs + 22, qy + qs + 22), outline=(195, 155, 88), width=2)
    draw_qr(d, rows, qx, qy, qs, '#11161b', '#f3ecdd')
    for x, y, sx, sy in [(qx - 28, qy - 28, 1, 1), (qx + qs + 28, qy - 28, -1, 1), (qx - 28, qy + qs + 28, 1, -1), (qx + qs + 28, qy + qs + 28, -1, -1)]:
        d.line((x, y, x + 14 * sx, y), fill=(112, 226, 236), width=1)
        d.line((x, y, x, y + 14 * sy), fill=(112, 226, 236), width=1)

    d.text((W / 2, 906), '扫码进入 · 踏破九重', font=font([SONGTI], 31), fill=(232, 220, 197), anchor='mm')
    d.text((W / 2, 952), URL, font=font([SANS], 14), fill=(124, 152, 168), anchor='mm')
    d.line((W / 2 - 210, 990, W / 2 + 210, 990), fill=(40, 54, 68))

    # 角色印记
    elems = [('炎', '#ff7a45'), ('岚', '#70e2dc'), ('铁', '#e2b45c'), ('露', '#b78cf5')]
    start = W / 2 - 3 * 62
    for i, (ch, color) in enumerate(elems):
        cx = start + i * 124
        d.ellipse((cx - 22, 1030 - 22, cx + 22, 1030 + 22), outline=color, width=1)
        d.text((cx, 1030), ch, font=font([SONGTI], 22), fill=color, anchor='mm')
        if i < 3:
            d.text((cx + 62, 1029), '·', font=font([SONGTI], 20), fill=(66, 82, 96), anchor='mm')
    d.text((W / 2, 1110), '普通攻击 · 三小技能 · 蓄力大招', font=font([SONGTI], 18), fill=(128, 142, 155), anchor='mm')
    d.text((W / 2, 1168), '手机 / 平板 / 电脑 · 可添加到主屏幕离线游玩', font=font([SANS], 14), fill=(88, 103, 116), anchor='mm')

    card.save(OUT / '火柴人九重关-扫码卡片.png')
    print('二维码：', OUT / '火柴人九重关-二维码.png')
    print('扫码卡片：', OUT / '火柴人九重关-扫码卡片.png')
    print('URL：', URL)


if __name__ == '__main__':
    main()
