import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { getDetectionTargetIdentityForWorktree } from '@/lib/agent-session/launch/inventory/agent-detection-target-inventory'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { resolveDefaultAgentForWorktreeNewTab } from '@/lib/agent-session/launch/shortcuts/agent-tab-shortcuts'
import { useAppStore } from '@/store'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'

/** Opens the default agent in the current workspace with `/orchestration` typed but not sent. */
export async function startOrchestration(): Promise<void> {
  const worktreeId = useAppStore.getState().activeWorktreeId
  if (!worktreeId) {
    toast.message(translate('orchestrationSidebar.noWorkspace', 'Open a workspace first.'))
    return
  }
  const target = getDetectionTargetIdentityForWorktree(useAppStore.getState(), worktreeId)
  const agent = await resolveDefaultAgentForWorktreeNewTab(useAppStore.getState, worktreeId)
  const state = useAppStore.getState()
  // The user moved on, or the workspace changed hosts, while the agent was being looked up.
  if (
    state.activeWorktreeId !== worktreeId ||
    getDetectionTargetIdentityForWorktree(state, worktreeId) !== target
  ) {
    return
  }
  if (!agent) {
    toast.error(
      translate(
        'auto.components.Terminal.5b2c1a9e44',
        'No agent CLI detected — install one or pick a default agent in Settings.'
      )
    )
    return
  }
  state.setActiveView('terminal')
  launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    agent,
    worktreeId,
    prompt: '/orchestration',
    promptDelivery: 'draft'
  })
}
