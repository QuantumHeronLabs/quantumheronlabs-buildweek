#!/usr/bin/env python3
"""Render the QHL 1200×630 social card from the versioned brand mark.
Requires Pillow, librsvg and the specified Noto fonts; no network input."""
from io import BytesIO
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
W, H = 1200, 630
bg = Image.new("RGB", (W, H), "#10191b")
d = ImageDraw.Draw(bg)
gold, ivory, secondary = "#cfa85c", "#f6efdf", "#c4c7bd"
def font(name, size):
    return ImageFont.truetype(f"/usr/share/fonts/noto/{name}.ttf", size)
d.rounded_rectangle((32, 32, W-33, H-33), radius=26, outline="#48524d", width=2)
d.line((74, 74, 706, 74), fill=gold, width=3)
d.text((74, 104), "QUANTUM HERON LABS", font=font("NotoSans-Bold", 26), fill=gold)
d.text((74, 174), "Reliable AI", font=font("NotoSerif-Regular", 68), fill=ivory)
d.text((74, 263), "under human", font=font("NotoSerif-Regular", 68), fill=ivory)
d.text((74, 352), "control.", font=font("NotoSerif-Regular", 68), fill=ivory)
d.text((76, 469), "Agent reliability audits  •  Workflow pilots", font=font("NotoSans-Regular", 24), fill=secondary)
d.text((76, 510), "Founder-led engineering", font=font("NotoSans-Regular", 24), fill=secondary)
d.text((76, 564), "quantumheronlabs.com", font=font("NotoSans-Bold", 19), fill=gold)
mark = Image.open(BytesIO(subprocess.check_output(["rsvg-convert", "-w", "422", "-h", "422", str(BRAND / "qhl-icon-dark.svg")]))).convert("RGBA")
bg.paste(mark, (736, 101), mark)
bg.save(BRAND / "qhl-social-20261224.png", optimize=True)
