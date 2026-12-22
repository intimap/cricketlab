"""Pack the game's voice files into voice/ (kept out of git): Piper's British voice (int8), its config, the CMU
dictionary and the ONNX runtime's wasm, each gzipped and split into parts under 14 MB (the artifact's file limit), with
voice/manifest.json: { name: { bytes, stored, parts } }, plus the runtime's two small .mjs modules as they are. Run tools/fetch-voices.sh first, which calls this."""
import gzip, json, os, shutil

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, "tools", "voice-test", "models")
out = os.path.join(root, "voice")
shutil.rmtree(out, ignore_errors=True)
os.makedirs(os.path.join(out, "parts"))
PART = 14_000_000
FILES = {
    "piper.onnx": "piper-vctk-int8.onnx",
    "piper.json": "piper-vctk.json",
    "cmudict.dict": "cmudict.dict",
    "ort-wasm-simd-threaded.wasm": "ort-wasm-simd-threaded.wasm",
}
manifest = {}
for name, source in FILES.items():
    raw = open(os.path.join(src, source), "rb").read()
    packed = gzip.compress(raw, 9, mtime=0)
    parts = []
    for i in range(0, len(packed), PART):
        part = f"parts/{name}.{i // PART}.bin"
        open(os.path.join(out, part), "wb").write(packed[i : i + PART])
        parts.append(part)
    manifest[name] = {"bytes": len(raw), "stored": len(packed), "parts": parts}
# The runtime's two small modules are imported by URL (they find their siblings from their own address).
for name in ("ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs"):
    shutil.copy(os.path.join(src, name), os.path.join(out, name))
json.dump(manifest, open(os.path.join(out, "manifest.json"), "w"), indent=1)
total = sum(f["stored"] for f in manifest.values())
print(f"voice/: {total / 1e6:.1f} MB to download in {sum(len(f['parts']) for f in manifest.values())} parts")
