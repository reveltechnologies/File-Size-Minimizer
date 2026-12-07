import { describe, expect, it, vi } from 'vitest'
import {
  checkBackgroundNotificationPermission,
  computeNotificationPercent,
  createBackgroundShrinkSession,
  requestBackgroundNotificationPermission,
  shouldShowBackgroundNotification,
  type ShrinkBackgroundPlugin,
} from './backgroundShrink'
import { createDefaultSettings, loadSettings } from './settingsStore'

function makeMockPlugin(): ShrinkBackgroundPlugin {
  return {
    checkNotificationPermission: vi.fn(async () => ({ granted: true })),
    requestNotificationPermission: vi.fn(async () => ({ granted: true })),
    start: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    finish: vi.fn(async () => {}),
    cancel: vi.fn(async () => {}),
  }
}

describe('backgroundShrink settings', () => {
  it('enables workInBackground and backgroundNotifications by default', () => {
    const defaults = createDefaultSettings()
    expect(defaults.workInBackground).toBe(true)
    expect(defaults.backgroundNotifications).toBe(true)
  })

  it('hides notification intent when workInBackground is disabled', () => {
    expect(
      shouldShowBackgroundNotification({
        workInBackground: false,
        backgroundNotifications: true,
      }),
    ).toBe(false)
    expect(
      shouldShowBackgroundNotification({
        workInBackground: true,
        backgroundNotifications: false,
      }),
    ).toBe(false)
    expect(
      shouldShowBackgroundNotification({
        workInBackground: true,
        backgroundNotifications: true,
      }),
    ).toBe(true)
  })

  it('falls back to defaults when stored settings omit new fields', () => {
    const storage = new Map<string, string>()
    storage.set('fsm.settings.v1', JSON.stringify({ theme: 'oled' }))
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    })

    const loaded = loadSettings()
    expect(loaded.theme).toBe('oled')
    expect(loaded.workInBackground).toBe(true)
    expect(loaded.backgroundNotifications).toBe(true)

    vi.unstubAllGlobals()
  })
})

describe('computeNotificationPercent', () => {
  it('maps prepare, shrink, and done steps to 0..100', () => {
    expect(computeNotificationPercent('prepare', 0)).toBe(0)
    expect(computeNotificationPercent('prepare', 1)).toBe(15)
    expect(computeNotificationPercent('shrink', 0)).toBe(15)
    expect(computeNotificationPercent('shrink', 0.5)).toBe(56)
    expect(computeNotificationPercent('shrink', 1)).toBe(97)
    expect(computeNotificationPercent('done', 0)).toBe(100)
  })
})

describe('createBackgroundShrinkSession', () => {
  it('starts foreground service, throttles updates, and sends completion notification on Android', async () => {
    const plugin = makeMockPlugin()
    let clock = 1000
    const session = createBackgroundShrinkSession({
      enabled: true,
      showNotification: true,
      title: 'Shrinking video.mp4',
      silentText: 'Shrinking in background…',
      platform: 'android',
      plugin,
      now: () => clock,
    })

    await session.start('Reading file…')
    expect(plugin.requestNotificationPermission).toHaveBeenCalledTimes(1)
    expect(plugin.start).toHaveBeenCalledWith({
      title: 'Shrinking video.mp4',
      status: 'Reading file…',
      progress: 0,
      showNotification: true,
      silentText: 'Shrinking in background…',
    })

    // Small delta within throttle window should be skipped
    clock += 100
    session.update('prepare', 0.1, 'Reading file…')
    expect(plugin.update).not.toHaveBeenCalled()

    // Larger delta (>= 5%) should send immediately
    clock += 50
    session.update('shrink', 0.25, 'Encoding video…')
    expect(plugin.update).toHaveBeenCalledTimes(1)
    expect(plugin.update).toHaveBeenLastCalledWith({
      title: 'Shrinking video.mp4',
      status: 'Encoding video…',
      progress: 36,
      showNotification: true,
      silentText: 'Shrinking in background…',
    })

    await session.finish('video-fit.mp4', 'File shrunk', 'video-fit.mp4 is ready (2.1 MB)')
    expect(plugin.finish).toHaveBeenCalledWith({
      fileName: 'video-fit.mp4',
      title: 'File shrunk',
      body: 'video-fit.mp4 is ready (2.1 MB)',
      showNotification: true,
    })
  })

  it('does nothing when disabled or on web platform', async () => {
    const plugin = makeMockPlugin()
    const disabledSession = createBackgroundShrinkSession({
      enabled: false,
      showNotification: false,
      title: 'Shrinking a.png',
      silentText: 'Running',
      platform: 'android',
      plugin,
    })

    await disabledSession.start('Reading…')
    disabledSession.update('shrink', 0.5, 'Compressing…')
    await disabledSession.finish('a-fit.png', 'Done', 'Ready')
    expect(plugin.start).not.toHaveBeenCalled()
    expect(plugin.finish).not.toHaveBeenCalled()

    const webSession = createBackgroundShrinkSession({
      enabled: true,
      showNotification: true,
      title: 'Shrinking a.png',
      silentText: 'Running',
      platform: 'web',
      plugin,
    })

    await webSession.start('Reading…')
    await webSession.cancel()
    expect(plugin.start).not.toHaveBeenCalled()
    expect(plugin.cancel).not.toHaveBeenCalled()
  })

  it('does not start foreground service if cancelled while awaiting permission', async () => {
    let resolvePerm!: (val: { granted: boolean }) => void
    const plugin = makeMockPlugin()
    plugin.requestNotificationPermission = vi.fn(
      () =>
        new Promise<{ granted: boolean }>((resolve) => {
          resolvePerm = resolve
        }),
    )

    const session = createBackgroundShrinkSession({
      enabled: true,
      showNotification: true,
      title: 'Shrinking big.mp4',
      silentText: 'Running',
      platform: 'android',
      plugin,
    })

    const startPromise = session.start('Reading…')
    await session.cancel()
    resolvePerm({ granted: true })
    await startPromise

    expect(plugin.cancel).toHaveBeenCalledTimes(1)
    expect(plugin.start).not.toHaveBeenCalled()
  })

  it('allows enabling notifications mid-session via setShowNotification', async () => {
    const plugin = makeMockPlugin()
    const session = createBackgroundShrinkSession({
      enabled: true,
      showNotification: false,
      title: 'Shrinking clip.mp4',
      silentText: 'Running',
      platform: 'android',
      plugin,
    })

    await session.start('Reading…')
    expect(plugin.start).toHaveBeenCalledWith(
      expect.objectContaining({ showNotification: false }),
    )

    session.setShowNotification(true)
    expect(plugin.update).toHaveBeenCalledWith(
      expect.objectContaining({ showNotification: true }),
    )

    await session.finish('clip-fit.mp4', 'File shrunk', 'clip-fit.mp4 is ready (1.2 MB)')
    expect(plugin.finish).toHaveBeenCalledWith(
      expect.objectContaining({ showNotification: true }),
    )
  })
})

describe('notification permission helpers', () => {
  it('checks notification permission without prompting on Android and allows web', async () => {
    const plugin = makeMockPlugin()
    plugin.checkNotificationPermission = vi.fn(async () => ({ granted: false }))

    expect(await checkBackgroundNotificationPermission('android', plugin)).toBe(false)
    expect(plugin.requestNotificationPermission).not.toHaveBeenCalled()
    expect(await checkBackgroundNotificationPermission('web', plugin)).toBe(true)
  })

  it('requests notification permission on Android', async () => {
    const plugin = makeMockPlugin()
    plugin.requestNotificationPermission = vi.fn(async () => ({ granted: false }))

    expect(await requestBackgroundNotificationPermission('android', plugin)).toBe(false)
    expect(plugin.requestNotificationPermission).toHaveBeenCalledTimes(1)
  })
})
