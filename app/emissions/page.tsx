import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { EmissionsWorkbench } from '@/components/modules/emissions-workbench'

export const metadata: Metadata = { title: 'Emissions | GreenCoal AI', description: 'Estimate combustion CO2 from coal carbon balance and compare against an advisory threshold.' }

export default function EmissionsPage() {
  return <GreenCoalModuleShell><EmissionsWorkbench /></GreenCoalModuleShell>
}
