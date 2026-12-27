/** Waits before each new try at something that wouldn't load (ms). */
const WAITS = [400, 1500];

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** `get()`, and again if it fails: a phone's signal comes and goes. */
export async function persist(get, waits = WAITS) {
  for (const wait of waits) {
    try {
      return await get();
    } catch {
      await pause(wait);
    }
  }
  return get();
}
