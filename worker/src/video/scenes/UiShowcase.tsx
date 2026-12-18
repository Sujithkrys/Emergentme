/**
 * ui-showcase: the product window rises from depth on screenFrame while the camera moves
 * continuously (push / pan / tilt) from camera.start to camera.end. Rows, cards and the chart
 * build on their schedule frames; the scene's focus item (accent, else warn) then lifts toward
 * the camera so the shot reads as a designed piece, not a screenshot.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ease, kf, pop, ramp, enterPop } from "../core/motion";
import { useTheme } from "../core/theme";
import { Camera3D } from "../core/Camera";
import { LiftedItem, ScreenView } from "../kit/screens/Screen";
import { Headline, headlineSplit, useFilm, type SceneProps } from "./common";
import { placeWindow } from "./stage";

export const UiShowcaseScene: React.FC<SceneProps<"ui-showcase">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const screen = scene.props.screen;
  const { head, area } = headlineSplit(th, layout, scene.props.headline);
  const p = placeWindow(th, layout, area, screen);
  const sc = sched.screen;
  const enter = enterPop(frame, sc.screenFrame, th.spring);
  const t = ramp(frame, [sched.camera.start, sched.camera.end], [0, 1], ease.linear);
  const land = layout.orientation === "landscape";
  let rx = 0, ry = 0, scale = 1, x = 0, y = 0;
  switch (scene.props.camera) {
    case "push":
      rx = kf(t, [0, 1], [12, 3]);
      scale = kf(t, [0, 1], [0.95, 1.03], ease.out);
      break;
    case "pan":
      ry = kf(t, [0, 1], [-9, 6]) * (land ? 1 : 0.6);
      rx = 4;
      x = kf(t, [0, 1], [50, -40]) * th.s;
      break;
    case "tilt":
      rx = kf(t, [0, 1], [20, 5], ease.out);
      y = kf(t, [0, 1], [30, -10]) * th.s;
      scale = kf(t, [0, 1], [0.97, 1.01]);
      break;
  }
  // entry: rise from depth
  const enterRx = (1 - enter) * 16;
  const accentIdx = screen.items.findIndex((i) => i.status === "accent");
  const focusIdx = accentIdx >= 0 ? accentIdx : screen.items.findIndex((i) => i.status === "warn");
  const focusId = focusIdx >= 0 ? screen.items[focusIdx]!.id : null;
  const lastItem = sc.itemFrames[sc.itemFrames.length - 1] ?? sc.screenFrame;
  const liftStart = Math.max(lastItem + 6, sc.readyFrame - 4);
  const lift = focusId ? ramp(frame, [liftStart, liftStart + 14], [0, 1], ease.out) : 0;

  return (
    <AbsoluteFill>
      {head && scene.props.headline && sched.headlineFrame !== null ? (
        <Headline text={scene.props.headline} frame={frame} at={sched.headlineFrame} rect={head} />
      ) : null}
      <Camera3D rx={rx + enterRx} ry={ry} scale={scale} x={x} y={y + (1 - enter) * 90 * th.s} perspective={2600 * th.s} origin={`50% ${((p.y + (p.h * p.scale) / 2) / th.height) * 100}%`}>
        <div
          style={{
            position: "absolute",
            left: p.x,
            top: p.y,
            transform: `scale(${p.scale})`,
            transformOrigin: "0 0",
          }}
        >
          <div style={{ transform: `scale(${0.93 + 0.07 * enter})`, transformOrigin: "50% 50%", opacity: Math.min(1, enter * 1.6) }}>
            <ScreenView screen={screen} geo={p.geo} frame={frame} sched={sc} state={{ lift: focusId ? { id: focusId, p: lift } : null }} uid={scene.id} />
            {focusId ? <LiftedItem screen={screen} geo={p.geo} frame={frame} sched={sc} uid={scene.id} id={focusId} p={lift} /> : null}
          </div>
        </div>
      </Camera3D>
    </AbsoluteFill>
  );
};
