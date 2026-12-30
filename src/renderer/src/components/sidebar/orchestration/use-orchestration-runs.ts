import { useEffect, useState } from 'react'
import { installWindowVisibilityTimeoutPoller } from '@/lib/window-activity/window-visibility-timeout-poller'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type { RpcMethodName } from '../../../../../shared/rpc-contract/rpc-params-catalog.generated'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  buildOrchestrationRuns,
  type MessageRow,
  type OrchestrationRun,
  type RunDetails,
  type RunRow,
  type RunTerminal,
  type TaskRow,
  type WorkerRow
} from './orchestration-runs'

// ponytail: this computer's newest 20 Runs and 100 Dispatches; page and add paired hosts if either is outgrown.
export const ORCHESTRATION_TARGET: RuntimeClientTarget = { kind: 'local' }
const RUN_LIMIT = 20
const WORKER_LIMIT = 100
const MESSAGE_LIMIT = 100
const POLL_MS = 4_000

function read<T>(method: RpcMethodName, params: Record<string, unknown>): Promise<T> {
  return callRuntimeRpc<T>(ORCHESTRATION_TARGET, method, params, {
    suppressFeatureInteraction: true,
    background: true
  })
}

/** Changes when a Run's worker starts, asks, is answered or ends: when its titles and mail are read again. */
function detailsKey(rows: readonly WorkerRow[]): string {
  return rows
    .map((row) =>
      [
        row.dispatchId,
        row.workerState,
        row.dispatchStatus,
        row.projection.outcome,
        ...row.projection.attention.categories
      ].join(' ')
    )
    .join('\n')
}

function createReader(): () => Promise<OrchestrationRun[]> {
  const cache = new Map<string, { key: string; details: RunDetails }>()
  return async () => {
    const [{ runs }, { workers }] = await Promise.all([
      read<{ runs: RunRow[] }>('orchestration.runList', { limit: RUN_LIMIT }),
      read<{ workers: WorkerRow[] }>('orchestration.workerList', { limit: WORKER_LIMIT })
    ])
    const details = new Map<string, RunDetails>()
    await Promise.all(
      runs.map(async ({ id, legacy }) => {
        const rows = workers.filter(({ runId }) => runId === id)
        if (legacy === 1 || rows.length === 0) {
          return
        }
        const key = detailsKey(rows)
        const cached = cache.get(id)
        if (cached?.key === key) {
          details.set(id, cached.details)
          return
        }
        const [{ tasks }, { messages }] = await Promise.all([
          read<{ tasks: TaskRow[] }>('orchestration.taskList', { run: id, brief: true }),
          read<{ messages: MessageRow[] }>('orchestration.inbox', { run: id, limit: MESSAGE_LIMIT })
        ])
        const fresh = { tasks, messages }
        cache.set(id, { key, details: fresh })
        details.set(id, fresh)
      })
    )
    const handles = [
      ...runs.map((run) => run.coordinator_handle),
      ...workers.filter(({ runId }) => details.has(runId)).map((row) => row.agentTerminalHandle)
    ].filter((handle) => handle !== null)
    const { terminals } =
      details.size > 0 && handles.length > 0
        ? await read<{ terminals: (RunTerminal & { handle: string })[] }>('terminal.list', {
            handles,
            includePreview: false
          })
        : { terminals: [] }
    return buildOrchestrationRuns(
      runs,
      workers,
      details,
      Date.now(),
      new Map(terminals.map((terminal) => [terminal.handle, terminal]))
    )
  }
}

/** The Runs in progress; null until the first answer. A failed read keeps the last one. */
export function useOrchestrationRuns(visible: boolean): readonly OrchestrationRun[] | null {
  const [runs, setRuns] = useState<readonly OrchestrationRun[] | null>(null)
  useEffect(() => {
    if (!visible) {
      return
    }
    let disposed = false
    const readRuns = createReader()
    const stop = installWindowVisibilityTimeoutPoller({
      getDelayMs: () => POLL_MS,
      run: async () => {
        const next = await readRuns()
        if (!disposed) {
          setRuns((previous) =>
            JSON.stringify(previous) === JSON.stringify(next) ? previous : next
          )
        }
      }
    })
    return () => {
      disposed = true
      stop()
    }
  }, [visible])
  return runs
}
