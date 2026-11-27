# SVG Structure Tools

## Run

1. Open `vscode-extension/` in VSCode.
2. Run `npm install`, then `npm run compile`.
3. Press `F5` and choose **Run Extension** if prompted.
4. In the Extension Development Host, open `examples/outline-demo.svg`.

Explorer shows `[]` only beside SVG files. The native Outline view shows `svg`, `g#flowchart`, nested groups and leaves; selecting a symbol moves the editor selection to its tag. Saving is not required for Outline refreshes. While XML is incomplete the provider returns an empty outline instead of throwing.
