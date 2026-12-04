export function campaignShortCode(query: string) {
  return /^(?:(?:https?:\/\/[^/]+)?\/?s\/)?([1-9A-HJ-NP-Za-km-z]{6})\/?$/.exec(query)?.[1];
}
