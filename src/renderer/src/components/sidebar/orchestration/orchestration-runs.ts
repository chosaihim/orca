import type { OrchestrationFleetWorker } from '../../../../../shared/orchestration/fleet/orchestration-fleet-projection'
import {
  sessionWorkerIsRunning,
  workerResultSummary,
  type OrchestrationSessionWorker,
  type OrchestrationSessionWorkerState
} from '../../../../../shared/orchestration-session-workers'

/** How long a Run whose workers all ended stays listed while its coordinator is still bound. */
const RECENT_MS = 24 * 60 * 60 * 1000

export type RunRow = {
  id: string
  objective: string | null
  coordinator_handle: string | null
  legacy: number
}

export type WorkerRow = {
  dispatchId: string
  taskId: string
  runId: string
  workerState: string | null
  dispatchStatus: string
  agentTerminalHandle: string | null
  resource: { worktreeId: string | null } | null
  projection: Pick<
    OrchestrationFleetWorker,
    'provider' | 'host' | 'workspace' | 'stage' | 'outcome' | 'liveness' | 'attention'
  >
}

export type TaskRow = {
  id: string
  task_title: string | null
  display_name: string | null
  spec: string
  result: string | null
  created_at: string
  completed_at: string | null
}

export type MessageRow = {
  type: string
  subject: string
  body: string
  payload: string | null
  sequence: number
  created_at: string
}

export type RunTerminal = { worktreeId: string; tabId: string }

export type RunDetails = { tasks: readonly TaskRow[]; messages: readonly MessageRow[] }

export type OrchestrationRunWorker = OrchestrationSessionWorker & {
  /** Its open question, else the report it ended with. */
  message: string | null
  /** The tab its terminal is in; null once that terminal is gone. */
  tabId: string | null
}

export type OrchestrationRun = {
  id: string
  objective: string
  workers: OrchestrationRunWorker[]
  /** Where its coordinator's terminal is; null once that terminal is gone. */
  coordinatorWorktreeId: string | null
}

/** SQLite's UTC timestamps carry no zone. */
function epochMs(timestamp: string | null | undefined): number | null {
  const parsed = timestamp
    ? Date.parse(timestamp.includes('T') ? timestamp : `${timestamp.replace(' ', 'T')}Z`)
    : Number.NaN
  return Number.isFinite(parsed) ? parsed : null
}

/** The host's own rule (`sessionWorkerState` in main), from what `workerList` answers. */
function workerState({ workerState, projection }: WorkerRow): OrchestrationSessionWorkerState {
  if (workerState === 'stopped' || workerState === 'abandoned') {
    return 'stopped'
  }
  if (projection.outcome === 'succeeded') {
    return 'completed'
  }
  if (projection.outcome === 'failed') {
    return 'failed'
  }
  if (projection.liveness.verdict === 'exited' && projection.stage.activity !== 'done') {
    return 'stopped'
  }
  return projection.liveness.verdict === 'unverifiable' ? 'unverifiable' : 'working'
}

function hasPendingQuestion(row: WorkerRow): boolean {
  return row.projection.attention.categories.some(
    (category) => category === 'input' || category === 'approval'
  )
}

function messageDispatchId(message: MessageRow): string | null {
  try {
    const payload: unknown = message.payload ? JSON.parse(message.payload) : null
    return payload &&
      typeof payload === 'object' &&
      'dispatchId' in payload &&
      typeof payload.dispatchId === 'string'
      ? payload.dispatchId
      : null
  } catch {
    return null
  }
}

function newestMessage(
  row: WorkerRow,
  messages: readonly MessageRow[],
  types: readonly string[]
): MessageRow | undefined {
  return messages
    .filter(
      (message) => types.includes(message.type) && messageDispatchId(message) === row.dispatchId
    )
    .sort((a, b) => b.sequence - a.sequence)[0]
}

function buildWorker(
  row: WorkerRow,
  details: RunDetails | undefined,
  terminals: ReadonlyMap<string, RunTerminal>
): OrchestrationRunWorker {
  const { projection } = row
  const task = details?.tasks.find(({ id }) => id === row.taskId)
  const messages = details?.messages ?? []
  const state = workerState(row)
  const running = sessionWorkerIsRunning({ state })
  // A worker may still ask after it reported.
  const pendingQuestion = state !== 'stopped' && hasPendingQuestion(row)
  const report = running ? undefined : newestMessage(row, messages, ['worker_done'])
  const summary = !running && task?.result ? workerResultSummary(task.result) : null
  const question = pendingQuestion
    ? newestMessage(row, messages, ['question', 'decision_gate'])
    : undefined
  return {
    dispatchId: row.dispatchId,
    taskId: row.taskId,
    runId: row.runId,
    title: task?.task_title || task?.display_name || row.taskId,
    agent: projection.provider?.id ?? null,
    state,
    activity: projection.stage.activity,
    pendingQuestion,
    liveness: projection.liveness.verdict,
    host: projection.host.kind,
    ...(projection.host.kind === 'remote' ? { hostEnvironmentId: projection.host.id } : {}),
    worktreeId: row.resource?.worktreeId ?? projection.workspace?.id ?? null,
    address: row.agentTerminalHandle,
    paneKey: null,
    chatSessionId: null,
    summary,
    startedAt: epochMs(task?.created_at) ?? 0,
    settledAt: running ? null : (epochMs(report?.created_at) ?? epochMs(task?.completed_at)),
    message: question?.body || report?.subject || summary || null,
    tabId: terminals.get(row.agentTerminalHandle ?? '')?.tabId ?? null
  }
}

/** Questions first, then open workers, then ended ones; the host's newest-first order within each. */
function rank(worker: OrchestrationRunWorker): number {
  return worker.pendingQuestion ? 0 : sessionWorkerIsRunning(worker) ? 1 : 2
}

/** The Runs in progress with their workers, one row per Task: a retry replaces the attempt before it. */
export function buildOrchestrationRuns(
  runs: readonly RunRow[],
  workers: readonly WorkerRow[],
  details: ReadonlyMap<string, RunDetails>,
  now: number,
  terminals: ReadonlyMap<string, RunTerminal> = new Map()
): OrchestrationRun[] {
  return runs.flatMap((run) => {
    const seen = new Set<string>()
    const rows = workers.filter((row) => {
      const listed = row.runId === run.id && !seen.has(row.taskId)
      if (listed) {
        seen.add(row.taskId)
      }
      return listed
    })
    const built = rows.map((row) => buildWorker(row, details.get(run.id), terminals))
    const recent = built.some((worker) => now - (worker.settledAt ?? worker.startedAt) < RECENT_MS)
    const inProgress =
      built.some(({ state }) => state === 'working') ||
      (recent &&
        (run.coordinator_handle !== null || built.some(({ state }) => state === 'unverifiable')))
    return run.legacy !== 1 && inProgress
      ? [
          {
            id: run.id,
            objective: run.objective?.trim() || run.id,
            coordinatorWorktreeId: terminals.get(run.coordinator_handle ?? '')?.worktreeId ?? null,
            workers: built.sort((a, b) => rank(a) - rank(b))
          }
        ]
      : []
  })
}
