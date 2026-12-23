import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { Easing, interpolate } from "remotion";

export const SANS = loadInter("normal", {
  weights: ["400", "600", "700", "800"],
  subsets: ["latin"],
}).fontFamily;

export const MONO = loadMono("normal", {
  weights: ["400", "700"],
  subsets: ["latin"],
}).fontFamily;

export const C = {
  bg: "#0b1220",
  panel: "#111a2e",
  border: "#1e2a44",
  navy: "#032147",
  yellow: "#ecad0a",
  blue: "#209dd7",
  purple: "#753991",
  purpleLight: "#a66cc4",
  gray: "#888888",
  text: "#e8edf5",
  muted: "#9aa7bd",
  green: "#3fb950",
  red: "#f85149",
};

export const METHOD_COLORS: Record<string, string> = {
  GET: C.blue,
  POST: C.purple,
  PUT: C.yellow,
};

// 0 to 1 over `duration` frames from `start`, with an ease-out.
export const enter = (frame: number, start: number, duration = 15) =>
  interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
