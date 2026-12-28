#!/usr/bin/env python3
"""Makes the picture of a game copy smaller: the base colour picture becomes SIZE dots wide (default 2048).

A picture of 4096 dots takes about 85 MB on the GPU with its mipmaps. A picture of 2048 dots takes about 21 MB.
A fighter is about 400 dots tall on the screen, so 2048 dots are enough.
This script decodes the picture and encodes it again (JPEG, quality 92). The mesh bytes stay the same.

Use: shrink_texture.py IN.glb OUT.glb [SIZE]
"""
import io
import json
import struct
import sys

from PIL import Image

QUALITY = 92


def read_glb(path):
    data = open(path, "rb").read()
    magic, version, length = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or version != 2 or length != len(data):
        raise SystemExit(f"{path}: not a GLB 2 file")
    pos, doc, blob = 12, None, b""
    while pos < len(data):
        size, kind = struct.unpack("<I4s", data[pos:pos + 8])
        chunk = data[pos + 8:pos + 8 + size]
        if kind == b"JSON":
            doc = json.loads(chunk)
        elif kind == b"BIN\x00":
            blob = chunk
        pos += 8 + size
    if doc is None:
        raise SystemExit(f"{path}: no JSON chunk")
    return doc, blob


def write_glb(path, doc, blob):
    text = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    text += b" " * ((-len(text)) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    with open(path, "wb") as out:
        out.write(struct.pack("<4sII", b"glTF", 2, total))
        out.write(struct.pack("<I4s", len(text), b"JSON"))
        out.write(text)
        out.write(struct.pack("<I4s", len(blob), b"BIN\x00"))
        out.write(blob)


def view_bytes(doc, blob, index):
    view = doc["bufferViews"][index]
    start = view.get("byteOffset", 0)
    return blob[start:start + view["byteLength"]]


def smaller(data, size):
    """The picture at `size` dots as JPEG bytes, or None when it is not larger than `size`."""
    picture = Image.open(io.BytesIO(data))
    if max(picture.size) <= size:
        return None, picture.size, picture.size
    scale = size / max(picture.size)
    target = (max(1, round(picture.size[0] * scale)), max(1, round(picture.size[1] * scale)))
    out = io.BytesIO()
    picture.convert("RGB").resize(target, Image.LANCZOS).save(out, "JPEG", quality=QUALITY, subsampling=0, optimize=True)
    return out.getvalue(), picture.size, target


def shrink(doc, blob, size):
    if len(doc.get("buffers", [])) != 1 or "uri" in doc["buffers"][0]:
        raise SystemExit("this script handles one buffer inside the file")
    new_bytes, notes = {}, []
    for image in doc.get("images", []):
        if "bufferView" not in image:
            raise SystemExit("a picture is not inside the file")
        data, before, after = smaller(view_bytes(doc, blob, image["bufferView"]), size)
        if data is not None:
            new_bytes[image["bufferView"]] = data
            image["mimeType"] = "image/jpeg"
        notes.append(f"{before[0]}x{before[1]} -> {after[0]}x{after[1]}")
    new_views, parts, offset = [], [], 0
    for index, view in enumerate(doc["bufferViews"]):
        chunk = new_bytes.get(index, view_bytes(doc, blob, index))
        pad = (-offset) % 4
        parts.append(b"\x00" * pad)
        offset += pad
        new_views.append(dict(view, byteOffset=offset, byteLength=len(chunk)))
        parts.append(chunk)
        offset += len(chunk)
    doc["bufferViews"] = new_views
    new_blob = b"".join(parts)
    new_blob += b"\x00" * ((-len(new_blob)) % 4)
    doc["buffers"][0]["byteLength"] = len(new_blob)
    return doc, new_blob, notes


def check(before, after):
    """Each accessor has the same bytes in the two files, and the scene data is the same."""
    doc_a, blob_a = before
    doc_b, blob_b = after
    if len(doc_a.get("accessors", [])) != len(doc_b.get("accessors", [])):
        raise SystemExit("the accessor count changed")
    for a, b in zip(doc_a.get("accessors", []), doc_b.get("accessors", [])):
        if "sparse" in a:
            raise SystemExit("a sparse accessor: check it by hand")
        if "bufferView" in a and view_bytes(doc_a, blob_a, a["bufferView"]) != view_bytes(doc_b, blob_b, b["bufferView"]):
            raise SystemExit("an accessor has other bytes")
    for key in ("nodes", "meshes", "skins", "animations", "scenes", "scene", "materials", "textures", "samplers"):
        if doc_a.get(key) != doc_b.get(key):
            raise SystemExit(f"{key} changed")


def main():
    if len(sys.argv) not in (3, 4):
        raise SystemExit(__doc__)
    source, target = sys.argv[1], sys.argv[2]
    size = int(sys.argv[3]) if len(sys.argv) == 4 else 2048
    original = read_glb(source)
    size_before = len(open(source, "rb").read())
    doc, blob, notes = shrink(json.loads(json.dumps(original[0])), original[1], size)
    write_glb(target, doc, blob)
    check(original, read_glb(target))
    print(f"{target}: {size_before / 1e6:.2f} MB -> {len(open(target, 'rb').read()) / 1e6:.2f} MB, "
          f"picture {', '.join(notes)}, same mesh bytes")


if __name__ == "__main__":
    main()
