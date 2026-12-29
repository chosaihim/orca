import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { resolveDefaultAgentForWorktreeNewTab } from '@/lib/agent-session/launch/shortcuts/agent-tab-shortcuts'
import { activateAndRevealWorkspaceWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import {
  isOrchestrationWorkspace,
  ORCHESTRATION_WORKSPACE_COMMENT
} from '../../../../../shared/folder-workspaces/orchestration-workspace'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'

/** The project group whose folder orchestrations run in: it holds every project they may touch. */
const HOME_GROUP_NAME = 'h2k'

/** Opens a new workspace in the home group's folder, listed under Orchestration, with the default
 *  agent running and `/orchestration` typed but not sent. */
export async function startOrchestration(): Promise<void> {
  const state = useAppStore.getState()
  const groups = state.projectGroups.filter((group) => !group.parentGroupId && group.parentPath)
  const home = groups.find((group) => group.name === HOME_GROUP_NAME) ?? groups[0]
  if (!home) {
    toast.error(translate('orchestrationSidebar.noGroup', 'Add a project folder first.'))
    return
  }
  // One past the highest number in use, so removing an older one never repeats a name.
  const last = Math.max(
    0,
    ...selectFolderWorkspaces(state)
      .filter(isOrchestrationWorkspace)
      .map(({ name }) => Number(/\d+$/.exec(name)?.[0] ?? 0))
  )
  const created = await appStoreActions.createFolderWorkspace(
    {
      projectGroupId: home.id,
      name: `${translate('orchestrationSidebar.title', 'Orchestration')} ${last + 1}`
    },
    { runtimeEnvironmentId: null }
  )
  if (!created) {
    return
  }
  await appStoreActions.updateFolderWorkspace(created.folderWorkspace.id, {
    comment: ORCHESTRATION_WORKSPACE_COMMENT
  })
  const worktreeId = folderWorkspaceKey(created.folderWorkspace.id)
  const agent = await resolveDefaultAgentForWorktreeNewTab(useAppStore.getState, worktreeId)
  activateAndRevealWorkspaceWithOutcome(worktreeId, {
    // Without an agent the workspace opens its usual shell.
    providesInitialSurface: agent !== null,
    revealInSidebar: false,
    clearSidebarFilters: false
  })
  if (!agent) {
    toast.error(
      translate(
        'auto.components.Terminal.5b2c1a9e44',
        'No agent CLI detected — install one or pick a default agent in Settings.'
      )
    )
    return
  }
  launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    agent,
    worktreeId,
    // Without the rule the agent does small jobs itself, and nothing shows under this workspace.
    prompt: `/orchestration ${translate(
      'orchestrationSidebar.startPrompt',
      'Start a new worker for every task I give you, even a small one, instead of doing it yourself. Start it in the workspace of the project the task belongs to (worker-start --worktree path:<project folder>), not in yours; use yours only when no project fits. Give each worker a short title (under 20 characters). Task:'
    )} `,
    promptDelivery: 'draft'
  })
}
