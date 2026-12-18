import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { ReportsPage } from '@/components/modules/operations-pages'

export const metadata: Metadata = { title: 'Reports | GreenCoal AI', description: 'Review and export model training comparison metrics.' }

export default function ReportsRoute() {
  return <GreenCoalModuleShell><ReportsPage /></GreenCoalModuleShell>
}
