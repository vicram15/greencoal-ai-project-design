'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Activity, Bell, ChevronDown, CircleHelp, Cloud, Download, Factory,
  Gauge, Leaf, Menu, MoreHorizontal, Package, Route, SlidersHorizontal,
  Truck, X,
} from 'lucide-react'
import type { ReactNode } from 'react'

const operations = [
  { label: 'Overview', href: '/', icon: Gauge },
  { label: 'Coal quality', href: '/quality', icon: Activity },
  { label: 'Blend optimizer', href: '/optimizer', icon: SlidersHorizontal },
  { label: 'Emissions', href: '/emissions', icon: Cloud },
  { label: 'Transport', href: '/transport', icon: Truck },
  { label: 'Fly ash', href: '/fly-ash', icon: Package },
]

const management = [
  { label: 'Coal inventory', href: '/inventory', icon: Package },
  { label: 'Deliveries', href: '/deliveries', icon: Route },
  { label: 'Reports', href: '/reports', icon: Download },
]

export function GreenCoalModuleShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const activePage = [...operations, ...management].find((item) => item.href === pathname)?.label ?? 'Overview'

  function closeMobileNav() {
    setMobileNavOpen(false)
  }

  return (
    <div className="app-frame">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <Link className="brand" href="/" aria-label="GreenCoal AI home" onClick={closeMobileNav}>
          <span className="brand-mark"><Leaf size={20} strokeWidth={2.4} /></span>
          <span className="brand-copy"><strong>GreenCoal</strong><small>PLANT INTELLIGENCE</small></span>
        </Link>
        <div className="plant-switcher">
          <div className="plant-icon"><Factory size={16} /></div>
          <div className="plant-name"><span>Korba Thermal</span><small>Unit 03 · 660 MW · demo</small></div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">OPERATIONS</div>
        <nav aria-label="Operations pages" className="main-nav">
          {operations.map(({ label, href, icon: Icon }) => (
            <Link key={href} className={`nav-link ${activePage === label ? 'nav-active' : ''}`} href={href} aria-current={activePage === label ? 'page' : undefined} onClick={closeMobileNav}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'Emissions' && <span className="nav-dot" aria-label="simulated alert" />}
            </Link>
          ))}
        </nav>
        <div className="nav-caption nav-caption-lower">MANAGEMENT</div>
        <nav aria-label="Management pages" className="main-nav">
          {management.map(({ label, href, icon: Icon }) => (
            <Link key={href} className={`nav-link ${activePage === label ? 'nav-active' : ''}`} href={href} aria-current={activePage === label ? 'page' : undefined} onClick={closeMobileNav}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'Deliveries' && <span className="nav-count">4</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="data-integrity"><span><strong>Demo environment</strong><small>Synthetic operating data</small></span></div>
          <div className="profile-button">
            <span className="avatar">DE</span>
            <span className="profile-copy"><strong>Demo operator</strong><small>Unauthenticated preview</small></span>
            <MoreHorizontal size={17} />
          </div>
        </div>
      </aside>
      {mobileNavOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={closeMobileNav} />}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>
              {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div className="breadcrumb"><span>Korba Thermal</span><span className="crumb-sep">/</span><strong>{activePage}</strong></div>
          </div>
          <div className="topbar-actions">
            <span className="live-status"><i /> PLANT SIMULATION</span>
            <span className="topbar-date">Synthetic data <span>·</span> Demo only</span>
            <button className="icon-button alert-button" aria-label="Simulated notifications"><Bell size={17} /><i /></button>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={17} /></button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}
