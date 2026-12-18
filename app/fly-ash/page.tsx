import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { FlyAshPage } from '@/components/modules/operations-pages'

export const metadata: Metadata = { title: 'Fly ash | GreenCoal AI', description: 'Run a preliminary fly ash oxide-sum screen for research and discussion.' }

export default function FlyAshRoute() {
  return <GreenCoalModuleShell><FlyAshPage /></GreenCoalModuleShell>
}
