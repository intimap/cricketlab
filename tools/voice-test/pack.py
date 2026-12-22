"""Split the voice test's model files into parts under 14 MB (the artifact's file limit) and write
models/manifest.json: { file: { bytes, parts: [...] } }. Parts go in models/parts/."""
import json, os, sys

here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, "models")
out = os.path.join(src, "parts")
os.makedirs(out, exist_ok=True)
PART = 14_000_000
files = [
    "kitten.onnx", "kitten-voices.bin", "kitten-voices.json", "kitten.json",
    "piper-vctk-int8.onnx", "piper-vctk.json",
    "kokoro.onnx", "kokoro-tokenizer.json",
    *[f"kokoro-{v}.bin" for v in ["bm_george", "bm_lewis", "bm_daniel", "bm_fable", "bf_emma", "bf_isabella"]],
    "cmudict.dict", "ort-wasm-simd-threaded.wasm",
]
manifest = {}
for name in files:
    data = open(os.path.join(src, name), "rb").read()
    parts = []
    for i in range(0, max(1, len(data)), PART):
        part = f"{name}.{i // PART}.bin"
        open(os.path.join(out, part), "wb").write(data[i : i + PART])
        parts.append(f"parts/{part}")
    manifest[name] = {"bytes": len(data), "parts": parts}
json.dump(manifest, open(os.path.join(src, "manifest.json"), "w"), indent=1)
print(sum(v["bytes"] for v in manifest.values()) / 1e6, "MB in", sum(len(v["parts"]) for v in manifest.values()), "parts")
