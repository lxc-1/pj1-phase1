import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { EditorSession } from "../application/EditorSession.js";
import type { DirectoryEntry, DirectoryPort } from "../application/ports/DirectoryPort.js";
import type { FilePort } from "../application/ports/FilePort.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { createCoreHost, createProgrammaticHost } from "../composition/createHost.js";
import { DirectoryGateway } from "../infrastructure/DirectoryGateway.js";
import { ConfigPluginLoader } from "../loader/ConfigPluginLoader.js";
import type { PluginContext, SvgPlugin } from "../extensions/ExtensionContracts.js";

class MemoryFiles implements FilePort {
  public readonly content = new Map<string, string>();
  public async read(path: string): Promise<string> { const value = this.content.get(path); if (value === undefined) throw new Error("missing"); return value; }
  public async write(path: string, content: string): Promise<void> { this.content.set(path, content); }
}

class StubDirectories implements DirectoryPort {
  public constructor(private readonly entries: readonly DirectoryEntry[] | Error) {}
  public async list(): Promise<readonly DirectoryEntry[]> { if (this.entries instanceof Error) throw this.entries; return this.entries; }
}

async function createDispatcher(directories: DirectoryPort = new StubDirectories([]), files = new MemoryFiles()): Promise<{ dispatcher: CommandDispatcher; session: EditorSession; files: MemoryFiles }> {
  const plugins = await createProgrammaticHost();
  const session = new EditorSession(files, plugins);
  return { dispatcher: new CommandDispatcher(session, plugins, directories, "C:\\work"), session, files };
}

test("box plugin creates a protected composite and attribute handlers remain one undo unit", async () => {
  const { dispatcher } = await createDispatcher();
  await dispatcher.dispatch("init");
  await dispatcher.dispatch("create box n1 120 100 160 60 \"开始\"");
  assert.match((await dispatcher.dispatch("tree"))[0]!, /box#n1 \(box\)/);
  assert.match((await dispatcher.dispatch("tree"))[0]!, /rect#n1-rect/);
  assert.equal((await dispatcher.dispatch("stats"))[0], "rect: 1  text: 1  (total 2, containers 1)");

  await dispatcher.dispatch("set n1 fill #f5a623");
  assert.match((await dispatcher.dispatch("show n1-rect"))[0]!, /fill=#f5a623/);
  await dispatcher.dispatch("set n1 label \"处理数据 v2\"");
  assert.match((await dispatcher.dispatch("show n1-label"))[0]!, /处理数据 v2/);
  await dispatcher.dispatch("undo");
  assert.match((await dispatcher.dispatch("show n1-label"))[0]!, /开始/);
  await dispatcher.dispatch("redo");
  assert.match((await dispatcher.dispatch("show n1-label"))[0]!, /处理数据 v2/);
  await assert.rejects(dispatcher.dispatch("move n1-rect 1 0"), /cannot move protected child/);
  await assert.rejects(dispatcher.dispatch("delete n1-label"), /cannot delete protected child/);
  await assert.rejects(dispatcher.dispatch("ungroup n1"), /cannot ungroup protected container/);
});

test("box serialization round-trips and an unloaded plugin degrades data-kind box to g", async () => {
  const files = new MemoryFiles();
  const { dispatcher } = await createDispatcher(new StubDirectories([]), files);
  await dispatcher.dispatch("init");
  await dispatcher.dispatch("create box n1 1 2 30 40 label");
  await dispatcher.dispatch("save diagram.svg");
  assert.match(files.content.get("diagram.svg")!, /data-kind="box"/);

  const loaded = await createDispatcher(new StubDirectories([]), files);
  await loaded.dispatcher.dispatch("read diagram.svg");
  assert.match((await loaded.dispatcher.dispatch("tree"))[0]!, /box#n1 \(box\)/);

  const core = await createCoreHost();
  const coreSession = new EditorSession(files, core);
  await coreSession.read("diagram.svg");
  assert.match(coreSession.tree(), /g#n1/);
  assert.doesNotMatch(coreSession.tree(), /box#n1/);
});

test("modified-star compares against the saved baseline and propagates to ancestors", async () => {
  const { dispatcher } = await createDispatcher();
  await dispatcher.dispatch("init");
  await dispatcher.dispatch("create g flow");
  await dispatcher.dispatch("create rect r1 0 0 10 10 in flow");
  assert.match((await dispatcher.dispatch("tree"))[0]!, /svg \(800x600\) \*/);
  await dispatcher.dispatch("save saved.svg");
  assert.doesNotMatch((await dispatcher.dispatch("tree"))[0]!, / \*/);
  await dispatcher.dispatch("move r1 5 0");
  const dirty = (await dispatcher.dispatch("tree"))[0]!;
  assert.match(dirty, /g#flow \*/);
  assert.match(dirty, /rect#r1.* \*/);
  await dispatcher.dispatch("undo");
  assert.doesNotMatch((await dispatcher.dispatch("tree"))[0]!, / \*/);
});

test("dir uses the directory port, works without a document, and has stable sorting/error behavior", async () => {
  const entries: DirectoryEntry[] = [
    { name: "z.svg", kind: "file" }, { name: ".env", kind: "file" },
    { name: "plugins", kind: "directory" }, { name: "docs", kind: "directory" },
  ];
  const { dispatcher } = await createDispatcher(new StubDirectories(entries));
  assert.equal((await dispatcher.dispatch("dir"))[0], "[DIR]  docs\n[DIR]  plugins\n[FILE] .env\n[FILE] z.svg");
  const empty = await createDispatcher(new StubDirectories([]));
  assert.equal((await empty.dispatcher.dispatch("dir"))[0], "(empty directory)");
  const failing = await createDispatcher(new StubDirectories(new Error("denied")));
  await assert.rejects(failing.dispatcher.dispatch("dir"), /cannot read directory: C:\\work/);
});

test("DirectoryGateway composes with a real temporary directory", async (context) => {
  const directory = await mkdtemp(join(tmpdir(), "svg-dir-"));
  context.after(async () => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, ".hidden"), "x", "utf8");
  await writeFile(join(directory, "demo.svg"), "x", "utf8");
  const entries = await new DirectoryGateway().list(directory);
  assert.deepEqual(entries.map((entry) => entry.name).sort(), [".hidden", "demo.svg"]);
});

test("programmatic and configuration assembly produce byte-identical sessions", async () => {
  const programmatic = await createProgrammaticHost();
  const configured = await createCoreHost();
  const errors = await new ConfigPluginLoader().load(resolve("plugins.config.json"), configured);
  assert.deepEqual(errors, []);
  const directories = new StubDirectories([{ name: "demo.svg", kind: "file" }]);
  const left = new CommandDispatcher(new EditorSession(new MemoryFiles(), programmatic), programmatic, directories, "C:\\fixed");
  const right = new CommandDispatcher(new EditorSession(new MemoryFiles(), configured), configured, directories, "C:\\fixed");
  const input = ["init", "create box n1 1 2 30 40 label", "set n1 fill orange", "stats", "dir", "tree", "help"];
  const run = async (dispatcher: CommandDispatcher): Promise<string> => {
    const output: string[] = [];
    for (const line of input) output.push(...await dispatcher.dispatch(line));
    return output.join("\n");
  };
  assert.equal(await run(left), await run(right));
});

test("attribute handler failure rolls back document and preserves redo history", async () => {
  const host = await createCoreHost();
  const failingPlugin: SvgPlugin = {
    manifest: { name: "failing-attribute", contributes: { attributes: ["failing-attribute"] } },
    activate(context: PluginContext): void {
      context.registerAttributeHandler({
        name: "failing-attribute",
        handles: (shape, attr) => shape.getTagName() === "rect" && attr === "explode",
        apply: (shape) => { shape.setAttribute("fill", "red"); throw new Error("boom"); },
      });
    },
  };
  await host.activate(failingPlugin);
  const session = new EditorSession(new MemoryFiles(), host);
  const dispatcher = new CommandDispatcher(session, host, new StubDirectories([]), "C:\\work");
  await dispatcher.dispatch("init");
  await dispatcher.dispatch("create rect r1 0 0 10 10");
  await dispatcher.dispatch("move r1 5 0");
  await dispatcher.dispatch("undo");
  const before = (await dispatcher.dispatch("tree"))[0]!;
  await assert.rejects(dispatcher.dispatch("set r1 explode now"), /boom/);
  assert.equal((await dispatcher.dispatch("tree"))[0], before);
  await dispatcher.dispatch("redo");
  assert.match((await dispatcher.dispatch("show r1"))[0]!, /x=5/);
  assert.doesNotMatch((await dispatcher.dispatch("show r1"))[0]!, /fill=red/);
});
