import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import React from "react";
import { staticFile } from "remotion";
import { Caption } from "./components/Frame";
import narration from "./narration.json";
import { ChapterCard, ColdOpen } from "./scenes/Intro";
import { Backend, DataAndAI, Frontend, Languages, Requirements, Tools } from "./scenes/Chapter1";
import { AiPath, DataModel, DockerBuild, SaveLifecycle, Sessions, System } from "./scenes/Chapter2";
import { liveScenes } from "./scenes/Chapter3";
import { FolderMap, Outro, Permissions, Rules, Testing } from "./scenes/Chapter4";
import { FADE_FRAMES, FPS, frames, VOICE_LEAD, type Entry } from "./timeline";

export type TutorialProps = {
  // Lengths in seconds of each recorded clip, and each voice file, keyed by
  // id. Filled in by calculateMetadata.
  clipSeconds: Record<string, number>;
  voiceSeconds: Record<string, number>;
};

// The scene order, and the least each scene needs for its visuals. The voice
// sets the length of most scenes, and the recordings set the live ones, so the
// list is built in code rather than as separate JSX nodes.
export const buildTimeline = (clipSeconds: Record<string, number>): Entry[] => [
  { id: "cold-open", name: "Cold open", seconds: 3, node: <ColdOpen /> },

  { id: "chapter-1", name: "Chapter 1", seconds: 4, node: <ChapterCard number={1} title="The tech stack" goal="What it is built with, and why" /> },
  { id: "requirements", name: "Requirements", seconds: 3, node: <Requirements /> },
  { id: "languages", name: "Languages", seconds: 3, node: <Languages /> },
  { id: "website", name: "Website", seconds: 3, node: <Frontend /> },
  { id: "server", name: "Server", seconds: 3, node: <Backend /> },
  { id: "data-and-ai", name: "Data and AI", seconds: 3, node: <DataAndAI /> },
  { id: "tools", name: "Tools", seconds: 3, node: <Tools /> },

  { id: "chapter-2", name: "Chapter 2", seconds: 4, node: <ChapterCard number={2} title="Architecture" goal="How a request travels" /> },
  { id: "system", name: "System", seconds: 3, node: <System /> },
  { id: "docker-build", name: "Docker build", seconds: 3, node: <DockerBuild /> },
  { id: "one-save", name: "One save", seconds: 3, node: <SaveLifecycle /> },
  { id: "sessions", name: "Sessions", seconds: 3, node: <Sessions /> },
  { id: "data-model", name: "Data model", seconds: 3, node: <DataModel /> },
  { id: "ai-path", name: "AI path", seconds: 3, node: <AiPath /> },

  { id: "chapter-3", name: "Chapter 3", seconds: 4, node: <ChapterCard number={3} title="In the app" goal="Every click, and the call behind it" /> },
  ...liveScenes(clipSeconds),

  { id: "chapter-4", name: "Chapter 4", seconds: 4, node: <ChapterCard number={4} title="Recap" goal="The codebase, and the rules it was built by" /> },
  { id: "folder-map", name: "Folder map", seconds: 3, node: <FolderMap /> },
  { id: "rules", name: "Rules", seconds: 3, node: <Rules /> },
  { id: "permissions", name: "Permissions", seconds: 3, node: <Permissions /> },
  { id: "testing", name: "Testing", seconds: 3, node: <Testing /> },
  { id: "outro", name: "Outro", seconds: 3, node: <Outro /> },
];

export const Tutorial: React.FC<TutorialProps> = ({ clipSeconds, voiceSeconds }) => (
  <TransitionSeries name="Scenes">
    {buildTimeline(clipSeconds).map((entry, i) => (
      <React.Fragment key={entry.name}>
        {i > 0 ? (
          <TransitionSeries.Transition
            presentation={fade()}
            timing={linearTiming({ durationInFrames: FADE_FRAMES })}
          />
        ) : null}
        <TransitionSeries.Sequence name={entry.name} durationInFrames={frames(entry, voiceSeconds)}>
          {entry.node}
          <Audio
            name={`Voice: ${entry.name}`}
            src={staticFile(`voice/${entry.id}.mp3`)}
            from={Math.round(VOICE_LEAD * FPS)}
          />
          <Caption
            text={narration[entry.id as keyof typeof narration]}
            from={Math.round(VOICE_LEAD * FPS)}
            duration={Math.round((voiceSeconds[entry.id] ?? 0) * FPS)}
          />
        </TransitionSeries.Sequence>
      </React.Fragment>
    ))}
  </TransitionSeries>
);
