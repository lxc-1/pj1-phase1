import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const git = (...args) => execFileSync("git", ["-c", "safe.directory=*", ...args], { cwd: root, encoding: "utf8" }).trim();
const files = git("ls-files", "*.ts").split(/\r?\n/).filter(Boolean);

function category(path) {
  if (path.startsWith("vscode-extension/")) return "VSCode extension";
  if (path.startsWith("src/test/")) return "tests";
  if (path.startsWith("src/plugins/")) return "plugins";
  if (path.startsWith("src/composition/") || path.startsWith("src/loader/") || path.startsWith("src/extensions/")) return "composition / loader";
  return "core";
}

const stats = new Map();
for (const file of files) {
  const source = readFileSync(join(root, file), "utf8");
  const lines = source === "" ? 0 : source.split(/\r?\n/).length;
  const branches = (source.match(/\bif\b|\bfor\b|\bwhile\b|\bcase\b|\bcatch\b|&&|\|\||\?\?/g) ?? []).length;
  const key = category(file);
  const current = stats.get(key) ?? { files: 0, lines: 0, branches: 0 };
  current.files += 1;
  current.lines += lines;
  current.branches += branches;
  stats.set(key, current);
}

const order = ["core", "composition / loader", "plugins", "tests", "VSCode extension"];
const tableRows = order.map((key) => {
  const value = stats.get(key) ?? { files: 0, lines: 0, branches: 0 };
  return `| ${key} | ${value.files} | ${value.lines} |`;
}).join("\n");
const complexityRows = order.map((key) => {
  const value = stats.get(key) ?? { files: 0, lines: 0, branches: 0 };
  return `| ${key} | ${value.branches} | ${value.branches + value.files} |`;
}).join("\n");

let additions = 0;
let deletions = 0;
for (const line of git("diff", "--numstat", "final..HEAD", "--", "src", "vscode-extension").split(/\r?\n/).filter(Boolean)) {
  const [added, removed] = line.split(/\s+/);
  if (added !== "-") additions += Number(added);
  if (removed !== "-") deletions += Number(removed);
}

const inventory = `# TypeScript 文件清单指标\n\n由 \`node scripts/generate-metrics.mjs\` 生成。统计对象是 Git 跟踪的 TypeScript 文件。\n\n| 分类 | 文件数 | 物理行数 |\n|---|---:|---:|\n${tableRows}\n\n相对 Phase 1 标签 \`final\`，\`src\` 与 \`vscode-extension\` 当前提交共增加 ${additions} 行、删除 ${deletions} 行（Git numstat）。\n`;
const complexity = `# 近似复杂度指标\n\n由 \`node scripts/generate-metrics.mjs\` 生成。这里的“分支标记”统计 \`if/for/while/case/catch/&&/||/??\` 的词法出现次数；“近似圈复杂度”定义为分支标记数加文件数。该值用于比较模块分布，不等同于 AST 级静态分析结果。\n\n| 分类 | 分支标记 | 近似圈复杂度 |\n|---|---:|---:|\n${complexityRows}\n`;

for (const [path, content] of [["docs/metrics/file-inventory.md", inventory], ["docs/metrics/complexity.md", complexity]]) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content, "utf8");
}
console.log("generated docs/metrics/file-inventory.md and docs/metrics/complexity.md");
