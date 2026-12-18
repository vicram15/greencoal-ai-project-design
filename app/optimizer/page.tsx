import type { Metadata } from 'next'
import { GreenCoalModuleShell } from '@/components/green-coal-module-shell'
import { BlendWorkbench } from '@/components/modules/blend-workbench'

export const metadata: Metadata = { title: 'Blend optimizer | GreenCoal AI', description: 'Screen coal blends against GCV, ash, sulfur, daily demand, and inventory constraints.' }

export default function BlendOptimizerPage() {
  return <GreenCoalModuleShell><BlendWorkbench /></GreenCoalModuleShell>
}
