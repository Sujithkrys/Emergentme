/** Registers the single composition "MintVideo"; size and length come from the spec's timeline. */
import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import { buildTimeline, getFixture } from "@mintframe/spec";
import { COMPOSITION_ID } from "./composition";
import { MintVideo, type MintVideoProps } from "./MintVideo";

const calculateMetadata: CalculateMetadataFunction<MintVideoProps> = ({ props }) => {
  const t = buildTimeline(props.spec);
  return { durationInFrames: t.totalFrames, fps: t.fps, width: t.width, height: t.height };
};

const defaultSpec = getFixture("ledgerly");
const defaultTimeline = buildTimeline(defaultSpec);

export const Root: React.FC = () => (
  <Composition
    id={COMPOSITION_ID}
    component={MintVideo}
    defaultProps={{ spec: defaultSpec }}
    calculateMetadata={calculateMetadata}
    durationInFrames={defaultTimeline.totalFrames}
    fps={defaultTimeline.fps}
    width={defaultTimeline.width}
    height={defaultTimeline.height}
  />
);
