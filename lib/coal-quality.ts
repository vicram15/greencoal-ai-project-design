export const coalQualityFeatures = [
  { key: 'fixed_carbon_pct', label: 'Fixed carbon', unit: '%', min: 5, max: 95, step: 0.1 },
  { key: 'volatile_matter_pct', label: 'Volatile matter', unit: '%', min: 1, max: 75, step: 0.1 },
  { key: 'carbon_pct', label: 'Carbon', unit: '%', min: 10, max: 100, step: 0.1 },
  { key: 'hydrogen_pct', label: 'Hydrogen', unit: '%', min: 0.1, max: 15, step: 0.1 },
  { key: 'oxygen_pct', label: 'Oxygen', unit: '%', min: 0.1, max: 50, step: 0.1 },
  { key: 'nitrogen_pct', label: 'Nitrogen', unit: '%', min: 0.1, max: 10, step: 0.1 },
  { key: 'bulk_density_g_cm3', label: 'Bulk density', unit: 'g/cm³', min: 0.7, max: 2.5, step: 0.01 },
  { key: 'vitrinite_reflectance_pct', label: 'Vitrinite reflectance', unit: '%', min: 0.1, max: 5.5, step: 0.01 },
  { key: 'mineral_matter_index', label: 'Mineral matter index', unit: 'index', min: 0, max: 100, step: 0.1 },
] as const

export type CoalQualityFeatureKey = (typeof coalQualityFeatures)[number]['key']
export type CoalQualityFeatureValues = Record<CoalQualityFeatureKey, number | null>

export type CoalQualityPredictionResponse = {
  predictions: {
    gcv_kcal_kg: number
    ash_pct: number
    sulfur_pct: number
    moisture_pct: number
  }
  selected_models: Record<string, string>
  dataset_source: string
  warnings: string[]
  global_feature_importance: Record<string, { feature: string; importance_mean: number; importance_std: number }[]>
  explanation: string
}
