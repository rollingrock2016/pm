import { Video } from "@remotion/media";
import type React from "react";
import { AbsoluteFill, Freeze, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Tags } from "../components/Blocks";
import { Background } from "../components/Frame";
import { C, enter, SANS } from "../theme";

export const ColdOpen: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const title = "Kanban Studio, under the hood";
  const typed = Math.floor(
    interpolate(frame, [1 * fps, 3 * fps], [0, title.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  return (
    <AbsoluteFill style={{ fontFamily: SANS, color: C.text, backgroundColor: "#000" }}>
      <AbsoluteFill
        style={{
          opacity: interpolate(frame, [0, 1.5 * fps], [0, 0.35], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          filter: "blur(10px)",
          scale: "1.05",
        }}
      >
        <Freeze frame={60}>
          <Video src={staticFile("clips/02-add-card.webm")} muted style={{ width: 1920, height: 1080 }} />
        </Freeze>
      </AbsoluteFill>
      <AbsoluteFill
        style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 48 }}
      >
        <div style={{ fontSize: 110, fontWeight: 800, minHeight: 140 }}>
          {title.slice(0, typed)}
          <span style={{ color: C.yellow, opacity: frame % 30 < 15 ? 1 : 0 }}>|</span>
        </div>
        <div style={{ width: 1000 * enter(frame, 3 * fps, 20), height: 6, background: C.yellow }} />
        <Tags
          at={3.5}
          stagger={0.5}
          fontSize={36}
          items={[
            { text: "Next.js", color: C.blue },
            { text: "FastAPI", color: C.purpleLight },
            { text: "SQLite", color: C.yellow },
            { text: "OpenRouter", color: C.green },
          ]}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const ChapterCard: React.FC<{ number: number; title: string; goal: string }> = ({
  number,
  title,
  goal,
}) => {
  const frame = useCurrentFrame();
  const shown = enter(frame, 0, 18);
  return (
    <AbsoluteFill style={{ fontFamily: SANS, color: C.text }}>
      <Background />
      <AbsoluteFill style={{ justifyContent: "center", paddingLeft: 200 }}>
        <div style={{ fontSize: 40, fontWeight: 700, color: C.yellow, letterSpacing: 6, opacity: shown }}>
          CHAPTER {number}
        </div>
        <div
          style={{
            fontSize: 120,
            fontWeight: 800,
            marginTop: 10,
            opacity: shown,
            translate: `${(1 - shown) * -40}px 0px`,
          }}
        >
          {title}
        </div>
        <div style={{ width: 900 * enter(frame, 8, 24), height: 8, background: C.yellow, margin: "28px 0" }} />
        <div style={{ fontSize: 48, color: C.muted, opacity: enter(frame, 14, 18) }}>{goal}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
