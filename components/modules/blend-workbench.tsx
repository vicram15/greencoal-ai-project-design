'use client'

import { useState } from 'react'
import { ArrowRight, Download, LoaderCircle, SlidersHorizontal } from 'lucide-react'

type BlendRecommendation = {
  name: string
  ratios: { name: string; pct: number }[]
  cost: number
  gcv: number
  ash: number
  sulfur: number
  co2: number
  score: number
}

type BlendResponse = {
  recommendations: BlendRecommendation[]
  feasibleCount: number
  demandTonnes: number
  method: string
  dataset: string
  caveat: string
}

export function BlendWorkbench() {
  const [requiredGcv, setRequiredGcv] = useState(4800)
  const [maxAsh, setMaxAsh] = useState(28)
  const [maxSulfur, setMaxSulfur] = useState(0.65)
  const [demandTonnes, setDemandTonnes] = useState(1000)
  const [result, setResult] = useState<BlendResponse | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function evaluate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requiredGcv, maxAsh, maxSulfur, demandTonnes }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'No feasible blend was found.')
      setResult(body as BlendResponse)
    } catch (cause) {
      setResult(null)
      setError(cause instanceof Error ? cause.message : 'Optimization failed. Try changing a constraint.')
    } finally {
      setBusy(false)
    }
  }

  function exportCsv() {
    if (!result) return
    const rows = [
      'Recommendation,Demand tonnes,Cost INR per tonne,GCV kcal/kg,Ash %,Sulfur %,Estimated CO2 tonnes per tonne,Coal blend ratios',
      ...result.recommendations.map((item) => [
        item.name,
        result.demandTonnes,
        item.cost.toFixed(2),
        item.gcv.toFixed(0),
        item.ash.toFixed(2),
        item.sulfur.toFixed(3),
        item.co2.toFixed(3),
        item.ratios.map((ratio) => `${ratio.name}=${ratio.pct}%`).join('; '),
      ].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')),
    ].join('\r\n')
    const downloadUrl = URL.createObjectURL(new Blob([rows], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = downloadUrl
    anchor.download = 'greencoal-blend-comparison.csv'
    anchor.click()
    URL.revokeObjectURL(downloadUrl)
  }

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><div className="eyebrow">BLENDING · CONSTRAINED SCREENING</div><h1>Blend optimizer</h1><p>Set quality limits and daily demand; compare feasible cost, quality, and emissions trade-offs.</p></div>
        <span className="data-badge"><span /> SYNTHETIC COAL GRADES</span>
      </div>
      <div className="module-columns blend-columns">
        <form className="panel module-panel" onSubmit={evaluate}>
          <div className="panel-heading"><div><div className="panel-kicker">SCENARIO CONSTRAINTS</div><h2>Operating requirements</h2></div><SlidersHorizontal className="module-muted-icon" size={17} /></div>
          <p className="module-description">The screening engine considers three demo coal lots, their available inventory, and weighted-average quality.</p>
          <RangeField label="Minimum GCV" value={requiredGcv} unit="kcal/kg" min={4000} max={6500} step={50} onChange={setRequiredGcv} />
          <RangeField label="Maximum ash" value={maxAsh} unit="%" min={10} max={40} step={1} onChange={setMaxAsh} />
          <RangeField label="Maximum sulfur" value={maxSulfur} unit="%" min={0.2} max={1.2} step={0.01} onChange={setMaxSulfur} />
          <RangeField label="Daily coal demand" value={demandTonnes} unit="tonnes/day" min={500} max={4000} step={100} onChange={setDemandTonnes} />
          {error && <p className="module-error" role="alert">{error}</p>}
          <div className="module-form-footer"><p>Demand now constrains each grade by available tonnes. Prices and quality values remain synthetic examples.</p><button className="primary-button" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="module-spinner" size={15} /> Screening…</> : <>Evaluate blends <ArrowRight size={15} /></>}</button></div>
        </form>

        <section className="panel module-panel" aria-live="polite">
          <div className="panel-heading"><div><div className="panel-kicker">FEASIBLE RECOMMENDATIONS</div><h2>Compare operating points</h2></div>{result && <button className="secondary-button" onClick={exportCsv}><Download size={14} /> Export CSV</button>}</div>
          {result ? (
            <>
              <div className="optimizer-summary"><strong>{result.feasibleCount.toLocaleString()}</strong><span>1% blend combinations satisfy the selected constraints at {result.demandTonnes.toLocaleString()} t/day.</span></div>
              <div className="table-wrap module-table-wrap"><table className="module-table"><thead><tr><th>OBJECTIVE</th><th>COST / T</th><th>GCV</th><th>ASH</th><th>SULFUR</th><th>EST. CO₂ / T</th></tr></thead><tbody>
                {result.recommendations.map((item) => <tr key={item.name}><td><strong>{item.name}</strong><small>{item.ratios.filter((ratio) => ratio.pct > 0).map((ratio) => `${ratio.name.split(' · ')[0]} ${ratio.pct}%`).join(' · ')}</small></td><td>₹{Math.round(item.cost).toLocaleString('en-IN')}</td><td>{Math.round(item.gcv).toLocaleString('en-IN')}</td><td>{item.ash.toFixed(1)}%</td><td>{item.sulfur.toFixed(2)}%</td><td>{item.co2.toFixed(2)} t</td></tr>)}
              </tbody></table></div>
              <div className="module-method"><span className="panel-kicker">METHOD</span><p>{result.method}</p><p>{result.caveat}</p></div>
            </>
          ) : (
            <div className="module-empty"><SlidersHorizontal size={22} /><strong>Choose requirements, then evaluate</strong><p>Recommendations appear here only after the screening API returns feasible blends.</p></div>
          )}
        </section>
      </div>
    </div>
  )
}

function RangeField({ label, value, unit, min, max, step, onChange }: { label: string; value: number; unit: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <label className="module-range">
      <span>{label}<strong>{value.toLocaleString('en-IN', { maximumFractionDigits: 2 })} {unit}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <small><span>{min.toLocaleString('en-IN')} {unit}</span><span>{max.toLocaleString('en-IN')} {unit}</span></small>
    </label>
  )
}
