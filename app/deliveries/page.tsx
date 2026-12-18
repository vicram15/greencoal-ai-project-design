import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { DeliveriesPage } from '@/components/modules/operations-pages'

export const metadata: Metadata = { title: 'Deliveries | GreenCoal AI', description: 'Review simulated coal delivery schedules and status.' }

export default function DeliveriesRoute() {
  return <GreenCoalModuleShell><DeliveriesPage /></GreenCoalModuleShell>
}
