// Shared types of the CLI command trees.
import type { Device } from "../sim/model";
import type { CommandNode } from "./parser";
import type { Session } from "./session";

/** Command handlers change `next`, the session that `execute` will return. `dev` belongs to `next.net`. */
export interface Ctx { next: Session; dev: Device }
export type Node = CommandNode<Ctx>;
