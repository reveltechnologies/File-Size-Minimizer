import { DEFAULT_OPTIONS, type CompressOptions, type ImageFormat } from '@revel/core'
import { clampHistoryLimit, DEFAULT_HISTORY_LIMIT } from './historyStore'
import { AVAILABLE_LOCALES, detectDeviceLanguage, type TranslationKey } from './i18n'

export type ThemeId = 'dark-green' | 'dark-slate' | 'oled' | 'light-green' | 'light'
export type DefaultPhotoFormat = 'auto' | ImageFormat
export type OutputLocationMode = 'same' | 'ask' | 'fixed'

export interface AppSettings {
  language: string
  theme: ThemeId
  options: CompressOptions
  defaultPhotoFormat: DefaultPhotoFormat
  rememberHistory: boolean
  historyLimit: number
  outputLocationMode: OutputLocationMode
  fixedFolderName: string
  filePrefix: string
  fileSuffix: string
  workInBackground: boolean
  backgroundNotifications: boolean
}

const STORAGE_KEY = 'fsm.settings.v1'

export function createDefaultSettings(): AppSettings {
  return {
    language: detectDeviceLanguage(),
    theme: 'dark-slate',
    options: { ...DEFAULT_OPTIONS },
    defaultPhotoFormat: 'auto',
    rememberHistory: true,
    historyLimit: DEFAULT_HISTORY_LIMIT,
    outputLocationMode: 'same',
    fixedFolderName: 'Downloads',
    filePrefix: '',
    fileSuffix: '-fit',
    workInBackground: true,
    backgroundNotifications: true,
  }
}

export const THEMES: {
  id: ThemeId
  labelKey: TranslationKey
  isDark: boolean
  swatch: string
  shellColor: string
}[] = [
  {
    id: 'dark-slate',
    labelKey: 'settings.theme.dark-slate',
    isDark: true,
    swatch: '#222428',
    shellColor: '#18191c',
  },
  {
    id: 'dark-green',
    labelKey: 'settings.theme.dark-green',
    isDark: true,
    swatch: '#1a231f',
    shellColor: '#121916',
  },
  {
    id: 'oled',
    labelKey: 'settings.theme.oled',
    isDark: true,
    swatch: '#000000',
    shellColor: '#000000',
  },
  {
    id: 'light',
    labelKey: 'settings.theme.light',
    isDark: false,
    swatch: '#ffffff',
    shellColor: '#ffffff',
  },
  {
    id: 'light-green',
    labelKey: 'settings.theme.light-green',
    isDark: false,
    swatch: '#e8efe9',
    shellColor: '#f7faf8',
  },
]

export function applyNaming(
  inputFileName: string,
  engineOutputName: string,
  prefix: string,
  suffix: string,
): string {
  const cleanPrefix = prefix.replace(/[\\/:*?"<>|]/g, '')
  const cleanSuffix = suffix.replace(/[\\/:*?"<>|]/g, '')
  const inDot = inputFileName.lastIndexOf('.')
  const base = inDot > 0 ? inputFileName.slice(0, inDot) : inputFileName || 'file'

  if (engineOutputName.toLowerCase().endsWith('.gz')) {
    const inExt = inDot > 0 ? inputFileName.slice(inDot + 1) : ''
    return `${cleanPrefix}${base}${cleanSuffix}${inExt ? `.${inExt}` : ''}.gz`
  }

  const outDot = engineOutputName.lastIndexOf('.')
  const ext = outDot > 0 ? engineOutputName.slice(outDot + 1) : 'bin'
  return `${cleanPrefix}${base}${cleanSuffix}.${ext}`
}

export function loadSettings(): AppSettings {
  const defaults = createDefaultSettings()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    const validLanguage =
      typeof parsed.language === 'string' &&
      AVAILABLE_LOCALES.some((l) => l.code === parsed.language)
        ? parsed.language
        : defaults.language
    const validTheme = THEMES.some((t) => t.id === parsed.theme)
      ? (parsed.theme as ThemeId)
      : defaults.theme
    const validPhotoFormat: DefaultPhotoFormat =
      parsed.defaultPhotoFormat === 'jpeg' ||
      parsed.defaultPhotoFormat === 'webp' ||
      parsed.defaultPhotoFormat === 'png' ||
      parsed.defaultPhotoFormat === 'auto'
        ? parsed.defaultPhotoFormat
        : defaults.defaultPhotoFormat
    const validLocationMode: OutputLocationMode =
      parsed.outputLocationMode === 'ask' ||
      parsed.outputLocationMode === 'fixed' ||
      parsed.outputLocationMode === 'same'
        ? parsed.outputLocationMode
        : defaults.outputLocationMode
    const videoMaxHeight =
      parsed.options?.videoMaxHeight === 0 ||
      parsed.options?.videoMaxHeight === 1080 ||
      parsed.options?.videoMaxHeight === 720 ||
      parsed.options?.videoMaxHeight === 480 ||
      parsed.options?.videoMaxHeight === 360 ||
      parsed.options?.videoMaxHeight === 240
        ? parsed.options.videoMaxHeight
        : null
    const videoAudioKbps =
      parsed.options?.videoAudioKbps === 128 ||
      parsed.options?.videoAudioKbps === 64 ||
      parsed.options?.videoAudioKbps === 0
        ? parsed.options.videoAudioKbps
        : undefined
    const muteAudio =
      videoAudioKbps === 0
        ? true
        : typeof parsed.options?.muteAudio === 'boolean'
          ? parsed.options.muteAudio
          : DEFAULT_OPTIONS.muteAudio

    return {
      language: validLanguage,
      theme: validTheme,
      options: {
        stripHiddenData:
          typeof parsed.options?.stripHiddenData === 'boolean'
            ? parsed.options.stripHiddenData
            : DEFAULT_OPTIONS.stripHiddenData,
        smartOptimize:
          typeof parsed.options?.smartOptimize === 'boolean'
            ? parsed.options.smartOptimize
            : DEFAULT_OPTIONS.smartOptimize,
        muteAudio,
        videoMaxHeight,
        ...(videoAudioKbps !== undefined ? { videoAudioKbps } : {}),
      },
      defaultPhotoFormat: validPhotoFormat,
      rememberHistory:
        typeof parsed.rememberHistory === 'boolean'
          ? parsed.rememberHistory
          : defaults.rememberHistory,
      historyLimit:
        typeof parsed.historyLimit === 'number'
          ? clampHistoryLimit(parsed.historyLimit)
          : defaults.historyLimit,
      outputLocationMode: validLocationMode,
      fixedFolderName:
        typeof parsed.fixedFolderName === 'string' && parsed.fixedFolderName.trim()
          ? parsed.fixedFolderName
          : defaults.fixedFolderName,
      filePrefix:
        typeof parsed.filePrefix === 'string' ? parsed.filePrefix : defaults.filePrefix,
      fileSuffix:
        typeof parsed.fileSuffix === 'string' ? parsed.fileSuffix : defaults.fileSuffix,
      workInBackground:
        typeof parsed.workInBackground === 'boolean'
          ? parsed.workInBackground
          : defaults.workInBackground,
      backgroundNotifications:
        typeof parsed.backgroundNotifications === 'boolean'
          ? parsed.backgroundNotifications
          : defaults.backgroundNotifications,
    }
  } catch {
    return defaults
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage quota errors in restricted webviews.
  }
}
