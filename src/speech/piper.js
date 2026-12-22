/**
 * A Piper voice model (VITS, 22.05 kHz, many speakers in one model) run with onnxruntime-web on one CPU
 * thread. Takes eSpeak-style IPA from phonemize.js. Runs inside the speech worker (worker.js).
 */

/** The ONNX runtime from its module's URL, with the wasm already in hand. */
export async function loadOrt(moduleUrl, glueUrl, wasmBinary) {
  const ort = await import(moduleUrl);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = wasmBinary;
  ort.env.wasm.wasmPaths = { mjs: glueUrl };
  return ort;
}

/** A Piper model from its .onnx bytes and its .json config. */
export async function loadPiper(ort, modelBytes, configText) {
  const config = JSON.parse(configText);
  const table = new Map(Object.entries(config.phoneme_id_map).map(([k, v]) => [k, v[0]]));
  const session = await ort.InferenceSession.create(new Uint8Array(modelBytes), { executionProviders: ["wasm"] });
  const inf = config.inference;
  return {
    rate: config.audio.sample_rate,
    speakers: config.speaker_id_map,
    /** Phonemes to samples, in `voice` (a speaker name like "p274"), `speed` 1 for normal pace. */
    async speak(phonemes, voice, speed = 1) {
      // Piper's ids: start, then each phoneme followed by a pad, then end.
      const pad = table.get("_");
      const ids = [table.get("^"), pad];
      for (const c of phonemes) {
        const id = table.get(c);
        if (id !== undefined) ids.push(id, pad);
      }
      ids.push(table.get("$"));
      const out = await session.run({
        input: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
        input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
        scales: new ort.Tensor("float32", Float32Array.from([inf.noise_scale, inf.length_scale / speed, inf.noise_w]), [3]),
        sid: new ort.Tensor("int64", BigInt64Array.from([BigInt(config.speaker_id_map[voice] ?? 0)]), [1]),
      });
      return out[session.outputNames[0]].data;
    },
  };
}
