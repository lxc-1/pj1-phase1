import { PluginHost } from "../extensions/PluginHost.js";
import builtinCommands from "../plugins/builtin/BuiltinCommandsPlugin.js";
import builtinShapes from "../plugins/builtin/BuiltinShapesPlugin.js";
import box from "../plugins/box/index.js";
import dir from "../plugins/dir/index.js";
import modifiedStar from "../plugins/modified-star/index.js";
import stats from "../plugins/stats/index.js";

export async function createCoreHost(): Promise<PluginHost> {
  const host = new PluginHost();
  await host.activate(builtinShapes);
  await host.activate(builtinCommands);
  return host;
}

export async function createProgrammaticHost(): Promise<PluginHost> {
  const host = await createCoreHost();
  await host.activate(stats);
  await host.activate(dir);
  await host.activate(box);
  await host.activate(modifiedStar);
  return host;
}
