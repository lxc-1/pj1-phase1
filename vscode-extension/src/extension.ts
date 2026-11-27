import * as vscode from "vscode";
import { isSvgFileName, parseSvgOutline, type SvgOutlineNode } from "./svgOutline";

class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  public async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!isSvgFileName(uri.path)) return undefined;
    try {
      const info = await vscode.workspace.fs.stat(uri);
      if (info.type !== vscode.FileType.File) return undefined;
      return new vscode.FileDecoration("[]", "SVG file", new vscode.ThemeColor("charts.blue"));
    } catch {
      return undefined;
    }
  }
}

class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  public provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    return parseSvgOutline(document.getText()).map((node) => this.toSymbol(document, node));
  }

  private toSymbol(document: vscode.TextDocument, node: SvgOutlineNode): vscode.DocumentSymbol {
    const symbol = new vscode.DocumentSymbol(
      node.label,
      "",
      vscode.SymbolKind.Object,
      new vscode.Range(document.positionAt(node.start), document.positionAt(node.end)),
      new vscode.Range(document.positionAt(node.selectionStart), document.positionAt(node.selectionEnd)),
    );
    symbol.children = node.children.map((child) => this.toSymbol(document, child));
    return symbol;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(vscode.window.registerFileDecorationProvider(new SvgFileDecorationProvider()));
  context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider([
    { language: "svg", scheme: "file" },
    { language: "xml", scheme: "file", pattern: "**/*.svg" },
  ], new SvgDocumentSymbolProvider()));
}

export function deactivate(): void {}
