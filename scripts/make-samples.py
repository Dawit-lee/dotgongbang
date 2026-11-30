# 예시 "AI 픽셀아트" 그림을 만든다. 합격한 격자 코드 그림을 AI 이미지처럼 망가뜨린다(저작권 걱정 없는 우리 그림).
# 사용: uv run --with pillow python scripts/make-samples.py
# 결과: public/samples/*.png (교정 화면의 예시 버튼이 쓴다)
import json
import random
import re
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PALETTE = dict(re.findall(r'key: "(.)", hex: "#([0-9a-f]{6})"', (ROOT / "src/pixel/palette.ts").read_text()))
SPRITES = json.loads((ROOT / "src/game/fixtures/cave-runner.json").read_text())["sprites"]
OUT = ROOT / "public/samples"


def grid_image(rows):
    """격자 코드 → 1배 RGBA"""
    im = Image.new("RGBA", (len(rows[0]), len(rows)))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                h = PALETTE[ch]
                im.putpixel((x, y), (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255))
    return im


def stretch(im, widths, heights):
    """칸마다 다른 크기로 키운다 (AI 그림은 칸이 12·13px처럼 흔들린다)"""
    out = Image.new("RGBA", (sum(widths), sum(heights)))
    y0 = 0
    for y, h in enumerate(heights):
        x0 = 0
        for x, w in enumerate(widths):
            out.paste(Image.new("RGBA", (w, h), im.getpixel((x, y))), (x0, y0))
            x0 += w
        y0 += h
    return out


def noise(im, amount, rand):
    """색마다 조금씩 흔든다 (압축 잡음·AI의 미세한 색 차이)"""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = tuple(max(0, min(255, c + rand.randint(-amount, amount))) for c in (r, g, b)) + (a,)
    return im


def pad(im, n):
    out = Image.new("RGBA", (im.width + 2 * n, im.height + 2 * n))
    out.paste(im, (n, n))
    return out


rand = random.Random(7)
hero = grid_image(SPRITES["hero"][0])

# 1) 칸이 12·13px로 흔들리고, 흐리고, 색이 잡음으로 흔들린 주인공
cells = lambda n: [rand.choice([12, 13]) for _ in range(n)]
drift = stretch(hero, cells(16), cells(16)).filter(ImageFilter.GaussianBlur(1.2))
noise(pad(drift, 9), 10, rand).save(OUT / "ai-hero-drift.png")

# 2) 주인공·바위·수정을 한 장에: 10배, 테두리가 반투명으로 번짐
scene = Image.new("RGBA", (16 + 2 + 12 + 2 + 8, 16))
scene.paste(hero, (0, 0))
scene.paste(grid_image(SPRITES["rock"][0]), (18, 6))
scene.paste(grid_image(SPRITES["crystal"][0]), (32, 3))
big = pad(scene.resize((scene.width * 10, scene.height * 10), Image.NEAREST), 12)
alpha = big.getchannel("A").filter(ImageFilter.GaussianBlur(2.5))
big = big.filter(ImageFilter.GaussianBlur(0.8))
big.putalpha(alpha)
noise(big, 6, rand).save(OUT / "ai-scene-soft.png")

print("public/samples:", sorted(p.name for p in OUT.glob("*.png")))
