import { connectionAccessor } from '@/assembly/connections'
import { useStorage } from '@/composables/use-storage'
import type { Connection } from '@/types'

export type GgRuleFile = { tag: string; count: number }

export const ggRulesApi = useStorage<string>('config/gg-rules-api', '')
export const ggRulesToken = useStorage<string>('config/gg-rules-token', '')
export const ggRulesLastTag = useStorage<string>('config/gg-rules-last-tag', '')

// Same host as the dashboard, served by the router's uhttpd (gg package).
export const defaultGgRulesApi = () => {
  if (typeof window === 'undefined' || !window.location?.hostname) return ''
  return `${window.location.protocol}//${window.location.hostname}/cgi-bin/gg-rules`
}

export const resolvedGgRulesApi = () =>
  (ggRulesApi.value || '').trim().replace(/\/+$/, '') || defaultGgRulesApi()

const readJson = async (res: Response) => {
  try {
    return await res.json()
  } catch {
    return null
  }
}

export const listGgRules = async (): Promise<GgRuleFile[]> => {
  const api = resolvedGgRulesApi()
  if (!api) throw new Error('GG API address is not set')

  const res = await fetch(`${api}?token=${encodeURIComponent(ggRulesToken.value || '')}`, {
    cache: 'no-store',
  })
  const data = await readJson(res)
  if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`)

  return (data.rules ?? []) as GgRuleFile[]
}

export const addGgRule = async (tag: string, domain: string): Promise<{ added: boolean }> => {
  const api = resolvedGgRulesApi()
  if (!api) throw new Error('GG API address is not set')

  const res = await fetch(api, {
    method: 'POST',
    // text/plain keeps this a CORS simple request, the endpoint parses JSON regardless
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token: ggRulesToken.value || '', tag, domain }),
  })
  const data = await readJson(res)
  if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`)

  return { added: data.added !== false }
}

// The hostname of a connection that can go into a domain_suffix rule, or '' when
// it has none or is an IP address instead.
export const getRuleHostname = (connection: Connection) => {
  let host = (connectionAccessor().hostname(connection) || '').trim().toLowerCase()
  if (host.endsWith('.')) host = host.slice(0, -1)
  if (!host || host.includes(':') || /^[0-9.]+$/.test(host)) return ''
  return host
}

const guessMatchers: Array<[RegExp, RegExp]> = [
  [/direct|直连/, /direct/i],
  [/dns/, /dns/i],
  [/proxy|节点|默认/, /proxy/i],
]

// Prefer the last used rule file, then a file whose name fits the outbound or
// the matched rule of the connection, then the first one.
export const guessGgRuleTag = (files: GgRuleFile[], connection: Connection) => {
  const tags = files.map((file) => file.tag)
  if (ggRulesLastTag.value && tags.includes(ggRulesLastTag.value)) return ggRulesLastTag.value

  const accessor = connectionAccessor()
  const hint = [...accessor.chains(connection), accessor.rule(connection) || '']
    .join(' ')
    .toLowerCase()

  for (const [content, tag] of guessMatchers) {
    if (!content.test(hint)) continue
    const matched = tags.find((value) => tag.test(value))
    if (matched) return matched
  }

  return tags[0] ?? ''
}
