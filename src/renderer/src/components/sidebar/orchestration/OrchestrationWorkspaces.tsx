import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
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
  onOpen: (worker: OrchestrationRunWorker) => void
}): React.JSX.Element {
  const t = useTranslate()
  const folders = useAppStore(selectFolderWorkspaces)
  const activeWorktreeId = useAppStoreKey('activeWorktreeId')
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
      {worktrees.map((worktree) => (
        <div key={worktree.id} data-orchestration-workspace={worktree.id}>
          <WorktreeCard
            worktree={worktree}
            repo={undefined}
            isActive={activeWorktreeId === worktree.id}
            nativeDragEnabled={false}
            flushSurface
          />
          <div className="pl-3">
            <OrchestrationRunList
              runs={runs.filter((run) => run.coordinatorWorktreeId === worktree.id)}
              {...list}
            />
          </div>
        </div>
      ))}
      <OrchestrationRunList runs={elsewhere} {...list} />
    </div>
  )
}
