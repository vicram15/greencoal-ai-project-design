import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { InventoryPage } from '@/components/modules/operations-pages'

export const metadata: Metadata = { title: 'Coal inventory | GreenCoal AI', description: 'Review the synthetic coal lots used by the GreenCoal demonstration optimizer.' }

export default function InventoryRoute() {
  return <GreenCoalModuleShell><InventoryPage /></GreenCoalModuleShell>
}
