"""Writes .glb files (glTF 2.0), as src/engine/glb.js reads them."""
import json, os, struct

KINDS = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4"}
CODES = {"i1": 5120, "u1": 5121, "u2": 5123, "f4": 5126}


def write(path, meshes, images={}, extras={}):
    """`meshes`: {name: ({ATTRIBUTE: (numbers, normalised?)}, triangles)}; `images`: {name: webp bytes}."""
    blob, views, accessors, out = bytearray(), [], [], []

    def view(data, **more):
        blob.extend(b"\0" * (-len(blob) % 4))
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **more})
        blob.extend(data)
        return len(views) - 1

    def accessor(a, norm, target):
        a = a if a.ndim == 2 else a[:, None]
        wide = a.shape[1]
        more = {}
        # Each corner's numbers start on a fourth byte.
        if target == 34962 and wide * a.itemsize % 4:
            import numpy as np

            a = np.pad(a, ((0, 0), (0, 4 // a.itemsize - wide % (4 // a.itemsize))))
            more["byteStride"] = a.shape[1] * a.itemsize
        o = {"bufferView": view(a.tobytes(), target=target, **more), "componentType": CODES[a.dtype.str[1:]], "count": len(a), "type": KINDS[wide]}
        if norm:
            o["normalized"] = True
        if a.dtype.kind == "f" and wide == 3:
            o["min"], o["max"] = a.min(0).tolist(), a.max(0).tolist()
        accessors.append(o)
        return len(accessors) - 1

    for name, (attributes, tri) in meshes.items():
        out.append({"name": name, "primitives": [{
            "attributes": {k: accessor(a, norm, 34962) for k, (a, norm) in attributes.items()},
            "indices": accessor(tri.reshape(-1).astype("<u2"), False, 34963),
            "material": 0,
        }]})
    pictures = [{"bufferView": view(data), "mimeType": "image/webp", "name": name} for name, data in images.items()]
    doc = {
        "asset": {"version": "2.0", "generator": "tools/blender"},
        "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0, "scenes": [{"nodes": list(range(len(out)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(out)],
        "meshes": out, "materials": [{"name": "kit", "pbrMetallicRoughness": {"metallicFactor": 0}}],
        **({"images": pictures} if pictures else {}), "accessors": accessors, "bufferViews": views, "extras": extras,
    }
    blob.extend(b"\0" * (-len(blob) % 4))
    doc["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)))
        f.write(struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + blob)
