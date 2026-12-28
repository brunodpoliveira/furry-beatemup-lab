#!/usr/bin/env python3
"""Makes the game copy of a model file: the same GLB without the textures that the game does not read.

The game shader reads only the base colour texture (src/shell/rig/mesh-file.ts and model.ts use `material.map`).
The normal texture and the metal and roughness texture are about 80% of each file.
This script drops them. It does not decode or encode a picture: the base colour bytes and the mesh bytes stay the same.

Use: strip_glb.py IN.glb OUT.glb
"""
import json
import struct
import sys

KEEP_SLOTS = ("baseColorTexture",)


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


def strip(doc, blob):
    if len(doc.get("buffers", [])) != 1 or "uri" in doc["buffers"][0]:
        raise SystemExit("this script handles one buffer inside the file")
    textures = doc.get("textures", [])
    images = doc.get("images", [])

    kept_textures = []
    for material in doc.get("materials", []):
        pbr = material.get("pbrMetallicRoughness", {})
        for slot in list(pbr):
            if slot.endswith("Texture"):
                if slot in KEEP_SLOTS:
                    kept_textures.append(pbr[slot]["index"])
                else:
                    del pbr[slot]
        for slot in ("normalTexture", "occlusionTexture", "emissiveTexture"):
            material.pop(slot, None)
        if material.get("extensions"):
            raise SystemExit("a material has an extension: check it by hand")
    kept_textures = sorted(set(kept_textures))
    kept_images = sorted({textures[t]["source"] for t in kept_textures})

    texture_map = {old: new for new, old in enumerate(kept_textures)}
    image_map = {old: new for new, old in enumerate(kept_images)}
    for material in doc.get("materials", []):
        pbr = material.get("pbrMetallicRoughness", {})
        for slot in KEEP_SLOTS:
            if slot in pbr:
                pbr[slot]["index"] = texture_map[pbr[slot]["index"]]
    doc["textures"] = [dict(textures[t], source=image_map[textures[t]["source"]]) for t in kept_textures]
    dropped_views = {images[i]["bufferView"] for i in range(len(images)) if i not in image_map}
    doc["images"] = [images[i] for i in kept_images]
    if not doc["textures"]:
        doc.pop("textures")
        doc.pop("images")
        doc.pop("samplers", None)

    views = doc["bufferViews"]
    view_map, new_views, parts, offset = {}, [], [], 0
    for index, view in enumerate(views):
        if index in dropped_views:
            continue
        start = view.get("byteOffset", 0)
        chunk = blob[start:start + view["byteLength"]]
        pad = (-offset) % 4
        parts.append(b"\x00" * pad)
        offset += pad
        view_map[index] = len(new_views)
        new_views.append(dict(view, byteOffset=offset))
        parts.append(chunk)
        offset += len(chunk)
    doc["bufferViews"] = new_views
    for accessor in doc.get("accessors", []):
        if "bufferView" in accessor:
            accessor["bufferView"] = view_map[accessor["bufferView"]]
        if "sparse" in accessor:
            raise SystemExit("a sparse accessor: check it by hand")
    for image in doc.get("images", []):
        image["bufferView"] = view_map[image["bufferView"]]
    new_blob = b"".join(parts)
    new_blob += b"\x00" * ((-len(new_blob)) % 4)
    doc["buffers"][0]["byteLength"] = len(new_blob)
    return doc, new_blob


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


def check(before, after):
    """Each accessor and each kept picture has the same bytes in both files."""
    doc_a, blob_a = before
    doc_b, blob_b = after
    if len(doc_a.get("accessors", [])) != len(doc_b.get("accessors", [])):
        raise SystemExit("the accessor count changed")
    for a, b in zip(doc_a.get("accessors", []), doc_b.get("accessors", [])):
        if "bufferView" in a and view_bytes(doc_a, blob_a, a["bufferView"]) != view_bytes(doc_b, blob_b, b["bufferView"]):
            raise SystemExit("an accessor has other bytes")
    base_a = {}
    for material in doc_a.get("materials", []):
        slot = material.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if slot is not None:
            image = doc_a["images"][doc_a["textures"][slot["index"]]["source"]]
            base_a[material.get("name", "")] = view_bytes(doc_a, blob_a, image["bufferView"])
    for material in doc_b.get("materials", []):
        slot = material.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if slot is not None:
            image = doc_b["images"][doc_b["textures"][slot["index"]]["source"]]
            if view_bytes(doc_b, blob_b, image["bufferView"]) != base_a[material.get("name", "")]:
                raise SystemExit("the base colour picture has other bytes")
    for key in ("nodes", "meshes", "skins", "animations", "scenes", "scene"):
        if doc_a.get(key) != doc_b.get(key):
            raise SystemExit(f"{key} changed")


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    source, target = sys.argv[1], sys.argv[2]
    original = read_glb(source)
    doc, blob = strip(json.loads(json.dumps(original[0])), original[1])
    write_glb(target, doc, blob)
    again = read_glb(target)
    check(original, again)
    pictures = len(again[0].get("images", []))
    print(f"{target}: {len(open(source, 'rb').read()) / 1e6:.1f} MB -> {len(open(target, 'rb').read()) / 1e6:.1f} MB, "
          f"{pictures} picture, same mesh bytes, same base colour bytes")


if __name__ == "__main__":
    main()
