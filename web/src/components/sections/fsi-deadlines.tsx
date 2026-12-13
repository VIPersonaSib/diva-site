'use client'

/**
 * «Ближайшие дедлайны» в карточке тарифа ФСИ.
 * Данные — раздел «Дедлайны ФСИ» в админке. Прошедшие даты не показываются
 * (проверка по текущей дате посетителя), блок скрыт, если ближайших дедлайнов нет.
 */

import { useEffect, useState } from 'react'
import { CalendarBlank, ArrowUpRight } from '@phosphor-icons/react'
import { getUpcomingFsiDeadlines, type FsiDeadline } from '@/lib/cms'

const SHOW = 3

function startOfToday(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))
}

function daysLeft(value: string | Date): number {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - startOfToday()) / 86_400_000)
}

function daysLabel(n: number): string {
  if (n === 0) return 'сегодня'
  const mod10 = n % 10
  const mod100 = n % 100
  const word = mod10 === 1 && mod100 !== 11 ? 'день'
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'дня'
    : 'дней'
  return `через ${n} ${word}`
}

function safeUrl(url: string | null | undefined): string | null {
  return url && /^https?:\/\//i.test(url.trim()) ? url.trim() : null
}

export function FsiDeadlines() {
  const [items, setItems] = useState<FsiDeadline[]>([])

  useEffect(() => {
    let alive = true
    getUpcomingFsiDeadlines(50)
      .then((rows) => {
        if (!alive) return
        const today = startOfToday()
        setItems(
          rows
            .filter((r) => new Date(r.deadlineDate).getTime() >= today)
            .sort((a, b) => new Date(a.deadlineDate).getTime() - new Date(b.deadlineDate).getTime())
            .slice(0, SHOW),
        )
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <h4 className="mb-3 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand-accent">
        <CalendarBlank weight="duotone" className="h-3.5 w-3.5" />
        Ближайшие дедлайны ФСИ
      </h4>
      <ul className="flex flex-col gap-3">
        {items.map((d) => {
          const url = safeUrl(d.url)
          const left = daysLeft(d.deadlineDate)
          const title = (
            <>
              <span className="font-display text-[14px] font-semibold text-white">{d.title}</span>
              {url && <ArrowUpRight weight="bold" className="ml-1 inline h-3 w-3 text-white/40" />}
            </>
          )
          return (
            <li key={d.id} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="transition hover:text-brand-soft">{title}</a>
                ) : title}
                <p className="mt-0.5 text-[12px] text-white/45">
                  {[d.grantType, d.stage].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-[12px] font-semibold tabular-nums text-white">{formatDate(d.deadlineDate)}</p>
                <p className={left <= 7 ? 'font-mono text-[11px] text-brand-accent' : 'font-mono text-[11px] text-white/40'}>
                  {daysLabel(left)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
