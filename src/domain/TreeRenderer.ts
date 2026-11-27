import { EditorError } from "./EditorError.js";
import type { SvgDocument } from "./SvgDocument.js";
import { GroupShape } from "./shapes/GroupShape.js";
import type { Shape } from "./shapes/Shape.js";
import type { TreeDecorator } from "../extensions/ExtensionContracts.js";

export class TreeRenderer {
  public constructor(private readonly decorators: readonly TreeDecorator[] = []) {}

  public render(document: SvgDocument, id?: string): string {
    if (id) {
      const shape = document.findShape(id);
      if (!shape) throw new EditorError("no such shape: " + id);
      return this.renderShape(document, shape, "", true, true).join("\n");
    }
    const lines = ["svg (" + document.sizeLabel() + ")" + this.decorate(document, null)];
    const children = document.getChildren();
    children.forEach((shape, index) => lines.push(...this.renderShape(document, shape, "", index === children.length - 1, false)));
    return lines.join("\n");
  }

  private renderShape(document: SvgDocument, shape: Shape, prefix: string, isLast: boolean, rootOnly: boolean): string[] {
    const connector = rootOnly ? "" : (isLast ? "└── " : "├── ");
    const lines = [prefix + connector + shape.summary() + this.decorate(document, shape)];
    if (shape instanceof GroupShape) {
      const childPrefix = rootOnly ? "" : prefix + (isLast ? "    " : "│   ");
      const children = shape.getChildren();
      children.forEach((child, index) => lines.push(...this.renderShape(document, child, childPrefix, index === children.length - 1, false)));
    }
    return lines;
  }

  private decorate(document: SvgDocument, shape: Shape | null): string {
    return this.decorators.map((decorator) => decorator.decorate({ document, shape })).join("");
  }
}
