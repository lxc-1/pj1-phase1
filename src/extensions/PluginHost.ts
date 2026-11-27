import { EditorError } from "../domain/EditorError.js";
import type {
  AttributeHandler,
  CliCommand,
  PluginContext,
  PluginContributions,
  ShapeProvider,
  SvgPlugin,
  TreeDecorator,
} from "./ExtensionContracts.js";

type Category = "shapes" | "commands" | "decorators" | "attributes";
type Registration =
  | { category: "shapes"; name: string; value: ShapeProvider }
  | { category: "commands"; name: string; value: CliCommand }
  | { category: "decorators"; name: string; value: TreeDecorator }
  | { category: "attributes"; name: string; value: AttributeHandler };

class RegistrationTransaction implements PluginContext {
  private readonly registrations: Registration[] = [];

  public registerShape(provider: ShapeProvider): void { this.add("shapes", provider.name, provider); }
  public registerCommand(command: CliCommand): void { this.add("commands", command.name, command); }
  public registerTreeDecorator(decorator: TreeDecorator): void { this.add("decorators", decorator.name, decorator); }
  public registerAttributeHandler(handler: AttributeHandler): void { this.add("attributes", handler.name, handler); }
  public entries(): readonly Registration[] { return this.registrations; }

  private add(category: Category, name: string, value: Registration["value"]): void {
    if (!name.trim()) throw new EditorError("registration name must not be empty");
    if (this.registrations.some((entry) => entry.category === category && entry.name === name)) {
      throw new EditorError("duplicate registration: " + category + "/" + name);
    }
    this.registrations.push({ category, name, value } as Registration);
  }
}

export class PluginHost {
  private readonly shapes = new Map<string, ShapeProvider>();
  private readonly commands = new Map<string, CliCommand>();
  private readonly decorators = new Map<string, TreeDecorator>();
  private readonly attributes = new Map<string, AttributeHandler>();

  public async activate(plugin: SvgPlugin, options?: unknown): Promise<void> {
    const transaction = new RegistrationTransaction();
    try {
      await plugin.activate(transaction, options);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (reason.startsWith("duplicate registration:")) throw new EditorError(reason);
      throw new EditorError("plugin failed to activate: " + plugin.manifest.name + " (" + reason + ")");
    }

    this.validateManifest(plugin.manifest.name, plugin.manifest.contributes ?? {}, transaction.entries());
    for (const entry of transaction.entries()) this.assertAvailable(entry.category, entry.name);
    for (const entry of transaction.entries()) this.commit(entry);
  }

  public getShape(name: string): ShapeProvider | undefined { return this.shapes.get(name); }
  public listShapeNames(): readonly string[] { return [...this.shapes.keys()]; }
  public getCommand(name: string): CliCommand | undefined { return this.commands.get(name); }
  public listCommands(): readonly CliCommand[] { return [...this.commands.values()]; }
  public listTreeDecorators(): readonly TreeDecorator[] { return [...this.decorators.values()]; }
  public listAttributeHandlers(): readonly AttributeHandler[] { return [...this.attributes.values()]; }

  private validateManifest(name: string, declared: PluginContributions, entries: readonly Registration[]): void {
    const categories: readonly Category[] = ["shapes", "commands", "decorators", "attributes"];
    const mismatches: string[] = [];
    for (const category of categories) {
      const expected = [...(declared[category] ?? [])].sort();
      const actual = entries.filter((entry) => entry.category === category).map((entry) => entry.name).sort();
      if (expected.join("\u0000") !== actual.join("\u0000")) {
        mismatches.push(category + " declared=[" + expected.join(",") + "] registered=[" + actual.join(",") + "]");
      }
    }
    if (mismatches.length > 0) {
      throw new EditorError("plugin manifest mismatch: " + name + " (" + mismatches.join("; ") + ")");
    }
  }

  private assertAvailable(category: Category, name: string): void {
    const target = this.mapFor(category);
    if (target.has(name)) throw new EditorError("duplicate registration: " + category + "/" + name);
  }

  private commit(entry: Registration): void {
    switch (entry.category) {
      case "shapes": this.shapes.set(entry.name, entry.value); break;
      case "commands": this.commands.set(entry.name, entry.value); break;
      case "decorators": this.decorators.set(entry.name, entry.value); break;
      case "attributes": this.attributes.set(entry.name, entry.value); break;
    }
  }

  private mapFor(category: Category): ReadonlyMap<string, unknown> {
    switch (category) {
      case "shapes": return this.shapes;
      case "commands": return this.commands;
      case "decorators": return this.decorators;
      case "attributes": return this.attributes;
    }
  }
}
