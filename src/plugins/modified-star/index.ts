import { SvgSerializer } from "../../domain/SvgSerializer.js";
import type { SvgDocument } from "../../domain/SvgDocument.js";
import type { Shape } from "../../domain/shapes/Shape.js";
import type { PluginContext, SvgPlugin, TreeDecorationTarget, TreeDecorator } from "../../extensions/ExtensionContracts.js";

export class ModifiedStarDecorator implements TreeDecorator {
  public readonly name = "modified-star";
  private rootBaseline = "";
  private readonly shapeBaselines = new Map<string, string>();
  private readonly serializer = new SvgSerializer();

  public captureBaseline(document: SvgDocument): void {
    this.rootBaseline = this.serializer.serialize(document);
    this.shapeBaselines.clear();
    const visit = (shape: Shape): void => {
      this.shapeBaselines.set(shape.getId(), shape.toSvgLines(0).join("\n"));
      shape.getChildren().forEach(visit);
    };
    document.getChildren().forEach(visit);
  }

  public decorate(target: TreeDecorationTarget): string {
    if (!target.shape) return this.serializer.serialize(target.document) === this.rootBaseline ? "" : " *";
    const before = this.shapeBaselines.get(target.shape.getId());
    return before === target.shape.toSvgLines(0).join("\n") ? "" : " *";
  }
}

export class ModifiedStarPlugin implements SvgPlugin {
  public readonly manifest = { name: "@svgframe/plugin-tree-modified-star", contributes: { decorators: ["modified-star"] } } as const;
  public activate(context: PluginContext): void { context.registerTreeDecorator(new ModifiedStarDecorator()); }
}

export default new ModifiedStarPlugin();
