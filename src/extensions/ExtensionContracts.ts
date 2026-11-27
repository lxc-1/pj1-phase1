import type { EditorSession } from "../application/EditorSession.js";
import type { DirectoryPort } from "../application/ports/DirectoryPort.js";
import type { SvgDocument } from "../domain/SvgDocument.js";
import type { Shape } from "../domain/shapes/Shape.js";

export interface ShapeFromSvgInput {
  id: string;
  attributes: Readonly<Record<string, string>>;
  text: string;
  children: readonly Shape[];
}

export interface ShapeProvider {
  readonly name: string;
  readonly svgTag: string;
  create(id: string, args: readonly string[]): Shape;
  fromSvg(input: ShapeFromSvgInput): Shape;
}

export interface CommandExecutionContext {
  readonly session: EditorSession;
  readonly directories: DirectoryPort;
  readonly cwd: string;
  listCommands(): readonly CliCommand[];
  listShapeNames(): readonly string[];
}

export interface CliCommand {
  readonly name: string;
  readonly help: string;
  readonly builtIn?: boolean;
  execute(args: readonly string[], context: CommandExecutionContext): Promise<readonly string[]>;
}

export interface TreeDecorationTarget {
  readonly document: SvgDocument;
  readonly shape: Shape | null;
}

export interface TreeDecorator {
  readonly name: string;
  decorate(target: TreeDecorationTarget): string;
  captureBaseline?(document: SvgDocument): void;
}

export interface AttributeHandler {
  readonly name: string;
  handles(shape: Shape, attribute: string): boolean;
  apply(shape: Shape, attribute: string, value: string, document: SvgDocument): void;
}

export interface PluginContributions {
  readonly shapes?: readonly string[];
  readonly commands?: readonly string[];
  readonly decorators?: readonly string[];
  readonly attributes?: readonly string[];
}

export interface PluginManifest {
  readonly name: string;
  readonly contributes?: PluginContributions;
}

export interface PluginContext {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: CliCommand): void;
  registerTreeDecorator(decorator: TreeDecorator): void;
  registerAttributeHandler(handler: AttributeHandler): void;
}

export interface SvgPlugin {
  readonly manifest: PluginManifest;
  activate(context: PluginContext, options?: unknown): void | Promise<void>;
}
