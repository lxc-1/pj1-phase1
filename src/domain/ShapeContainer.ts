import type { Shape } from "./shapes/Shape.js";

export type ChildMutation = "delete" | "move" | "scale" | "set" | "reorder" | "reparent" | "ungroup";

export interface ShapeContainer {
  getChildren(): readonly Shape[];
  insertChild(shape: Shape, index?: number): void;
  removeChild(shape: Shape): number;
  indexOf(shape: Shape): number;
  containerLabel(): string;
  allowsChildMutation(shape: Shape, mutation: ChildMutation): boolean;
}
