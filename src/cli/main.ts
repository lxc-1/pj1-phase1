import { createInterface } from "node:readline/promises";
import { argv, cwd, stdin as input, stdout as output } from "node:process";
import { EditorSession } from "../application/EditorSession.js";
import { createCoreHost, createProgrammaticHost } from "../composition/createHost.js";
import { EditorError } from "../domain/EditorError.js";
import { DirectoryGateway } from "../infrastructure/DirectoryGateway.js";
import { FileGateway } from "../infrastructure/FileGateway.js";
import { ConfigPluginLoader } from "../loader/ConfigPluginLoader.js";
import { CommandDispatcher } from "./CommandDispatcher.js";

const args = argv.slice(2);
let startupErrors: string[] = [];
let plugins;
if (args[0] === "--config" && args[1]) {
  plugins = await createCoreHost();
  startupErrors = await new ConfigPluginLoader().load(args[1], plugins);
} else {
  plugins = await createProgrammaticHost();
}

const session = new EditorSession(new FileGateway(), plugins);
const dispatcher = new CommandDispatcher(session, plugins, new DirectoryGateway(), cwd());
const terminal = Boolean(input.isTTY && output.isTTY);
const readline = createInterface({ input, output, terminal });

startupErrors.forEach((message) => console.log(message));
console.log("svg-editor 0.1 — type 'help' for commands");
if (terminal) readline.setPrompt("svg> ");
if (terminal) readline.prompt();

for await (const line of readline) {
  if (line.trim() === "exit" || line.trim() === "quit") break;
  try {
    const messages = await dispatcher.dispatch(line);
    for (const message of messages) console.log(message);
  } catch (error) {
    const message = error instanceof EditorError || error instanceof Error ? error.message : String(error);
    console.log("error: " + message);
  }
  if (terminal) readline.prompt();
}

readline.close();
