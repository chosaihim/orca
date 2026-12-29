import type { FolderWorkspace } from './folder-workspace-types'

/** Kept in the workspace's note, the one free field that survives restarts without a schema change. */
export const ORCHESTRATION_WORKSPACE_COMMENT = 'orca_shcho:orchestration'

/** Started from the Orchestration section, so it is listed there and not under its project group. */
export function isOrchestrationWorkspace(workspace: Pick<FolderWorkspace, 'comment'>): boolean {
  return workspace.comment === ORCHESTRATION_WORKSPACE_COMMENT
}
