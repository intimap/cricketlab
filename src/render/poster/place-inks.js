/**
 * Each ground's own colours: the inks it swaps in the four printings (inks.js), by its map's name. They're given
 * as they print at midday; at other times the hour's own inks take over by degrees (LOCAL).
 */
export const PLACES = {
  // An English summer: soft greens under a duck-egg sky, brick and slate.
  ABBEYFIELD: {
    sky: "#a9cdc8", rays: "#b8d6cf", halo: "#f6e6b4", grass: "#86b05a", stripe: "#789f52", turfShade: "#42705a",
    leaf: "#56875a", pine: "#28504a", far: "#7da58e", farShade: "#557f78", brick: "#a8503c", wood: "#d9b46a", stone: "#d8cdb0",
  },
  // Teal water and coral roofs.
  "BAYSIDE OVAL": {
    sky: "#8fd0cc", rays: "#a4dad2", halo: "#fbd9a0", sun: "#fff2d0", brick: "#e26a4e", wood: "#f4c25c", grass: "#8abf5c",
    stripe: "#7cb354", sea: "#1f9aa0", glint: "#c9f0e2", leaf: "#468a62", pine: "#1b4f50", far: "#5fa58e", farShade: "#387c78",
  },
  // Steel and mustard.
  "CITY BOWL": {
    sky: "#9db8cc", rays: "#aec5d4", halo: "#f3d27c", brick: "#d8a030", wood: "#e4b83c", cool: "#8098b0", navy: "#22344f",
    dark: "#1b2a44", grass: "#7fb552", stripe: "#72a94c", pave: "#bcbcb4",
  },
  // Red earth, gold light and eucalyptus.
  "IRONBARK OVAL": {
    sky: "#6cbcd4", rays: "#84c8da", halo: "#f8d070", brick: "#c65a2e", wood: "#e8a83c", grass: "#a4b84c", stripe: "#97ad46",
    turfShade: "#56733e", leaf: "#7f9a5e", pine: "#3c5a48", far: "#93a578", farShade: "#647f68", pitch: "#dcab62", pave: "#d8b078",
  },
  // Clear mountain blue, tussock gold.
  "TUSSOCK PARK": {
    sky: "#6fb0d8", rays: "#86c0e0", halo: "#fbe6a4", cloud: "#fbf7ea", grass: "#8dbb4a", stripe: "#7fb044", leaf: "#3f7f50",
    pine: "#173f42", far: "#4f8f76", farShade: "#2e6460", hill: "#5b83a0", hillShade: "#34587c", brick: "#c8703a", wood: "#e8c45a",
  },
  // A mauve mountain over terracotta.
  "KLOOF OVAL": {
    sky: "#8cc4d4", rays: "#a0d0da", halo: "#fbd48c", hill: "#a0849c", hillShade: "#64547c", brick: "#c8643c", wood: "#e8b050",
    grass: "#86b450", stripe: "#79a84a", leaf: "#4c8450", pine: "#22483e", far: "#6c9a70", farShade: "#446e64",
  },
  // Marigold and vermilion, a hot pale sky.
  "GULMOHAR STADIUM": {
    sky: "#f0cf8a", rays: "#f6dc9e", halo: "#f89c3c", sun: "#fff0c0", cloud: "#fdf2d8", brick: "#d8442c", wood: "#f6a828",
    navy: "#4a2446", dark: "#3a1f44", cool: "#b89a94", grass: "#a0b448", stripe: "#94a842", turfShade: "#5c7040", pitch: "#dca468",
    pave: "#e0c090", leaf: "#5c8a40", pine: "#2f4e38", far: "#8c9c5c", farShade: "#5f7a54",
  },
  // Dust and rose with a deep green.
  "FIVE RIVERS STADIUM": {
    sky: "#ecc4a8", rays: "#f2d0b4", halo: "#f8dc9c", sun: "#fff4d4", cloud: "#fbeede", brick: "#b8543c", wood: "#e8b454",
    grass: "#8fae4a", stripe: "#82a244", turfShade: "#486a44", leaf: "#2f8058", pine: "#144a3c", far: "#7a9c74", farShade: "#4c7860",
    pave: "#dcbc98", cool: "#b09a98", dark: "#143c38", navy: "#1c4440",
  },
  // Turquoise sea and old warm stone.
  "FORT GREEN": {
    sky: "#84d0d0", rays: "#9adad4", halo: "#fbdc90", sea: "#18a0a4", glint: "#d0f4e4", brick: "#e0644c", wood: "#f0b84c",
    stone: "#dcb888", stoneShade: "#8c6a64", leaf: "#4a9850", pine: "#14504a", far: "#5cac84", farShade: "#2f7c70", hill: "#4a9468",
    hillShade: "#2c6c60", grass: "#86c050", stripe: "#78b448",
  },
  // Aqua, hot yellow and a red roof.
  "TRADEWINDS OVAL": {
    sky: "#5cc4d8", rays: "#78d0de", halo: "#fce070", sun: "#fff6c4", cloud: "#fff6e0", sea: "#0f98b4", glint: "#c4f4ec",
    sand: "#fae4b0", brick: "#e84c3c", wood: "#fcc82c", leaf: "#3c9c50", pine: "#10504c", far: "#48a878", farShade: "#267868",
    hill: "#3c9c60", hillShade: "#1f6c5c", grass: "#84c44c", stripe: "#76b844",
  },
  // Lily pink and river green under a damp sky.
  "SHAPLA STADIUM": {
    sky: "#a4d0c4", rays: "#b6dacc", halo: "#fbdca8", brick: "#d8505c", wood: "#ecb45c", stone: "#ece4d0", leaf: "#2f8c50",
    pine: "#14503c", far: "#6aa878", farShade: "#3c7a60", grass: "#7cb850", stripe: "#6eaa48", pave: "#d0c4a4",
  },
  // Saffron, bare rock and a deep high-altitude blue.
  "SAFFRON PARK": {
    sky: "#5ca8d4", rays: "#78b8dc", halo: "#f8cc78", cloud: "#fdf6e8", hill: "#b4906c", hillShade: "#7c6054", brick: "#c05c38",
    wood: "#eeb03c", grass: "#9cb44c", stripe: "#8ea644", turfShade: "#5c7440", leaf: "#6a9450", pine: "#365840", far: "#b09c70",
    farShade: "#806c58", pitch: "#dcae70", pave: "#d8bc8c",
  },
  // Wet greens, slate water, a silver sky.
  LOUGHSIDE: {
    sky: "#a4c4cc", rays: "#b6d0d4", halo: "#f4e4b8", sea: "#4a8494", glint: "#d4e8e4", brick: "#a4584c", wood: "#d8bc78",
    stone: "#d4d0c0", leaf: "#3f8c54", pine: "#1a4e44", far: "#64a07c", farShade: "#3c7468", hill: "#5c9474", hillShade: "#38685c",
    grass: "#6cb450", stripe: "#5ea648",
  },
  // Copper leaves, granite and red earth.
  "MSASA PARK": {
    sky: "#74bcd8", rays: "#8cc8de", halo: "#fad48c", hill: "#a89888", hillShade: "#74645c", brick: "#c4482c", wood: "#ecb044",
    grass: "#a0b44c", stripe: "#92a644", turfShade: "#5e7240", leaf: "#94844a", pine: "#4c5c38", far: "#a0a068", farShade: "#6c7850",
    pitch: "#d8a464", pave: "#d8a87c",
  },
}; // prettier-ignore

/** How much of a ground's own colour shows at each time of day. Its sky's is for the daytime only. */
export const LOCAL = { midday: 1, afternoon: 0.5, evening: 0.28, night: 0.18 };
export const LOCAL_SKY = { midday: 1, afternoon: 0.3, evening: 0, night: 0 };

/** Each ground's own sunset: [sky, rays, cloud]. */
export const DUSKS = {
  ABBEYFIELD: ["#dc8a78", "#e49a84", "#f8d0b0"],
  "BAYSIDE OVAL": ["#f0785c", "#f58c68", "#fcc894"],
  "CITY BOWL": ["#dc8c3c", "#e69c48", "#f8cc88"],
  "IRONBARK OVAL": ["#d8502c", "#e26436", "#f8a864"],
  "TUSSOCK PARK": ["#b0648c", "#be7494", "#f0b0a8"],
  "KLOOF OVAL": ["#d45c74", "#de6e7c", "#f8b89c"],
  "GULMOHAR STADIUM": ["#e8742c", "#f08838", "#fcc070"],
  "FIVE RIVERS STADIUM": ["#d87068", "#e28470", "#f8c4a0"],
  "FORT GREEN": ["#e46a5c", "#ec7e66", "#fcc49c"],
  "TRADEWINDS OVAL": ["#e85080", "#f06884", "#fcb898"],
  "SHAPLA STADIUM": ["#dc6078", "#e6747c", "#f8b8a0"],
  "SAFFRON PARK": ["#d86838", "#e47c44", "#fcbc78"],
  LOUGHSIDE: ["#b87084", "#c6808a", "#f0bcac"],
  "MSASA PARK": ["#e0602c", "#ea7638", "#fcb468"],
}; // prettier-ignore
