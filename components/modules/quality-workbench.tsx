'use client'

import { useState } from 'react'
import { Activity, ArrowRight, LoaderCircle } from 'lucide-react'
import { coalQualityFeatures, type CoalQualityFeatureKey, type CoalQualityFeatureValues, type CoalQualityPredictionResponse } from '@/lib/coal-quality'

const emptyFeatures = Object.fromEntries(coalQualityFeatures.map(({ key }) => [key, null])) as CoalQualityFeatureValues

export function QualityWorkbench() {
  const [features, setFeatures] = useState<CoalQualityFeatureValues>(emptyFeatures)
  const [model, setModel] = useState('best')
  const [result, setResult] = useState<CoalQualityPredictionResponse | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function predict(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setResult(null)
    setBusy(true)
    try {
      const response = await fetch('/api/quality-prediction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features, model }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'The quality model could not score this sample.')
      setResult(body as CoalQualityPredictionResponse)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Prediction failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function updateFeature(key: CoalQualityFeatureKey, raw: string) {
    setFeatures((current) => ({ ...current, [key]: raw === '' ? null : Number(raw) }))
  }

  const topImportance = result?.global_feature_importance.gcv_kcal_kg?.slice(0, 5) ?? []

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><div className="eyebrow">FUEL QUALITY · MODEL INFERENCE</div><h1>Coal quality</h1><p>Estimate four assay properties from measured proximate and ultimate analysis inputs.</p></div>
        <span className="data-badge"><span /> SYNTHETIC-TRAINED MODEL</span>
      </div>
      <div className="module-columns quality-columns">
        <form className="panel module-panel" onSubmit={predict}>
          <div className="panel-heading"><div><div className="panel-kicker">MEASURED INPUTS</div><h2>Coal analysis</h2></div><span className="scenario-tag">9 FEATURES</span></div>
          <p className="module-description">Enter the laboratory values for one sample. Inputs are sent to the model service for inference and are not saved by this page.</p>
          <div className="module-form-grid">
            {coalQualityFeatures.map(({ key, label, unit, min, max, step }) => (
              <label className="module-field" key={key} htmlFor={`quality-${key}`}>
                <span>{label}<small>{unit}</small></span>
                <input id={`quality-${key}`} type="number" min={min} max={max} step={step} required value={features[key] ?? ''} onChange={(event) => updateFeature(key, event.target.value)} />
              </label>
            ))}
          </div>
          <label className="module-field model-select" htmlFor="quality-model">
            <span>Regression model</span>
            <select id="quality-model" value={model} onChange={(event) => setModel(event.target.value)}>
              <option value="best">Best CV model per target</option>
              <option value="linear_regression">Linear regression</option>
              <option value="random_forest">Random forest</option>
              <option value="xgboost">XGBoost</option>
              <option value="mlp">Neural network (MLP)</option>
            </select>
          </label>
          {error && <p className="module-error" role="alert">{error}</p>}
          <div className="module-form-footer"><p>Allowed ranges are enforced on the server. All nine entered values must be valid.</p><button className="primary-button" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="module-spinner" size={15} /> Scoring…</> : <>Predict quality <ArrowRight size={15} /></>}</button></div>
        </form>

        <section className="panel module-panel" aria-live="polite">
          <div className="panel-heading"><div><div className="panel-kicker">PREDICTION OUTPUT</div><h2>Estimated assay</h2></div><Activity size={17} className="module-muted-icon" /></div>
          {result ? (
            <>
              <div className="prediction-grid">
                <PredictionValue label="Gross calorific value" value={result.predictions.gcv_kcal_kg.toLocaleString(undefined, { maximumFractionDigits: 0 })} unit="kcal/kg" />
                <PredictionValue label="Ash content" value={result.predictions.ash_pct.toFixed(2)} unit="%" />
                <PredictionValue label="Sulfur content" value={result.predictions.sulfur_pct.toFixed(3)} unit="%" />
                <PredictionValue label="Moisture content" value={result.predictions.moisture_pct.toFixed(2)} unit="%" />
              </div>
              <div className="model-meta"><span>Selected models</span><strong>{new Set(Object.values(result.selected_models)).size === 1 ? Object.values(result.selected_models)[0].replaceAll('_', ' ') : 'Best model per target'}</strong></div>
              {result.warnings.map((warning) => <p className="module-warning" role="note" key={warning}>{warning}</p>)}
              <div className="importance-list"><div className="panel-kicker">GLOBAL GCV FEATURE IMPORTANCE</div>{topImportance.map((entry) => <div className="importance-row" key={entry.feature}><span>{entry.feature.replaceAll('_', ' ')}</span><span>{entry.importance_mean.toFixed(2)}</span></div>)}</div>
              <p className="module-footnote">{result.explanation}</p>
            </>
          ) : (
            <div className="module-empty"><Activity size={22} /><strong>Enter a lab sample to run inference</strong><p>Predictions use the serialized model bundle from the FastAPI service. No response is fabricated when the service is unavailable.</p></div>
          )}
        </section>
      </div>
    </div>
  )
}

function PredictionValue({ label, value, unit }: { label: string; value: string; unit: string }) {
  return <div className="prediction-value"><span>{label}</span><strong>{value}<small>{unit}</small></strong></div>
}
