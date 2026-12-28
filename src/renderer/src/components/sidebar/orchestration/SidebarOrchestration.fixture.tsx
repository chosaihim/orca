import { defineFixture } from '../../../component-fixtures/component-fixture'
import { ConfirmationDialogProvider } from '../../dismiss/confirmation/confirmation-dialog'
import SidebarHeader from '../chrome/SidebarHeader'
import { SidebarContentViewport } from '../SidebarContentViewport'
import type { MessageRow, RunRow, TaskRow, WorkerRow } from './orchestration-runs'
import SidebarNavWithOrchestration from './SidebarNavWithOrchestration'

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString()

const RUN: RunRow = {
  id: 'run_1',
  objective: 'Speed up checkout and tidy the sidebar',
  coordinator_handle: 'term_boss',
  legacy: 0
}

function worker(
  id: string,
  agent: string,
  outcome: WorkerRow['projection']['outcome'],
  asks = false
): WorkerRow {
  return {
    dispatchId: `ctx_${id}`,
    taskId: `task_${id}`,
    runId: RUN.id,
    workerState: 'ready',
    dispatchStatus: 'dispatched',
    agentTerminalHandle: `term_${id}`,
    resource: null,
    projection: {
      provider: { id: agent, model: null },
      host: { kind: 'local', id: 'local' },
      workspace: null,
      stage: { worker: 'ready', dispatch: 'dispatched', detail: null, activity: 'working' },
      outcome,
      liveness: { verdict: 'live', observedAt: 1, source: 'agent_status' },
      attention: { categories: asks ? ['input'] : [], requiresAction: asks }
    }
  }
}

const WORKERS = [
  worker('menu', 'claude', 'in_progress'),
  worker('locks', 'codex', 'in_progress', true),
  worker('docs', 'claude', 'succeeded'),
  worker('tests', 'codex', 'failed')
]

const TITLES: Record<string, string> = {
  menu: 'Worker 1 · Sidebar menu',
  locks: 'Worker 2 · Lock timings',
  docs: 'Worker 3 · Install docs',
  tests: 'Worker 4 · Flaky tests'
}

const TASKS: TaskRow[] = Object.entries(TITLES).map(([id, title]) => ({
  id: `task_${id}`,
  task_title: title,
  display_name: null,
  spec: '',
  result: null,
  created_at: minutesAgo(30),
  completed_at: null
}))

function message(id: string, type: string, text: string, sequence: number): MessageRow {
  return {
    type,
    subject: text,
    body: text,
    payload: JSON.stringify({ dispatchId: `ctx_${id}` }),
    sequence,
    created_at: minutesAgo(3)
  }
}

const MESSAGES = [
  message('locks', 'question', 'Add the index now, or wait for the nightly window?', 1),
  message('docs', 'worker_done', 'Install steps rewritten for macOS and Linux', 2),
  message('tests', 'worker_done', 'Two tests still fail on Windows', 3)
]

function sidebar(runs: RunRow[]) {
  return defineFixture({
    width: 300,
    setup: () => {
      const answers: Record<string, unknown> = {
        'orchestration.runList': { runs },
        'orchestration.workerList': { workers: runs.length > 0 ? WORKERS : [] },
        'orchestration.taskList': { tasks: TASKS },
        'orchestration.inbox': { messages: MESSAGES }
      }
      window.api.runtime.call = async ({ method }) => ({
        id: method,
        ok: true,
        result: answers[method],
        _meta: { runtimeId: 'fixture' }
      })
    },
    // The section's chunk and first read land after the first paint.
    interact: async (frame) => {
      for (let tries = 0; tries < 100 && !frame.querySelector('section, p'); tries++) {
        await new Promise((resolve) => setTimeout(resolve, 20))
      }
    },
    render: () => (
      <ConfirmationDialogProvider>
        <div
          className="flex flex-col bg-worktree-sidebar text-worktree-sidebar-foreground"
          style={{ height: 560 }}
        >
          <SidebarContentViewport>
            <SidebarNavWithOrchestration />
            <SidebarHeader onWorkspaceBoardMenuOpenChange={() => {}} />
          </SidebarContentViewport>
        </div>
      </ConfirmationDialogProvider>
    )
  })
}

export const workers = sidebar([RUN])
export const empty = sidebar([])
