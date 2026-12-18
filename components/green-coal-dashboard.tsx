'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Line,
  BarChart, Bar, Cell,
} from 'recharts'
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, ChevronDown, CircleHelp,
  Cloud, Download, Factory, Gauge, Leaf, Menu, MoreHorizontal, Package,
  Route, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Truck, X, Zap,
} from 'lucide-react'

type BlendResult = {
  name: string
  ratios: { name: string; pct: number }[]
  cost: number
  gcv: number
  ash: number
  sulfur: number
  co2: number
  score: number
}

type OptimizationResponse = { recommendations: BlendResult[]; feasibleCount: number; method: string }

const navItems = [
  { label: 'Overview', icon: Gauge, href: '/' },
  { label: 'Coal quality', icon: Activity, href: '/quality' },
  { label: 'Blend optimizer', icon: SlidersHorizontal, href: '/optimizer' },
  { label: 'Emissions', icon: Cloud, href: '/emissions' },
  { label: 'Transport', icon: Truck, href: '/transport' },
  { label: 'Fly ash', icon: Package, href: '/fly-ash' },
]

const historical = [
  { day: '12 Dec', co2: 2.31, cost: 71.2 }, { day: '13 Dec', co2: 2.28, cost: 69.8 },
  { day: '14 Dec', co2: 2.33, cost: 72.4 }, { day: '15 Dec', co2: 2.24, cost: 68.9 },
  { day: '16 Dec', co2: 2.21, cost: 70.6 }, { day: '17 Dec', co2: 2.18, cost: 67.8 },
  { day: '18 Dec', co2: 2.16, cost: 66.9 },
]

const inventory = [
  { grade: 'East Basin · RB-04', origin: 'Domestic · Rail', tonnes: '18,420', gcv: '4,180', ash: '31.2%', moisture: '8.4%', status: 'Available' },
  { grade: 'Washery blend · WB-12', origin: 'Domestic · Rail', tonnes: '9,860', gcv: '5,320', ash: '19.6%', moisture: '6.1%', status: 'Available' },
  { grade: 'Coastal import · CI-02', origin: 'Imported · Port', tonnes: '6,200', gcv: '6,050', ash: '12.8%', moisture: '7.2%', status: 'In transit' },
]

function formatINR(value: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)
}

export function GreenCoalDashboard() {
  const [activeNav, setActiveNav] = useState('Overview')
  const [requiredGcv, setRequiredGcv] = useState(4_800)
  const [maxAsh, setMaxAsh] = useState(28)
  const [maxSulfur, setMaxSulfur] = useState(0.65)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<OptimizationResponse | null>(null)
  const [notice, setNotice] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  async function runOptimization() {
    setLoading(true)
    setNotice('')
    try {
      const response = await fetch('/api/optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requiredGcv, maxAsh, maxSulfur }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'Could not calculate feasible blends.')
      setResults(payload)
      setNotice(`${payload.feasibleCount} feasible blends evaluated with the deterministic screening optimizer.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Optimization failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const blended = useMemo(() => {
    if (!results?.recommendations[0]) return null
    return results.recommendations[0]
  }, [results])

  function exportCsv() {
    const rows = results?.recommendations ?? []
    if (!rows.length) {
      setNotice('Run the optimizer first to generate a report from the current constraints.')
      return
    }
    const csv = [
      'Recommendation,Cost INR per tonne,GCV kcal per kg,Ash percent,Sulfur percent,Estimated CO2 tonnes per tonne',
      ...rows.map((row) => `${row.name},${row.cost.toFixed(2)},${row.gcv.toFixed(0)},${row.ash.toFixed(2)},${row.sulfur.toFixed(3)},${row.co2.toFixed(3)}`),
    ].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'greencoal-blend-screening.csv'
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('CSV report downloaded. Estimates are illustrative and based on synthetic demo coal grades.')
  }

  return (
    <div className="app-frame">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <Link className="brand" href="/" aria-label="GreenCoal AI home">
          <span className="brand-mark"><Leaf size={20} strokeWidth={2.4} /></span>
          <span className="brand-copy"><strong>GreenCoal</strong><small>PLANT INTELLIGENCE</small></span>
        </Link>
        <div className="plant-switcher">
          <div className="plant-icon"><Factory size={16} /></div>
          <div className="plant-name"><span>Korba Thermal</span><small>Unit 03 · 660 MW</small></div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">OPERATIONS</div>
        <nav aria-label="Main navigation" className="main-nav">
          {navItems.map(({ label, icon: Icon, href }) => (
            <Link key={label} className={`nav-link ${activeNav === label ? 'nav-active' : ''}`} href={href} aria-current={activeNav === label ? 'page' : undefined} onClick={() => { setActiveNav(label); setMobileNavOpen(false) }}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Emissions' && <span className="nav-dot" aria-label="simulated alert" />}
            </Link>
          ))}
        </nav>
        <div className="nav-caption nav-caption-lower">MANAGEMENT</div>
        <nav aria-label="Management navigation" className="main-nav">
          <Link className="nav-link" href="/inventory" onClick={() => setActiveNav('Coal inventory')}><Package size={17} /><span>Coal inventory</span></Link>
          <Link className="nav-link" href="/deliveries" onClick={() => setActiveNav('Deliveries')}><Route size={17} /><span>Deliveries</span><span className="nav-count">4</span></Link>
          <Link className="nav-link" href="/reports" onClick={() => setActiveNav('Reports')}><Download size={17} /><span>Reports</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="data-integrity"><ShieldCheck size={16} /><span><strong>Demo environment</strong><small>Synthetic operating data</small></span></div>
          <button className="profile-button" type="button" aria-label="Account and settings">
            <span className="avatar">DE</span><span className="profile-copy"><strong>Demo operator</strong><small>Unauthenticated preview</small></span><MoreHorizontal size={17} />
          </button>
        </div>
      </aside>
      {mobileNavOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-area" id="overview">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>{mobileNavOpen ? <X size={19} /> : <Menu size={19} />}</button>
            <div className="breadcrumb"><span>Korba Thermal</span><span className="crumb-sep">/</span><strong>{activeNav}</strong></div>
          </div>
          <div className="topbar-actions">
            <span className="live-status"><i /> PLANT SIMULATION</span>
            <span className="topbar-date">18 Dec 2026 <span>·</span> 14:32 IST</span>
            <button className="icon-button alert-button" aria-label="Notifications"><Bell size={17} /><i /></button>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={17} /></button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div><div className="eyebrow">FRIDAY, 18 DECEMBER 2026 <span>·</span> SHIFT B</div><h1>Plant overview</h1><p>Coal, cost and carbon — one operating picture.</p></div>
            <div className="heading-actions"><span className="data-badge"><span /> SYNTHETIC DATASET</span><button className="secondary-button" onClick={exportCsv}><Download size={15} /> Export report</button></div>
          </div>

          <section className="metric-grid" aria-label="Plant metrics">
            <MetricCard label="Coal on hand" value="34,480" unit="tonnes" change="+2,140 t" trend="up" icon={<Package size={16} />} detail="3 active grades" />
            <MetricCard label="Fuel cost today" value="₹ 2.84" unit="Cr" change="−4.8%" trend="down" icon={<Activity size={16} />} detail="vs. previous shift" />
            <MetricCard label="CO₂ intensity" value="0.92" unit="t / MWh" change="−2.1%" trend="down" icon={<Cloud size={16} />} detail="estimate · combustion" />
            <MetricCard label="Unit load" value="84.6" unit="%" change="+1.3 pts" trend="up" icon={<Zap size={16} />} detail="Unit 03 · 558 MW" />
          </section>

          <section className="primary-grid" aria-label="Operations and blend recommendation">
            <article className="panel trend-panel" id="emissions">
              <div className="panel-heading"><div><div className="panel-kicker">PERFORMANCE · LAST 7 DAYS</div><h2>Cost &amp; carbon trend</h2></div><button className="period-button">7 days <ChevronDown size={14} /></button></div>
              <div className="chart-legend"><span><i className="legend-green" /> CO₂ intensity <b>t/MWh</b></span><span><i className="legend-amber" /> Fuel cost <b>₹/MWh</b></span></div>
              <div className="trend-chart" role="img" aria-label="Seven-day illustrative trend for carbon intensity and fuel cost">
                <ResponsiveContainer width="100%" height="100%"><AreaChart data={historical} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="greenFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.23} /><stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} domain={[2.0, 2.5]} />
                  <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--foreground)', fontSize: 12 }} />
                  <Area type="monotone" dataKey="co2" stroke="var(--chart-1)" fill="url(#greenFill)" strokeWidth={2.5} name="CO₂ intensity" />
                  <Line yAxisId="right" type="monotone" dataKey="cost" stroke="var(--chart-2)" strokeWidth={2} dot={false} name="Fuel cost" />
                </AreaChart></ResponsiveContainer>
              </div>
              <div className="chart-footnote"><span className="trend-down"><ArrowDownRight size={14} /> 6.5%</span><span>lower intensity than 12 Dec</span><span className="chart-note-right">Illustrative trend · not plant telemetry</span></div>
            </article>

            <article className="panel blend-panel" id="optimizer">
              <div className="panel-heading"><div><div className="panel-kicker">OPTIMIZATION ENGINE</div><h2>Recommended blend</h2></div><span className="engine-status"><i /> READY</span></div>
              <div className="blend-label"><Sparkles size={15} /> BALANCED OPERATING POINT</div>
              {blended ? <div className="blend-result-list">
                {blended.ratios.map((grade) => <div className="blend-row" key={grade.name}><span>{grade.name}</span><div className="blend-track"><i style={{ width: `${grade.pct}%` }} /></div><strong>{grade.pct}%</strong></div>)}
              </div> : <div className="blend-row-list">
                <div className="blend-row"><span>East Basin · RB-04</span><div className="blend-track"><i style={{ width: '20%' }} /></div><strong>20%</strong></div>
                <div className="blend-row"><span>Washery blend · WB-12</span><div className="blend-track"><i style={{ width: '55%' }} /></div><strong>55%</strong></div>
                <div className="blend-row"><span>Coastal import · CI-02</span><div className="blend-track"><i style={{ width: '25%' }} /></div><strong>25%</strong></div>
              </div>}
              <div className="blend-stats"><div><span>Estimated fuel cost</span><strong>{blended ? `₹${formatINR(blended.cost)} / t` : '₹ 6,940 / t'}</strong></div><div><span>Blend GCV</span><strong>{blended ? `${Math.round(blended.gcv).toLocaleString('en-IN')} kcal/kg` : '4,980 kcal/kg'}</strong></div></div>
              <button className="text-action" onClick={runOptimization} disabled={loading}>{loading ? 'Calculating feasible blends…' : 'Run blend optimizer'} <span>→</span></button>
            </article>
          </section>

          <section className="lower-grid">
            <article className="panel scenario-panel" id="quality">
              <div className="panel-heading"><div><div className="panel-kicker">FLAGSHIP WORKFLOW</div><h2>What-if scenario</h2><p className="panel-subtitle">Adjust fuel requirements and recalculate the blend against current demo stocks.</p></div><span className="scenario-tag">LIVE INPUTS</span></div>
              <div className="scenario-controls">
                <RangeControl label="Minimum GCV requirement" value={requiredGcv} display={`${requiredGcv.toLocaleString('en-IN')} kcal/kg`} min={4_000} max={6_000} step={50} onChange={setRequiredGcv} />
                <RangeControl label="Maximum ash content" value={maxAsh} display={`${maxAsh}%`} min={10} max={40} step={1} onChange={setMaxAsh} />
                <RangeControl label="Maximum sulfur content" value={maxSulfur} display={`${maxSulfur.toFixed(2)}%`} min={0.2} max={1.2} step={0.01} onChange={setMaxSulfur} />
              </div>
              <div className="scenario-footer"><p aria-live="polite">{notice || 'Constraints apply to the blend-level weighted average. Results are screening estimates.'}</p><button className="primary-button" onClick={runOptimization} disabled={loading}>{loading ? 'Evaluating…' : 'Evaluate scenario'} <ArrowUpRight size={15} /></button></div>
              {results && <div className="recommendations" aria-live="polite"><div className="recommendation-heading"><strong>Feasible alternatives</strong><span>{results.feasibleCount.toLocaleString()} combinations screened</span></div><div className="recommendation-chart"><ResponsiveContainer width="100%" height={150}><BarChart data={results.recommendations} layout="vertical" margin={{ top: 2, right: 18, left: 6, bottom: 0 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={112} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} /><Tooltip cursor={{ fill: 'var(--muted)' }} contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 9, color: 'var(--foreground)', fontSize: 11 }} /><Bar dataKey="cost" name="Cost (₹/t)" radius={[0, 4, 4, 0]} barSize={11}>{results.recommendations.map((row, index) => <Cell key={row.name} fill={index === 0 ? 'var(--chart-1)' : 'var(--chart-2)'} />)}</Bar></BarChart></ResponsiveContainer></div><div className="result-method"><Activity size={13} /> {results.method} <span>·</span> no model training or plant calibration</div></div>}
            </article>

            <article className="panel alerts-panel" id="transport">
              <div className="panel-heading"><div><div className="panel-kicker">SHIFT WATCH</div><h2>Operational alerts</h2></div><button className="count-pill">2 open</button></div>
              <div className="alert-item alert-high"><span className="alert-icon">!</span><div><strong>SO₂ threshold approaching</strong><p>Projected 1,840 mg/Nm³ · advisory at 2,000</p><small>EMISSIONS · 14:18</small></div><MoreHorizontal size={16} /></div>
              <div className="alert-item alert-normal"><span className="alert-icon"><Truck size={15} /></span><div><strong>Delivery ETA updated</strong><p>WB-12 · 2,100 t · expected 16:45</p><small>TRANSPORT · 13:52</small></div><MoreHorizontal size={16} /></div>
              <div className="alert-link"><Link href="/emissions">Open emissions page <span>→</span></Link><span>Simulation only</span></div>
            </article>
          </section>

          <section className="panel inventory-panel" id="inventory">
            <div className="panel-heading inventory-heading"><div><div className="panel-kicker">AVAILABLE &amp; INBOUND STOCK</div><h2>Coal inventory</h2></div><div className="inventory-actions"><button className="filter-button"><SlidersHorizontal size={14} /> Filters</button><button className="more-button" aria-label="More inventory actions"><MoreHorizontal size={18} /></button></div></div>
            <div className="table-wrap"><table><thead><tr><th>COAL GRADE</th><th>ORIGIN / MODE</th><th>AVAILABLE</th><th>GCV <small>KCAL/KG</small></th><th>ASH</th><th>MOISTURE</th><th>STATUS</th></tr></thead><tbody>{inventory.map((item) => <tr key={item.grade}><td><strong>{item.grade}</strong><small>Quality sample · synthetic record</small></td><td>{item.origin}</td><td className="numeric-cell">{item.tonnes} t</td><td className="numeric-cell">{item.gcv}</td><td className="numeric-cell">{item.ash}</td><td className="numeric-cell">{item.moisture}</td><td><span className={`status-pill ${item.status === 'In transit' ? 'status-transit' : ''}`}><i />{item.status}</span></td></tr>)}</tbody></table></div>
            <div className="table-footer"><span>Showing 3 of 3 demo stock lots</span><Link href="/inventory">View inventory <span>→</span></Link></div>
          </section>

          <section className="sustainability-strip" id="fly-ash">
            <div className="sustainability-heading"><span className="sustainability-icon"><Leaf size={17} /></span><div><strong>Sustainability snapshot</strong><small>Shift B · estimated</small></div></div>
            <div className="sustainability-metric"><span>Fly ash utilization</span><strong>72.4<span>%</span></strong><small><span className="positive">+3.2 pts</span> vs. monthly target</small></div>
            <div className="sustainability-metric"><span>Carbon intensity</span><strong>0.92 <span>t/MWh</span></strong><small>Combustion boundary estimate</small></div>
            <div className="sustainability-metric"><span>Rail deliveries</span><strong>08 <span>rakes</span></strong><small>4 inbound · 4 unloaded</small></div>
            <div className="sustainability-end"><span className="data-badge"><span /> DEMO ONLY</span><button aria-label="Sustainability details" className="icon-button"><MoreHorizontal size={17} /></button></div>
          </section>
          <footer className="page-footer"><span>GreenCoal AI <span>·</span> Engineering demonstration environment</span><span>Estimates are not a substitute for validated plant instrumentation or regulatory reporting.</span></footer>
        </div>
      </main>
    </div>
  )
}

function MetricCard({ label, value, unit, change, trend, icon, detail }: { label: string; value: string; unit: string; change: string; trend: 'up' | 'down'; icon: React.ReactNode; detail: string }) {
  const downIsGood = label !== 'Coal on hand' && label !== 'Unit load'
  const isPositive = (trend === 'down' && downIsGood) || (trend === 'up' && !downIsGood)
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}<span>{unit}</span></div><div className="metric-bottom"><span className={isPositive ? 'metric-good' : 'metric-neutral'}>{trend === 'down' ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{change}</span><span>{detail}</span></div></article>
}

function RangeControl({ label, value, display, min, max, step, onChange }: { label: string; value: number; display: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return <label className="range-control"><span className="range-label">{label}<strong>{display}</strong></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /><span className="range-bounds"><span>{min.toLocaleString('en-IN')}{label.includes('GCV') ? ' kcal/kg' : '%'}</span><span>{max.toLocaleString('en-IN')}{label.includes('GCV') ? ' kcal/kg' : '%'}</span></span></label>
}
