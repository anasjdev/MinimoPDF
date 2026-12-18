import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Header } from './components/Header'
import { PdfOrganizer } from './components/PdfOrganizer'
import { PdfSigner } from './components/PdfSigner'
import { SeoGuide } from './components/SeoGuide'
import type { PdfLoadedSource, PdfPageItem } from './types'
import './App.css'

function App() {
  const [tab, setTab] = useState<'organize' | 'sign'>('organize')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [pages, setPages] = useState<PdfPageItem[]>([])
  const [pdfSource, setPdfSource] = useState<PdfLoadedSource | null>(null)
  const [privacyOpen, setPrivacyOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return (
    <>
      <Header
        activeTab={tab}
        onTabChange={setTab}
        theme={theme}
        onThemeChange={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        onPrivacyOpen={() => setPrivacyOpen(true)}
      />

      <main>
        {tab === 'organize' ? (
          <PdfOrganizer pages={pages} setPages={setPages} onPdfSource={setPdfSource} />
        ) : (
          <PdfSigner initialSource={pdfSource} onPdfSource={setPdfSource} />
        )}
        <SeoGuide />
      </main>

      <footer>
        <span>
          Built by{' '}
          <a href="https://anasjdev.github.io/MY_SKILLS/" target="_blank" rel="noopener noreferrer">
            Anas Interactive
          </a>
        </span>
        <div>
          <span>More by Anas:</span>
          <a href="https://anasjdev.github.io/MY_SKILLS/" target="_blank" rel="noopener noreferrer">SpanGrid</a>
          <a href="https://anasjdev.github.io/MY_SKILLS/" target="_blank" rel="noopener noreferrer">VoidLog</a>
          <a href="https://anasjdev.github.io/MY_SKILLS/" target="_blank" rel="noopener noreferrer">Text BI</a>
        </div>
      </footer>

      {privacyOpen && (
        <div className="modal-backdrop" onMouseDown={() => setPrivacyOpen(false)}>
          <div
            className="modal privacy-modal"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">Local by default</span>
                <h2>Your files never leave this browser.</h2>
              </div>
              <button className="icon-button" onClick={() => setPrivacyOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <p>
              MinimoPDF reads PDF bytes from your device and keeps them in browser memory.
              It does not upload files, create accounts, or send document content to a server.
            </p>
            <div className="privacy-facts">
              <span>0 bytes uploaded</span>
              <span>No account required</span>
              <span>No file retention</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default App
