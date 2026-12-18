// Throwaway Remotion entry used by the runner's tests and `render:local --smoke`.
// Mirrors the real entry's contract: composition "MintVideo", inputProps { spec }.
import { registerRoot } from "remotion";
import { SmokeRoot } from "./SmokeRoot";

registerRoot(SmokeRoot);
