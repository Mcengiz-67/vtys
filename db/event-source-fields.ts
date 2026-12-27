import { decodeHTML } from 'entities'

export const missingDescription = 'Açıklama kaynakta yayımlanmadı.'

export function plainText(html: string | null | undefined) {
  const text = (html ?? '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]*>/g, '')
  return decodeHTML(text).replace(/[\t\r \u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function statedFee(description: string) {
  const matches = [...description.toLocaleLowerCase('tr').matchAll(/(?:^|\n)(?:bilet fiyatı|bilet ücreti|giriş ücreti|etkinlik ücreti)\s*:\s*(\d{1,8}(?:[,.]\d{1,2})?)\s*(?:tl|₺)(?=\s*(?:\n|$))/g)]
  if (matches.length !== 1) return null
  return Number(matches[0][1].replace(',', '.'))
}
