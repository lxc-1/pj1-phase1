import { EditorError } from "./EditorError.js";
import type { Shape } from "./shapes/Shape.js";
import type { PluginHost } from "../extensions/PluginHost.js";

export class ShapeFactory {
  public constructor(private readonly plugins: PluginHost) {}

  public create(type: string, id: string, args: readonly string[]): Shape {
    const provider = this.plugins.getShape(type);
    if (!provider) throw new EditorError("unknown shape type: " + type + " (is the plugin loaded?)");
    return provider.create(id, args);
  }

  public fromSvg(
    tag: string,
    id: string,
    attributes: Readonly<Record<string, string>>,
    text: string,
    children: readonly Shape[],
  ): Shape {
    const declaredKind = tag === "g" ? attributes["data-kind"] : undefined;
    const specialized = declaredKind === undefined ? undefined : this.plugins.getShape(declaredKind);
    const provider = specialized?.svgTag === tag ? specialized : this.plugins.getShape(tag);
    if (!provider || provider.svgTag !== tag) throw new EditorError("unsupported SVG element: " + tag);
    return provider.fromSvg({ id, attributes, text, children });
  }

  public supportsSvgTag(tag: string): boolean {
    const provider = this.plugins.getShape(tag);
    return provider?.svgTag === tag;
  }
}
