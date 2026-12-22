/**
 * The three neural voices for the listening test, each fed by our phonemizer (phonemize.js) and run with
 * onnxruntime-web on one CPU thread. Each engine: load(fetchBytes) once, then speak(phonemes, voice, speed)
 * resolves { samples: Float32Array, rate, ms } where ms is the time the model took.
 */

let ortPromise = null;
/** The ONNX runtime, loaded from `base` (its .mjs and .wasm sit there). */
export function loadOrt(base) {
  ortPromise ??= import(`${base}ort.wasm.min.mjs`).then((ort) => {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = base;
    return ort;
  });
  return ortPromise;
}

/** Characters to ids by a table, skipping any the model doesn't know. */
const idsOf = (text, table) => [...text].map((c) => table.get(c)).filter((id) => id !== undefined);

async function run(session, feeds) {
  const t0 = performance.now();
  const out = await session.run(feeds);
  const first = out[session.outputNames[0]];
  return { data: first.data, ms: performance.now() - t0 };
}

// ---------- Kitten TTS nano 0.8 (24 kHz, 8 voices) ----------
const KITTEN_SYMBOLS = [
  "$",
  ...';:,.!?¡¿—…"«»"" ',
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  ..."ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ",
];

export function kitten(ort, files) {
  const table = new Map(KITTEN_SYMBOLS.map((s, i) => [s, i]));
  let session, voices, index;
  return {
    id: "kitten",
    rate: 24000,
    async load(get) {
      const [model, bin, meta] = await Promise.all([get(files.model), get(files.voices), get(files.voicesIndex)]);
      index = JSON.parse(new TextDecoder().decode(meta));
      voices = new Float32Array(bin);
      session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
    },
    voices: () => index.names,
    async speak(phonemes, voice, speed = 1) {
      // Kitten's own tokenising: words and punctuation apart, joined by spaces; a pad id at each end.
      const spaced = (phonemes.match(/[\p{L}\p{M}ˈˌːˑ]+|[^\p{L}\p{M}\s]/gu) ?? []).join(" ");
      const tokens = [0, ...idsOf(spaced, table), 0];
      const v = index.names.indexOf(voice);
      const row = Math.min(phonemes.length, index.rows - 1);
      const style = voices.subarray((v * index.rows + row) * index.dim, (v * index.rows + row + 1) * index.dim);
      const prior = files.speedPriors?.[voice] ?? 1;
      const { data, ms } = await run(session, {
        input_ids: new ort.Tensor("int64", BigInt64Array.from(tokens, BigInt), [1, tokens.length]),
        style: new ort.Tensor("float32", Float32Array.from(style), [1, index.dim]),
        speed: new ort.Tensor("float32", Float32Array.from([speed * prior]), [1]),
      });
      // Kitten's own runner trims the last 5000 samples (a tail of noise).
      return { samples: data.subarray(0, Math.max(0, data.length - 5000)), rate: 24000, ms };
    },
  };
}

// ---------- Piper, British VCTK (22.05 kHz, 109 speakers) ----------
export function piper(ort, files) {
  let session, config, table;
  return {
    id: "piper",
    async load(get) {
      const [model, json] = await Promise.all([get(files.model), get(files.config)]);
      config = JSON.parse(new TextDecoder().decode(json));
      table = new Map(Object.entries(config.phoneme_id_map).map(([k, v]) => [k, v[0]]));
      session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
      this.rate = config.audio.sample_rate;
    },
    voices: () => Object.keys(config.speaker_id_map),
    async speak(phonemes, voice, speed = 1) {
      // Piper's ids: start, then each phoneme followed by a pad, then end.
      const ids = [table.get("^"), table.get("_")];
      for (const c of phonemes) {
        const id = table.get(c);
        if (id === undefined) continue;
        ids.push(id, table.get("_"));
      }
      ids.push(table.get("$"));
      const inf = config.inference;
      const { data, ms } = await run(session, {
        input: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
        input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
        scales: new ort.Tensor("float32", Float32Array.from([inf.noise_scale, inf.length_scale / speed, inf.noise_w]), [3]),
        sid: new ort.Tensor("int64", BigInt64Array.from([BigInt(config.speaker_id_map[voice] ?? 0)]), [1]),
      });
      return { samples: data, rate: config.audio.sample_rate, ms };
    },
  };
}

// ---------- Kokoro 82M, 8-bit (24 kHz, British voices) ----------
export function kokoro(ort, files) {
  let session, table;
  const voiceData = new Map();
  return {
    id: "kokoro",
    rate: 24000,
    async load(get) {
      const [model, tok, ...vs] = await Promise.all([
        get(files.model),
        get(files.tokenizer),
        ...files.voices.map((v) => get(v.file)),
      ]);
      const vocab = JSON.parse(new TextDecoder().decode(tok)).model.vocab;
      table = new Map(Object.entries(vocab));
      files.voices.forEach((v, i) => voiceData.set(v.id, new Float32Array(vs[i])));
      session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
    },
    voices: () => [...voiceData.keys()],
    async speak(phonemes, voice, speed = 1) {
      const tokens = idsOf(phonemes, table).slice(0, 510);
      const v = voiceData.get(voice);
      // The voice's style vector is picked by the length of the line in tokens.
      const style = v.subarray(tokens.length * 256, (tokens.length + 1) * 256);
      const ids = [0, ...tokens, 0];
      const { data, ms } = await run(session, {
        input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
        style: new ort.Tensor("float32", Float32Array.from(style), [1, 256]),
        speed: new ort.Tensor("float32", Float32Array.from([speed]), [1]),
      });
      return { samples: data, rate: 24000, ms };
    },
  };
}
