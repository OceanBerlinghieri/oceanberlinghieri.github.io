import test from 'node:test'
import assert from 'node:assert/strict'
import { renderMermaid } from '../assets/mermaid.js'

function fixture(sources) {
  const blocks = sources.map((textContent) => {
    const parentElement = {
      replaced: null,
      replaceWith(figure) {
        this.replaced = figure
      },
    }
    return {
      parentElement,
      textContent,
      closest: () => null,
    }
  })
  const root = {
    querySelectorAll: () => blocks,
    createElement(tag) {
      const svg = { viewBox: { baseVal: { width: 850 } }, style: {} }
      return {
        tag,
        children: [],
        attrs: {},
        setAttribute(key, value) {
          this.attrs[key] = value
        },
        append(child) {
          this.children.push(child)
        },
        addEventListener(event, handler) {
          this[event] = handler
        },
        querySelector(selector) {
          return selector === 'svg' ? svg : null
        },
      }
    },
  }
  return { root, blocks }
}

test('pages without Mermaid never fetch the library', async () => {
  const { root } = fixture([])
  let loaded = false
  await renderMermaid(root, () => {
    loaded = true
  })
  assert.equal(loaded, false)
})

test('renders each diagram with an independent id and preserves source on failure', async () => {
  const { root, blocks } = fixture([
    'flowchart LR\nA-->B',
    'invalid',
    'graph TD\nC-->D',
  ])
  const rendered = []
  let config
  let loads = 0
  await renderMermaid(root, async () => {
    loads++
    return {
      default: {
        initialize(settings) {
          config = settings
        },
        async render(id, text) {
          rendered.push([id, text])
          if (text === 'invalid') throw new Error('invalid diagram')
          return { svg: '<svg></svg>' }
        },
      },
    }
  })
  assert.equal(loads, 1)
  assert.equal(config.startOnLoad, false)
  assert.equal(config.securityLevel, 'stricter')
  assert.deepEqual(rendered, [
    ['post-mermaid-0', 'flowchart LR\nA-->B'],
    ['post-mermaid-1', 'invalid'],
    ['post-mermaid-2', 'graph TD\nC-->D'],
  ])
  assert.equal(blocks[0].parentElement.replaced.className, 'mermaid-diagram')
  assert.equal(blocks[1].parentElement.replaced, null)
  assert.equal(blocks[2].parentElement.replaced.className, 'mermaid-diagram')
  const [zoom, viewport] = blocks[0].parentElement.replaced.children
  assert.equal(zoom.attrs['aria-pressed'], 'false')
  const diagram = viewport.querySelector('svg')
  assert.equal(diagram.style.maxWidth, '100%')
  zoom.click()
  assert.equal(zoom.attrs['aria-pressed'], 'true')
  assert.equal(diagram.style.maxWidth, 'none')
  zoom.click()
  assert.equal(diagram.style.maxWidth, '100%')
})

test('CDN failure leaves Markdown code readable', async () => {
  const { root, blocks } = fixture(['flowchart LR\nA-->B'])
  await renderMermaid(root, async () => {
    throw new Error('offline')
  })
  assert.equal(blocks[0].parentElement.replaced, null)
})
