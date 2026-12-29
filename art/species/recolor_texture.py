#!/usr/bin/env python3
"""Gives a game copy other colors: it moves ranges of hue in the base color picture to new colors.

Two fighters can then share one mesh. The mesh bytes, the bones and the size of the picture stay the same.
Each RANGE has a name, the hues of the old color in degrees, and the new mean color as hue, saturation and value:

  fur:12-55:9,0.70,0.60

Each dot keeps its difference from the mean of its range, so the soft shade stays. A dot with little color (white, grey, black)
stays as it is. The line between two ranges is a mix of the two old colors, so it takes a mix of the two new colors.
The script uses no random source and no network, and it encodes the picture as JPEG with quality 90.

Use: python3 -I recolor_texture.py IN.glb OUT.glb RANGE...
"""
import importlib.util
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# A dot below the first saturation keeps its color. From the second one, it takes the new color in full.
SATURATION = (0.10, 0.20)
# The number of degrees over which the edge of a range fades.
EDGE = 5.0
# A dot with this many dots or fewer to two ranges is on the line between them.
LINE = 5
QUALITY = 90


def load_glb_tools():
    """`shrink_texture.py` reads, writes and checks the file. With `python3 -I`, a plain import does not find it."""
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("shrink_texture", Path(__file__).with_name("shrink_texture.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def to_hsv(rgb):
    high, low = rgb.max(-1), rgb.min(-1)
    span = high - low
    safe = np.where(span == 0, 1, span)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.where(high == r, (g - b) / safe % 6, np.where(high == g, (b - r) / safe + 2, (r - g) / safe + 4)) * 60
    return np.where(span == 0, 0, hue), np.where(high == 0, 0, span / np.where(high == 0, 1, high)), high


def to_rgb(hue, saturation, value):
    part = np.stack([(hue / 60 + k) % 6 for k in (5, 3, 1)], -1)
    return value[..., None] * (1 - saturation[..., None] * np.clip(np.minimum(part, 4 - part), 0, 1))


def around(layer, reach):
    """The sum of each dot and of the dots at `reach` or nearer, in a square."""
    for axis in (0, 1):
        pad = [(reach + 1, reach) if a == axis else (0, 0) for a in range(layer.ndim)]
        total = np.cumsum(np.pad(layer, pad), axis)
        size = total.shape[axis]
        layer = np.take(total, range(2 * reach + 1, size), axis) - np.take(total, range(size - 2 * reach - 1), axis)
    return layer


def name_of(color):
    return "#" + "".join(f"{round(float(c) * 255):02x}" for c in color)


def recolor(rgb, ranges):
    hue, saturation, value = to_hsv(rgb)
    colored = np.clip((saturation - SATURATION[0]) / (SATURATION[1] - SATURATION[0]), 0, 1)
    out, moved, masks = rgb.copy(), np.zeros(hue.shape), []
    for name, (low, high), (new_hue, new_saturation, new_value) in ranges:
        weight = colored * np.clip(np.minimum(hue - low, high - hue) / EDGE + 1, 0, 1)
        inside = weight > 0.99
        if not inside.any():
            raise SystemExit(f"{name}: no dot has a hue from {low} to {high}")
        mean_hue, mean_saturation, mean_value = (float(x[inside].mean()) for x in (hue, saturation, value))
        fresh = to_rgb((new_hue + (hue - mean_hue) * 0.4) % 360,
                       np.clip(saturation * new_saturation / mean_saturation, 0, 1),
                       np.clip(value * new_value / mean_value, 0, 1))
        out = out * (1 - weight[..., None]) + fresh * weight[..., None]
        moved = np.maximum(moved, weight)
        masks.append(inside)
        print(f"{name}: {inside.mean() * 100:.1f} percent of the picture, mean {name_of(rgb[inside].mean(0))} -> {name_of(out[inside].mean(0))}")
    full = np.any(masks, 0)
    near = np.sum([around(mask.astype(np.float64), LINE) > 0.5 for mask in masks], 0)
    line = (near > 1) & ~full
    count = around(full.astype(np.float64), LINE)[line]
    out[line] = around(out * full[..., None], LINE)[line] / count[:, None]
    print(f"the lines between two ranges: {line.mean() * 100:.1f} percent of the picture")
    return out, (moved == 0) & ~line


def range_of(text):
    try:
        name, hues, color = text.split(":")
        low, high = (float(x) for x in hues.split("-"))
        new = tuple(float(x) for x in color.split(","))
        if len(new) != 3 or not low < high:
            raise ValueError
    except ValueError:
        raise SystemExit(f"{text}: write a range as name:from-to:hue,saturation,value") from None
    return name, (low, high), new


def main():
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    tools = load_glb_tools()
    source, target, ranges = sys.argv[1], sys.argv[2], [range_of(text) for text in sys.argv[3:]]
    original = tools.read_glb(source)
    doc, blob = json.loads(json.dumps(original[0])), original[1]
    if len(doc.get("images", [])) != 1 or "bufferView" not in doc["images"][0]:
        raise SystemExit("this script handles one picture inside the file")
    index = doc["images"][0]["bufferView"]
    before = np.asarray(Image.open(io.BytesIO(tools.view_bytes(doc, blob, index))).convert("RGB")).astype(np.float64) / 255
    after, kept = recolor(before, ranges)
    out = io.BytesIO()
    Image.fromarray(np.round(after * 255).astype(np.uint8)).save(out, "JPEG", quality=QUALITY, subsampling=0, optimize=True)
    doc["images"][0]["mimeType"] = "image/jpeg"
    views, parts, offset = [], [], 0
    for i, view in enumerate(doc["bufferViews"]):
        chunk = out.getvalue() if i == index else tools.view_bytes(original[0], blob, i)
        pad = (-offset) % 4
        parts += [b"\x00" * pad, chunk]
        views.append(dict(view, byteOffset=offset + pad, byteLength=len(chunk)))
        offset += pad + len(chunk)
    parts.append(b"\x00" * ((-offset) % 4))
    new_blob = b"".join(parts)
    doc["bufferViews"], doc["buffers"][0]["byteLength"] = views, len(new_blob)
    tools.write_glb(target, doc, new_blob)
    written = tools.read_glb(target)
    tools.check(original, written)
    again = np.asarray(Image.open(io.BytesIO(tools.view_bytes(*written, index))).convert("RGB")).astype(np.float64) / 255
    if again.shape != before.shape:
        raise SystemExit("the size of the picture changed")
    print(f"the other dots: {kept.mean() * 100:.1f} percent of the picture, mean {name_of(before[kept].mean(0))} -> {name_of(again[kept].mean(0))}, "
          f"the largest change of a channel mean is {np.abs(again[kept].mean(0) - before[kept].mean(0)).max() * 100:.2f} percent")
    sizes = [Path(p).stat().st_size for p in (source, target)]
    print(f"{target}: {sizes[0]} -> {sizes[1]} bytes ({(sizes[1] / sizes[0] - 1) * 100:+.1f} percent), picture {again.shape[1]} x {again.shape[0]}, same mesh bytes")


if __name__ == "__main__":
    main()
