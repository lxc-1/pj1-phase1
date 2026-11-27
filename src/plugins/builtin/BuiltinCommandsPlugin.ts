import { AddToCommand } from "../../application/commands/AddToCommand.js";
import { CreateCommand } from "../../application/commands/CreateCommand.js";
import { DeleteCommand } from "../../application/commands/DeleteCommand.js";
import { GroupCommand } from "../../application/commands/GroupCommand.js";
import { MoveCommand } from "../../application/commands/MoveCommand.js";
import { ReorderCommand } from "../../application/commands/ReorderCommand.js";
import { ScaleCommand } from "../../application/commands/ScaleCommand.js";
import { SetCommand } from "../../application/commands/SetCommand.js";
import { UngroupCommand } from "../../application/commands/UngroupCommand.js";
import { EditorError } from "../../domain/EditorError.js";
import { NumberValue } from "../../domain/NumberValue.js";
import type { CliCommand, CommandExecutionContext, PluginContext, SvgPlugin } from "../../extensions/ExtensionContracts.js";
import { HelpText } from "../../cli/HelpText.js";

type Handler = (args: readonly string[], context: CommandExecutionContext) => Promise<readonly string[]> | readonly string[];

class BuiltinCommand implements CliCommand {
  public readonly builtIn = true;
  public constructor(public readonly name: string, public readonly help: string, private readonly handler: Handler) {}
  public async execute(args: readonly string[], context: CommandExecutionContext): Promise<readonly string[]> { return this.handler(args, context); }
}

const exact = (name: string, args: readonly string[], count: number): void => { if (args.length !== count) throw new EditorError("invalid arguments for " + name); };
const range = (name: string, args: readonly string[], min: number, max: number): void => { if (args.length < min || args.length > max) throw new EditorError("invalid arguments for " + name); };
const minimum = (name: string, args: readonly string[], count: number): void => { if (args.length < count) throw new EditorError("invalid arguments for " + name); };

export class BuiltinCommandsPlugin implements SvgPlugin {
  public readonly manifest = {
    name: "@svgframe/builtin-commands",
    contributes: { commands: ["init", "read", "save", "canvas", "create", "delete", "move", "scale", "set", "group", "ungroup", "addto", "front", "back", "tree", "show", "help", "undo", "redo"] },
  } as const;

  public activate(context: PluginContext): void {
    const add = (name: string, help: string, handler: Handler): void => context.registerCommand(new BuiltinCommand(name, help, handler));
    add("init", "init [w] [h]", (args, ctx) => { range("init", args, 0, 2); if (args.length === 1) throw new EditorError("usage: init [w] [h]"); return [args.length === 0 ? ctx.session.init() : ctx.session.init(NumberValue.positive(args[0]!, "width"), NumberValue.positive(args[1]!, "height"))]; });
    add("read", "read <file.svg>", async (args, ctx) => { exact("read", args, 1); return ctx.session.read(args[0]!); });
    add("save", "save [file.svg]", async (args, ctx) => { range("save", args, 0, 1); return [await ctx.session.save(args[0])]; });
    add("canvas", "canvas [w] [h]", (args, ctx) => { range("canvas", args, 0, 2); if (args.length === 1) throw new EditorError("usage: canvas [w] [h]"); return [args.length === 0 ? ctx.session.canvas() : ctx.session.canvas(NumberValue.positive(args[0]!, "width"), NumberValue.positive(args[1]!, "height"))]; });
    add("create", "create <type> <id> [params...] [in <gid>]", (args, ctx) => {
      minimum("create", args, 2);
      let parentId: string | null = null;
      let argsEnd = args.length;
      if (args.length >= 4 && args[args.length - 2] === "in") { parentId = args[args.length - 1]!; argsEnd -= 2; }
      return [ctx.session.execute(new CreateCommand(args[0]!, args[1]!, args.slice(2, argsEnd), parentId))];
    });
    add("delete", "delete <id>", (args, ctx) => { exact("delete", args, 1); return [ctx.session.execute(new DeleteCommand(args[0]!))]; });
    add("move", "move <id> <dx> <dy>", (args, ctx) => { exact("move", args, 3); return [ctx.session.execute(new MoveCommand(args[0]!, NumberValue.parse(args[1]!, "dx"), NumberValue.parse(args[2]!, "dy")))]; });
    add("scale", "scale <id> <factor>", (args, ctx) => { exact("scale", args, 2); return [ctx.session.execute(new ScaleCommand(args[0]!, NumberValue.parse(args[1]!, "factor")))]; });
    add("set", "set <id> <attr> <value>", (args, ctx) => { exact("set", args, 3); return [ctx.session.execute(new SetCommand(args[0]!, args[1]!, args[2]!))]; });
    add("group", "group <gid> <id...>", (args, ctx) => { minimum("group", args, 2); return [ctx.session.execute(new GroupCommand(args[0]!, args.slice(1)))]; });
    add("ungroup", "ungroup <gid>", (args, ctx) => { exact("ungroup", args, 1); return [ctx.session.execute(new UngroupCommand(args[0]!))]; });
    add("addto", "addto <gid> <id>", (args, ctx) => { exact("addto", args, 2); return [ctx.session.execute(new AddToCommand(args[0]!, args[1]!))]; });
    add("front", "front <id>", (args, ctx) => { exact("front", args, 1); return [ctx.session.execute(new ReorderCommand(args[0]!, "front"))]; });
    add("back", "back <id>", (args, ctx) => { exact("back", args, 1); return [ctx.session.execute(new ReorderCommand(args[0]!, "back"))]; });
    add("tree", "tree [id]", (args, ctx) => { range("tree", args, 0, 1); return [ctx.session.tree(args[0])]; });
    add("show", "show <id>", (args, ctx) => { exact("show", args, 1); return [ctx.session.show(args[0]!)]; });
    add("help", "help", (args, ctx) => { exact("help", args, 0); return [new HelpText().render(ctx.listCommands(), ctx.listShapeNames())]; });
    add("undo", "undo", (args, ctx) => { exact("undo", args, 0); return [ctx.session.undo()]; });
    add("redo", "redo", (args, ctx) => { exact("redo", args, 0); return [ctx.session.redo()]; });
  }
}

export default new BuiltinCommandsPlugin();
