const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const ts = require('typescript')
const { generateCode } = require('../dist/cli/generate')
const { getDefaultOptions } = require('../dist/cli/utils')

const paths = {
  'blog-post': '/posts/:id(\\d+)',
  'api.v2': { 'product list': '/items/:sku' },
  "editor's pick": "/editor's-pick",
  user: '/users/:id',
  errors: { 404: '/not-found', home: '/' },
  void: '/void',
  'share$&save': '/share/:id',
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'generated-paths-'))
try {
  const file = path.join(dir, 'routes.ts')
  const code = generateCode(paths, getDefaultOptions().variableName)
  // Resolve the generated import against the local build, without installing the package.
  fs.writeFileSync(
    file,
    code.replace('"typed-path-generator"', JSON.stringify(path.resolve(__dirname, '../dist'))),
  )
  const program = ts.createProgram([file], {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2015,
    strict: true,
    types: [],
  })
  const diagnostics = ts.getPreEmitDiagnostics(program)
  assert.deepStrictEqual(
    diagnostics.map((d) => d.messageText),
    [],
  )
  program.emit()

  const { staticPath, pathFactory } = require(path.join(dir, 'routes.js'))
  assert.deepStrictEqual(staticPath, paths)
  assert.strictEqual(pathFactory['blog-post']({ id: 12 }), '/posts/12')
  assert.throws(() => pathFactory['blog-post']({ id: 'text' }))
  assert.strictEqual(pathFactory['api.v2']['product list']({ sku: 'abc' }), '/items/abc')
  assert.strictEqual(pathFactory["editor's pick"](), "/editor's-pick")
  assert.strictEqual(pathFactory.user({ id: 3 }), '/users/3')
  assert.strictEqual(pathFactory.errors['404'](), '/not-found')
  assert.strictEqual(pathFactory.errors.home(), '/')
  assert.strictEqual(pathFactory.void(), '/void')
  assert.strictEqual(pathFactory['share$&save']({ id: 4 }), '/share/4')
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
