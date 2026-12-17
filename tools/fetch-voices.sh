#!/usr/bin/env bash
# Fetch the voice models and runtime for the listening test (tools/voice-test/), into tools/voice-test/models/
# (kept out of git). Needs huggingface.co and the npm registry. Piper's British multi-speaker voice is also
# quantised to int8 here (needs python3 with onnx and onnxruntime) to bring it near the 25 MB budget.
set -euo pipefail
cd "$(dirname "$0")/voice-test"
mkdir -p models && cd models
HF=https://huggingface.co
get() { [ -s "$2" ] || curl -fsSL --retry 3 -o "$2" "$1"; echo "$2 $(du -h "$2" | cut -f1)"; }

# Kitten TTS nano 0.8, int8 (Apache-2.0): 8 voices, American.
get $HF/KittenML/kitten-tts-nano-0.8-int8/resolve/main/kitten_tts_nano_v0_8.onnx kitten.onnx
get $HF/KittenML/kitten-tts-nano-0.8-int8/resolve/main/voices.npz kitten-voices.npz
get $HF/KittenML/kitten-tts-nano-0.8-int8/resolve/main/config.json kitten.json

# Piper en_GB VCTK, medium (dataset CC BY 4.0): 109 British speakers in one model.
get $HF/rhasspy/piper-voices/resolve/main/en/en_GB/vctk/medium/en_GB-vctk-medium.onnx piper-vctk.onnx
get $HF/rhasspy/piper-voices/resolve/main/en/en_GB/vctk/medium/en_GB-vctk-medium.onnx.json piper-vctk.json

# Kokoro 82M v1.0, 8-bit (Apache-2.0): the step-up reference, with its British voices.
get $HF/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_quantized.onnx kokoro.onnx
get $HF/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/tokenizer.json kokoro-tokenizer.json
for v in bf_emma bf_isabella bm_george bm_lewis bm_daniel bm_fable; do
  get $HF/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/$v.bin kokoro-$v.bin
done

# The CMU pronouncing dictionary (BSD-style licence), for our own phonemizer.
get https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict cmudict.dict

# The ONNX runtime for the browser, an exact version.
if [ ! -s ort.wasm.min.mjs ]; then
  tmp=$(mktemp -d); (cd "$tmp" && npm pack -s onnxruntime-web@1.20.1 >/dev/null && tar xzf onnxruntime-web-1.20.1.tgz)
  cp "$tmp"/package/dist/ort.wasm.min.mjs "$tmp"/package/dist/ort-wasm-simd-threaded.wasm "$tmp"/package/dist/ort-wasm-simd-threaded.mjs .
  rm -rf "$tmp"
fi
ls -la

# Python steps: Kitten's voices to a flat float32 file the browser can read, and Piper to int8 (77 -> 22 MB).
python3 - <<'PY'
import json, os
import numpy as np
if not os.path.exists("kitten-voices.bin"):
    v = np.load("kitten-voices.npz")
    names = sorted(v.files)
    np.concatenate([v[n].astype("<f4").reshape(-1) for n in names]).tofile("kitten-voices.bin")
    rows, dim = v[names[0]].shape
    json.dump({"names": names, "rows": rows, "dim": dim}, open("kitten-voices.json", "w"))
if not os.path.exists("piper-vctk-int8.onnx"):
    from onnxruntime.quantization import quantize_dynamic, QuantType
    quantize_dynamic("piper-vctk.onnx", "piper-vctk-int8.onnx", weight_type=QuantType.QUInt8)
print("python steps done")
PY

# Split into 14 MB parts with a manifest, for the artifact's 15 MB file limit.
python3 ../pack.py

# The game's voice files (Piper, British), gzipped into voice/ beside index.html.
python3 ../../pack-voice.py
