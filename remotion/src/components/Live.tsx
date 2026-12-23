// A live screen capture, with the API calls it made shown beside it in sync.
import { Video } from "@remotion/media";
import type React from "react";
import { AbsoluteFill, Freeze, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { boardBefore, describeRequest, HANDLERS, type Line } from "../describe";
import { C, enter, METHOD_COLORS, MONO, SANS } from "../theme";
import { getClip, type ClipId, type RequestEvent } from "../trace";
import { Background } from "./Frame";

const VIDEO = { left: 60, top: 150, width: 1280, height: 720 };

export type Callout = { at: number; text: string; seconds?: number };

const TONES: Record<NonNullable<Line["tone"]>, string> = {
  add: C.green,
  remove: C.red,
  change: C.yellow,
  muted: C.muted,
};

const Lines: React.FC<{ title: string; lines: Line[] }> = ({ title, lines }) => (
  <div style={{ marginTop: 14 }}>
    <div style={{ fontSize: 20, color: C.gray, textTransform: "uppercase", letterSpacing: 2 }}>
      {title}
    </div>
    <div style={{ fontFamily: MONO, fontSize: 19, lineHeight: 1.4, marginTop: 4 }}>
      {lines.slice(0, 6).map((line, i) => (
        <div key={i} style={{ color: line.tone ? TONES[line.tone] : C.text, wordBreak: "break-word" }}>
          {line.text}
        </div>
      ))}
    </div>
  </div>
);

const MethodPill: React.FC<{ event: RequestEvent; size: number }> = ({ event, size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: MONO, fontSize: size }}>
    <span
      style={{
        background: METHOD_COLORS[event.method],
        color: event.method === "PUT" ? C.bg : "#fff",
        fontWeight: 700,
        borderRadius: 8,
        padding: "2px 10px",
      }}
    >
      {event.method}
    </span>
    <span style={{ fontWeight: 700 }}>{event.path}</span>
    <span style={{ color: event.status < 400 ? C.green : C.red, marginLeft: "auto" }}>
      {event.status}
    </span>
    {size > 22 ? <span style={{ color: C.muted, fontSize: 20 }}>{event.ms} ms</span> : null}
  </div>
);

const ApiPanel: React.FC<{ clipId: ClipId; from: number }> = ({ clipId, from }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = from + frame / fps;
  const requests = getClip(clipId).events.filter((e): e is RequestEvent => e.type === "request");
  const visible = requests.filter((e) => e.t >= from - 0.05 && e.t <= now);
  const latest = visible[visible.length - 1];
  const older = visible.slice(0, -1).reverse().slice(0, 3);

  return (
    <div
      style={{
        position: "absolute",
        left: VIDEO.left + VIDEO.width + 40,
        right: 60,
        top: VIDEO.top,
        height: VIDEO.height,
        display: "flex",
        flexDirection: "column",
        gap: 16,
        overflow: "hidden",
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 700, color: C.gray, letterSpacing: 3 }}>
        API CALLS
      </div>
      {latest ? (
        <LatestCall key={latest.t} event={latest} requests={requests} shownAt={latest.t - from} />
      ) : (
        <div style={{ fontSize: 26, color: C.muted, lineHeight: 1.4 }}>
          No requests yet. Watch for the next click.
        </div>
      )}
      {older.map((event) => (
        <div
          key={event.t}
          style={{
            background: C.panel,
            border: `2px solid ${C.border}`,
            borderRadius: 12,
            padding: "10px 16px",
            opacity: 0.6,
          }}
        >
          <MethodPill event={event} size={20} />
        </div>
      ))}
    </div>
  );
};

const LatestCall: React.FC<{ event: RequestEvent; requests: RequestEvent[]; shownAt: number }> = ({
  event,
  requests,
  shownAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shown = enter(frame, shownAt * fps, 12);
  const handler = HANDLERS[`${event.method} ${event.path}`];
  const { sent, received } = describeRequest(event, boardBefore(requests, requests.indexOf(event)));

  return (
    <div
      style={{
        background: C.panel,
        border: `2px solid ${METHOD_COLORS[event.method]}`,
        borderRadius: 16,
        padding: "18px 20px",
        opacity: shown,
        translate: `${(1 - shown) * 40}px 0px`,
        boxShadow: `0 0 ${30 * (1 - shown) + 10}px rgba(32,157,215,0.25)`,
      }}
    >
      <MethodPill event={event} size={26} />
      {sent.length ? <Lines title="Sent" lines={sent} /> : null}
      <Lines title="Received" lines={received} />
      {handler ? (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 20, color: C.gray, textTransform: "uppercase", letterSpacing: 2 }}>
            Handled by
          </div>
          <div style={{ fontFamily: MONO, fontSize: 19, lineHeight: 1.4, marginTop: 4 }}>
            <div style={{ color: C.blue }}>{handler.client}</div>
            {handler.server.map((step) => (
              <div key={step} style={{ color: C.purpleLight }}>
                {"  -> "}
                {step}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const CalloutBox: React.FC<{ callout: Callout; from: number }> = ({ callout, from }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = (callout.at - from) * fps;
  const end = start + (callout.seconds ?? 4) * fps;
  const shown = Math.min(enter(frame, start, 10), 1 - enter(frame, end, 10));
  if (shown <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: VIDEO.left + 40,
        top: VIDEO.top + VIDEO.height - 130,
        maxWidth: 900,
        background: "rgba(3,33,71,0.95)",
        borderLeft: `8px solid ${C.yellow}`,
        borderRadius: 12,
        padding: "18px 28px",
        fontSize: 32,
        fontWeight: 600,
        color: "#fff",
        opacity: shown,
        translate: `0px ${(1 - shown) * 20}px`,
        boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
      }}
    >
      {callout.text}
    </div>
  );
};

// Plays the clip from `from` seconds, holding the last frame if the scene is
// longer than what is left of the clip.
export const LiveScene: React.FC<{
  clipId: ClipId;
  from: number;
  // Seconds of the clip the scene plays, then holds.
  play: number;
  kicker: string;
  title: string;
  callouts?: Callout[];
}> = ({ clipId, from, play, kicker, title, callouts = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const last = Math.max(0, Math.floor(play * fps) - 1);
  const shown = enter(frame, 0, 15);

  return (
    <AbsoluteFill style={{ fontFamily: SANS, color: C.text }}>
      <Background />
      <div style={{ position: "absolute", left: VIDEO.left, top: 44, opacity: shown }}>
        <div
          style={{ fontSize: 24, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: C.yellow }}
        >
          {kicker}
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, marginTop: 4 }}>{title}</div>
      </div>
      <div
        style={{
          position: "absolute",
          ...VIDEO,
          borderRadius: 16,
          overflow: "hidden",
          border: `2px solid ${C.border}`,
          boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
        }}
      >
        <Freeze frame={last} active={(f) => f >= last}>
          <Video
            src={staticFile(getClip(clipId).file)}
            trimBefore={Math.round(from * fps)}
            muted
            style={{ width: VIDEO.width, height: VIDEO.height }}
          />
        </Freeze>
      </div>
      <ApiPanel clipId={clipId} from={from} />
      {callouts.map((callout) => (
        <CalloutBox key={callout.text} callout={callout} from={from} />
      ))}
    </AbsoluteFill>
  );
};
