const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Groovy parameter and member highlighting", () => {
  let editor;

  beforeEach(async (t) => {
    editor = await globalThis.grammarFixtures.open(t, "language-groovy", "source.groovy");
  });

  it("scopes untyped parameters, ordinary variables, member access and method references", async () => {
    editor.setText(
      "void greet(name) {\n  def value = 1;\n  value **= 2;\n  value?.field;\n  this.&greet;\n}\n",
    );
    await editor.languageMode.ready;
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    const scopes = (row, needle) =>
      editor
        .scopeDescriptorForBufferPosition([row, editor.lineTextForBufferRow(row).indexOf(needle)])
        .getScopesArray();
    assert.ok(scopes(0, "name").includes("variable.parameter.groovy"));
    assert.ok(!scopes(1, "value").includes("variable.parameter.groovy"));
    assert.ok(scopes(2, "**=").includes("keyword.operator.groovy"));
    assert.ok(scopes(3, "field").includes("variable.other.member.groovy"));
    assert.ok(scopes(4, "greet").includes("entity.name.function.groovy"));
  });
});
