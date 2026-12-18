import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { TransportPage } from '@/components/modules/operations-pages'

export const metadata: Metadata = { title: 'Transport | GreenCoal AI', description: 'Review the simulated coal transport route and delivery queue.' }

export default function TransportRoute() {
  return <GreenCoalModuleShell><TransportPage /></GreenCoalModuleShell>
}
