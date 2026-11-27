import { readFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { SvgPlugin } from "../extensions/ExtensionContracts.js";
import type { PluginHost } from "../extensions/PluginHost.js";

interface PluginConfigEntry {
  module: string;
  enabled?: boolean;
  options?: unknown;
}

interface PluginConfig {
  plugins: PluginConfigEntry[];
}

export class ConfigPluginLoader {
  public async load(configPath: string, host: PluginHost): Promise<string[]> {
    let config: PluginConfig;
    try {
      const source = await readFile(configPath, "utf8");
      const value: unknown = JSON.parse(source);
      if (!this.isConfig(value)) throw new Error("invalid shape");
      config = value;
    } catch {
      return ["error: invalid plugin config"];
    }

    const errors: string[] = [];
    for (const entry of config.plugins) {
      if (entry.enabled === false) continue;
      const specifier = await this.resolveSpecifier(entry.module, dirname(resolve(configPath)));
      if (!specifier) {
        errors.push("error: plugin not found: " + entry.module);
        continue;
      }
      let loaded: Record<string, unknown>;
      try { loaded = await import(specifier) as Record<string, unknown>; }
      catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        errors.push("error: plugin failed to activate: " + entry.module + " (" + reason + ")");
        continue;
      }
      if (!("default" in loaded)) {
        errors.push("error: plugin has no default export: " + entry.module);
        continue;
      }
      const plugin = loaded.default;
      if (!this.isPlugin(plugin)) {
        errors.push("error: plugin failed to activate: " + entry.module + " (invalid plugin export)");
        continue;
      }
      try { await host.activate(plugin, entry.options); }
      catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push("error: " + message);
      }
    }
    return errors;
  }

  private async resolveSpecifier(moduleName: string, baseDirectory: string): Promise<string | null> {
    if (!moduleName.startsWith(".") && !isAbsolute(moduleName)) return moduleName;
    const path = resolve(baseDirectory, moduleName);
    try { await stat(path); }
    catch { return null; }
    return pathToFileURL(path).href;
  }

  private isConfig(value: unknown): value is PluginConfig {
    if (!value || typeof value !== "object" || !Array.isArray((value as { plugins?: unknown }).plugins)) return false;
    return (value as { plugins: unknown[] }).plugins.every((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const candidate = entry as { module?: unknown; enabled?: unknown };
      return typeof candidate.module === "string" && (candidate.enabled === undefined || typeof candidate.enabled === "boolean");
    });
  }

  private isPlugin(value: unknown): value is SvgPlugin {
    if (!value || typeof value !== "object") return false;
    const candidate = value as { manifest?: { name?: unknown }; activate?: unknown };
    return typeof candidate.manifest?.name === "string" && typeof candidate.activate === "function";
  }
}
