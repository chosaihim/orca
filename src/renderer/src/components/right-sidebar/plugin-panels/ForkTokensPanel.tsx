import { Suspense, useState } from 'react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

const StatsPane = lazy(() =>
  import('@/components/stats/StatsPane').then((module) => ({ default: module.StatsPane }))
)

type TokensView = 'mine' | 'stats'
// The panel unmounts with its tab; the picked view outlives it.
let lastView: TokensView = 'mine'

/** The fork's 토큰 panel: its own plugin page, or Settings' Stats & usage page as is. */
export function ForkTokensPanel({ children }: { children: React.ReactNode }): React.JSX.Element {
  const t = useTranslate()
  const [view, setView] = useState(lastView)
  const statsLabel = t('auto.components.settings.Settings.084f34826d', 'Stats & usage')
  return (
    <>
      <div className="shrink-0 border-b border-border px-2.5 py-2">
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(value) => {
            if (value === 'mine' || value === 'stats') {
              lastView = value
              setView(value)
            }
          }}
          variant="outline"
          className="h-7 w-full"
          aria-label={statsLabel}
        >
          <ToggleGroupItem
            value="mine"
            className="h-7 min-w-0 flex-1 text-[11px] data-[state=on]:bg-foreground/10"
          >
            {t('forkTokens.mine', 'Limits & daily')}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="stats"
            className="h-7 min-w-0 flex-1 text-[11px] data-[state=on]:bg-foreground/10"
          >
            {statsLabel}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      {/* Hidden in place: Electron destroys a `<webview>` guest whose element is moved or detached. */}
      <div className={cn('flex min-h-0 flex-1 flex-col', view !== 'mine' && 'hidden')}>
        {children}
      </div>
      {view === 'stats' ? (
        <div className="@container scrollbar-sleek min-h-0 flex-1 overflow-y-auto p-3">
          {/* Settings is wide; here its three-up cards stack icon over text. */}
          <div className="@max-md:[&_.grid-cols-3>div]:flex-col @max-md:[&_.grid-cols-3>div]:items-start @max-md:[&_.grid-cols-3>div]:gap-2 @max-md:[&_.grid-cols-3>div]:px-3">
            <Suspense fallback={null}>
              <StatsPane />
            </Suspense>
          </div>
        </div>
      ) : null}
    </>
  )
}
