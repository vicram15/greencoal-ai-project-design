'use client'

import { useState } from 'react'
import { ArrowDownRight, Cloud, Info } from 'lucide-react'

type EmissionsResult = {
  co2TonnesPerDay: number
  intensityTonnesPerMWh: number
  thresholdTonnesPerDay: number
  aboveThreshold: boolean
}

export function EmissionsWorkbench() {
  const [coalTonnes, setCoalTonnes] = useState('')
  const [carbonPercent, setCarbonPercent] = useState('')
  const [oxidationPercent, setOxidationPercent] = useState('')
  const [electricityMwh, setElectricityMwh] = useState('')
  const [threshold, setThreshold] = useState('')
  const [result, setResult] = useState<EmissionsResult | null>(null)

  function calculate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const coal = Number(coalTonnes)
    const carbon = Number(carbonPercent)
    const oxidation = Number(oxidationPercent)
    const generation = Number(electricityMwh)
    const limit = Number(threshold)
    if (![coal, carbon, oxidation, generation, limit].every(Number.isFinite) || generation <= 0) return

    const co2TonnesPerDay = coal * (carbon / 100) * (oxidation / 100) * (44 / 12)
    setResult({
      co2TonnesPerDay,
      intensityTonnesPerMWh: co2TonnesPerDay / generation,
      thresholdTonnesPerDay: limit,
      aboveThreshold: co2TonnesPerDay > limit,
    })
  }

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><div className="eyebrow">EMISSIONS · COMBUSTION BOUNDARY</div><h1>Emissions</h1><p>Estimate CO₂ from a user-supplied carbon balance and compare against an advisory threshold.</p></div>
        <span className="data-badge"><span /> USER-INPUT ESTIMATE</span>
      </div>
      <div className="module-columns emissions-columns">
        <form className="panel module-panel" onSubmit={calculate}>
          <div className="panel-heading"><div><div className="panel-kicker">CARBON BALANCE</div><h2>Combustion inputs</h2></div><Cloud size={17} className="module-muted-icon" /></div>
          <p className="module-description">Enter values for the same reporting period. Carbon percentage must use the same coal basis as consumption.</p>
          <div className="module-form-grid two-columns">
            <NumberField id="emissions-coal" label="Coal consumed" unit="tonnes/day" min="0.01" max="100000" step="any" value={coalTonnes} onChange={setCoalTonnes} />
            <NumberField id="emissions-carbon" label="Carbon fraction" unit="% by mass" min="0.01" max="100" step="any" value={carbonPercent} onChange={setCarbonPercent} />
            <NumberField id="emissions-oxidation" label="Oxidation fraction" unit="%" min="0.01" max="100" step="any" value={oxidationPercent} onChange={setOxidationPercent} />
            <NumberField id="emissions-generation" label="Net electricity generated" unit="MWh/day" min="0.01" max="1000000" step="any" value={electricityMwh} onChange={setElectricityMwh} />
            <NumberField id="emissions-limit" label="Advisory CO₂ limit" unit="tonnes/day" min="0.01" max="1000000" step="any" value={threshold} onChange={setThreshold} />
          </div>
          <div className="module-form-footer"><p>Calculated from carbon mass × oxidation × 44/12. No pollutant forecast model is used here.</p><button className="primary-button" type="submit">Calculate CO₂ <ArrowDownRight size={15} /></button></div>
        </form>

        <section className="panel module-panel" aria-live="polite">
          <div className="panel-heading"><div><div className="panel-kicker">ESTIMATE</div><h2>Daily carbon output</h2></div><span className="scenario-tag">CO₂ ONLY</span></div>
          {result ? (
            <>
              <div className="emissions-total"><strong>{result.co2TonnesPerDay.toLocaleString(undefined, { maximumFractionDigits: 1 })}</strong><span>tonnes CO₂ / day</span></div>
              <div className="prediction-grid emissions-output-grid">
                <div className="prediction-value"><span>Intensity</span><strong>{result.intensityTonnesPerMWh.toFixed(3)}<small>t/MWh</small></strong></div>
                <div className="prediction-value"><span>Configured advisory</span><strong>{result.thresholdTonnesPerDay.toLocaleString(undefined, { maximumFractionDigits: 1 })}<small>t/day</small></strong></div>
              </div>
              <p className={result.aboveThreshold ? 'module-error' : 'module-success'}>{result.aboveThreshold ? 'Estimate exceeds the user-set advisory threshold.' : 'Estimate is below the user-set advisory threshold.'}</p>
            </>
          ) : (
            <div className="module-empty"><Cloud size={22} /><strong>Enter operating inputs to calculate</strong><p>The result updates after calculation; no plant feed or measured emissions are connected.</p></div>
          )}
          <div className="module-note"><Info size={15} /><span>Combustion-boundary screening only. This is not a measured emissions forecast, permit check, or regulatory report.</span></div>
        </section>
      </div>
      <section className="module-method panel"><div className="panel-kicker">METHOD AND BOUNDARY</div><p>The estimate multiplies consumed coal by its measured carbon fraction and configured oxidation fraction, then converts carbon mass to CO₂ mass.</p><p>Mine, transport, SO₂, NOₓ, and particulate emissions are not included in this calculation.</p></section>
    </div>
  )
}

function NumberField({ id, label, unit, min, max, step, value, onChange }: { id: string; label: string; unit: string; min: string; max: string; step: string; value: string; onChange: (value: string) => void }) {
  return <label className="module-field" htmlFor={id}><span>{label}<small>{unit}</small></span><input id={id} type="number" min={min} max={max} step={step} required value={value} onChange={(event) => onChange(event.target.value)} /></label>
}
