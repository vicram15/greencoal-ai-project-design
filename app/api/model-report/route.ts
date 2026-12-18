import { NextResponse } from 'next/server'
import { modelServiceUrl } from '@/lib/model-service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  let serviceUrl: URL
  try {
    serviceUrl = modelServiceUrl('/v1/models')
  } catch {
    return NextResponse.json({ error: 'Model service URL is not configured correctly.' }, { status: 503 })
  }

  try {
    const upstream = await fetch(serviceUrl, { cache: 'no-store', signal: AbortSignal.timeout(8_000) })
    const report: unknown = await upstream.json().catch(() => null)
    if (!upstream.ok || !report || typeof report !== 'object' || Array.isArray(report)) {
      return NextResponse.json({ error: 'Model evaluation report is unavailable.' }, { status: 503 })
    }
    return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Model service is unavailable.' }, { status: 503 })
  }
}
