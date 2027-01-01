const mermaidUrl =
  'https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs'
const diagramSelector =
  '.post-content pre > code.language-mermaid, .post-content .language-mermaid pre > code'

export async function renderMermaid(
  root,
  loadMermaid = () => import(mermaidUrl)
) {
  const blocks = [...root.querySelectorAll(diagramSelector)]
  if (!blocks.length) return

  let mermaid
  try {
    const module = await loadMermaid()
    mermaid = module.default
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'stricter',
      theme: 'dark',
      suppressErrorRendering: true,
    })
  } catch (error) {
    console.warn('Mermaid could not be loaded:', error)
    return
  }

  for (const [index, code] of blocks.entries()) {
    const block = code.closest('.highlighter-rouge') || code.parentElement
    try {
      const { svg } = await mermaid.render(
        'post-mermaid-' + index,
        code.textContent
      )
      const figure = root.createElement('figure')
      figure.className = 'mermaid-diagram'
      const viewport = root.createElement('div')
      viewport.className = 'mermaid-viewport'
      viewport.tabIndex = 0
      viewport.setAttribute('aria-label', 'Diagrama Mermaid desplazable')
      // Mermaid's strict rendering escapes SVG content. Never enable loose mode.
      viewport.innerHTML = svg
      const diagram = viewport.querySelector('svg')
      if (!diagram) throw new Error('Mermaid returned no SVG')

      // Show the entire diagram initially. Offer a readable, scrollable detail view.
      const width = diagram.viewBox.baseVal.width
      if (width > 0) {
        diagram.style.width = Math.ceil(width) + 'px'
        diagram.style.maxWidth = '100%'
        diagram.style.height = 'auto'
        const zoom = root.createElement('button')
        zoom.type = 'button'
        zoom.className = 'mermaid-zoom'
        zoom.textContent = 'Tamaño real'
        zoom.setAttribute('aria-pressed', 'false')
        let expanded = false
        zoom.addEventListener('click', () => {
          expanded = !expanded
          diagram.style.maxWidth = expanded ? 'none' : '100%'
          zoom.setAttribute('aria-pressed', String(expanded))
          zoom.textContent = expanded ? 'Ajustar al ancho' : 'Tamaño real'
          if (!expanded) viewport.scrollLeft = 0
        })
        figure.append(zoom)
      }
      figure.append(viewport)
      block.replaceWith(figure)
    } catch (error) {
      // Retain the original Markdown code if an individual diagram fails.
      console.warn('Mermaid diagram could not be rendered:', error)
    }
  }
}

if (typeof document !== 'undefined') {
  renderMermaid(document)
}
