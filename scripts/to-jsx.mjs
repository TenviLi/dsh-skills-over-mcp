/**
 * Convert the browser half's `h()` calls to JSX, once.
 *
 * The conversion is mechanical and deliberately literal: an `h(Tag, props,
 * ...children)` becomes `<Tag {...props}>children</Tag>` where the whole props
 * object literal is kept as a spread. Keeping it whole means the transform
 * cannot subtly change what a prop evaluates to — no attribute rewriting, no
 * reordering, no attempt to make the JSX pretty.
 *
 * It runs once, from the committed source, so the result is reviewable in git
 * rather than regenerated on every build.
 *
 * @module
 */

import { readFile, writeFile } from 'node:fs/promises'
import generate from '@babel/generator'
import { parse } from '@babel/parser'
import traverseModule from '@babel/traverse'
import * as t from '@babel/types'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const ast = parse(source, { sourceType: 'module', plugins: [] })

/** @param {any} node */
const generator = typeof generate === 'function' ? generate : generate.default
const traverse = typeof traverseModule === 'function' ? traverseModule : traverseModule.default
const print = (node) => generator(node, { concise: false, retainLines: false }).code

/**
 * Whether a call is one of ours.
 * @param {any} node - a CallExpression.
 */
const isH = (node) => t.isIdentifier(node.callee, { name: 'h' })

/**
 * Turn one `h(...)` call into a JSX element.
 * @param {any} node - the CallExpression.
 * @returns {any} the JSXElement.
 */
function toJsx(node) {
  const [tag, props, ...children] = node.arguments
  const name = t.isStringLiteral(tag)
    ? t.jsxIdentifier(tag.value)
    : t.isIdentifier(tag)
      ? t.jsxIdentifier(tag.name)
      : t.isMemberExpression(tag)
        ? t.jsxMemberExpression(
            t.jsxIdentifier(tag.object.name),
            t.jsxIdentifier(tag.property.name),
          )
        : undefined
  if (name === undefined) throw new Error(`unsupported tag: ${print(tag)}`)

  // Props stay as one spread: `{...{...BOX, marginTop: 10}}` is exactly what the
  // call meant, and nothing has to be reinterpreted as an attribute.
  const attributes = []
  if (props !== undefined && !t.isNullLiteral(props)) {
    attributes.push(t.jsxSpreadAttribute(props))
  }

  const converted = children.map((child) => {
    if (t.isNullLiteral(child) || (t.isIdentifier(child) && child.name === 'undefined')) return undefined
    if (t.isStringLiteral(child)) return t.jsxText(child.value)
    // Already converted, because the traversal works from the inside out.
    if (t.isJSXElement(child) || t.isJSXFragment(child)) return t.jsxExpressionContainer(child)
    return t.jsxExpressionContainer(child)
  }).filter(Boolean)

  return t.jsxElement(
    t.jsxOpeningElement(name, attributes, converted.length === 0),
    converted.length === 0 ? null : t.jsxClosingElement(name),
    converted,
    converted.length === 0,
  )
}

let converted = 0
// Post-order: a nested call is turned into JSX before its parent is rebuilt, so
// the parent sees a child it can wrap rather than one it has to recurse into.
// Callback bodies (a `.map()` returning h(...)) are exactly the case a
// pre-order walk with `skip()` would leave behind.
traverse(ast, {
  CallExpression: {
    exit(path) {
      if (!isH(path.node)) return
      path.replaceWith(toJsx(path.node))
      converted += 1
    },
  },
})

const output = generator(ast, { retainLines: false, comments: true, jsescOption: { minimal: true } }).code
await writeFile(new URL('../src/client/index.jsx', import.meta.url), `${output}\n`)
console.log(`converted ${converted} h() calls into src/client/index.jsx`)
