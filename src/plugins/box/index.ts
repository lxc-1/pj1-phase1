import { EditorError } from "../../domain/EditorError.js";
import { NumberValue } from "../../domain/NumberValue.js";
import { RectShape } from "../../domain/shapes/RectShape.js";
import { TextShape } from "../../domain/shapes/TextShape.js";
import type { AttributeHandler, PluginContext, ShapeFromSvgInput, ShapeProvider, SvgPlugin, TreeDecorator } from "../../extensions/ExtensionContracts.js";
import { BoxShape } from "./BoxShape.js";

class BoxProvider implements ShapeProvider {
  public readonly name = "box";
  public readonly svgTag = "g";
  public create(id: string, args: readonly string[]): BoxShape {
    if (args.length !== 5) throw new EditorError("invalid arguments for create box");
    const x = NumberValue.parse(args[0]!, "x");
    const y = NumberValue.parse(args[1]!, "y");
    const width = NumberValue.nonNegative(args[2]!, "width");
    const height = NumberValue.nonNegative(args[3]!, "height");
    return new BoxShape(
      id,
      new RectShape(id + "-rect", x, y, width, height),
      new TextShape(id + "-label", x + 20, y + 35, args[4]!),
    );
  }
  public fromSvg(input: ShapeFromSvgInput): BoxShape {
    const [rect, label] = input.children;
    if (input.children.length !== 2 || !(rect instanceof RectShape) || !(label instanceof TextShape) || rect.getId() !== input.id + "-rect" || label.getId() !== input.id + "-label") {
      throw new EditorError("invalid box structure: " + input.id);
    }
    return new BoxShape(input.id, rect, label);
  }
}

class BoxAttributes implements AttributeHandler {
  public readonly name = "box-attributes";
  public handles(shape: import("../../domain/shapes/Shape.js").Shape, attribute: string): boolean {
    return shape instanceof BoxShape && (attribute === "fill" || attribute === "label");
  }
  public apply(shape: import("../../domain/shapes/Shape.js").Shape, attribute: string, value: string): void {
    if (!(shape instanceof BoxShape)) throw new EditorError("box attribute target changed during dispatch");
    const [rect, label] = shape.getChildren();
    if (!(rect instanceof RectShape) || !(label instanceof TextShape)) throw new EditorError("invalid box invariant: " + shape.getId());
    if (attribute === "fill") rect.setAttribute("fill", value);
    else label.setAttribute("text", value);
  }
}

class BoxTypeDecorator implements TreeDecorator {
  public readonly name = "box-type-label";
  public decorate(target: import("../../extensions/ExtensionContracts.js").TreeDecorationTarget): string {
    return target.shape instanceof BoxShape ? " (box)" : "";
  }
}

export class BoxPlugin implements SvgPlugin {
  public readonly manifest = {
    name: "@svgframe/plugin-shape-box",
    contributes: { shapes: ["box"], attributes: ["box-attributes"], decorators: ["box-type-label"] },
  } as const;
  public activate(context: PluginContext): void {
    context.registerShape(new BoxProvider());
    context.registerAttributeHandler(new BoxAttributes());
    context.registerTreeDecorator(new BoxTypeDecorator());
  }
}

export default new BoxPlugin();
