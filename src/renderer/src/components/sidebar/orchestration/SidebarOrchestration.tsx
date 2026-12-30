import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AttentionDot } from '@/components/bots/needs-you/AttentionDot'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { FORK_ACCENT_SECTION, FORK_ACCENT_TEXT } from '@/lib/fork-accent'
import { openOrchestrationWorker } from '@/lib/open-orchestration-worker'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { SidebarSectionHeader } from '../SidebarSectionHeader'
import { CLOSE_WORKSPACE_BOARD_EVENT } from '../workspace-board/surface/useWorkspaceBoardPanel'
import type { OrchestrationRunWorker } from './orchestration-runs'
import { OrchestrationWorkspaces } from './OrchestrationWorkspaces'
import { startOrchestration } from './start-orchestration'
import { ORCHESTRATION_TARGET, useOrchestrationRuns } from './use-orchestration-runs'

const FOLD_KEY = 'orchestration-section'
const windowOpenedAt = Date.now()

export default function SidebarOrchestration({
  visible
}: {
  visible: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const folded = useAppStoreKey('collapsedGroups', (groups) => groups.has(FOLD_KEY))
  const runs = useOrchestrationRuns(visible)
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set())
  const [openedTabs, setOpenedTabs] = useState<ReadonlyMap<string, string>>(() => new Map())
  if (!visible) {
    return null
  }
  const workers = runs?.flatMap((run) => run.workers) ?? []
  const isNew = (worker: OrchestrationRunWorker): boolean =>
    (worker.settledAt ?? 0) > windowOpenedAt && !opened.has(worker.dispatchId)
  const startLabel = t('orchestrationSidebar.start', 'New orchestration')
  const questions = workers.filter((worker) => worker.pendingQuestion).length
  const running = workers.filter((worker) => worker.state === 'working').length - questions
  return (
    <div
      data-sidebar-orchestration=""
      className={cn(
        'flex max-h-[40%] min-h-12 shrink-0 flex-col border-b border-b-worktree-sidebar-section-divider pb-2',
        FORK_ACCENT_SECTION
      )}
    >
      <SidebarSectionHeader
        title={t('orchestrationSidebar.title', 'Orchestration')}
        sectionId="orchestration"
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className={cn('shrink-0', FORK_ACCENT_TEXT)}
                aria-label={startLabel}
                onClick={() => {
                  window.dispatchEvent(new Event(CLOSE_WORKSPACE_BOARD_EVENT))
                  void startOrchestration().catch((error: unknown) =>
                    toast.error(error instanceof Error ? error.message : String(error))
                  )
                }}
              >
                <Plus className="size-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {startLabel}
            </TooltipContent>
          </Tooltip>
        }
        fold={{
          collapsed: folded,
          label: folded
            ? t('orchestrationSidebar.expand', 'Expand orchestration')
            : t('orchestrationSidebar.collapse', 'Collapse orchestration'),
          onToggle: () => appStoreActions.toggleCollapsedGroup(FOLD_KEY)
        }}
        summary={
          <span className="pointer-events-none ml-auto flex shrink-0 items-center gap-1.5 pr-2 text-2xs text-muted-foreground">
            {questions > 0 || workers.some(isNew) ? <AttentionDot /> : null}
            {questions > 0 ? (
              <span>
                {t('orchestrationSidebar.questions', 'Questions: {{value0}}', {
                  value0: questions
                })}
              </span>
            ) : null}
            {running > 0 ? (
              <span>{t('bots.activity.running', '{{value0}} running', { value0: running })}</span>
            ) : null}
          </span>
        }
      />
      {folded || runs === null ? null : (
        <OrchestrationWorkspaces
          runs={runs}
          isNew={isNew}
          openedTabs={openedTabs}
          onOpen={(worker) => {
            setOpened((previous) => new Set(previous).add(worker.dispatchId))
            window.dispatchEvent(new Event(CLOSE_WORKSPACE_BOARD_EVENT))
            void openOrchestrationWorker(worker, ORCHESTRATION_TARGET).then((shown) => {
              const { activeTabId, activeTabType, activeWorktreeId } = useAppStore.getState()
              if (
                shown &&
                activeTabId &&
                activeTabType === 'terminal' &&
                activeWorktreeId === worker.worktreeId
              ) {
                setOpenedTabs((previous) => new Map(previous).set(worker.dispatchId, activeTabId))
              }
            })
          }}
        />
      )}
    </div>
  )
}
