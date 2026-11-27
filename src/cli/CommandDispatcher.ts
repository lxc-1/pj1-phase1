import type { EditorSession } from "../application/EditorSession.js";
import type { DirectoryPort } from "../application/ports/DirectoryPort.js";
import { EditorError } from "../domain/EditorError.js";
import type { CommandExecutionContext } from "../extensions/ExtensionContracts.js";
import type { PluginHost } from "../extensions/PluginHost.js";
import { CommandLineTokenizer } from "./CommandLineTokenizer.js";

export class CommandDispatcher {
  private readonly tokenizer = new CommandLineTokenizer();
  private readonly executionContext: CommandExecutionContext;

  public constructor(
    session: EditorSession,
    private readonly plugins: PluginHost,
    directories: DirectoryPort,
    cwd: string,
  ) {
    this.executionContext = {
      session,
      directories,
      cwd,
      listCommands: () => this.plugins.listCommands(),
      listShapeNames: () => this.plugins.listShapeNames(),
    };
  }

  public async dispatch(line: string): Promise<string[]> {
    const tokens = this.tokenizer.tokenize(line);
    if (tokens.length === 0) return [];
    const name = tokens[0]!;
    const command = this.plugins.getCommand(name);
    if (!command) throw new EditorError("unknown command: " + name);
    return [...await command.execute(tokens.slice(1), this.executionContext)];
  }
}
