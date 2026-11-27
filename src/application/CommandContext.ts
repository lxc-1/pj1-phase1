import type { ShapeFactory } from "../domain/ShapeFactory.js";
import type { SvgDocument } from "../domain/SvgDocument.js";
import type { Shape } from "../domain/shapes/Shape.js";

export interface CommandContext {
  requireDocument(): SvgDocument;
  replaceDocument(document: SvgDocument): void;
  getShapeFactory(): ShapeFactory;
  applyAttribute(shape: Shape, attribute: string, value: string): void;
}
