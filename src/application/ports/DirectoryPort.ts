export interface DirectoryEntry {
  readonly name: string;
  readonly kind: "directory" | "file" | "other";
}

export interface DirectoryPort {
  list(path: string): Promise<readonly DirectoryEntry[]>;
}
