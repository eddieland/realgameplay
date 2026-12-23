// The way in to what changed: a starburst in the launcher's top bar, with a dot when something is
// newer than the last look. The card it opens (updates.ts) and the words are loaded when it is pressed.

import { html, must } from '../shell/dom.ts'
import { news } from '../shell/saved.ts'

declare const __NEWEST__: string

/** Add the starburst to the launcher, or nothing when the build had no log. */
export function addDoor(home: HTMLElement): void {
  const newest = __NEWEST__
  if (!newest) return
  // A first visit has nothing to compare with, so nothing is new.
  if (!news.seen) news.seen = newest
  const door = html<HTMLButtonElement>(`
    <button class="news" type="button" title="What’s new" aria-haspopup="dialog">
      <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <path d="m20 2 4.1 5.6 6.5-2.3.1 6.9 6.5 2.2L33 20l4.2 5.6-6.5 2.2-.1 6.9-6.5-2.3L20 38l-4.1-5.6-6.5 2.3-.1-6.9-6.5-2.2L7 20l-4.2-5.6 6.5-2.2.1-6.9 6.5 2.3Z" fill="#ffd23f" stroke="#1b1530" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M17.2 10.5h5.6l-1 11.5h-3.6Z" fill="#ff4d5e" stroke="#1b1530" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="20" cy="27" r="2.8" fill="#ff4d5e" stroke="#1b1530" stroke-width="1.6"/>
      </svg>
      <span class="sr-only">What’s new<span class="news-fresh">, something since you last looked</span></span>
      <span class="news-dot" aria-hidden="true"></span>
    </button>`)
  door.dataset.fresh = String(newest > news.seen)
  door.addEventListener('click', async () => {
    const { openUpdates } = await import('./updates.ts')
    openUpdates(home, news.seen)
    news.seen = newest
    door.dataset.fresh = 'false'
  })
  must(home, '.topbar .source').before(door)
}
