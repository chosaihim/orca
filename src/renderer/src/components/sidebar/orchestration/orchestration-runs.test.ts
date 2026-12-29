import { describe, expect, it } from 'vitest'
import { buildOrchestrationRuns, type RunDetails, type WorkerRow } from './orchestration-runs'

const NOW = Date.parse('2026-12-29T00:00:00Z')

function worker(id: string, patch: Partial<WorkerRow['projection']> = {}): WorkerRow {
  return {
    dispatchId: `ctx_${id}`,
    taskId: `task_${id}`,
    runId: 'run_1',
    workerState: 'ready',
    dispatchStatus: 'dispatched',
    agentTerminalHandle: `term_${id}`,
    resource: null,
    projection: {
      provider: { id: 'claude', model: null },
      host: { kind: 'local', id: 'local' },
      workspace: null,
      stage: { worker: 'ready', dispatch: 'dispatched', detail: null, activity: 'working' },
      outcome: 'in_progress',
      liveness: { verdict: 'live', observedAt: NOW, source: 'agent_status' },
      attention: { categories: [], requiresAction: false },
      ...patch
    }
  }
}

function details(ids: string[], messages: RunDetails['messages'] = []): Map<string, RunDetails> {
  const tasks = ids.map((id) => ({
    id: `task_${id}`,
    task_title: `Title ${id}`,
    display_name: null,
    spec: '',
    result: null,
    created_at: '2026-12-28 23:00:00',
    completed_at: '2026-12-28 23:30:00'
  }))
  return new Map([['run_1', { tasks, messages }]])
}

const run = { id: 'run_1', objective: 'Ship it', coordinator_handle: 'term_boss', legacy: 0 }
const asks = { attention: { categories: ['input' as const], requiresAction: true } }
const mail = (type: string, id: string, text: string, sequence: number) => ({
  type,
  subject: type === 'question' ? 'Question' : text,
  body: text,
  payload: JSON.stringify({ dispatchId: `ctx_${id}` }),
  sequence,
  created_at: '2026-12-28T23:40:00Z'
})

describe('buildOrchestrationRuns', () => {
  it('puts each question and report on the worker that sent it', () => {
    const [built] = buildOrchestrationRuns(
      [run],
      [worker('a'), worker('b', { outcome: 'succeeded' }), worker('c', asks)],
      details(
        ['a', 'b', 'c'],
        [
          mail('question', 'c', 'Old question', 1),
          mail('question', 'c', 'Which port?', 2),
          mail('worker_done', 'b', 'Fixed the lock', 3)
        ]
      ),
      NOW
    )
    expect(built?.workers.map(({ title, state, message }) => [title, state, message])).toEqual([
      ['Title c', 'working', 'Which port?'],
      ['Title a', 'working', null],
      ['Title b', 'completed', 'Fixed the lock']
    ])
    expect(built?.workers[2]?.settledAt).toBe(Date.parse('2026-12-28T23:40:00Z'))
  })

  it('lists a finished Run for a day, only while a coordinator is bound to it', () => {
    const done = [worker('a', { outcome: 'succeeded' })]
    const ids = (coordinator: string | null, now: number): string[] =>
      buildOrchestrationRuns(
        [{ ...run, coordinator_handle: coordinator }],
        done,
        details(['a']),
        now
      ).map(({ id }) => id)
    expect(ids('term_boss', NOW)).toEqual(['run_1'])
    expect(ids(null, NOW)).toEqual([])
    expect(ids('term_boss', NOW + 25 * 60 * 60 * 1000)).toEqual([])
  })

  it('shows only the newest attempt of a retried task', () => {
    const retry = { ...worker('a'), dispatchId: 'ctx_a2' }
    const [built] = buildOrchestrationRuns(
      [run],
      [retry, worker('a', { outcome: 'failed' })],
      details(['a']),
      NOW
    )
    expect(built?.workers.map(({ dispatchId }) => dispatchId)).toEqual(['ctx_a2'])
  })

  it('gives a worker the tab of its own terminal', () => {
    const [built] = buildOrchestrationRuns(
      [run],
      [worker('a'), worker('b')],
      details(['a', 'b']),
      NOW,
      new Map([['term_a', { worktreeId: 'folder:1', tabId: 'tab_a' }]])
    )
    expect(built?.workers.map(({ tabId }) => tabId)).toEqual(['tab_a', null])
  })

  it('places a Run in the workspace of its coordinator terminal', () => {
    const place = (handles: [string, string][]): string | null | undefined =>
      buildOrchestrationRuns(
        [{ ...run, coordinator_handle: 'term_boss' }],
        [worker('a')],
        details(['a']),
        NOW,
        new Map(handles.map(([handle, worktreeId]) => [handle, { worktreeId, tabId: 'tab' }]))
      )[0]?.coordinatorWorktreeId
    expect(place([['term_boss', 'folder:1']])).toBe('folder:1')
    expect(place([['term_other', 'folder:1']])).toBeNull()
  })
})
