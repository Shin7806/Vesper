import { useEffect, useRef } from 'react'
import { boot, getEngine } from '../engine/instance.js'
import { CHAPTERS } from '../engine/timeline.js'
import { act, useVesper } from '../store.js'
import Story from './Story.jsx'
import Hud, { goTo, pageProgress } from './Hud.jsx'
import Bench from './Bench.jsx'
import Labels from './Labels.jsx'
import Dimensions from './Dimensions.jsx'
import { Finder, Loader, Settings } from './Panels.jsx'

let booting = null
// The single-file build carries the wide pictures inside the page
const poster = (c, end = '') => document.getElementById('poster-' + c)?.textContent ?? `./posters/${c}${end}.webp`

export default function App() {
  const canvas = useRef(null)
  const { bench, failed, chapter, ready } = useVesper()

  useEffect(() => {
    booting ??= boot(canvas.current).then(e => {
      e.jump(pageProgress())
      act({ ready: true })
    }).catch(err => {
      console.warn('Showing still pictures instead of live 3D.', err)
      act({ failed: true })
    })
  }, [])

  useEffect(() => {
    const read = () => {
      if (useVesper.getState().bench) return
      const p = pageProgress()
      getEngine()?.setProgress(p)
      // The chapter in the middle of the screen owns the navigation and the ink colour
      const mid = scrollY + innerHeight * .5
      const i = Math.max(0, CHAPTERS.findLastIndex(c => document.getElementById(c).offsetTop <= mid))
      if (i !== useVesper.getState().chapter) act({ chapter: i })
      const d = p - 5
      document.documentElement.dataset.tone = d > .15 && d < 1.0 ? 'paper' : 'night'
    }
    read()
    addEventListener('scroll', read, { passive: true })
    addEventListener('resize', read)
    const click = e => {
      const a = e.target.closest?.('a[href^="#"]')
      const id = a?.getAttribute('href').slice(1)
      if (!CHAPTERS.includes(id)) return
      e.preventDefault()
      act({ bench: false })
      goTo(id)
    }
    document.addEventListener('click', click)
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); document.removeEventListener('click', click) }
  }, [])

  return (
    <>
      <a className="skip" href="#shells">Skip to the story</a>
      <div className="stage">
        <canvas ref={canvas} role="img" aria-label="Vesper, a ring-shaped instrument with two porcelain shells, standing in shallow water at dusk" hidden={failed} />
        {failed && CHAPTERS.map((c, i) => <picture key={c}><source media="(max-aspect-ratio:82/100)" srcSet={poster(c, '-tall')} /><img src={poster(c)} alt="" data-on={i === chapter || undefined} /></picture>)}
      </div>
      <Hud />
      <div inert={bench} className="page"><Story /></div>
      {ready && <><Labels /><Dimensions /></>}
      <Bench />
      <Settings />
      <Finder />
      <Loader />
    </>
  )
}
