/**
 * Простой и безопасный рендер текста статьи (поле «Текст» в админке).
 *
 * Поддерживается: пустая строка — новый абзац; `## ` и `### ` — подзаголовки;
 * `- ` или `* ` — список; `1. ` — нумерованный список; `> ` — цитата;
 * **жирный**, *курсив*, [текст](https://ссылка).
 * HTML из текста не выполняется — всё выводится как текст, поэтому
 * случайно вставленный код не сломает страницу.
 */

import type { ReactNode } from 'react'

// ─── Строчная разметка ────────────────────────────────────────────────────────

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g

function safeHref(href: string): string | null {
  const h = href.trim()
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(h)) return h
  return null
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0
    if (idx > last) out.push(text.slice(last, idx))
    const token = m[0]
    const key = `${keyPrefix}-${i++}`
    if (token.startsWith('**')) {
      out.push(<strong key={key} className="font-semibold text-white">{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)
      const href = lm?.[2] ? safeHref(lm[2]) : null
      if (lm && href) {
        const external = /^https?:\/\//i.test(href)
        out.push(
          <a
            key={key}
            href={href}
            className="text-brand-soft underline decoration-brand-soft/40 underline-offset-4 transition hover:text-white"
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {lm[1]}
          </a>,
        )
      } else {
        out.push(token)
      }
    } else {
      out.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    last = idx + token.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// ─── Блоки ────────────────────────────────────────────────────────────────────

type Block =
  | { kind: 'h2' | 'h3' | 'p' | 'quote'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let para: string[] = []

  const flushPara = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
    para = []
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { flushPara(); continue }

    const h = line.match(/^(#{2,3})\s+(.*)$/)
    if (h) { flushPara(); blocks.push({ kind: (h[1] ?? '').length === 2 ? 'h2' : 'h3', text: h[2] ?? '' }); continue }
    // «# Заголовок» внутри статьи показываем как подзаголовок h2 — h1 у страницы один.
    const h1 = line.match(/^#\s+(.*)$/)
    if (h1) { flushPara(); blocks.push({ kind: 'h2', text: h1[1] ?? '' }); continue }

    const ul = line.match(/^[-*•]\s+(.*)$/)
    const ol = line.match(/^\d+[.)]\s+(.*)$/)
    if (ul || ol) {
      flushPara()
      const kind = ul ? 'ul' : 'ol'
      const item = (ul ?? ol)?.[1] ?? ''
      const prev = blocks[blocks.length - 1]
      if (prev && prev.kind === kind) prev.items.push(item)
      else blocks.push({ kind, items: [item] })
      continue
    }

    const q = line.match(/^>\s?(.*)$/)
    if (q) { flushPara(); blocks.push({ kind: 'quote', text: q[1] ?? '' }); continue }

    para.push(line)
  }
  flushPara()
  return blocks
}

export function Markdown({ text }: { text: string }) {
  const blocks = parseBlocks(text)
  return (
    <div className="space-y-5 text-[17px] leading-relaxed text-white/75">
      {blocks.map((b, i) => {
        const k = `b${i}`
        switch (b.kind) {
          case 'h2':
            return <h2 key={k} className="pt-4 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{renderInline(b.text, k)}</h2>
          case 'h3':
            return <h3 key={k} className="pt-2 font-display text-xl font-semibold text-white">{renderInline(b.text, k)}</h3>
          case 'quote':
            return <blockquote key={k} className="border-l-2 border-brand-soft/60 pl-4 italic text-white/65">{renderInline(b.text, k)}</blockquote>
          case 'ul':
            return (
              <ul key={k} className="list-disc space-y-2 pl-6 marker:text-brand-soft">
                {b.items.map((it, j) => <li key={j}>{renderInline(it, `${k}-${j}`)}</li>)}
              </ul>
            )
          case 'ol':
            return (
              <ol key={k} className="list-decimal space-y-2 pl-6 marker:text-brand-soft">
                {b.items.map((it, j) => <li key={j}>{renderInline(it, `${k}-${j}`)}</li>)}
              </ol>
            )
          default:
            return <p key={k}>{renderInline(b.text, k)}</p>
        }
      })}
    </div>
  )
}
