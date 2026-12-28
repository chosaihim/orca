import { expect, it, vi } from 'vitest'
import { useAppStore } from '@/store/index'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { runWorktreeDelete } from './delete-worktree-flow'

it('hides the project instead of offering to remove it when a primary checkout is deleted', async () => {
  const repo: Repo = {
    id: 'sabe',
    path: '/src/SABE',
    displayName: 'SABE',
    badgeColor: 'blue',
    addedAt: 0,
    kind: 'git'
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the delete funnel reads only these row fields.
  const main = {
    id: 'sabe::/src/SABE',
    repoId: 'sabe',
    path: '/src/SABE',
    displayName: 'main',
    isMainWorktree: true
  } as Worktree
  const updateRepo = vi.fn(async () => true)
  useAppStore.setState({
    repos: [repo],
    worktreesByRepo: { sabe: [main] },
    activeModal: 'none',
    updateRepo
  })

  runWorktreeDelete(main.id)

  await vi.waitFor(() => expect(updateRepo).toHaveBeenCalledOnce())
  expect(updateRepo).toHaveBeenCalledWith(
    'sabe',
    { hiddenAt: expect.any(Number) },
    expect.anything()
  )
  expect(useAppStore.getState().activeModal).toBe('none')
})
