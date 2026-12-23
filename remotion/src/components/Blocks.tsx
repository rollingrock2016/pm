// Building blocks for illustrated scenes. Times are in seconds from the
// start of the scene.
import type React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { C, enter, MONO } from "../theme";

const useEnter = (at: number, duration = 15) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return enter(frame, at * fps, duration);
};

const Appear: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  at,
  children,
  style,
}) => {
  const shown = useEnter(at);
  return (
    <div style={{ ...style, opacity: shown, translate: `0px ${(1 - shown) * 24}px` }}>
      {children}
    </div>
  );
};

export type CardItem = {
  title: string;
  meta?: string;
  body: string;
  color?: string;
};

export const Cards: React.FC<{
  items: CardItem[];
  columns: number;
  at?: number;
  stagger?: number;
  highlight?: { index: number; at: number };
}> = ({ items, columns, at = 0.4, stagger = 0.5, highlight }) => {
  const lit = useEnter(highlight?.at ?? 1e6, 12);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gap: 28,
      }}
    >
      {items.map((item, i) => {
        const glow = highlight?.index === i ? lit : 0;
        return (
          <Appear key={item.title} at={at + i * stagger}>
            <div
              style={{
                background: C.panel,
                border: `2px solid ${glow ? C.yellow : C.border}`,
                borderTop: `6px solid ${item.color ?? C.blue}`,
                borderRadius: 16,
                padding: "26px 30px",
                height: "100%",
                boxSizing: "border-box",
                boxShadow: glow ? `0 0 ${40 * glow}px rgba(236,173,10,${0.35 * glow})` : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                <div style={{ fontSize: 40, fontWeight: 800 }}>{item.title}</div>
                {item.meta ? (
                  <div style={{ fontFamily: MONO, fontSize: 26, color: C.muted }}>{item.meta}</div>
                ) : null}
              </div>
              <div style={{ fontSize: 29, lineHeight: 1.4, color: C.muted, marginTop: 10 }}>
                {item.body}
              </div>
            </div>
          </Appear>
        );
      })}
    </div>
  );
};

export const Code: React.FC<{
  file: string;
  code: string;
  highlight?: number[];
  at?: number;
  highlightAt?: number;
  fontSize?: number;
}> = ({ file, code, highlight = [], at = 0.4, highlightAt = 1.5, fontSize = 28 }) => {
  const lit = useEnter(highlightAt, 12);
  return (
    <Appear at={at}>
      <div
        style={{
          background: "#0d1526",
          border: `2px solid ${C.border}`,
          borderRadius: 16,
          overflow: "hidden",
          fontFamily: MONO,
          fontSize,
        }}
      >
        <div
          style={{
            padding: "12px 24px",
            borderBottom: `2px solid ${C.border}`,
            color: C.muted,
            fontSize: 24,
          }}
        >
          {file}
        </div>
        <div style={{ padding: "16px 0" }}>
          {code.split("\n").map((line, i) => {
            const on = highlight.includes(i + 1) ? lit : 0;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  whiteSpace: "pre",
                  lineHeight: 1.55,
                  background: `rgba(236,173,10,${0.16 * on})`,
                  borderLeft: `5px solid rgba(236,173,10,${on})`,
                }}
              >
                <span style={{ width: 64, textAlign: "right", paddingRight: 20, color: "#4a5873" }}>
                  {i + 1}
                </span>
                <span style={{ color: on ? "#fff" : "#c9d3e3" }}>{line}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Appear>
  );
};

export const Tags: React.FC<{
  items: { text: string; color?: string; strike?: boolean }[];
  at?: number;
  stagger?: number;
  fontSize?: number;
}> = ({ items, at = 0.4, stagger = 0.4, fontSize = 30 }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
    {items.map((item, i) => (
      <Appear key={item.text} at={at + i * stagger}>
        <div
          style={{
            border: `2px solid ${item.color ?? C.blue}`,
            color: item.color ?? C.blue,
            borderRadius: 999,
            padding: "10px 26px",
            fontSize,
            fontWeight: 600,
            textDecoration: item.strike ? "line-through" : "none",
          }}
        >
          {item.text}
        </div>
      </Appear>
    ))}
  </div>
);

export const Checklist: React.FC<{
  items: string[];
  at?: number;
  stagger?: number;
  color?: string;
}> = ({ items, at = 0.4, stagger = 0.8, color = C.green }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
    {items.map((item, i) => (
      <Appear key={item} at={at + i * stagger}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 40 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: color,
              color: C.bg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 32,
              flexShrink: 0,
            }}
          >
            {i + 1}
          </div>
          {item}
        </div>
      </Appear>
    ))}
  </div>
);

export const Note: React.FC<{
  at: number;
  children: React.ReactNode;
  color?: string;
  style?: React.CSSProperties;
}> = ({ at, children, color = C.yellow, style }) => (
  <Appear at={at} style={style}>
    <div
      style={{
        borderLeft: `6px solid ${color}`,
        background: "rgba(17,26,46,0.95)",
        padding: "18px 26px",
        borderRadius: 10,
        fontSize: 32,
        lineHeight: 1.4,
      }}
    >
      {children}
    </div>
  </Appear>
);

export { Appear };
