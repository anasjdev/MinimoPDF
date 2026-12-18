import { Moon, Sun } from 'lucide-react'
import { Logo } from './Logo'

type HeaderProps = {
  activeTab: 'organize' | 'sign'
  onTabChange: (tab: 'organize' | 'sign') => void
  theme: 'light' | 'dark'
  onThemeChange: () => void
  onPrivacyOpen: () => void
}

export function Header({
  activeTab,
  onTabChange,
  theme,
  onThemeChange,
  onPrivacyOpen,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="/" aria-label="MinimoPDF home">
          <span className="brand-mark"><Logo /></span>
          <span>MinimoPDF</span>
        </a>

        <nav className="main-tabs" aria-label="PDF tools">
          <button
            className={activeTab === 'organize' ? 'active' : ''}
            onClick={() => onTabChange('organize')}
          >
            Organize & merge
          </button>
          <button
            className={activeTab === 'sign' ? 'active' : ''}
            onClick={() => onTabChange('sign')}
          >
            Sign & stamp
          </button>
        </nav>

        <div className="header-actions">
          <button className="privacy-pill" onClick={onPrivacyOpen}>
            <span className="status-dot" />
            100% On-Device · Files Never Leave Your Browser
          </button>
          <button
            className="icon-button"
            onClick={onThemeChange}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      </div>
    </header>
  )
}
