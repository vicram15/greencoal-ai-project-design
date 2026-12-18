'use client'

import { useState } from 'react'
import { Download, Info, Leaf, Truck } from 'lucide-react'

const inventoryLots = [
  { grade: 'East Basin · RB-04', origin: 'Domestic · rail', tonnes: 18420, gcv: 4180, ash: 31.2, moisture: 8.4, status: 'Available' },
  { grade: 'Washery blend · WB-12', origin: 'Domestic · rail', tonnes: 9860, gcv: 5320, ash: 19.6, moisture: 6.1, status: 'Available' },
  { grade: 'Coastal import · CI-02', origin: 'Imported · port', tonnes: 6200, gcv: 6050, ash: 12.8, moisture: 7.2, status: 'In transit' },
]

const shipments = [
  { id: 'WB12-RK-204', grade: 'Washery blend · WB-12', tonnes: 2100, origin: 'Bilaspur yard', eta: '16:45', status: 'In transit' },
  { id: 'RB04-RK-198', grade: 'East Basin · RB-04', tonnes: 1850, origin: 'Gevra siding', eta: '17:20', status: 'In transit' },
  { id: 'CI02-IM-061', grade: 'Coastal import · CI-02', tonnes: 2200, origin: 'Raipur depot', eta: '19 Dec · 08:10', status: 'Scheduled' },
  { id: 'WB12-RK-201', grade: 'Washery blend · WB-12', tonnes: 1900, origin: 'Bilaspur yard', eta: 'Unloaded', status: 'Received' },
]

export function InventoryPage() {
  return (
    <div className="page-content">
      <PageHeading eyebrow="STOCK CONTROL" title="Coal inventory" description="Review the three demonstration stock lots available to the blend screening workflow." />
      <section className="panel module-panel">
        <div className="panel-heading"><div><div className="panel-kicker">DEMO STOCK LOTS</div><h2>Available and inbound</h2></div><span className="scenario-tag">SYNTHETIC RECORDS</span></div>
        <div className="table-wrap module-table-wrap"><table className="module-table"><thead><tr><th>GRADE</th><th>ORIGIN / MODE</th><th>TONNES</th><th>GCV KCAL/KG</th><th>ASH</th><th>MOISTURE</th><th>STATUS</th></tr></thead><tbody>{inventoryLots.map((lot) => <tr key={lot.grade}><td><strong>{lot.grade}</strong></td><td>{lot.origin}</td><td>{lot.tonnes.toLocaleString('en-IN')}</td><td>{lot.gcv.toLocaleString('en-IN')}</td><td>{lot.ash.toFixed(1)}%</td><td>{lot.moisture.toFixed(1)}%</td><td><span className={`status-pill ${lot.status === 'In transit' ? 'status-transit' : ''}`}><i />{lot.status}</span></td></tr>)}</tbody></table></div>
        <p className="module-footnote">These records feed the demo optimizer only. No inventory system is connected.</p>
      </section>
    </div>
  )
}

export function DeliveriesPage() {
  return (
    <div className="page-content">
      <PageHeading eyebrow="INBOUND FUEL" title="Deliveries" description="A separate view of the simulated shipment schedule and current delivery states." />
      <section className="panel module-panel">
        <div className="panel-heading"><div><div className="panel-kicker">RAIL AND DEPOT SCHEDULE</div><h2>Inbound movements</h2></div><span className="scenario-tag">SIMULATED</span></div>
        <div className="table-wrap module-table-wrap"><table className="module-table"><thead><tr><th>SHIPMENT</th><th>GRADE</th><th>TONNES</th><th>LAST REPORTED ORIGIN</th><th>ETA / STATE</th><th>STATUS</th></tr></thead><tbody>{shipments.map((shipment) => <tr key={shipment.id}><td><strong>{shipment.id}</strong></td><td>{shipment.grade}</td><td>{shipment.tonnes.toLocaleString('en-IN')}</td><td>{shipment.origin}</td><td>{shipment.eta}</td><td><span className={`status-pill ${shipment.status === 'Received' ? '' : 'status-transit'}`}><i />{shipment.status}</span></td></tr>)}</tbody></table></div>
        <p className="module-footnote">No carrier, GPS, or dispatch API is connected. ETAs and movement statuses are synthetic examples.</p>
      </section>
    </div>
  )
}

export function TransportPage() {
  return (
    <div className="page-content">
      <PageHeading eyebrow="LOGISTICS · SIMULATION" title="Transport" description="View sample delivery movements and their current simulated route state." />
      <div className="module-columns">
        <section className="panel module-panel">
          <div className="panel-heading"><div><div className="panel-kicker">ROUTE STATUS</div><h2>Korba Thermal inbound</h2></div><Truck size={18} className="module-muted-icon" /></div>
          <div className="route-line"><span className="route-point" /><div><strong>Origin</strong><p>Bilaspur yard · 117 km remaining</p></div><span className="route-point route-destination" /></div>
          <div className="route-destination-copy"><strong>Destination</strong><p>Korba Thermal Plant</p></div>
          <div className="prediction-grid"><div className="prediction-value"><span>Shipment</span><strong>WB12-RK-204</strong></div><div className="prediction-value"><span>Simulated ETA</span><strong>16:45<small>IST</small></strong></div></div>
          <p className="module-warning">GPS is simulated. No live vehicle location or route optimization is connected on this page.</p>
        </section>
        <section className="panel module-panel">
          <div className="panel-kicker">DEMO DELIVERY QUEUE</div><h2 className="module-heading">Next movements</h2>
          <div className="shipment-list">{shipments.slice(0, 3).map((shipment) => <div className="shipment-row" key={shipment.id}><div><strong>{shipment.id}</strong><small>{shipment.grade} · {shipment.tonnes.toLocaleString('en-IN')} t</small></div><span>{shipment.eta}</span></div>)}</div>
        </section>
      </div>
    </div>
  )
}

export function FlyAshPage() {
  const [si, setSi] = useState('')
  const [al, setAl] = useState('')
  const [fe, setFe] = useState('')
  const [ca, setCa] = useState('')
  const [result, setResult] = useState<{ oxideSum: number; calciumOxidePct: number } | null>(null)
  const [error, setError] = useState('')

  function screen(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const oxideSum = Number(si) + Number(al) + Number(fe)
    const calciumOxidePct = Number(ca)
    if (!Number.isFinite(oxideSum + calciumOxidePct) || oxideSum + calciumOxidePct > 100) {
      setResult(null)
      setError('Entered oxide percentages total more than 100%. Check the assay basis.')
      return
    }
    setError('')
    setResult({ oxideSum, calciumOxidePct })
  }

  const candidate = result === null ? '' : result.oxideSum >= 70 ? 'F-range oxide-sum screen' : result.oxideSum >= 50 ? 'C-range oxide-sum screen' : 'Below the common oxide-sum screens'

  return (
    <div className="page-content">
      <PageHeading eyebrow="BY-PRODUCTS · PRELIMINARY SCREEN" title="Fly ash" description="Enter oxide composition for a limited chemistry screen and potential utilization discussion." />
      <div className="module-columns">
        <form className="panel module-panel" onSubmit={screen}>
          <div className="panel-kicker">CHEMICAL COMPOSITION</div><h2 className="module-heading">Oxide analysis</h2>
          <div className="module-form-grid two-columns">
            <PercentField id="ash-si" label="Silicon dioxide (SiO₂)" value={si} onChange={setSi} />
            <PercentField id="ash-al" label="Aluminium oxide (Al₂O₃)" value={al} onChange={setAl} />
            <PercentField id="ash-fe" label="Iron oxide (Fe₂O₃)" value={fe} onChange={setFe} />
            <PercentField id="ash-ca" label="Calcium oxide (CaO)" value={ca} onChange={setCa} />
          </div>
          <p className="module-footnote">Only the SiO₂ + Al₂O₃ + Fe₂O₃ total is screened here; CaO is collected for context.</p>
          {error && <p className="module-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit">Run chemistry screen</button>
        </form>
        <section className="panel module-panel" aria-live="polite">
          <div className="panel-heading"><div><div className="panel-kicker">OXIDE-SUM INDICATOR</div><h2>Preliminary result</h2></div><Leaf size={18} className="module-muted-icon" /></div>
          {result === null ? <div className="module-empty"><strong>Composition needed</strong><p>This indicator does not classify the material under ASTM C618.</p></div> : <><div className="emissions-total"><strong>{result.oxideSum.toFixed(1)}%</strong><span>SiO₂ + Al₂O₃ + Fe₂O₃</span></div><p className="module-success">{candidate}</p><div className="model-meta"><span>CaO entered</span><strong>{result.calciumOxidePct.toFixed(1)}%</strong></div><p className="module-description">Candidate uses to investigate include cement, concrete, bricks, road materials, or geopolymer mixes, subject to testing for fineness, strength activity, loss on ignition, sulfate, and applicable standards.</p></>}
          <div className="module-note"><Info size={15} /><span>Preliminary chemistry only, not ASTM C618 classification or a compliance determination. Obtain full laboratory testing before use.</span></div>
        </section>
      </div>
    </div>
  )
}

export function ReportsPage() {
  const [report, setReport] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function loadReport() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/model-report', { cache: 'no-store' })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'The model report could not be loaded.')
      setReport(body)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Report service is unavailable.')
    } finally {
      setLoading(false)
    }
  }

  function downloadReport() {
    if (!report) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'greencoal-model-report.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const metrics = Array.isArray(report?.metrics) ? report.metrics as { target: string; algorithm: string; r2: number; rmse: number; mae: number; mape_percent: number; cv_rmse: number }[] : []

  return (
    <div className="page-content">
      <PageHeading eyebrow="MODEL VALIDATION" title="Reports" description="Load cross-validation and holdout evaluation from the trained FastAPI model service." />
      <section className="panel module-panel">
        <div className="panel-heading"><div><div className="panel-kicker">COAL QUALITY REGRESSORS</div><h2>Evaluation report</h2></div><div className="module-actions"><button className="secondary-button" onClick={loadReport} disabled={loading}>{loading ? 'Loading…' : 'Load report'}</button>{report && <button className="secondary-button" onClick={downloadReport}><Download size={14} /> Download JSON</button>}</div></div>
        {error && <p className="module-error" role="alert">{error}</p>}
        {report ? <>
          <p className="module-description">Data source: <strong>{String((report.dataset as Record<string, unknown> | undefined)?.source ?? 'unknown')}</strong> · {String((report.dataset as Record<string, unknown> | undefined)?.rows ?? 0)} rows. Treat synthetic evaluation results as teaching examples only.</p>
          {metrics.length > 0 ? <div className="table-wrap module-table-wrap"><table className="module-table"><thead><tr><th>TARGET</th><th>ALGORITHM</th><th>R²</th><th>RMSE</th><th>MAE</th><th>MAPE</th><th>CV RMSE</th></tr></thead><tbody>{metrics.map((metric) => <tr key={`${metric.target}-${metric.algorithm}`}><td>{metric.target}</td><td><strong>{metric.algorithm.replaceAll('_', ' ')}</strong></td><td>{metric.r2.toFixed(3)}</td><td>{metric.rmse.toFixed(3)}</td><td>{metric.mae.toFixed(3)}</td><td>{metric.mape_percent.toFixed(2)}%</td><td>{metric.cv_rmse.toFixed(3)}</td></tr>)}</tbody></table></div> : <p className="module-empty">No trained model report is available yet.</p>}
        </> : <div className="module-empty"><Download size={21} /><strong>No report loaded</strong><p>Load the API report to display real measured metrics for the current training artifact.</p></div>}
      </section>
    </div>
  )
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div><span className="data-badge"><span /> DEMO ENVIRONMENT</span></div>
}

function PercentField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return <label className="module-field" htmlFor={id}><span>{label}<small>% by mass</small></span><input id={id} type="number" min="0" max="100" step="0.1" required value={value} onChange={(event) => onChange(event.target.value)} /></label>
}
