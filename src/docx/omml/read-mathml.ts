export type MathNode =
  | {
      readonly name: string
      readonly attrs: Readonly<Record<string, string>>
      readonly children: readonly MathNode[]
    }
  | { readonly text: string }

type Element = { name: string; attrs: Record<string, string>; children: MathNode[] }

const TOKENS = new Set(['mi', 'mn', 'mo', 'mtext', 'ms', 'mspace'])
const NOTES = new Set(['annotation', 'annotation-xml'])
const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
const NAME = '[A-Za-z_][\\w.:-]*'
const ATTR = new RegExp(`\\s+(${NAME})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'y')
const OPEN_END = /\s*(\/?)>/y

function decode(raw: string): string | null {
  if (/&(?!(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);)/.test(raw)) return null
  let bad = false
  const out = raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);/g, (_, body: string) => {
    let code: number | undefined
    if (body.startsWith('#x')) code = parseInt(body.slice(2), 16)
    else if (body.startsWith('#')) code = parseInt(body.slice(1), 10)
    else if (body in NAMED) return NAMED[body]
    if (code === undefined || code > 0x10ffff) {
      bad = true
      return ''
    }
    return String.fromCodePoint(code)
  })
  return bad ? null : out
}

function readAttrs(xml: string, from: number): { attrs: Record<string, string>; end: number; selfClosing: boolean } | null {
  const attrs: Record<string, string> = {}
  let at = from
  for (;;) {
    ATTR.lastIndex = at
    const attr = ATTR.exec(xml)
    if (!attr) break
    const value = decode(attr[2] ?? attr[3] ?? '')
    if (value === null || attr[1] in attrs) return null
    attrs[attr[1]] = value
    at = ATTR.lastIndex
  }
  OPEN_END.lastIndex = at
  const close = OPEN_END.exec(xml)
  return close ? { attrs, end: OPEN_END.lastIndex, selfClosing: close[1] === '/' } : null
}

export function readMathml(xml: string): MathNode | null {
  const stack: Element[] = []
  let root: Element | null = null
  let pos = 0

  while (pos < xml.length) {
    const lt = xml.indexOf('<', pos)
    const raw = xml.slice(pos, lt === -1 ? xml.length : lt)
    if (raw !== '') {
      const top = stack[stack.length - 1]
      if (!top) {
        if (raw.trim() !== '') return null
      } else if (TOKENS.has(top.name)) {
        const text = decode(raw)
        if (text === null) return null
        top.children.push({ text })
      } else if (!NOTES.has(top.name) && raw.trim() !== '') {
        return null
      }
    }
    if (lt === -1) break
    pos = lt

    if (xml.startsWith('<!--', pos)) {
      const end = xml.indexOf('-->', pos + 4)
      if (end === -1) return null
      pos = end + 3
      continue
    }

    const closing = /^<\/(\S+?)\s*>/.exec(xml.slice(pos, pos + 200))
    if (closing) {
      const top = stack.pop()
      if (!top || top.name !== closing[1]) return null
      if (stack.length === 0) root = top
      pos += closing[0].length
      continue
    }

    const open = new RegExp(`<(${NAME})`, 'y')
    open.lastIndex = pos
    const head = open.exec(xml)
    if (!head) return null
    const parsed = readAttrs(xml, open.lastIndex)
    if (!parsed) return null
    pos = parsed.end

    const name = head[1]
    const element: Element = { name, attrs: parsed.attrs, children: [] }
    const parent = stack[stack.length - 1]
    const detached = NOTES.has(name) || (parent !== undefined && NOTES.has(parent.name))
    if (parent) {
      if (!detached) parent.children.push(element)
    } else if (root || name !== 'math') {
      return null
    }
    if (!parsed.selfClosing) stack.push(element)
    else if (!parent) root = element
  }

  return stack.length === 0 && root ? root : null
}
