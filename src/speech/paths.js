// Where the speech worker and the voice files are, beside the game. tools/build-single.py rewrites both URLs
// for the one-file build: the worker is bundled next to the page as speech-worker.js, the voices in voice/.
export const SPEECH_WORKER = new URL("./worker.js", import.meta.url).href;
export const VOICE_BASE = new URL("../../voice/", import.meta.url).href;
/** The browser's store for the downloaded voice files. Bump when they change, so the old ones go. */
export const VOICE_CACHE = "bitwicket-voice-v1";
