import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createCoreHost } from "../composition/createHost.js";
import { ConfigPluginLoader } from "../loader/ConfigPluginLoader.js";

test("loader reports all required failures, rolls back, and continues", async (context) => {
  const directory = await mkdtemp(join(tmpdir(), "svg-loader-"));
  context.after(async () => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, "no-default.mjs"), "export const value = 1;", "utf8");
  await writeFile(join(directory, "mismatch.mjs"), `export default { manifest: { name: "mismatch", contributes: { commands: ["declared"] } }, activate(ctx) { ctx.registerCommand({ name: "actual", help: "actual", async execute() { return []; } }); } };`, "utf8");
  await writeFile(join(directory, "throws.mjs"), `export default { manifest: { name: "throws", contributes: { commands: ["temporary"] } }, activate(ctx) { ctx.registerCommand({ name: "temporary", help: "temporary", async execute() { return []; } }); throw new Error("boom"); } };`, "utf8");
  await writeFile(join(directory, "duplicate.mjs"), `export default { manifest: { name: "duplicate", contributes: { commands: ["init"] } }, activate(ctx) { ctx.registerCommand({ name: "init", help: "duplicate", async execute() { return []; } }); } };`, "utf8");
  await writeFile(join(directory, "valid.mjs"), `export default { manifest: { name: "valid", contributes: { commands: ["ok"] } }, activate(ctx, options) { ctx.registerCommand({ name: "ok", help: "ok", async execute() { return [options.value]; } }); } };`, "utf8");
  const configPath = join(directory, "plugins.json");
  await writeFile(configPath, JSON.stringify({ plugins: [
    { module: "./missing.mjs" }, { module: "./no-default.mjs" }, { module: "./mismatch.mjs" },
    { module: "./throws.mjs" }, { module: "./duplicate.mjs" }, { module: "./valid.mjs", options: { value: "loaded" } },
  ] }), "utf8");

  const host = await createCoreHost();
  const errors = await new ConfigPluginLoader().load(configPath, host);
  assert.equal(errors.length, 5);
  assert.match(errors[0]!, /^error: plugin not found:/);
  assert.match(errors[1]!, /^error: plugin has no default export:/);
  assert.match(errors[2]!, /^error: plugin manifest mismatch:/);
  assert.match(errors[3]!, /^error: plugin failed to activate: throws \(boom\)$/);
  assert.equal(errors[4], "error: duplicate registration: commands/init");
  assert.equal(host.getCommand("temporary"), undefined);
  assert.equal(host.getCommand("actual"), undefined);
  assert.ok(host.getCommand("ok"));
});

test("loader rejects invalid config but leaves built-ins available", async (context) => {
  const directory = await mkdtemp(join(tmpdir(), "svg-loader-"));
  context.after(async () => rm(directory, { recursive: true, force: true }));
  const configPath = join(directory, "invalid.json");
  await writeFile(configPath, "{ not-json", "utf8");
  const host = await createCoreHost();
  assert.deepEqual(await new ConfigPluginLoader().load(configPath, host), ["error: invalid plugin config"]);
  assert.ok(host.getCommand("init"));
});
