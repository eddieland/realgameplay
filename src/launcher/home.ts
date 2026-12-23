// The launcher: a line on what this is, then one card per game, styled like the ad it answers.

import { addDoor } from '../changelog/door.ts'
import { GAMES } from '../games/registry.ts'
import { href } from '../router.ts'
import { esc, gameColors, html } from '../shell/dom.ts'
import { savedProgress } from '../shell/saved.ts'
import type { GameInfo } from '../shell/types.ts'

const REPO = 'https://github.com/eddieland/realgameplay'

/** What you have done in a game, for its card: nothing until you have played it. */
export function record(saved: { level: number; best: number }): string {
  const parts: string[] = []
  if (saved.best > 0) parts.push(`Best ${saved.best.toLocaleString('en-US')}`)
  if (saved.level > 1) parts.push(`Level ${saved.level}`)
  return parts.join(' · ')
}

function card(g: GameInfo): string {
  const ready = Boolean(g.load)
  const mine = ready ? record(savedProgress(g.slug)) : ''
  return `
    <li>
      <a class="card" href="${href(g.slug)}" style="${gameColors(g.colors)}" data-ready="${ready}">
        <div class="card-top">
          ${g.art}
          <p class="caption">${esc(g.caption)}</p>
          <span class="chip">${ready ? 'Playable' : 'Soon'}</span>
        </div>
        <div class="card-meta">
          <h2>${esc(g.title)}</h2>
          <p>${esc(g.pitch)}</p>
          ${mine ? `<p class="card-best">${esc(mine)}</p>` : ''}
          <span class="play-btn">${ready ? 'Play' : 'Peek'}</span>
        </div>
      </a>
    </li>`
}

export function openHome(root: HTMLElement): () => void {
  const playable = GAMES.filter((g) => g.load).length
  const count = `${GAMES.length} games · ${playable} playable${playable < GAMES.length ? ' so far' : ''}`

  document.title = 'realgameplay'
  document.body.dataset.page = 'home'
  root.replaceChildren(
    html(`
      <div class="home">
        <header class="topbar">
          <a class="brand" href="/" aria-label="realgameplay, home">
            <img src="/favicon.svg" width="28" height="28" alt="" />
            <span>realgameplay</span>
          </a>
          <a class="source" href="${REPO}" rel="noopener">Source</a>
        </header>
        <section class="hero">
          <h1>You saw the ad.<br /><mark>Now play it.</mark></h1>
          <p>Run through the gates, pull the pins, grab the bigger gun. Each game here is the one the ad showed you, built so you can actually play it. No install, no bait and switch.</p>
          <p class="count">${count}</p>
        </section>
        <ul class="grid">${GAMES.map(card).join('')}</ul>
        <footer class="foot">
          <p>Original games in the style of mobile game ads. Not affiliated with any game, publisher or ad network.</p>
        </footer>
      </div>`),
  )
  addDoor(root.firstElementChild as HTMLElement)
  return () => {
    delete document.body.dataset.page
  }
}

export function openMissing(root: HTMLElement): () => void {
  document.title = 'Not found · realgameplay'
  document.body.dataset.page = 'missing'
  root.replaceChildren(
    html(`
      <div class="missing">
        <p class="caption">LEVEL NOT FOUND</p>
        <p>There’s no game at this address.</p>
        <a class="btn" href="/">All games</a>
      </div>`),
  )
  return () => {
    delete document.body.dataset.page
  }
}
