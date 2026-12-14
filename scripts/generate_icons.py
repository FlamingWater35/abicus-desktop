#!/usr/bin/env python3
"""Generate the Abicus Desktop icon set.

The mark mirrors the shell's title bar logo: a rounded calculator body with a
display strip and a 3x3 keypad. Everything is drawn from primitives so the set
can be regenerated without binary design files.

Usage:
    python scripts/generate_icons.py

Requires Pillow (bundled with the DSH runtime).
"""

from __future__ import annotations

import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError:  # pragma: no cover - environment guard
    sys.exit("Pillow is required: pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = ROOT / "src-tauri" / "icons"

SCALE = 8  # supersampling factor for smooth edges
SIZE = 1024
BLUE = (32, 77, 153, 255)
BLUE_LIGHT = (230, 239, 255, 255)
WHITE = (255, 255, 255, 255)
INK = (32, 77, 153, 255)


def rounded(size: int, radius: int, fill) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(canvas).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=fill)
    return canvas


def draw_mark() -> Image.Image:
    """Draw the icon at SIZE * SCALE and downsample for anti-aliasing."""
    big = SIZE * SCALE
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    margin = int(big * 0.045)
    body = big - margin * 2
    draw.rounded_rectangle(
        (margin, margin, margin + body, margin + body),
        radius=int(body * 0.22),
        fill=BLUE,
    )

    # Display strip.
    inset = int(body * 0.12)
    display_h = int(body * 0.17)
    x0 = margin + inset
    x1 = margin + body - inset
    y0 = margin + inset
    draw.rounded_rectangle((x0, y0, x1, y0 + display_h), radius=int(display_h * 0.28), fill=BLUE_LIGHT)
    # Result line inside the display.
    line_h = int(display_h * 0.16)
    draw.rounded_rectangle(
        (int(x0 + (x1 - x0) * 0.34), y0 + display_h // 2 - line_h // 2, int(x1 - (x1 - x0) * 0.12), y0 + display_h // 2 + line_h // 2),
        radius=line_h // 2,
        fill=INK,
    )

    # 3x3 keypad.
    grid_top = y0 + display_h + int(body * 0.08)
    grid_bottom = margin + body - inset
    cols, rows = 3, 3
    gap = int(body * 0.055)
    key = int((x1 - x0 - gap * (cols - 1)) / cols)
    key_h = int((grid_bottom - grid_top - gap * (rows - 1)) / rows)
    for row in range(rows):
        for col in range(cols):
            kx = x0 + col * (key + gap)
            ky = grid_top + row * (key_h + gap)
            draw.rounded_rectangle((kx, ky, kx + key, ky + key_h), radius=int(min(key, key_h) * 0.26), fill=WHITE)

    return image.resize((SIZE, SIZE), Image.LANCZOS)


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    mark = draw_mark()

    png_targets = {
        "32x32.png": 32,
        "128x128.png": 128,
        "128x128@2x.png": 256,
        "icon.png": 512,
        "StoreLogo.png": 50,
        "Square30x30Logo.png": 30,
        "Square44x44Logo.png": 44,
        "Square71x71Logo.png": 71,
        "Square89x89Logo.png": 89,
        "Square107x107Logo.png": 107,
        "Square142x142Logo.png": 142,
        "Square150x150Logo.png": 150,
        "Square284x284Logo.png": 284,
        "Square310x310Logo.png": 310,
    }

    for name, size in png_targets.items():
        mark.resize((size, size), Image.LANCZOS).save(ICON_DIR / name, optimize=True)

    mark.save(
        ICON_DIR / "icon.ico",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    # macOS bundle icon (harmless to ship, used only by macOS builds).
    mark.save(ICON_DIR / "icon.icns")

    print(f"wrote {len(png_targets) + 2} icons to {ICON_DIR}")


if __name__ == "__main__":
    main()
