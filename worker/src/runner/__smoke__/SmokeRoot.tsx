import React from "react";
import { AbsoluteFill, Composition, Sequence, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { buildTimeline, getFixture, type VideoSpec } from "@mintframe/spec";

type Props = { spec: VideoSpec };

const calculateMetadata: CalculateMetadataFunction<Props> = ({ props }) => {
  const t = buildTimeline(props.spec);
  return { durationInFrames: t.totalFrames, width: t.width, height: t.height, fps: t.fps };
};

const SceneCard: React.FC<{ index: number; id: string; type: string; summary: string; duration: number; spec: VideoSpec }> = ({
  index,
  id,
  type,
  summary,
  duration,
  spec,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const short = Math.min(width, height);
  const p = Math.min(1, frame / Math.max(1, duration - 1));
  const { palette } = spec.brand;
  return (
    <AbsoluteFill style={{ background: palette.bg, color: palette.ink, fontFamily: "sans-serif", justifyContent: "center", alignItems: "center" }}>
      <div style={{ fontSize: short * 0.09, fontWeight: 700, color: palette.accent }}>{type}</div>
      <div style={{ fontSize: short * 0.035, marginTop: short * 0.02 }}>
        {spec.brand.name} / {id} / scene {index + 1}
      </div>
      <div style={{ fontSize: short * 0.022, marginTop: short * 0.02, maxWidth: width * 0.8, textAlign: "center", color: palette.muted }}>{summary}</div>
      <div style={{ position: "absolute", left: 0, bottom: 0, height: short * 0.012, width: `${p * 100}%`, background: palette.accent }} />
    </AbsoluteFill>
  );
};

const SmokeVideo: React.FC<Props> = ({ spec }) => {
  const t = buildTimeline(spec);
  return (
    <AbsoluteFill>
      {t.scenes.map((s, i) => (
        <Sequence key={s.id} from={s.from} durationInFrames={s.durationInFrames}>
          <SceneCard index={i} id={s.id} type={s.type} summary={s.summary} duration={s.durationInFrames} spec={spec} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const SmokeRoot: React.FC = () => (
  <Composition
    id="MintVideo"
    component={SmokeVideo}
    defaultProps={{ spec: getFixture("pulseboard") as VideoSpec }}
    calculateMetadata={calculateMetadata}
    durationInFrames={300}
    fps={30}
    width={1080}
    height={1920}
  />
);
