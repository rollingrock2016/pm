// An animated block diagram: boxes, and numbered steps that send a packet
// from one box to another. Times are in seconds from the start of the scene.
import type React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, enter, MONO } from "../theme";

export type FlowNode = {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  at?: number;
};

export type FlowGroup = { label: string; x: number; y: number; w: number; h: number; at?: number };

export type FlowStep = {
  label: string;
  at: number;
  // Omit both for a step that is only a note in the list.
  from?: string;
  to?: string;
  back?: boolean;
  tone?: "error" | "muted";
};

const TRAVEL = 0.9;

const center = (n: FlowNode) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });

// Where the line from the node's centre towards `to` crosses its edge.
const edgePoint = (n: FlowNode, to: { x: number; y: number }) => {
  const c = center(n);
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  const t = Math.min(
    dx ? n.w / 2 / Math.abs(dx) : Infinity,
    dy ? n.h / 2 / Math.abs(dy) : Infinity
  );
  return { x: c.x + dx * t, y: c.y + dy * t };
};

export const Flow: React.FC<{
  nodes: FlowNode[];
  steps?: FlowStep[];
  groups?: FlowGroup[];
  width: number;
  height: number;
  listWidth?: number;
}> = ({ nodes, steps = [], groups = [], width, height, listWidth = 600 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const active = steps.reduce((last, step, i) => (step.at <= now ? i : last), -1);

  return (
    <div style={{ display: "flex", gap: 48, height: "100%" }}>
      <div style={{ position: "relative", width, height, flexShrink: 0 }}>
        {groups.map((g) => {
          const shown = enter(frame, (g.at ?? 0.2) * fps, 18);
          return (
            <div
              key={g.label}
              style={{
                position: "absolute",
                left: g.x,
                top: g.y,
                width: g.w,
                height: g.h,
                border: `3px dashed ${C.gray}`,
                borderRadius: 24,
                opacity: shown,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -22,
                  left: 24,
                  background: C.bg,
                  padding: "0 12px",
                  fontSize: 26,
                  color: C.muted,
                  fontFamily: MONO,
                }}
              >
                {g.label}
              </div>
            </div>
          );
        })}

        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          {steps.map((step, i) => {
            if (!step.from || !step.to) return null;
            const a = byId[step.from];
            const b = byId[step.to];
            const p1 = edgePoint(a, center(b));
            const p2 = edgePoint(b, center(a));
            // Shift sideways so the way out and the way back don't overlap.
            const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
            const ox = (-(p2.y - p1.y) / len) * 10;
            const oy = ((p2.x - p1.x) / len) * 10;
            const progress = interpolate(now, [step.at, step.at + TRAVEL], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            if (progress === 0) return null;
            const color = step.tone === "error" ? C.red : step.back ? C.yellow : C.blue;
            const x = p1.x + ox + (p2.x - p1.x) * progress;
            const y = p1.y + oy + (p2.y - p1.y) * progress;
            const isCurrent = i === active;
            return (
              <g key={i} opacity={isCurrent ? 1 : 0.35}>
                <line
                  x1={p1.x + ox}
                  y1={p1.y + oy}
                  x2={x}
                  y2={y}
                  stroke={color}
                  strokeWidth={4}
                  strokeDasharray={step.back ? "10 8" : undefined}
                />
                {isCurrent ? (
                  <circle cx={x} cy={y} r={13} fill={color} stroke={C.bg} strokeWidth={4} />
                ) : null}
              </g>
            );
          })}
        </svg>

        {nodes.map((n) => {
          const shown = enter(frame, (n.at ?? 0.3) * fps, 15);
          const step = steps[active];
          const busy = step && (step.to === n.id || (!step.to && step.from === n.id));
          return (
            <div
              key={n.id}
              style={{
                position: "absolute",
                left: n.x,
                top: n.y,
                width: n.w,
                height: n.h,
                boxSizing: "border-box",
                background: C.navy,
                border: `3px solid ${busy ? C.yellow : (n.color ?? C.blue)}`,
                borderRadius: 18,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding: 12,
                opacity: shown,
                scale: String(0.9 + 0.1 * shown),
                boxShadow: busy ? "0 0 36px rgba(236,173,10,0.35)" : "none",
              }}
            >
              <div style={{ fontSize: 32, fontWeight: 800 }}>{n.label}</div>
              {n.sub ? (
                <div style={{ fontSize: 22, color: C.muted, fontFamily: MONO, marginTop: 6 }}>
                  {n.sub}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {steps.length ? (
        <div style={{ width: listWidth, display: "flex", flexDirection: "column", gap: 12 }}>
          {steps.map((step, i) => {
            const shown = enter(frame, step.at * fps, 12);
            const color =
              step.tone === "error" ? C.red : step.tone === "muted" ? C.gray : step.back ? C.yellow : C.blue;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  gap: 16,
                  alignItems: "flex-start",
                  opacity: shown * (i === active ? 1 : 0.55),
                  translate: `${(1 - shown) * 20}px 0px`,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    flexShrink: 0,
                    borderRadius: 20,
                    background: color,
                    color: C.bg,
                    fontWeight: 800,
                    fontSize: 24,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {i + 1}
                </div>
                <div style={{ fontSize: 27, lineHeight: 1.35 }}>{step.label}</div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
