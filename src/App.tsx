import { useEffect, useState } from 'react'
import GameCanvas, { type GameResult } from './game/GameCanvas'
import { playSfx, unlockAudio } from './game/sound'

type Screen = 'title' | 'intro' | 'game' | 'ending'

const INTRO_SLIDES = [
  {
    kicker: '11:47 PM',
    title: 'One page left.',
    text: 'Your comic is almost finished. Then the monitor makes a sound it definitely should not make.',
  },
  {
    kicker: 'A tiny emergency',
    title: 'The ending is gone.',
    text: 'A lonely little Glitch swallowed the final panel and scattered ten idea pixels around your room.',
  },
  {
    kicker: 'Your move',
    title: 'Finish the story.',
    text: 'Collect every pixel before midnight. Dodge the static. And maybe… draw the Glitch a happier ending.',
  },
]

const CHANNEL_URL = 'https://www.youtube.com/@JeffBoro'

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function ComicModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="comic-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="comic-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="comic-header">
          <div>
            <span className="eyebrow">A four-panel fan comic</span>
            <h2 id="comic-title">ONE MORE PIXEL</h2>
          </div>
          <button className="icon-button comic-close" type="button" onClick={onClose} aria-label="Close comic">
            ×
          </button>
        </header>

        <div className="comic-grid">
          <article className="comic-panel comic-panel-one">
            <img src="/assets/jeffro-portrait.webp" alt="Original pixel artist character holding a sketchbook" />
            <span className="panel-number">01</span>
            <p>11:47 PM. One page left.</p>
          </article>

          <article className="comic-panel comic-panel-two">
            <img src="/assets/pixel-portal.webp" alt="A tiny green pixel creature appearing from a glowing heart portal" />
            <span className="panel-number">02</span>
            <p>Then the screen whispered…</p>
          </article>

          <article className="comic-panel comic-panel-three">
            <div className="static-art" aria-hidden="true">
              <div className="static-bar bar-one" />
              <div className="static-bar bar-two" />
              <div className="static-bar bar-three" />
              <span>ENDING_NOT_FOUND</span>
            </div>
            <span className="panel-number">03</span>
            <p>The ending was gone.</p>
          </article>

          <article className="comic-panel comic-panel-four">
            <img src="/assets/pixel-portal.webp" alt="The pixel creature and a new heart drawn in the sketchbook" />
            <span className="panel-number">04</span>
            <p>So she drew a new one.</p>
          </article>
        </div>

        <footer className="comic-footer">
          <p>Some stories need one more pixel. This one needed a pencil.</p>
          <a href={CHANNEL_URL} target="_blank" rel="noreferrer">
            Visit @JeffBoro ↗
          </a>
        </footer>
      </section>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('title')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [introIndex, setIntroIndex] = useState(0)
  const [result, setResult] = useState<GameResult>({ won: false, timeLeft: 0, collected: 0 })
  const [gameKey, setGameKey] = useState(0)
  const [comicOpen, setComicOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const toggleSound = () => {
    unlockAudio()
    const nextSoundEnabled = !soundEnabled
    setSoundEnabled(nextSoundEnabled)
    playSfx('click', nextSoundEnabled)
  }

  const startIntro = () => {
    unlockAudio()
    playSfx('start', soundEnabled)
    setIntroIndex(0)
    setScreen('intro')
  }

  const startGame = () => {
    playSfx('click', soundEnabled)
    setGameKey((current) => current + 1)
    setResult({ won: false, timeLeft: 0, collected: 0 })
    setScreen('game')
  }

  const goToTitle = () => {
    playSfx('click', soundEnabled)
    setScreen('title')
  }

  const finishGame = (gameResult: GameResult) => {
    setResult(gameResult)
    setScreen('ending')
  }

  const shareText = `I made a tiny fan game for @JeffBoro called ONE MORE PIXEL. It's about an artist, a stolen ending, and one very lonely Glitch. 💜 ${window.location.href}`

  const copyMessage = async () => {
    playSfx('click', soundEnabled)
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
    } catch {
      const textArea = document.createElement('textarea')
      textArea.value = shareText
      textArea.style.position = 'fixed'
      textArea.style.opacity = '0'
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      textArea.remove()
      setCopied(true)
    }
    window.setTimeout(() => setCopied(false), 2600)
  }

  const shareAdventure = async () => {
    playSfx('click', soundEnabled)
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ONE MORE PIXEL',
          text: 'A tiny fan-made adventure for @JeffBoro.',
          url: window.location.href,
        })
        return
      } catch {
        // The share sheet can be dismissed without ending the experience.
      }
    }
    await copyMessage()
  }

  const introSlide = INTRO_SLIDES[introIndex]

  return (
    <div className={`app screen-${screen}`}>
      <div className="ambient-glow glow-one" aria-hidden="true" />
      <div className="ambient-glow glow-two" aria-hidden="true" />
      <div className="pixel-dust" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <i key={index} style={{ '--i': index } as React.CSSProperties} />
        ))}
      </div>

      <header className="site-header">
        <button className="brand" type="button" onClick={goToTitle} aria-label="One More Pixel home">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>ONE MORE PIXEL</span>
        </button>

        <div className="header-actions">
          <button className="header-link" type="button" onClick={() => setComicOpen(true)}>
            The comic
          </button>
          <button
            className={`sound-button ${soundEnabled ? 'is-on' : ''}`}
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            <span aria-hidden="true">{soundEnabled ? '♪' : '×'}</span>
            <span className="sound-label">Sound {soundEnabled ? 'on' : 'off'}</span>
          </button>
        </div>
      </header>

      {screen === 'title' && (
        <main className="title-screen page-shell">
          <section className="title-copy">
            <div className="badge">
              <span className="badge-dot" />
              A fan-made micro adventure
            </div>

            <h1 className="game-title">
              <span>ONE MORE</span>
              <strong>PIXEL</strong>
              <i className="title-star star-one" aria-hidden="true">✦</i>
              <i className="title-star star-two" aria-hidden="true">+</i>
            </h1>

            <p className="title-lede">
              An artist. A stolen ending. Ten tiny ideas scattered around a very cozy room.
            </p>
            <p className="title-sublede">
              A tiny browser game made with an unreasonable amount of care for <strong>@JeffBoro</strong>.
            </p>

            <div className="title-actions">
              <button className="primary-button start-button" type="button" onClick={startIntro}>
                <span>Start the adventure</span>
                <span aria-hidden="true">→</span>
              </button>
              <button className="secondary-button" type="button" onClick={() => setComicOpen(true)}>
                Read the comic
              </button>
            </div>

            <div className="title-meta">
              <span><i className="meta-icon">◷</i> 3–5 minutes</span>
              <span><i className="meta-icon">⌨</i> Keyboard + touch</span>
              <span><i className="meta-icon">♫</i> Chiptune sounds</span>
            </div>
          </section>

          <section className="title-art" aria-label="Original pixel artist character inspired by the creator's cozy vibe">
            <div className="portrait-halo" aria-hidden="true" />
            <div className="portrait-card">
              <img src="/assets/jeffro-portrait.webp" alt="Original pixel art character in a red hoodie holding a sketchbook" />
              <div className="portrait-scanlines" aria-hidden="true" />
              <span className="portrait-label">PLAYER 01</span>
            </div>
            <div className="for-sticker">for @JeffBoro</div>
            <div className="hand-note">made with too much care ↗</div>
            <div className="floating-pixel pixel-a" aria-hidden="true" />
            <div className="floating-pixel pixel-b" aria-hidden="true" />
            <div className="floating-pixel pixel-c" aria-hidden="true" />
          </section>
        </main>
      )}

      {screen === 'intro' && (
        <main className="intro-screen page-shell">
          <section className="intro-card">
            <div className="intro-portrait">
              <img src="/assets/jeffro-portrait.webp" alt="Pixel artist character" />
              <span className="intro-name">THE ARTIST</span>
            </div>

            <div className="intro-dialogue">
              <span className="eyebrow">{introSlide.kicker}</span>
              <h1>{introSlide.title}</h1>
              <p>{introSlide.text}</p>

              <div className="intro-controls">
                <div className="slide-dots" aria-label={`Story step ${introIndex + 1} of ${INTRO_SLIDES.length}`}>
                  {INTRO_SLIDES.map((slide, index) => (
                    <button
                      key={slide.title}
                      type="button"
                      className={index === introIndex ? 'is-active' : ''}
                      onClick={() => setIntroIndex(index)}
                      aria-label={`Go to story step ${index + 1}`}
                    />
                  ))}
                </div>

                <button
                  className="primary-button"
                  type="button"
                  onClick={() => {
                    playSfx('click', soundEnabled)
                    if (introIndex === INTRO_SLIDES.length - 1) startGame()
                    else setIntroIndex((current) => current + 1)
                  }}
                >
                  {introIndex === INTRO_SLIDES.length - 1 ? 'Let’s find those pixels' : 'Next'}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </section>
          <button className="text-button intro-back" type="button" onClick={goToTitle}>
            ← Back to title
          </button>
        </main>
      )}

      {screen === 'game' && (
        <main className="play-screen page-shell">
          <div className="play-heading">
            <button className="text-button" type="button" onClick={goToTitle}>
              ← Title
            </button>
            <div className="play-title">
              <span>Now playing</span>
              <strong>ONE MORE PIXEL</strong>
            </div>
            <button className="header-link" type="button" onClick={() => setComicOpen(true)}>
              Read the comic
            </button>
          </div>

          <GameCanvas
            key={gameKey}
            soundEnabled={soundEnabled}
            overlayOpen={comicOpen}
            onToggleSound={toggleSound}
            onExit={goToTitle}
            onFinish={finishGame}
          />
        </main>
      )}

      {screen === 'ending' && (
        <main className="ending-screen page-shell">
          <section className="ending-art">
            <img src="/assets/pixel-portal.webp" alt="A tiny pixel creature inside a glowing heart portal" />
            <div className="ending-art-label">
              <span>{result.won ? 'ENDING UNLOCKED' : 'A NEW BEGINNING'}</span>
              <strong>{result.won ? 'HEART COMPLETE' : 'KEEP DRAWING'}</strong>
            </div>
          </section>

          <section className="ending-copy">
            <span className="eyebrow">{result.won ? 'The last panel is glowing' : 'Every idea counts'}</span>
            <h1>{result.won ? 'YOU FOUND THE ENDING.' : 'THE STORY ISN’T OVER.'}</h1>
            <p>
              {result.won
                ? 'Ten pixels. One very confused Glitch. A brand-new ending — drawn by you.'
                : 'Midnight arrived a little too fast. The good news: the Glitch believes in second drafts.'}
            </p>

            <div className="result-stats">
              <div>
                <span>Pixels found</span>
                <strong>{result.collected}<small>/10</small></strong>
              </div>
              <div>
                <span>Time left</span>
                <strong>{formatTime(result.timeLeft)}</strong>
              </div>
              <div>
                <span>Ending</span>
                <strong className="result-ending">{result.won ? 'RESTORED' : 'RETRY'}</strong>
              </div>
            </div>

            <div className="ending-actions">
              <button className="primary-button" type="button" onClick={startGame}>
                {result.won ? 'Play again' : 'One more try'} <span aria-hidden="true">↻</span>
              </button>
              <button className="secondary-button" type="button" onClick={() => setComicOpen(true)}>
                Read the comic
              </button>
            </div>

            <div className="share-actions">
              <button className="share-button" type="button" onClick={shareAdventure}>
                <span aria-hidden="true">↗</span> {copied ? 'Message copied!' : 'Share this tiny adventure'}
              </button>
              <a className="channel-link" href={CHANNEL_URL} target="_blank" rel="noreferrer">
                Watch @JeffBoro <span aria-hidden="true">↗</span>
              </a>
            </div>

            <p className="share-note">Send it like a tiny gift, not a campaign. Let the work do the talking.</p>
          </section>
        </main>
      )}

      <footer className="site-footer">
        <span>Unofficial fan project. Not affiliated with @JeffBoro.</span>
        <span>Original character · Made for the love of the bit</span>
      </footer>

      {comicOpen && <ComicModal onClose={() => setComicOpen(false)} />}
    </div>
  )
}
