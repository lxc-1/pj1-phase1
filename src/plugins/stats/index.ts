import type { CliCommand, CommandExecutionContext, PluginContext, SvgPlugin } from "../../extensions/ExtensionContracts.js";
import { EditorError } from "../../domain/EditorError.js";
import type { Shape } from "../../domain/shapes/Shape.js";

export class StatsCommand implements CliCommand {
  public readonly name = "stats";
  public readonly help = "stats";
  public async execute(args: readonly string[], context: CommandExecutionContext): Promise<readonly string[]> {
    if (args.length !== 0) throw new EditorError("invalid arguments for stats");
    const counts = new Map<string, number>();
    let containers = 0;
    let total = 0;
    const visit = (shape: Shape): void => {
      const children = shape.getChildren();
      if (children.length > 0 || shape.getTagName() === "g" || shape.getTagName() === "box") {
        containers += 1;
        children.forEach(visit);
        return;
      }
      counts.set(shape.getTagName(), (counts.get(shape.getTagName()) ?? 0) + 1);
      total += 1;
    };
    context.session.requireDocument().getChildren().forEach(visit);
    const prefix = [...counts.entries()].map(([name, count]) => name + ": " + count).join("  ");
    return [(prefix ? prefix + "  " : "") + "(total " + total + ", containers " + containers + ")"];
  }
}

export class StatsPlugin implements SvgPlugin {
  public readonly manifest = { name: "@svgframe/plugin-command-stats", contributes: { commands: ["stats"] } } as const;
  public activate(context: PluginContext): void { context.registerCommand(new StatsCommand()); }
}

export default new StatsPlugin();
