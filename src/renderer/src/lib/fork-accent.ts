/** Violet marks what this fork added, so it is never mistaken for stock Orca. Use it for nothing else. */
export const FORK_ACCENT_TEXT = 'text-violet-600 dark:text-violet-300'

/** The selected row of an added list; stock's selection gray barely shows on the sidebar. */
export const FORK_ACCENT_SELECTED = 'bg-violet-500/20 dark:bg-violet-400/25'

/** A whole added sidebar section: a violet title. */
export const FORK_ACCENT_SECTION =
  '[&_[data-sidebar-section-title]]:text-violet-600 dark:[&_[data-sidebar-section-title]]:text-violet-300'

/** The fork's own plugin panels (세션 현황판, 토큰) in the right sidebar's icon strip. */
export function forkPanelIconClass(pluginKey: string | undefined): string | undefined {
  return pluginKey === 'local.tab-tidy' ? FORK_ACCENT_TEXT : undefined
}
