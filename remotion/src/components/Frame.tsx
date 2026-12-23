import type React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, enter, SANS } from "../theme";

// The narration, shown a few sentences at a time while the voice speaks
// from `from` for `duration` frames, paced by word count.
export const Caption: React.FC<{ text: string; from: number; duration: number }> = ({
  text,
  from,
  duration,
}) => {
  const frame = useCurrentFrame();

  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  for (const sentence of sentences) {
    const last = chunks[chunks.length - 1];
    if (last && (last + " " + sentence).split(" ").length <= 24) {
      chunks[chunks.length - 1] = `${last} ${sentence}`;
    } else {
      chunks.push(sentence);
    }
  }

  const words = chunks.map((chunk) => chunk.split(" ").length);
  const total = words.reduce((a, b) => a + b, 0);
  let at = from;
  const timed = chunks.map((chunk, i) => {
    const from = at;
    at += (words[i] / total) * duration;
    return { chunk, from, to: at };
  });
  const current = timed.find((c) => frame < c.to) ?? timed[timed.length - 1];

  return (
    <div
      style={{
        position: "absolute",
        left: 160,
        right: 160,
        bottom: 36,
        minHeight: 120,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: SANS,
        fontSize: 36,
        lineHeight: 1.35,
        color: C.text,
        opacity: interpolate(frame, [current.from, current.from + 6], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      }}
    >
      <span
        style={{
          background: "rgba(11,18,32,0.88)",
          padding: "10px 24px",
          borderRadius: 12,
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
        }}
      >
        {current.chunk}
      </span>
    </div>
  );
};

export const Background: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: C.bg,
      backgroundImage: `radial-gradient(circle at 1px 1px, ${C.border} 1.5px, transparent 0)`,
      backgroundSize: "48px 48px",
    }}
  />
);

// The standard illustrated scene: a heading and its content.
export const SceneFrame: React.FC<{
  kicker: string;
  title: string;
  children: React.ReactNode;
}> = ({ kicker, title, children }) => {
  const frame = useCurrentFrame();
  const shown = enter(frame, 0, 18);
  return (
    <AbsoluteFill style={{ fontFamily: SANS, color: C.text }}>
      <Background />
      <div
        style={{
          position: "absolute",
          left: 100,
          top: 64,
          opacity: shown,
          translate: `${(1 - shown) * -30}px 0px`,
        }}
      >
        <div
          style={{
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: C.yellow,
          }}
        >
          {kicker}
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, marginTop: 6 }}>{title}</div>
      </div>
      <div style={{ position: "absolute", left: 100, right: 100, top: 230, bottom: 190 }}>
        {children}
      </div>
    </AbsoluteFill>
  );
};
