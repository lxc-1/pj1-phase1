import { EditorError } from "../domain/EditorError.js";
import { ShapeFactory } from "../domain/ShapeFactory.js";
import { ShowRenderer } from "../domain/ShowRenderer.js";
import { SvgDocument } from "../domain/SvgDocument.js";
import { SvgParser } from "../domain/SvgParser.js";
import { SvgSerializer } from "../domain/SvgSerializer.js";
import { TreeRenderer } from "../domain/TreeRenderer.js";
import type { CommandContext } from "./CommandContext.js";
import { CommandManager } from "./CommandManager.js";
import type { EditingCommand } from "./commands/EditingCommand.js";
import type { FilePort } from "./ports/FilePort.js";
import type { PluginHost } from "../extensions/PluginHost.js";
import type { Shape } from "../domain/shapes/Shape.js";

export class EditorSession implements CommandContext {
  private document: SvgDocument | null = null;
  private readonly factory: ShapeFactory;
  private readonly parser: SvgParser;
  private readonly serializer = new SvgSerializer();
  private readonly treeRenderer: TreeRenderer;
  private readonly showRenderer = new ShowRenderer();
  private readonly history = new CommandManager();

  public constructor(private readonly files: FilePort, private readonly plugins: PluginHost) {
    this.factory = new ShapeFactory(plugins);
    this.parser = new SvgParser(this.factory);
    this.treeRenderer = new TreeRenderer(plugins.listTreeDecorators());
  }

  public init(width = 800, height = 600): string {
    this.document = new SvgDocument(width, height);
    this.history.markIoBoundary();
    this.captureDecoratorBaselines();
    return "canvas " + this.document.sizeLabel() + " created";
  }

  public async read(path: string): Promise<string[]> {
    let source: string;
    try { source = await this.files.read(path); }
    catch { throw new EditorError("cannot read file: " + path); }
    const result = this.parser.parse(source, path);
    this.document = result.document;
    this.history.markIoBoundary();
    this.captureDecoratorBaselines();
    return [...result.warnings, "read " + path + " (" + result.document.countElements() + " elements)"];
  }

  public async save(path?: string): Promise<string> {
    const document = this.requireDocument();
    const target = path ?? document.getSourcePath();
    if (!target) throw new EditorError("no save path. use 'save <file.svg>' first");
    try { await this.files.write(target, this.serializer.serialize(document)); }
    catch { throw new EditorError("cannot write file: " + target); }
    document.setSourcePath(target);
    this.history.markIoBoundary();
    this.captureDecoratorBaselines();
    return "saved to " + target + " (" + document.countElements() + " elements)";
  }

  public canvas(width?: number, height?: number): string {
    const document = this.requireDocument();
    if (width === undefined || height === undefined) return "canvas " + document.sizeLabel();
    document.setSize(width, height);
    this.history.markIoBoundary();
    return "canvas resized to " + document.sizeLabel();
  }

  public execute(command: EditingCommand): string { return this.history.execute(command, this); }
  public undo(): string { return this.history.undo(this); }
  public redo(): string { return this.history.redo(this); }
  public tree(id?: string): string { return this.treeRenderer.render(this.requireDocument(), id); }
  public show(id: string): string { return this.showRenderer.render(this.requireDocument().requireShape(id)); }
  public requireDocument(): SvgDocument { if (!this.document) throw new EditorError("no document. use 'init' or 'read' first"); return this.document; }
  public replaceDocument(document: SvgDocument): void { this.document = document; }
  public getShapeFactory(): ShapeFactory { return this.factory; }
  public applyAttribute(shape: Shape, attribute: string, value: string): void {
    const matches = this.plugins.listAttributeHandlers().filter((handler) => handler.handles(shape, attribute));
    if (matches.length > 1) throw new EditorError("ambiguous attribute handler: " + attribute + " for " + shape.getId());
    const handler = matches[0];
    if (handler) handler.apply(shape, attribute, value, this.requireDocument());
    else shape.setAttribute(attribute, value);
  }

  private captureDecoratorBaselines(): void {
    const document = this.requireDocument();
    for (const decorator of this.plugins.listTreeDecorators()) decorator.captureBaseline?.(document);
  }
}
