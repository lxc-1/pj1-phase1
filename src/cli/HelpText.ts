import type { CliCommand } from "../extensions/ExtensionContracts.js";

export class HelpText {
  public render(commands: readonly CliCommand[] = [], shapeNames: readonly string[] = ["rect", "circle", "ellipse", "line", "text", "g"]): string {
    const lines = [
      "Document: init [w] [h] | read <file.svg> | save [file.svg] | canvas [w] [h]",
      "Create:   create <" + shapeNames.join("|") + "> <id> [params...] [in <gid>]",
      "Edit:     delete <id> | move <id> <dx> <dy> | scale <id> <factor>",
      "          set <id> <attr> <value> | group <gid> <id...> | ungroup <gid>",
      "          addto <gid> <id> | front <id> | back <id>",
      "View:     tree [id] | show <id> | help",
      "History:  undo | redo",
      "Exit:     exit | quit",
    ];
    const plugins = commands.filter((command) => !command.builtIn);
    if (plugins.length > 0) lines.splice(lines.length - 1, 0, "Plugins:  " + plugins.map((command) => command.help).join(" | "));
    return lines.join("\n");
  }
}
