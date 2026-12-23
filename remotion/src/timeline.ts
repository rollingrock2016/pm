import type React from "react";

// `seconds` is the least the scene needs for its visuals. The voice can make
// it longer.
export type Entry = { id: string; name: string; seconds: number; node: React.ReactNode };

export const FPS = 30;
export const FADE_FRAMES = 12;
// The voice starts once the fade in has finished, and the scene holds briefly after it.
export const VOICE_LEAD = 0.5;
const VOICE_TAIL = 0.8;

export const frames = (entry: Entry, voiceSeconds: Record<string, number>) =>
  Math.ceil(Math.max(entry.seconds, VOICE_LEAD + (voiceSeconds[entry.id] ?? 0) + VOICE_TAIL) * FPS);

// Each fade overlaps two scenes, so it shortens the total.
export const totalFrames = (entries: Entry[], voiceSeconds: Record<string, number>) =>
  entries.reduce((sum, entry) => sum + frames(entry, voiceSeconds), 0) -
  FADE_FRAMES * (entries.length - 1);
