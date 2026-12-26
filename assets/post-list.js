export function availableTags(items) {
  return [...new Set(items.flatMap((item) => item.tags))].sort((a, b) =>
    a.localeCompare(b, 'es')
  )
}

export function paginate(items, tag = null, page = 1, pageSize = 9) {
  const size = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 9
  const selectedTag = availableTags(items).includes(tag) ? tag : null
  const filtered =
    selectedTag === null
      ? items
      : items.filter((item) => item.tags.includes(selectedTag))
  const totalPages = Math.max(1, Math.ceil(filtered.length / size))
  const currentPage = Math.min(
    totalPages,
    Math.max(1, Number.isInteger(page) ? page : 1)
  )

  return {
    items: filtered.slice((currentPage - 1) * size, currentPage * size),
    selectedTag,
    page: currentPage,
    totalPages,
    total: filtered.length,
  }
}

function readTags(card) {
  try {
    const tags = JSON.parse(card.dataset.tags)
    return Array.isArray(tags)
      ? tags.filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
      : []
  } catch {
    return []
  }
}

function initializeListing(root) {
  const items = [...root.querySelectorAll('[data-post-card]')].map(
    (element) => ({
      element,
      tags: readTags(element),
    })
  )
  const filters = root.querySelector('[data-filters]')
  const count = root.querySelector('[data-count]')
  const pager = root.querySelector('[data-pagination]')
  if (!items.length || !count || !pager) return

  const previous = pager.querySelector('[data-previous]')
  const next = pager.querySelector('[data-next]')
  const status = pager.querySelector('[data-page-status]')
  if (!previous || !next || !status) return

  const pageSize = Number(root.dataset.pageSize)
  const buttons = new Map()
  let selectedTag = null
  let page = 1

  function render() {
    const result = paginate(items, selectedTag, page, pageSize)
    selectedTag = result.selectedTag
    page = result.page
    const visible = new Set(result.items)
    for (const item of items) item.element.hidden = !visible.has(item)
    for (const [tag, button] of buttons) {
      button.setAttribute('aria-pressed', String(tag === selectedTag))
    }
    count.hidden = false
    count.textContent =
      result.total + (result.total === 1 ? ' publicación' : ' publicaciones')
    pager.hidden = result.totalPages === 1
    previous.disabled = page === 1
    next.disabled = page === result.totalPages
    status.textContent = 'Página ' + page + ' de ' + result.totalPages
  }

  const tags = availableTags(items)
  if (root.hasAttribute('data-filter-tags') && filters && tags.length) {
    for (const tag of [null, ...tags]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'filter-chip'
      button.textContent = tag === null ? 'Todos' : tag
      button.addEventListener('click', () => {
        selectedTag = tag
        page = 1
        render()
      })
      buttons.set(tag, button)
      filters.append(button)
    }
    filters.hidden = false
  }

  previous.addEventListener('click', () => {
    page -= 1
    render()
  })
  next.addEventListener('click', () => {
    page += 1
    render()
  })
  render()
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-post-list]').forEach(initializeListing)
}
