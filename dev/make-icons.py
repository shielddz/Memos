"""Generates the app icon set from the Memos bird mark (dev/brand/memos-mark.svg),
in the same sage and pine colors as the Memos web app icon. Needs rsvg-convert.

    python3 dev/make-icons.py
"""
import re
import subprocess
from io import BytesIO

from PIL import Image

SAGE = "#B9C9BA"
PINE = "#253B36"
PAPER = "#F5F6FA"
PAPER_DARK = "#131628"

MARK = open("dev/brand/memos-mark.svg").read()
PATH = re.search(r"<g transform.*</g>", MARK, re.S).group(0)


def render(size, scale, fg, bg=None):
    """The mark centered on a square canvas, `scale` relative to the original logo."""
    rect = f'<rect width="512" height="512" fill="{bg}"/>' if bg else ""
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{size}" height="{size}">{rect}'
        f'<g fill="{fg}" transform="translate(256 256) scale({scale}) translate(-256 -256)">{PATH}</g></svg>'
    )
    png = subprocess.run(["rsvg-convert"], input=svg.encode(), capture_output=True, check=True).stdout
    return Image.open(BytesIO(png)).convert("RGBA")


# Full-bleed icon (iOS, Play listing), same proportions as the Memos web icon.
render(1024, 0.97, PINE, SAGE).convert("RGB").save("assets/icon.png")

# Android adaptive icon: the launcher masks to a circle or squircle, so keep the
# mark inside the central 66% safe zone.
render(1024, 0.64, PINE).save("assets/android-icon-foreground.png")
Image.new("RGBA", (1024, 1024), SAGE).save("assets/android-icon-background.png")
render(1024, 0.64, "#FFFFFF").save("assets/android-icon-monochrome.png")

# Splash marks sit on the app's own paper colors.
render(1024, 0.9, PINE).save("assets/splash-icon.png")
render(1024, 0.9, SAGE).save("assets/splash-icon-dark.png")

render(192, 0.97, PINE, SAGE).resize((48, 48), Image.LANCZOS).save("assets/favicon.png")
print("icons written")
