"""Convert a generated square painting to a small local WebP asset."""
from pathlib import Path
import sys
from PIL import Image

if len(sys.argv) != 3:
    raise SystemExit('usage: python tools/art-image.py SOURCE DESTINATION')
source, destination = Path(sys.argv[1]), Path(sys.argv[2])
destination.parent.mkdir(parents=True, exist_ok=True)
with Image.open(source) as original:
    image = original.convert('RGB')
    side = min(image.size)
    left = (image.width - side) // 2
    top = (image.height - side) // 2
    image = image.crop((left, top, left + side, top + side))
    image = image.resize((512, 512), Image.Resampling.LANCZOS)
    for quality in (78, 70, 62, 54, 46, 38):
        image.save(destination, 'WEBP', quality=quality, method=6)
        if destination.stat().st_size <= 70_000:
            break
print(f'{destination} {destination.stat().st_size} bytes')
