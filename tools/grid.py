# Draw a labelled coordinate grid over a crop of a picture, to read pivot coordinates.
import sys
from PIL import Image, ImageDraw
src, out, x0, y0, x1, y1, step = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:8])
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1))
S = max(1, round(900 / max(im.size)))
im = im.resize((im.width * S, im.height * S), Image.LANCZOS)
d = ImageDraw.Draw(im)
for x in range((x0 // step + 1) * step, x1, step):
    d.line([((x - x0) * S, 0), ((x - x0) * S, im.height)], fill=(255, 0, 255) if x % (step * 5) == 0 else (255, 255, 0), width=1)
    d.text(((x - x0) * S + 2, 2), str(x), fill=(0, 0, 0))
for y in range((y0 // step + 1) * step, y1, step):
    d.line([(0, (y - y0) * S), (im.width, (y - y0) * S)], fill=(255, 0, 255) if y % (step * 5) == 0 else (255, 255, 0), width=1)
    d.text((2, (y - y0) * S + 2), str(y), fill=(0, 0, 0))
im.save(out)
print(out, im.size)
