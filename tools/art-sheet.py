"""Make numbered contact sheets for visual quality checks (does not alter assets)."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
start = int(sys.argv[1]) if len(sys.argv) > 1 else 0
count = int(sys.argv[2]) if len(sys.argv) > 2 else 24
prompts = json.loads((root / 'art/prompts.json').read_text(encoding='utf-8'))
batch = prompts[start:start + count]
cell = 174
cols = 6
rows = (len(batch) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cell, rows * (cell + 32)), '#0c1119')
draw = ImageDraw.Draw(sheet)
font_path = Path('C:/Windows/Fonts/malgun.ttf')
font = ImageFont.truetype(str(font_path), 13) if font_path.exists() else ImageFont.load_default()
for j, item in enumerate(batch):
    x, y = j % cols * cell, j // cols * (cell + 32)
    target = root / item['file']
    if target.exists():
        with Image.open(target) as src:
            thumb = src.convert('RGB').resize((cell, cell), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (x, y))
    draw.text((x + 3, y + cell + 2), f"{start+j} {item['name']}", fill='#f1ead7', font=font)
out = root / 'art/qa' / f'sheet-{start:03d}.png'
out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out)
print(out)
