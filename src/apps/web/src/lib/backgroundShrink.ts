import { Capacitor, registerPlugin } from '@capacitor/core'
import type { ProgressStep } from '../engines'
import type { AppSettings } from './settingsStore'
import { STEP_END } from './useSmoothProgress'

export interface BackgroundStartOptions {
  title: string
  status: string
  progress: number
  showNotification: boolean
  silentText: string
}

export interface BackgroundUpdateOptions {
  title: string
  status: string
  progress: number
  showNotification: boolean
  silentText: string
}

export interface BackgroundFinishOptions {
  fileName: string
  title: string
  body: string
  showNotification: boolean
}

export interface ShrinkBackgroundPlugin {
  checkNotificationPermission(): Promise<{ granted: boolean }>
  requestNotificationPermission(): Promise<{ granted: boolean }>
  start(options: BackgroundStartOptions): Promise<void>
  update(options: BackgroundUpdateOptions): Promise<void>
  finish(options: BackgroundFinishOptions): Promise<void>
  cancel(): Promise<void>
}

const ShrinkBackground = registerPlugin<ShrinkBackgroundPlugin>('ShrinkBackground')

const UPDATE_THROTTLE_MS = 400
const MIN_PERCENT_DELTA = 5

export function shouldShowBackgroundNotification(
  settings: Pick<AppSettings, 'workInBackground' | 'backgroundNotifications'>,
): boolean {
  return settings.workInBackground && settings.backgroundNotifications
}

export function computeNotificationPercent(step: ProgressStep, ratio: number): number {
  if (step === 'done') return 100
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return step === 'prepare' ? 0 : Math.round(STEP_END.prepare * 100)
  }
  const start = step === 'prepare' ? 0 : STEP_END.prepare
  const end = STEP_END[step]
  const clamped = Math.max(0, Math.min(1, ratio))
  return Math.round((start + (end - start) * clamped) * 100)
}

export async function checkBackgroundNotificationPermission(
  platform: string = Capacitor.getPlatform(),
  plugin: ShrinkBackgroundPlugin = ShrinkBackground,
): Promise<boolean> {
  if (platform !== 'android') return true
  try {
    const res = await plugin.checkNotificationPermission()
    return Boolean(res?.granted)
  } catch {
    return false
  }
}

export async function requestBackgroundNotificationPermission(
  platform: string = Capacitor.getPlatform(),
  plugin: ShrinkBackgroundPlugin = ShrinkBackground,
): Promise<boolean> {
  if (platform !== 'android') return true
  try {
    const res = await plugin.requestNotificationPermission()
    return Boolean(res?.granted)
  } catch {
    return false
  }
}

export interface BackgroundShrinkSessionConfig {
  enabled: boolean
  showNotification: boolean
  title: string
  silentText: string
  platform?: string
  plugin?: ShrinkBackgroundPlugin
  now?: () => number
}

export interface BackgroundShrinkSession {
  start(initialStatus: string): Promise<void>
  update(step: ProgressStep, ratio: number, status: string): void
  setShowNotification(show: boolean): void
  finish(fileName: string, doneTitle: string, doneBody: string): Promise<void>
  cancel(): Promise<void>
}

export function createBackgroundShrinkSession(
  config: BackgroundShrinkSessionConfig,
): BackgroundShrinkSession {
  const platform = config.platform ?? Capacitor.getPlatform()
  const plugin = config.plugin ?? ShrinkBackground
  const now = config.now ?? (() => Date.now())
  const isAndroid = platform === 'android'

  let closed = false
  let started = false
  let showNotification = config.showNotification
  let lastSentAt = -Infinity
  let lastPercent = -1
  let lastStatus = ''

  async function start(initialStatus: string): Promise<void> {
    if (!config.enabled || !isAndroid || closed) return
    if (showNotification) {
      await requestBackgroundNotificationPermission(platform, plugin)
    }
    if (closed) return
    started = true
    lastSentAt = now()
    lastPercent = 0
    lastStatus = initialStatus
    try {
      await plugin.start({
        title: config.title,
        status: initialStatus,
        progress: 0,
        showNotification,
        silentText: config.silentText,
      })
    } catch {
      // Ignore native plugin errors so compression still completes
    }
  }

  function update(step: ProgressStep, ratio: number, status: string): void {
    if (!config.enabled || !isAndroid || closed || !started || !showNotification) return
    const percent = computeNotificationPercent(step, ratio)
    const timestamp = now()
    const elapsed = timestamp - lastSentAt
    const percentDelta = Math.abs(percent - lastPercent)
    if (elapsed < UPDATE_THROTTLE_MS && percentDelta < MIN_PERCENT_DELTA && status === lastStatus) {
      return
    }
    lastSentAt = timestamp
    lastPercent = percent
    lastStatus = status
    void plugin
      .update({
        title: config.title,
        status,
        progress: percent,
        showNotification: true,
        silentText: config.silentText,
      })
      .catch(() => {})
  }

  function setShowNotification(show: boolean): void {
    showNotification = show
    if (!config.enabled || !isAndroid || closed || !started || !show) return
    void plugin
      .update({
        title: config.title,
        status: lastStatus,
        progress: Math.max(0, lastPercent),
        showNotification: true,
        silentText: config.silentText,
      })
      .catch(() => {})
  }

  async function finish(fileName: string, doneTitle: string, doneBody: string): Promise<void> {
    if (!config.enabled || !isAndroid || closed) return
    closed = true
    try {
      await plugin.finish({
        fileName,
        title: doneTitle,
        body: doneBody,
        showNotification,
      })
    } catch {
      // Ignore native plugin errors
    }
  }

  async function cancel(): Promise<void> {
    if (!config.enabled || !isAndroid || closed) return
    closed = true
    try {
      await plugin.cancel()
    } catch {
      // Ignore native plugin errors
    }
  }

  return { start, update, setShowNotification, finish, cancel }
}
