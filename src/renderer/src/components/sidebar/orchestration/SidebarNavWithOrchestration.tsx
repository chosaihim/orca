import type { ComponentProps } from 'react'
import { lazyWithPreload } from '@/app-shell/startup/lazy-with-retry'
import { selectWorkspaceListOpen } from '@/components/app-rail/app-rail-layout'
import { RecoverableRenderErrorBoundary } from '@/components/error-boundaries/RecoverableRenderErrorBoundary'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import SidebarNav from '../chrome/SidebarNav'

const SidebarOrchestration = lazyWithPreload(() => import('./SidebarOrchestration'))

/** The main sidebar's nav with the Orchestration section under it, so it sits above every other
 *  section. Wrapping the nav keeps this fork's change to the sidebar at one import. */
export default function SidebarNavWithOrchestration(
  props: ComponentProps<typeof SidebarNav>
): React.JSX.Element {
  const open = useAppStore(selectWorkspaceListOpen)
  const visible = useAppStoreKey('sidebarBody', (body) => body !== 'agents') && open
  return (
    <>
      <SidebarNav {...props} />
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
    </>
  )
}
