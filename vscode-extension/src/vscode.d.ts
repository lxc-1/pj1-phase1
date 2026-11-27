declare module "vscode" {
  export interface Disposable { dispose(): unknown; }
  export interface Uri { readonly path: string; }
  export enum FileType { Unknown = 0, File = 1, Directory = 2, SymbolicLink = 64 }
  export class ThemeColor { public constructor(id: string); }
  export class FileDecoration { public constructor(badge?: string, tooltip?: string, color?: ThemeColor); }
  export interface FileDecorationProvider { provideFileDecoration(uri: Uri): FileDecoration | undefined | Promise<FileDecoration | undefined>; }
  export interface Position {}
  export class Range { public constructor(start: Position, end: Position); }
  export enum SymbolKind { Object = 18 }
  export class DocumentSymbol {
    public children: DocumentSymbol[];
    public constructor(name: string, detail: string, kind: SymbolKind, range: Range, selectionRange: Range);
  }
  export interface TextDocument { getText(): string; positionAt(offset: number): Position; }
  export interface DocumentSymbolProvider { provideDocumentSymbols(document: TextDocument): DocumentSymbol[]; }
  export interface ExtensionContext { subscriptions: Disposable[]; }
  export const workspace: { fs: { stat(uri: Uri): Promise<{ type: FileType }> } };
  export const window: { registerFileDecorationProvider(provider: FileDecorationProvider): Disposable };
  export const languages: { registerDocumentSymbolProvider(selector: unknown, provider: DocumentSymbolProvider): Disposable };
}
