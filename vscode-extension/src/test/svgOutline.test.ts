import assert from "node:assert/strict";
import test from "node:test";
import { isSvgFileName, parseSvgOutline } from "../svgOutline";

test("SVG file matching is case-insensitive and excludes other resources", () => {
  assert.equal(isSvgFileName("/workspace/example.svg"), true);
  assert.equal(isSvgFileName("/workspace/ICON.SVG"), true);
  assert.equal(isSvgFileName("/workspace/example.svg.txt"), false);
});

test("outline includes root, nested groups, ids, and unnamed elements", () => {
  const source = `<svg width="100" height="80">
  <g id="flow">
    <rect id="start" x="1" y="2" width="3" height="4"/>
    <text x="5" y="6">hello</text>
  </g>
</svg>`;
  const outline = parseSvgOutline(source);
  assert.equal(outline[0]?.label, "svg");
  assert.equal(outline[0]?.children[0]?.label, "g#flow");
  assert.deepEqual(outline[0]?.children[0]?.children.map((node) => node.label), ["rect#start", "text"]);
  const rect = outline[0]!.children[0]!.children[0]!;
  assert.equal(source.slice(rect.selectionStart, rect.selectionEnd), "rect");
});

test("editing produces a new outline and incomplete XML safely returns an empty outline", () => {
  assert.equal(parseSvgOutline(`<svg><rect id="before"/></svg>`)[0]?.children[0]?.label, "rect#before");
  assert.equal(parseSvgOutline(`<svg><circle id="after"/></svg>`)[0]?.children[0]?.label, "circle#after");
  assert.deepEqual(parseSvgOutline(`<svg><g id="editing"><rect/></svg>`), []);
  assert.deepEqual(parseSvgOutline(`<svg><rect`), []);
});
