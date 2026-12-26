import test from 'node:test'
import assert from 'node:assert/strict'
import { availableTags, paginate } from '../assets/post-list.js'

const items = Array.from({ length: 11 }, (_, i) => ({
  id: i + 1,
  tags: i < 10 ? ['linux', 'shared'] : ['ADR', 'shared'],
}))

test('tags come only from the actual cards, sorted and unique', () => {
  assert.deepEqual(availableTags(items), ['ADR', 'linux', 'shared'])
  assert.deepEqual(availableTags([{ tags: ['linux'] }]), ['linux'])
  assert.deepEqual(availableTags([]), [])
})

test('pagination shows nine posts and keeps chronological order', () => {
  const first = paginate(items)
  assert.equal(first.totalPages, 2)
  assert.deepEqual(first.items, items.slice(0, 9))
  assert.deepEqual(paginate(items, null, 2).items, items.slice(9))
  assert.equal(paginate(items, null, 999).page, 2)
})

test('every available tag has an article and filtering reduces the page count', () => {
  for (const tag of availableTags(items)) {
    assert.ok(paginate(items, tag).total > 0)
  }
  const adr = paginate(items, 'ADR', 2)
  assert.equal(adr.page, 1)
  assert.deepEqual(adr.items, [items[10]])
  assert.equal(paginate(items, 'removed', 1).selectedTag, null)
})

test('an empty category and invalid paging parameters are safe', () => {
  assert.deepEqual(paginate([]).items, [])
  assert.equal(paginate([], 'unknown', 0).totalPages, 1)
  assert.equal(paginate(items, null, -1, 0).items.length, 9)
})
