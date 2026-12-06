"""Generates the app icon set: a highlighter swipe with a serif "m" on blue-black ink.

    python3 dev/make-icons.py
"""
from PIL import Image, ImageDraw, ImageFont

INK = (30, 38, 80, 255)
HL = (243, 212, 59, 255)
FONT = "node_modules/@expo-google-fonts/literata/700Bold/Literata_700Bold.ttf"


def mark(size, scale, fg=INK, hl=HL, bg=None):
    img = Image.new("RGBA", (size * 4, size * 4), bg or (0, 0, 0, 0))
    s = size * 4
    # Highlighter swipe, slightly tilted with uneven ends.
    swipe = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(swipe)
    w, h = s * 0.62 * scale, s * 0.30 * scale
    x0, y0 = (s - w) / 2, s * 0.5 - h * 0.35
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=h * 0.22, fill=hl)
    swipe = swipe.rotate(4, resample=Image.BICUBIC, center=(s / 2, s / 2))
    img.alpha_composite(swipe)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, int(s * 0.62 * scale))
    bbox = d.textbbox((0, 0), "m", font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((s - tw) / 2 - bbox[0], s * 0.5 - th * 0.62 - bbox[1]), "m", font=font, fill=fg)
    return img.resize((size, size), Image.LANCZOS)


def solid(size, color):
    return Image.new("RGBA", (size, size), color)


icon = solid(1024, INK)
icon.alpha_composite(mark(1024, 1.0, fg=(255, 255, 255, 255)))
icon.convert("RGB").save("assets/icon.png")

# Adaptive icon: keep the mark inside the 66% safe zone.
mark(1024, 0.66, fg=(255, 255, 255, 255)).save("assets/android-icon-foreground.png")
solid(1024, INK).save("assets/android-icon-background.png")
mono = mark(1024, 0.66, fg=(0, 0, 0, 0), hl=(255, 255, 255, 255))
mono.save("assets/android-icon-monochrome.png")

mark(1024, 0.8, fg=INK).save("assets/splash-icon.png")
fav = solid(192, INK)
fav.alpha_composite(mark(192, 1.0, fg=(255, 255, 255, 255)))
fav.resize((48, 48), Image.LANCZOS).save("assets/favicon.png")
print("icons written")
mark(1024, 0.8, fg=(255, 255, 255, 255)).save("assets/splash-icon-dark.png")
