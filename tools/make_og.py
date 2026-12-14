#!/usr/bin/env python3
"""og-image.png(1200×630)를 만든다. 폰트는 projects/ev-car-log/fonts 의 Pretendard.

사용법: python3 tools/make_og.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent.parent
FONT_DIR = HERE.parent / "ev-car-log" / "fonts"
OUT = HERE / "assets" / "og-image.png"

W, H = 1200, 630
INK = (255, 255, 255)
SUB = (196, 212, 228)
MINT = (159, 240, 205)
EMERALD = (14, 159, 110)
EMERALD_L = (54, 211, 154)
ORANGE = (242, 118, 43)
ORANGE_L = (249, 168, 106)


def font(weight, size):
    return ImageFont.truetype(str(FONT_DIR / f"Pretendard-{weight}.otf"), size)


def text_w(draw, s, f):
    box = draw.textbbox((0, 0), s, font=f)
    return box[2] - box[0], box[3] - box[1]


def rounded(draw, box, r, fill):
    draw.rounded_rectangle(box, radius=r, fill=fill)


def main():
    # 배경 그라데이션
    top, bot = (11, 18, 32), (16, 34, 48)
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / (H - 1)
        d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))

    # 빛 번짐
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([720, -320, 1440, 460], fill=(10, 96, 70))
    gd.ellipse([-260, 240, 460, 760], fill=(7, 34, 88))
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    img = ImageChops.add(img, glow)

    # 격자
    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    grd = ImageDraw.Draw(grid)
    for x in range(0, W, 64):
        grd.line([(x, 0), (x, H)], fill=(255, 255, 255, 14))
    for y in range(0, H, 64):
        grd.line([(0, y), (W, y)], fill=(255, 255, 255, 14))
    img = Image.alpha_composite(img.convert("RGBA"), grid).convert("RGB")
    d = ImageDraw.Draw(img)

    f_pill = font("SemiBold", 27)
    f_title = font("Black", 94)
    f_sub = font("Medium", 38)
    f_chip = font("Bold", 34)
    f_url = font("Medium", 25)

    left = 80

    # 번개 배지
    bx, by, bs = left, 74, 58
    bolt_bg = Image.new("RGBA", (bs, bs), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bolt_bg)
    bd.rounded_rectangle([0, 0, bs - 1, bs - 1], radius=17, fill=EMERALD + (255,))
    bd.polygon([(32, 11), (17, 33), (27, 33), (25, 49), (41, 26), (30, 26), (32, 11)], fill=(4, 36, 26, 255))
    img.paste(bolt_bg, (bx, by), bolt_bg)

    # 상단 필
    pill_text = "계기판 두 개 + 충전 금액이면 끝"
    tw, th = text_w(d, pill_text, f_pill)
    px, py = bx + bs + 18, by + 9
    rounded(d, [px, py, px + tw + 40, py + 42], 21, (24, 52, 46))
    d.text((px + 20, py + 6), pill_text, font=f_pill, fill=MINT)

    # 제목
    title = "전기차 전비 계산기"
    d.text((left, 168), title, font=f_title, fill=INK)

    # 부제
    sub = "충전비 · 1km당 주행 비용 · 휘발유차 대비 절감액"
    d.text((left, 288), sub, font=f_sub, fill=SUB)

    # 비교 칩
    chip_y = 392
    c1 = "전기차 48원/km"
    c2 = "휘발유차 141원/km"
    w1, _ = text_w(d, c1, f_chip)
    w2, _ = text_w(d, c2, f_chip)
    rounded(d, [left, chip_y, left + w1 + 52, chip_y + 66], 18, EMERALD)
    d.text((left + 26, chip_y + 9), c1, font=f_chip, fill=(4, 36, 26))
    x2 = left + w1 + 70
    rounded(d, [x2, chip_y, x2 + w2 + 52, chip_y + 66], 18, (58, 34, 20))
    d.text((x2 + 26, chip_y + 9), c2, font=f_chip, fill=ORANGE_L)

    rounded(d, [x2 + w2 + 82, chip_y, x2 + w2 + 200, chip_y + 66], 18, (22, 44, 40))
    d.text((x2 + w2 + 101, chip_y + 9), "−66%", font=f_chip, fill=MINT)

    # 하단 주소
    d.text((left, 540), "six-nova-universe.github.io/ev-cost-calc", font=f_url, fill=(138, 160, 184))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({img.size[0]}×{img.size[1]})")


if __name__ == "__main__":
    main()
