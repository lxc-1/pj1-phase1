import { EditorError } from "../../domain/EditorError.js";
import type { CliCommand, CommandExecutionContext, PluginContext, SvgPlugin } from "../../extensions/ExtensionContracts.js";

export class DirCommand implements CliCommand {
  public readonly name = "dir";
  public readonly help = "dir";
  public async execute(args: readonly string[], context: CommandExecutionContext): Promise<readonly string[]> {
    if (args.length !== 0) throw new EditorError("invalid arguments for dir");
    let entries;
    try { entries = await context.directories.list(context.cwd); }
    catch { throw new EditorError("cannot read directory: " + context.cwd); }
    const directories = entries.filter((entry) => entry.kind === "directory").sort((a, b) => a.name.localeCompare(b.name));
    const files = entries.filter((entry) => entry.kind !== "directory").sort((a, b) => a.name.localeCompare(b.name));
    const lines = [
      ...directories.map((entry) => "[DIR]  " + entry.name),
      ...files.map((entry) => "[FILE] " + entry.name),
    ];
    return [lines.length === 0 ? "(empty directory)" : lines.join("\n")];
  }
}

export class DirPlugin implements SvgPlugin {
  public readonly manifest = { name: "@svgframe/plugin-command-dir", contributes: { commands: ["dir"] } } as const;
  public activate(context: PluginContext): void { context.registerCommand(new DirCommand()); }
}

export default new DirPlugin();
