import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { AttentionDot } from '@/components/bots/AttentionDot'
import { WorkerActivityRow } from '@/components/bots/WorkerActivityRow'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import {
  sessionWorkerLook,
  sessionWorkerRestingLabel
} from '@/lib/orchestration-session-worker-status'
import { selectOrchestrationWorkerWorkspaceLabel } from '@/lib/orchestration-worker-workspace-label'
import { getWorktreeStatusLabel } from '@/lib/workspace/activity/worktree-status'
import { useNow } from '@/lib/window-activity/use-now'
import { useAppStore } from '@/store'
import {
  sessionWorkerIsRunning,
  sessionWorkerNeverStarted
} from '../../../../../shared/orchestration-session-workers'
import StatusIndicator from '../workspace-card/surface/StatusIndicator'
import type { OrchestrationRun, OrchestrationRunWorker } from './orchestration-runs'
import { ORCHESTRATION_TARGET } from './use-orchestration-runs'

function useStatusLabel(): (worker: OrchestrationRunWorker) => string {
  const t = useTranslate()
  return (worker) => {
    if (worker.pendingQuestion) {
      return t('orchestrationSidebar.question', 'Question')
    }
    const look = sessionWorkerLook(worker)
    if (worker.state === 'completed') {
      return t('auto.components.sidebar.workspaceBoardStatus.done', 'Done')
    }
    // The shared resting label calls an interrupted or unreachable worker idle.
    if (worker.state !== 'working') {
      return getWorktreeStatusLabel(look.status)
    }
    return look.group === 'working'
      ? t('auto.components.sidebar.workspaceBoardStatus.inProgress', 'In progress')
      : sessionWorkerRestingLabel(look, '')
  }
}

/** The title keeps the whole first line, so a worker stays recognizable in a narrow sidebar. */
function WorkerRow({
  worker,
  objective,
  marked,
  onOpen
}: {
  worker: OrchestrationRunWorker
  objective: string
  marked: boolean
  onOpen: () => void
}): React.JSX.Element {
  const statusLabel = useStatusLabel()
  const locale = useIntlLocale()
  const now = useNow(60_000)
  const { settledAt, worktreeId } = worker
  const workspace = useAppStore((state) =>
    worktreeId ? selectOrchestrationWorkerWorkspaceLabel(state, worktreeId) : null
  )
  const status = [
    statusLabel(worker),
    settledAt === null ? null : formatUiShortTimeAgo(settledAt, locale, Math.max(now, settledAt)),
    worker.message ?? workspace
  ]
  return (
    <WorkerActivityRow
      dispatchId={worker.dispatchId}
      title={worker.title}
      dot={null}
      running={sessionWorkerIsRunning(worker)}
      origin={objective}
      coordinator={objective}
      workspaceId={worktreeId}
      worker={worker}
      icon={<AgentTypeIcon agentType={worker.agent} size={14} />}
      meta={
        marked ? (
          <span className="flex h-4 items-center">
            <AttentionDot />
          </span>
        ) : null
      }
      detail={
        <span className="flex min-w-0 items-center gap-1 text-2xs text-muted-foreground">
          <StatusIndicator
            status={worker.pendingQuestion ? 'permission' : sessionWorkerLook(worker).status}
            showTooltip={false}
          />
          <span className="truncate">{status.filter(Boolean).join(' · ')}</span>
        </span>
      }
      canStop={false}
      target={ORCHESTRATION_TARGET}
      onOpen={sessionWorkerNeverStarted(worker) ? undefined : onOpen}
    />
  )
}

export function OrchestrationRunList({
  runs,
  isNew,
  onOpen
}: {
  runs: readonly OrchestrationRun[]
  /** A report that arrived since the list opened and was not opened yet. */
  isNew: (worker: OrchestrationRunWorker) => boolean
  onOpen: (worker: OrchestrationRunWorker) => void
}): React.JSX.Element {
  const t = useTranslate()
  if (runs.length === 0) {
    return (
      <p className="px-4 py-1 text-xs text-muted-foreground">
        {t('orchestrationSidebar.empty', 'No workers running')}
      </p>
    )
  }
  return (
    <div className="worktree-sidebar-scrollbar flex min-h-0 flex-col gap-2 overflow-y-auto px-2">
      {runs.map((run) => (
        <section key={run.id} aria-label={run.objective}>
          <h3
            className="truncate px-2 py-0.5 text-2xs font-medium text-muted-foreground"
            title={run.objective}
          >
            {run.objective}
          </h3>
          {run.workers.map((worker) => (
            <WorkerRow
              key={worker.dispatchId}
              worker={worker}
              objective={run.objective}
              marked={worker.pendingQuestion === true || isNew(worker)}
              onOpen={() => onOpen(worker)}
            />
          ))}
        </section>
      ))}
    </div>
  )
}
