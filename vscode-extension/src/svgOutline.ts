export interface SvgOutlineNode {
  readonly label: string;
  readonly tag: string;
  readonly start: number;
  end: number;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  readonly children: SvgOutlineNode[];
}

interface TagToken {
  readonly source: string;
  readonly start: number;
  readonly end: number;
}

export function isSvgFileName(path: string): boolean { return path.toLowerCase().endsWith(".svg"); }

export function parseSvgOutline(source: string): SvgOutlineNode[] {
  try {
    const roots: SvgOutlineNode[] = [];
    const stack: SvgOutlineNode[] = [];
    for (const token of scanTags(source)) {
      if (/^<\s*(?:!|\?)/.test(token.source)) continue;
      const close = /^<\s*\/\s*([A-Za-z_:][\w:.-]*)\s*>$/.exec(token.source);
      if (close) {
        const current = stack.pop();
        if (!current || current.tag !== localName(close[1]!)) return [];
        current.end = token.end;
        continue;
      }
      const open = /^<\s*([A-Za-z_:][\w:.-]*)/.exec(token.source);
      if (!open) return [];
      const rawTag = open[1]!;
      const tag = localName(rawTag);
      const id = readId(token.source);
      const nameOffset = token.source.indexOf(rawTag);
      const node: SvgOutlineNode = {
        label: id ? tag + "#" + id : tag,
        tag,
        start: token.start,
        end: token.end,
        selectionStart: token.start + nameOffset,
        selectionEnd: token.start + nameOffset + rawTag.length,
        children: [],
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else roots.push(node);
      if (!/\/\s*>$/.test(token.source)) stack.push(node);
    }
    if (stack.length > 0 || roots.length !== 1 || roots[0]?.tag !== "svg") return [];
    return roots;
  } catch {
    return [];
  }
}

function localName(name: string): string { return name.replace(/^.*:/, ""); }

function readId(tagSource: string): string | undefined {
  const match = /(?:^|\s)(?:[A-Za-z_][\w.-]*:)?id\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(tagSource);
  const value = match?.[1] ?? match?.[2];
  return value?.trim() ? value : undefined;
}

function scanTags(source: string): TagToken[] {
  const tokens: TagToken[] = [];
  let index = 0;
  while (index < source.length) {
    const start = source.indexOf("<", index);
    if (start < 0) break;
    if (source.startsWith("<!--", start)) {
      const end = source.indexOf("-->", start + 4);
      if (end < 0) throw new Error("unclosed comment");
      tokens.push({ source: source.slice(start, end + 3), start, end: end + 3 });
      index = end + 3;
      continue;
    }
    let quote: "\"" | "'" | null = null;
    let cursor = start + 1;
    for (; cursor < source.length; cursor += 1) {
      const char = source[cursor]!;
      if (quote) { if (char === quote) quote = null; continue; }
      if (char === "\"" || char === "'") { quote = char; continue; }
      if (char === ">") break;
    }
    if (cursor >= source.length) throw new Error("unclosed tag");
    tokens.push({ source: source.slice(start, cursor + 1), start, end: cursor + 1 });
    index = cursor + 1;
  }
  return tokens;
}
