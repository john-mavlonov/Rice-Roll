export function getTwoGisSearchUrl(address: string) {
  return `https://2gis.ru/search/${encodeURIComponent(address.trim())}`
}
