import { ChevronDown } from 'lucide-react'
import { useMemo } from 'react'
import { AttentionDot } from '@/components/bots/needs-you/AttentionDot'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { folderWorkspaceToWorktree } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import { isOrchestrationWorkspace } from '../../../../../shared/folder-workspaces/orchestration-workspace'
import WorktreeCard from '../workspace-card/surface/WorktreeCard'
import type { OrchestrationRun, OrchestrationRunWorker } from './orchestration-runs'
import { OrchestrationRunList } from './OrchestrationRunList'

/** Each orchestration started here, newest first, with its workers under it; then Runs started elsewhere. */
export function OrchestrationWorkspaces({
  runs,
  ...list
}: {
  runs: readonly OrchestrationRun[]
  isNew: (worker: OrchestrationRunWorker) => boolean
  openedTabs: ReadonlyMap<string, string>
  onOpen: (worker: OrchestrationRunWorker) => void
}): React.JSX.Element {
  const t = useTranslate()
  const folders = useAppStore(selectFolderWorkspaces)
  const activeWorktreeId = useAppStoreKey('activeWorktreeId')
  const collapsedGroups = useAppStoreKey('collapsedGroups')
  const worktrees = useMemo(
    () =>
      folders
        .filter((folder) => isOrchestrationWorkspace(folder) && !folder.isArchived)
        .toSorted((a, b) => b.createdAt - a.createdAt)
        // The note is only our marker, so the card must not show it.
        .map((folder) => ({ ...folderWorkspaceToWorktree(folder), comment: '' })),
    [folders]
  )
  const listed = new Set(worktrees.map(({ id }) => id))
  const elsewhere = runs.filter((run) => !listed.has(run.coordinatorWorktreeId ?? ''))
  if (worktrees.length === 0 && runs.length === 0) {
    return (
      <p className="px-4 py-1 text-xs text-muted-foreground">
        {t('orchestrationSidebar.empty', 'No workers running')}
      </p>
    )
  }
  return (
    <div className="worktree-sidebar-scrollbar flex min-h-0 flex-col gap-1 overflow-y-auto px-2">
      {worktrees.map((worktree) => {
        const own = runs.filter((run) => run.coordinatorWorktreeId === worktree.id)
        const foldKey = `orchestration:${worktree.id}`
        const folded = collapsedGroups.has(foldKey)
        const needsLook = own.some((run) =>
          run.workers.some((worker) => worker.pendingQuestion || list.isNew(worker))
        )
        return (
          <div key={worktree.id} data-orchestration-workspace={worktree.id}>
            <div className="flex items-start">
              <button
                type="button"
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  folded ? 'mt-0.5' : 'mt-1.5'
                )}
                aria-expanded={!folded}
                aria-label={
                  folded
                    ? t('orchestrationSidebar.expandOne', 'Expand {{value0}}', {
                        value0: worktree.displayName
                      })
                    : t('orchestrationSidebar.collapseOne', 'Collapse {{value0}}', {
                        value0: worktree.displayName
                      })
                }
                onClick={() => appStoreActions.toggleCollapsedGroup(foldKey)}
              >
                <ChevronDown className={cn('size-3', folded && '-rotate-90')} />
              </button>
              <div className="min-w-0 flex-1">
                <WorktreeCard
                  worktree={worktree}
                  repo={undefined}
                  isActive={activeWorktreeId === worktree.id}
                  nativeDragEnabled={false}
                  flushSurface
                  compactLine={folded}
                />
              </div>
              {folded && needsLook ? (
                <span className="flex h-6 shrink-0 items-center pl-1">
                  <AttentionDot />
                </span>
              ) : null}
            </div>
            {folded ? null : (
              <div className="pl-5">
                <OrchestrationRunList runs={own} {...list} />
              </div>
            )}
          </div>
        )
      })}
      <OrchestrationRunList runs={elsewhere} {...list} />
    </div>
  )
}
