import { zh } from './zh.ts'

/**
 * 文案键：由 `zh` 的键推导。
 * @see zh 文案的唯一来源
 */
export type TranslationKey = keyof typeof zh

// 占位符插值参数：`{name}` 会被同名参数替换
export type TranslationParams = Record<string, string | number>

// 一条可渲染的提示：文案键 + 可选插值参数
export type TranslationMessage = {
  // 文案键，唯一来源是 `zh`
  key: TranslationKey
  // `{name}` 插值参数
  params?: TranslationParams
}

/**
 * Translation
 * - 只有中文一种语言；`{name}` 占位符按 params 替换，缺参时保留原样，避免渲染出 undefined
 */
export function t(key: TranslationKey, params?: TranslationParams): string {
  return zh[key].replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params?.[name]
    return typeof value === 'string' || typeof value === 'number' ? String(value) : placeholder
  })
}
