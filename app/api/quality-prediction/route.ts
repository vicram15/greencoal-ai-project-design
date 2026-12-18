import { NextResponse } from 'next/server'
import { coalQualityFeatures } from '@/lib/coal-quality'
import { modelServiceUrl } from '@/lib/model-service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const featureRanges = new Map(coalQualityFeatures.map(({ key, min, max }) => [key, { min, max }]))
const allowedModels = new Set(['best', 'linear_regression', 'random_forest', 'xgboost', 'mlp'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function POST(request: Request) {
  const declaredLength = request.headers.get('content-length')
  if (declaredLength && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > 16_384)) {
    return NextResponse.json({ error: 'Request is too large or has an invalid content length.' }, { status: 413 })
  }

  const reader = request.body?.getReader()
  if (!reader) return NextResponse.json({ error: 'Request body is required.' }, { status: 400 })
  const chunks: Uint8Array[] = []
  let byteLength = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      byteLength += value.byteLength
      if (byteLength > 16_384) {
        await reader.cancel()
        return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
      }
      chunks.push(value)
    }
  } catch {
    return NextResponse.json({ error: 'Request body could not be read.' }, { status: 400 })
  }

  const bytes = new Uint8Array(byteLength)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }

  let body: unknown
  try {
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!isRecord(body) || !isRecord(body.features)) {
    return NextResponse.json({ error: 'Provide numeric coal analysis features.' }, { status: 400 })
  }
  if (Object.keys(body).some((key) => key !== 'features' && key !== 'model')) {
    return NextResponse.json({ error: 'Request contains unsupported fields.' }, { status: 422 })
  }

  const model = body.model ?? 'best'
  if (typeof model !== 'string' || !allowedModels.has(model)) {
    return NextResponse.json({ error: 'Requested model is not supported.' }, { status: 422 })
  }

  const featureKeys = new Set<string>(coalQualityFeatures.map(({ key }) => key))
  if (Object.keys(body.features).some((key) => !featureKeys.has(key))) {
    return NextResponse.json({ error: 'Input contains unsupported feature fields.' }, { status: 422 })
  }

  const validFeatures: Record<string, number | null> = {}
  let measuredFeatures = 0
  for (const { key } of coalQualityFeatures) {
    const value = body.features[key]
    if (value === undefined || value === null || value === '') {
      validFeatures[key] = null
      continue
    }
    const bounds = featureRanges.get(key)!
    if (typeof value !== 'number' || !Number.isFinite(value) || value < bounds.min || value > bounds.max) {
      return NextResponse.json({ error: `${key} must be a finite number from ${bounds.min} to ${bounds.max}.` }, { status: 422 })
    }
    validFeatures[key] = value
    measuredFeatures += 1
  }

  if (measuredFeatures < 4) {
    return NextResponse.json({ error: 'Enter at least four measured analysis values.' }, { status: 422 })
  }

  let serviceUrl: URL
  try {
    serviceUrl = modelServiceUrl('/v1/predict/coal-quality')
  } catch {
    return NextResponse.json({ error: 'Model service URL is not configured correctly.' }, { status: 503 })
  }

  try {
    const upstream = await fetch(serviceUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features: validFeatures, model }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    })
    const responseBody: unknown = await upstream.json().catch(() => null)
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Model service could not evaluate this sample.' }, { status: upstream.status >= 500 ? 503 : upstream.status })
    }
    if (!isRecord(responseBody) || !isRecord(responseBody.predictions)) {
      return NextResponse.json({ error: 'Model service returned an invalid response.' }, { status: 502 })
    }
    return NextResponse.json(responseBody, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Model service is unavailable. Ensure the FastAPI service is running.' }, { status: 503 })
  }
}
