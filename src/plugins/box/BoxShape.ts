import { EditorError } from "../../domain/EditorError.js";
import type { ChildMutation } from "../../domain/ShapeContainer.js";
import { GroupShape } from "../../domain/shapes/GroupShape.js";
import { RectShape } from "../../domain/shapes/RectShape.js";
import type { Shape } from "../../domain/shapes/Shape.js";
import { TextShape } from "../../domain/shapes/TextShape.js";

export class BoxShape extends GroupShape {
  public constructor(id: string, rect: RectShape, label: TextShape) {
    super(id);
    super.insertChild(rect);
    super.insertChild(label);
  }

  public override getTagName(): string { return "box"; }
  public override allowsChildMutation(_shape: Shape, _mutation: ChildMutation): boolean { return false; }
  public override insertChild(_shape: Shape, _index?: number): void { throw new EditorError("cannot add child to box: " + this.getId()); }
  public override removeChild(_shape: Shape): number { throw new EditorError("cannot remove child from box: " + this.getId()); }
  public override toSvgLines(indent: number): string[] {
    const prefix = "  ".repeat(indent);
    return [
      prefix + "<g " + this.svgAttributes([["data-kind", "box"]]) + ">",
      ...this.getChildren().flatMap((child) => child.toSvgLines(indent + 1)),
      prefix + "</g>",
    ];
  }
  public override clone(): BoxShape {
    const [rect, label] = this.getChildren().map((child) => child.clone());
    if (!(rect instanceof RectShape) || !(label instanceof TextShape)) throw new Error("invalid box invariant");
    return new BoxShape(this.getId(), rect, label);
  }
}
