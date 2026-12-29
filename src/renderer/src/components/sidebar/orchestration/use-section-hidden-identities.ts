import { useMemo } from 'react'
import { useBotHiddenWorktreeIdentities } from '@/components/bots/workspaces/use-bot-listed-worktree-identities'
import { useAppStore } from '@/store'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { getFolderWorkspaceHostIdentity } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import { isOrchestrationWorkspace } from '../../../../../shared/folder-workspaces/orchestration-workspace'

/** Rows the Projects list leaves out because Bots or Orchestration lists them. */
export function useSectionHiddenWorktreeIdentities(): ReadonlySet<string> {
  const bots = useBotHiddenWorktreeIdentities()
  const folders = useAppStore(selectFolderWorkspaces)
  return useMemo(() => {
    const own = folders.filter(isOrchestrationWorkspace)
    return own.length === 0 ? bots : new Set([...bots, ...own.map(getFolderWorkspaceHostIdentity)])
  }, [bots, folders])
}
