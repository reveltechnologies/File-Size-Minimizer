import type { ProgressStep } from '../engines'
import { useI18n } from '../lib/i18n'
import { useSmoothProgress } from '../lib/useSmoothProgress'
import { ProgressBar } from './ProgressBar'
import { SECONDARY_BUTTON } from './styles'

interface ProgressPanelProps {
  title: string
  fileName?: string
  step: ProgressStep
  ratio: number
  status: string
  workInBackground?: boolean
  backgroundNotifications?: boolean
  onEnableBackgroundNotifications?: () => void
  onCancel: () => void
}

export function ProgressPanel({
  title,
  fileName,
  step,
  ratio,
  status,
  workInBackground = false,
  backgroundNotifications = false,
  onEnableBackgroundNotifications,
  onCancel,
}: ProgressPanelProps) {
  const { t } = useI18n()
  const shown = useSmoothProgress(step, ratio)
  const done = step === 'done'

  return (
    <section
      aria-live="polite"
      className="my-auto flex flex-col gap-4 border-y border-[var(--app-border)] py-5"
    >
      <div>
        <p className="text-sm font-medium text-[var(--app-text)]">{title}</p>
        {fileName && (
          <p className="mt-0.5 truncate text-xs text-[var(--app-text-muted)]">{fileName}</p>
        )}
      </div>

      <ProgressBar ratio={shown} label={status || t('progress.working')} />

      {!done && workInBackground && (
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2.5 text-xs leading-relaxed text-[var(--app-text-muted)]">
          <p>
            {backgroundNotifications
              ? t('progress.backgroundWithNotifications')
              : t('progress.backgroundWithoutNotifications')}
          </p>
          {!backgroundNotifications && onEnableBackgroundNotifications && (
            <button
              type="button"
              onClick={onEnableBackgroundNotifications}
              className="self-start cursor-pointer font-medium text-[var(--app-accent-text)] hover:underline"
            >
              {t('progress.enableNotifications')}
            </button>
          )}
        </div>
      )}

      {!done && (
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON}>
          {t('common.cancel')}
        </button>
      )}
    </section>
  )
}
