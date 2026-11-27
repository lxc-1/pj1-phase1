import { EditorError } from "../../domain/EditorError.js";
import type { ChildMutation } from "../../domain/ShapeContainer.js";
import type { Shape } from "../../domain/shapes/Shape.js";

export function assertShapeMutationAllowed(shape: Shape, mutation: ChildMutation): void {
  const parent = shape.getParent();
  if (parent && !parent.allowsChildMutation(shape, mutation)) {
    throw new EditorError("cannot " + mutation + " protected child: " + shape.getId());
  }
}
