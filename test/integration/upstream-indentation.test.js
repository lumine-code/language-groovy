const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Groovy structural indentation", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-groovy");
    editor = await lumine.workspace.open("indentation.groovy");
    editor.setTabLength(2);
  });

  afterEach(() => editor.destroy());

  it("indents multiline parameters and returns to the method body after their closing delimiter", async () => {
    editor.setText("void greet(\nname,\nother\n) {\nreturn name\n}\n");
    assert.equal(await editor.whenGrammarSettled(), true);
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.equal(editor.suggestedIndentForBufferRow(1), 1);
    await editor.autoIndentBufferRows(0, 5);
    assert.equal(editor.lineTextForBufferRow(1), "  name,");
    assert.equal(editor.lineTextForBufferRow(2), "  other");
    assert.equal(editor.lineTextForBufferRow(3), ") {");
    assert.equal(editor.lineTextForBufferRow(4), "  return name");
    assert.equal(editor.lineTextForBufferRow(5), "}");
  });
});
