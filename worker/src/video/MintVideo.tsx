/**
 * MintVideo: renders a VideoSpec. Scenes play back to back in a <Series> from buildTimeline;
 * every scene animates only from its schedule (the same numbers the sound engine uses).
 * Layers: continuous background, scenes (with entry transitions), captions, grain, vignette.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Series, useVideoConfig } from "remotion";
import { buildSchedules, buildTimeline, type VideoSpec } from "@mintframe/spec";
import { Background, Grain, Vignette } from "./core/Background";
import { Captions } from "./core/Captions";
import { loadFonts } from "./core/fonts";
import { buildLayout, LayoutContext } from "./core/layout";
import { buildTheme, ThemeContext } from "./core/theme";
import { Entry } from "./core/transitions";
import { FilmContext, type Film } from "./scenes/common";
import { SceneSwitch } from "./scenes";

loadFonts();

export interface MintVideoProps {
  spec: VideoSpec;
  [key: string]: unknown;
}

export const MintVideo: React.FC<MintVideoProps> = ({ spec }) => {
  const { width, height } = useVideoConfig();
  const film = useMemo<Film>(() => {
    const timeline = buildTimeline(spec);
    const theme = buildTheme(spec, width, height);
    const layout = buildLayout(width, height, theme, spec.style.captions);
    return { spec, timeline, theme, layout, fpb: timeline.framesPerBeat };
  }, [spec, width, height]);
  const schedules = useMemo(() => buildSchedules(spec), [spec]);
  const drops = film.timeline.scenes.filter((s) => s.id === spec.music.dropSceneId).map((s) => s.from);

  return (
    <FilmContext.Provider value={film}>
      <ThemeContext.Provider value={film.theme}>
        <LayoutContext.Provider value={film.layout}>
          <AbsoluteFill style={{ backgroundColor: film.theme.c.bg, fontFamily: film.theme.fontText, color: film.theme.c.ink }}>
            <Background kind={spec.style.background} drops={drops} />
            <Series>
              {film.timeline.scenes.map((ts, i) => (
                <Series.Sequence key={ts.id} durationInFrames={ts.durationInFrames} name={`${ts.id} ${ts.type}`}>
                  <Entry transition={i === 0 ? "cut" : ts.transition}>
                    <SceneSwitch scene={spec.scenes[i]!} sched={schedules[i]!} />
                  </Entry>
                </Series.Sequence>
              ))}
            </Series>
            {spec.style.captions ? <Captions slots={film.timeline.voSlots} fps={film.timeline.fps} /> : null}
            {spec.style.grain ? <Grain /> : null}
            <Vignette />
          </AbsoluteFill>
        </LayoutContext.Provider>
      </ThemeContext.Provider>
    </FilmContext.Provider>
  );
};
