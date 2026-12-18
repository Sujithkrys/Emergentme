import { getFixture, type Scene, type SceneOf, type VideoSpec } from "../src/index.js";

export function fx(name = "ledgerly"): VideoSpec {
  return getFixture(name);
}

export function sceneOf<T extends Scene["type"]>(spec: VideoSpec, type: T): SceneOf<T> {
  const s = spec.scenes.find((x) => x.type === type);
  if (!s) throw new Error(`no ${type} scene in fixture`);
  return s as SceneOf<T>;
}
