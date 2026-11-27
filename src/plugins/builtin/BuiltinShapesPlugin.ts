import { EditorError } from "../../domain/EditorError.js";
import { NumberValue } from "../../domain/NumberValue.js";
import { CircleShape } from "../../domain/shapes/CircleShape.js";
import { EllipseShape } from "../../domain/shapes/EllipseShape.js";
import { GroupShape } from "../../domain/shapes/GroupShape.js";
import { LineShape } from "../../domain/shapes/LineShape.js";
import { RectShape } from "../../domain/shapes/RectShape.js";
import type { Shape } from "../../domain/shapes/Shape.js";
import { TextShape } from "../../domain/shapes/TextShape.js";
import type { PluginContext, ShapeFromSvgInput, ShapeProvider, SvgPlugin } from "../../extensions/ExtensionContracts.js";

type CreateShape = (id: string, args: readonly string[]) => Shape;
type ReadShape = (input: ShapeFromSvgInput) => Shape;

class BuiltinShapeProvider implements ShapeProvider {
  public readonly svgTag: string;
  public constructor(public readonly name: string, create: CreateShape, read: ReadShape) {
    this.svgTag = name;
    this.createShape = create;
    this.readShape = read;
  }
  private readonly createShape: CreateShape;
  private readonly readShape: ReadShape;
  public create(id: string, args: readonly string[]): Shape { return this.createShape(id, args); }
  public fromSvg(input: ShapeFromSvgInput): Shape { return this.readShape(input); }
}

const expect = (type: string, args: readonly string[], min: number, max: number): void => {
  if (args.length < min || args.length > max) throw new EditorError("invalid arguments for create " + type);
};
const optionalStyle = (name: string, value: string | undefined): Record<string, string> => value === undefined ? {} : { [name]: value };
const stylesFrom = (attributes: Readonly<Record<string, string>>): Record<string, string> => {
  const styles: Record<string, string> = {};
  for (const name of ["fill", "stroke", "stroke-width"]) {
    const value = attributes[name];
    if (value !== undefined) styles[name] = value;
  }
  return styles;
};
const value = (input: ShapeFromSvgInput, name: string): string => input.attributes[name] ?? "0";

export class BuiltinShapesPlugin implements SvgPlugin {
  public readonly manifest = {
    name: "@svgframe/builtin-shapes",
    contributes: { shapes: ["rect", "circle", "ellipse", "line", "text", "g"] },
  } as const;

  public activate(context: PluginContext): void {
    context.registerShape(new BuiltinShapeProvider("rect", (id, args) => {
      expect("rect", args, 4, 5);
      return new RectShape(id, NumberValue.parse(args[0]!, "x"), NumberValue.parse(args[1]!, "y"), NumberValue.nonNegative(args[2]!, "width"), NumberValue.nonNegative(args[3]!, "height"), optionalStyle("fill", args[4]));
    }, (input) => new RectShape(input.id, NumberValue.parse(value(input, "x"), "x"), NumberValue.parse(value(input, "y"), "y"), NumberValue.nonNegative(value(input, "width"), "width"), NumberValue.nonNegative(value(input, "height"), "height"), stylesFrom(input.attributes))));

    context.registerShape(new BuiltinShapeProvider("circle", (id, args) => {
      expect("circle", args, 3, 4);
      return new CircleShape(id, NumberValue.parse(args[0]!, "cx"), NumberValue.parse(args[1]!, "cy"), NumberValue.nonNegative(args[2]!, "r"), optionalStyle("fill", args[3]));
    }, (input) => new CircleShape(input.id, NumberValue.parse(value(input, "cx"), "cx"), NumberValue.parse(value(input, "cy"), "cy"), NumberValue.nonNegative(value(input, "r"), "r"), stylesFrom(input.attributes))));

    context.registerShape(new BuiltinShapeProvider("ellipse", (id, args) => {
      expect("ellipse", args, 4, 5);
      return new EllipseShape(id, NumberValue.parse(args[0]!, "cx"), NumberValue.parse(args[1]!, "cy"), NumberValue.nonNegative(args[2]!, "rx"), NumberValue.nonNegative(args[3]!, "ry"), optionalStyle("fill", args[4]));
    }, (input) => new EllipseShape(input.id, NumberValue.parse(value(input, "cx"), "cx"), NumberValue.parse(value(input, "cy"), "cy"), NumberValue.nonNegative(value(input, "rx"), "rx"), NumberValue.nonNegative(value(input, "ry"), "ry"), stylesFrom(input.attributes))));

    context.registerShape(new BuiltinShapeProvider("line", (id, args) => {
      expect("line", args, 4, 5);
      return new LineShape(id, NumberValue.parse(args[0]!, "x1"), NumberValue.parse(args[1]!, "y1"), NumberValue.parse(args[2]!, "x2"), NumberValue.parse(args[3]!, "y2"), optionalStyle("stroke", args[4]));
    }, (input) => new LineShape(input.id, NumberValue.parse(value(input, "x1"), "x1"), NumberValue.parse(value(input, "y1"), "y1"), NumberValue.parse(value(input, "x2"), "x2"), NumberValue.parse(value(input, "y2"), "y2"), stylesFrom(input.attributes))));

    context.registerShape(new BuiltinShapeProvider("text", (id, args) => {
      expect("text", args, 3, 3);
      return new TextShape(id, NumberValue.parse(args[0]!, "x"), NumberValue.parse(args[1]!, "y"), args[2]!);
    }, (input) => new TextShape(input.id, NumberValue.parse(value(input, "x"), "x"), NumberValue.parse(value(input, "y"), "y"), input.text, stylesFrom(input.attributes))));

    context.registerShape(new BuiltinShapeProvider("g", (id, args) => {
      expect("g", args, 0, 0);
      return new GroupShape(id);
    }, (input) => {
      const group = new GroupShape(input.id, stylesFrom(input.attributes));
      input.children.forEach((child) => group.insertChild(child));
      return group;
    }));
  }
}

export default new BuiltinShapesPlugin();
