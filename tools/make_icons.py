#!/usr/bin/env python3
"""生成《火柴人 · 九重关》的应用图标。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'icons'
OUT.mkdir(exist_ok=True)
S = 1024


def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return m


def make_base():
    img = Image.new('RGB', (S, S), '#05070b')
    d = ImageDraw.Draw(img)
    # 竖向渐变
    for y in range(S):
        t = y / S
        r = int(5 + 10 * t + 8 * (1 - t) ** 3)
        g = int(7 + 20 * t + 10 * (1 - t) ** 3)
        b = int(11 + 30 * t + 18 * (1 - t) ** 3)
        d.line((0, y, S, y), fill=(r, g, b))
    # 背景光晕
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((S * 0.08, S * 0.04, S * 0.92, S * 0.88), fill=(70, 210, 255, 26))
    gd.ellipse((S * 0.2, S * 0.15, S * 0.8, S * 0.75), fill=(255, 200, 110, 20))
    glow = glow.filter(ImageFilter.GaussianBlur(70))
    img = Image.alpha_composite(img.convert('RGBA'), glow).convert('RGB')
    return img


def draw_figure(size):
    """返回透明的人物图层，765 大小，居中。"""
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # 坐标基于 1024
    head = (505, 355)
    neck = (505, 452)
    hip = (520, 655)
    pts = {
        'head': head, 'neck': neck, 'hip': hip,
        'elbowL': (392, 520), 'handL': (345, 452),
        'elbowR': (650, 528), 'handR': (762, 438),
        'kneeL': (430, 780), 'footL': (372, 884),
        'kneeR': (626, 772), 'footR': (700, 862),
    }

    cyan = (120, 236, 255, 255)
    white = (238, 253, 255, 255)
    gold = (232, 195, 122, 255)

    # 光晕层
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    w = 30
    gd.line([head, neck, hip, pts['kneeL'], pts['footL']], fill=(80, 210, 255, 170), width=w + 26, joint='curve')
    gd.line([neck, pts['elbowL'], pts['handL']], fill=(80, 210, 255, 150), width=w + 22, joint='curve')
    gd.line([neck, pts['elbowR'], pts['handR']], fill=(80, 210, 255, 150), width=w + 22, joint='curve')
    gd.line([hip, pts['kneeR'], pts['footR']], fill=(80, 210, 255, 170), width=w + 26, joint='curve')
    gd.ellipse((head[0] - 68, head[1] - 68, head[0] + 68, head[1] + 68), outline=(80, 210, 255, 170), width=30)
    gd.line([(762, 438), (906, 258)], fill=(255, 230, 160, 190), width=56)
    glow = glow.filter(ImageFilter.GaussianBlur(26))
    layer = Image.alpha_composite(layer, glow)
    d = ImageDraw.Draw(layer)

    # 后侧肢体（暗）
    d.line([neck, pts['elbowL'], pts['handL']], fill=(52, 150, 180, 255), width=24, joint='curve')
    d.line([head, hip, pts['kneeL'], pts['footL']], fill=(60, 170, 200, 255), width=26, joint='curve')

    # 头
    d.ellipse((head[0] - 68, head[1] - 68, head[0] + 68, head[1] + 68), fill=(6, 14, 22, 255), outline=cyan, width=22)
    # 眼睛
    d.ellipse((head[0] + 22, head[1] - 14, head[0] + 40, head[1] + 4), fill=white)
    # 头巾 / 飘带
    d.line([(head[0] - 66, head[1] - 18), (head[0] + 64, head[1] - 34)], fill=gold, width=14)
    d.line([(head[0] - 64, head[1] - 20), (head[0] - 152, head[1] - 6), (head[0] - 214, head[1] + 34)],
           fill=(220, 80, 50, 255), width=16, joint='curve')

    # 躯干
    d.line([neck, hip], fill=white, width=30, joint='curve')
    d.line([neck, pts['elbowR'], pts['handR']], fill=white, width=26, joint='curve')
    d.line([hip, pts['kneeR'], pts['footR']], fill=white, width=28, joint='curve')
    # 腿脚
    d.ellipse((pts['footL'][0] - 18, pts['footL'][1] - 12, pts['footL'][0] + 22, pts['footL'][1] + 14), fill=cyan)
    d.ellipse((pts['footR'][0] - 18, pts['footR'][1] - 12, pts['footR'][0] + 22, pts['footR'][1] + 14), fill=cyan)
    # 腰带
    d.line([(hip[0] - 30, hip[1] - 12), (hip[0] + 34, hip[1] - 22)], fill=gold, width=12)
    # 剑
    d.line([(762, 438), (906, 258)], fill=(200, 255, 255, 255), width=26)
    d.line([(762, 438), (906, 258)], fill=white, width=12)
    d.line([(746, 414), (782, 450)], fill=gold, width=16)
    d.ellipse((752, 428, 776, 452), fill=gold)
    # 粒子
    for (px, py, pr) in [(340, 300, 10), (860, 580, 7), (240, 620, 6), (700, 250, 5)]:
        d.ellipse((px - pr, py - pr, px + pr, py + pr), fill=(160, 240, 255, 220))
    return layer


def build():
    base = make_base().convert('RGBA')
    fig = draw_figure(S)
    # 缩小人物，整体放在中心偏下
    fig = fig.resize((int(S * 0.82), int(S * 0.82)), Image.LANCZOS)
    base.alpha_composite(fig, (int(S * 0.09), int(S * 0.10)))
    d = ImageDraw.Draw(base)
    # 金色边框 + 四角
    d.rounded_rectangle((18, 18, S - 18, S - 18), radius=180, outline=(232, 195, 122, 150), width=4)
    for (x, y, dx, dy) in [(44, 44, 1, 1), (S - 44, 44, -1, 1), (44, S - 44, 1, -1), (S - 44, S - 44, -1, -1)]:
        d.line([(x, y), (x + 70 * dx, y)], fill=(232, 195, 122, 230), width=6)
        d.line([(x, y), (x, y + 70 * dy)], fill=(232, 195, 122, 230), width=6)
    base = base.convert('RGB')
    mask = rounded_mask(S, 180)
    final = Image.new('RGB', (S, S), '#05070b')
    final.paste(base, (0, 0), mask)
    final.save(OUT / 'icon-1024.png', quality=95)
    for size in (512, 192, 180):
        img = final.resize((size, size), Image.LANCZOS)
        img.save(OUT / f'icon-{size}.png')
    print('icons written')


if __name__ == '__main__':
    build()
