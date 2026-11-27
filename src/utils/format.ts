/*
 * 格式化
 * */

/**
 * 使用 "0" 从开头填充
 * @param value
 * @param length
 */
function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}

/**
 * 转换为日期对象
 * @param value
 */
function toDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 拼接日期的年月数值为字符串
 * @param value
 * @return `xxxx-xx` | null
 */
export function monthKey(value: string | number | Date): string | null {
  const date = toDate(value)
  return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}` : null
}
