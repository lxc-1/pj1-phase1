import { readdir } from "node:fs/promises";
import type { DirectoryEntry, DirectoryPort } from "../application/ports/DirectoryPort.js";

export class DirectoryGateway implements DirectoryPort {
  public async list(path: string): Promise<readonly DirectoryEntry[]> {
    const entries = await readdir(path, { withFileTypes: true });
    return entries.map((entry) => ({
      name: entry.name,
      kind: entry.isDirectory() ? "directory" : entry.isFile() ? "file" : "other",
    }));
  }
}
