import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

const grades = [
  { name: 'East Basin · RB-04', gcv: 4180, ash: 31.2, sulfur: 0.58, moisture: 8.4, cost: 5620, stock: 18420, co2: 2.36 },
  { name: 'Washery blend · WB-12', gcv: 5320, ash: 19.6, sulfur: 0.42, moisture: 6.1, cost: 7180, stock: 9860, co2: 2.31 },
  { name: 'Coastal import · CI-02', gcv: 6050, ash: 12.8, sulfur: 0.67, moisture: 7.2, cost: 8960, stock: 6200, co2: 2.28 },
]

function bounded(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

export async function POST(request: Request) {
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!input || typeof input !== 'object') return NextResponse.json({ error: 'Provide optimization constraints.' }, { status: 400 })
  const { requiredGcv, maxAsh, maxSulfur, demandTonnes = 1000 } = input as Record<string, unknown>
  if (!bounded(requiredGcv, 4000, 6500) || !bounded(maxAsh, 10, 40) || !bounded(maxSulfur, 0.2, 1.2) || !bounded(demandTonnes, 500, 4000)) {
    return NextResponse.json({ error: 'Constraints are outside the supported ranges.' }, { status: 422 })
  }

  const feasible: Array<{ name: string; ratios: { name: string; pct: number }[]; cost: number; gcv: number; ash: number; sulfur: number; co2: number; score: number }> = []
  const steps = 100
  for (let east = 0; east <= steps; east += 1) {
    for (let washery = 0; washery <= steps - east; washery += 1) {
      const importPct = steps - east - washery
      const quantities = [east, washery, importPct]
      if (quantities.some((pct, i) => pct / steps * demandTonnes > grades[i].stock)) continue
      const ratio = quantities.map((pct) => pct / steps)
      const mix = (key: 'gcv' | 'ash' | 'sulfur' | 'cost' | 'co2') => ratio.reduce((total, portion, index) => total + portion * grades[index][key], 0)
      const gcv = mix('gcv')
      const ash = mix('ash')
      const sulfur = mix('sulfur')
      if (gcv < requiredGcv || ash > maxAsh || sulfur > maxSulfur) continue
      const cost = mix('cost')
      const co2 = mix('co2')
      const balanced = cost / 10000 + co2 * 0.35 + ash / 100 + sulfur * 0.8 - gcv / 10000
      feasible.push({
        name: '',
        ratios: grades.map((grade, i) => ({ name: grade.name, pct: quantities[i] })),
        cost, gcv, ash, sulfur, co2,
        score: balanced,
      })
    }
  }

  if (!feasible.length) return NextResponse.json({ error: 'No feasible blend meets all three constraints with the current demo stock limits. Relax one or more limits.' }, { status: 422 })

  const unique = new Map<string, typeof feasible[number]>()
  const pick = (name: string, metric: (blend: typeof feasible[number]) => number, direction: 'min' | 'max') => {
    const sorted = [...feasible].sort((a, b) => direction === 'min' ? metric(a) - metric(b) : metric(b) - metric(a))
    const selected = sorted.find((blend) => ![...unique.values()].some((used) => used.ratios.every((ratio, index) => ratio.pct === blend.ratios[index].pct))) ?? sorted[0]
    unique.set(name, { ...selected, name })
  }

  pick('Lowest cost', (blend) => blend.cost, 'min')
  pick('Lowest estimated CO₂', (blend) => blend.co2, 'min')
  pick('Highest GCV', (blend) => blend.gcv, 'max')
  pick('Balanced score', (blend) => blend.score, 'min')

  return NextResponse.json({
    recommendations: [...unique.values()],
    feasibleCount: feasible.length,
    demandTonnes,
    method: 'Exhaustive 1% blend-grid screening · inventory constrained · weighted-score ranking',
    dataset: 'SYNTHETIC_DEMO',
    caveat: 'Coal grades and cost/emission factors are illustrative. This is not a trained model, NSGA-II run, or plant-calibrated decision.',
  })
}
