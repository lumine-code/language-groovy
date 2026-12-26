const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

describe("Groovy highlight query locality", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-groovy");
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.groovy"));
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor.setText(text);
    await editor.languageMode.ready;
    await editor.languageMode.atTransactionEnd();
  }

  async function capturesForRows(startRow, endRow) {
    const queryCaptures = (await editor.getGrammar().getQuery("highlightsQuery")).captures(
      editor.languageMode.tree.rootNode,
      {
        startPosition: new Point(startRow, 0),
        endPosition: new Point(endRow, 0),
      },
    );
    return queryCaptures;
  }

  it("keeps named arguments local inside a 6000-row call", async () => {
    const query = fs.readFileSync(
      path.join(__dirname, "../..", "grammars", "groovy-highlights.scm"),
      "utf8",
    );
    assert.ok(!query.includes("(function_call (argument_list"));
    assert.ok(!query.includes("(juxt_function_call (argument_list"));

    await setUp("foo(key: value)");
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 4])
        .getScopesArray()
        .includes("variable.parameter.groovy"),
    );

    const lines = ["foo("];
    for (let i = 0; i < 6000; i++) lines.push(`  key_${i}: value_${i},`);
    lines.push(")");
    await setUp(lines.join("\r\n"));
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.ok((await capturesForRows(2998, 3004)).length <= 96);
  });

  it("keeps strings, generics, and documentation local inside 6000-row parents", async () => {
    const query = fs.readFileSync(
      path.join(__dirname, "../..", "grammars", "groovy-highlights.scm"),
      "utf8",
    );
    assert.ok(!query.includes("(string (escape_sequence)"));
    assert.ok(!query.includes("(string (interpolation"));
    assert.ok(!query.includes("(type_with_generics (generics"));
    assert.doesNotMatch(query, /\((?:generics|generic_parameters)\s+"<"/);
    assert.doesNotMatch(query, /\(groovy_doc\s+\[/);

    await setUp('def text = "line ${value}"\nFoo<Bar, Baz> value');
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 17])
        .getScopesArray()
        .includes("keyword.operator.groovy"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 3])
        .getScopesArray()
        .includes("punctuation.definition.generics.begin.bracket.angle.groovy"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 4])
        .getScopesArray()
        .includes("support.type.groovy"),
    );

    const stringLines = ['def text = """'];
    for (let i = 0; i < 6000; i++) stringLines.push(`line \${value_${i}}`);
    stringLines.push('"""');
    await setUp(stringLines.join("\r\n"));
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.ok((await capturesForRows(2998, 3004)).length <= 64);

    const genericLines = ["Foo<"];
    for (let i = 0; i < 6000; i++) {
      genericLines.push(`  Type${i}${i === 5999 ? "" : ","}`);
    }
    genericLines.push("> value");
    await setUp(genericLines.join("\r\n"));
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.ok((await capturesForRows(2998, 3004)).length <= 64);

    const docLines = ["/**"];
    for (let i = 0; i < 6000; i++) docLines.push(` * @param value${i} description`);
    docLines.push(" */", "def value() {}");
    await setUp(docLines.join("\r\n"));
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.ok((await capturesForRows(2998, 3004)).length <= 64);
  });
});
