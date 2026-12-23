import { ALL_FORMATS, Input, UrlSource } from "mediabunny";
import { Composition, staticFile, type CalculateMetadataFunction } from "remotion";
import { FPS, totalFrames } from "./timeline";
import trace from "../public/network-trace.json";
import narration from "./narration.json";
import { buildTimeline, Tutorial, type TutorialProps } from "./Tutorial";

const mediaSeconds = async (src: string) => {
  const input = new Input({ formats: ALL_FORMATS, source: new UrlSource(src) });
  return input.computeDuration();
};

const calculateMetadata: CalculateMetadataFunction<TutorialProps> = async ({ props }) => {
  const lengths = (files: [string, string][]) =>
    Promise.all(
      files.map(async ([id, file]) => [id, await mediaSeconds(staticFile(file))] as const)
    ).then(Object.fromEntries);

  const clipSeconds = await lengths(Object.entries(trace.clips).map(([id, clip]) => [id, clip.file]));
  const voiceSeconds = await lengths(Object.keys(narration).map((id) => [id, `voice/${id}.mp3`]));
  return {
    durationInFrames: totalFrames(buildTimeline(clipSeconds), voiceSeconds),
    props: { ...props, clipSeconds, voiceSeconds },
  };
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Tutorial"
    component={Tutorial}
    durationInFrames={300}
    fps={FPS}
    width={1920}
    height={1080}
    defaultProps={{ clipSeconds: {}, voiceSeconds: {} }}
    calculateMetadata={calculateMetadata}
  />
);
