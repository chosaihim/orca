import { lazyWithPreload } from '@/app-shell/startup/lazy-with-retry'
import { selectWorkspaceListOpen } from '@/components/app-rail/app-rail-layout'
import { RecoverableRenderErrorBoundary } from '@/components/error-boundaries/RecoverableRenderErrorBoundary'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'

// Re-exported so the fork adds no line to the sidebar's index.tsx, which is at its lint line limit.
export { default as SidebarNav } from '../chrome/SidebarNav'

const SidebarOrchestration = lazyWithPreload(() => import('./SidebarOrchestration'))

/** The main sidebar's Orchestration section, loaded on its own so a failure cannot take the list down. */
export function SidebarOrchestrationSlot(): React.JSX.Element {
  const open = useAppStore(selectWorkspaceListOpen)
  const visible = useAppStoreKey('sidebarBody', (body) => body !== 'agents') && open
  return (
    <RecoverableRenderErrorBoundary
      boundaryId="sidebar.orchestration"
      surface="sidebar"
      resetKey={visible}
      reportAsCrash={visible}
      fallback={visible ? undefined : () => null}
    >
      <SidebarOrchestration.WithFallback
        visible={visible}
        recoveryEnabled={visible}
        fallback={null}
      />
    </RecoverableRenderErrorBoundary>
  )
}
