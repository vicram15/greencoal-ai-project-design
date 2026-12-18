import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { QualityWorkbench } from '@/components/modules/quality-workbench'

export const metadata: Metadata = { title: 'Coal quality | GreenCoal AI', description: 'Estimate coal quality from measured analysis inputs using the available trained model bundle.' }

export default function CoalQualityPage() {
  return <GreenCoalModuleShell><QualityWorkbench /></GreenCoalModuleShell>
}
