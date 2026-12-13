/**
 * /blog — список статей из админки (раздел «Статьи»).
 * Данные читаются из БД при каждом заходе, поэтому новая статья видна сразу
 * после сохранения в админке.
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { getServerArticles } from '@/lib/server-cms'
import { getMediaUrl } from '@/lib/cms'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Статьи — ДИВА, бухгалтерия для стартапов',
  description: 'Статьи о бухгалтерии стартапов, налогах и отчётности по грантам ФСИ от команды ДИВА.',
  alternates: { canonical: '/blog' },
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

export default async function BlogPage() {
  const articles = await getServerArticles()

  return (
    <section className="relative isolate min-h-[70vh] overflow-hidden bg-aurora-dark px-4 pb-24 pt-16 text-white noise-overlay sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brand-soft">Блог</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Статьи</h1>
        <p className="mt-4 max-w-2xl text-white/60">
          Разборы по бухгалтерии, налогам и отчётности по грантам ФСИ.
        </p>

        {articles.length === 0 ? (
          <p className="mt-16 rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center text-white/55">
            Статей пока нет — загляните позже.
          </p>
        ) : (
          <ul className="mt-12 grid gap-6 sm:grid-cols-2">
            {articles.map((a) => {
              const cover = getMediaUrl(a.coverUrl)
              return (
                <li key={a.id}>
                  <Link
                    href={`/blog/${encodeURIComponent(a.slug)}`}
                    className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] transition hover:border-brand-soft/40 hover:bg-white/[0.07]"
                  >
                    {cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                    )}
                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-white/45">
                        <span className="rounded-full bg-brand-soft/15 px-2.5 py-1 text-brand-soft">{a.category}</span>
                        <span>{formatDate(a.createdAt)}</span>
                        <span>· {a.readingMinutes} мин</span>
                      </div>
                      <h2 className="mt-4 font-display text-xl font-bold leading-snug text-white group-hover:text-brand-soft">
                        {a.title}
                      </h2>
                      {a.excerpt && <p className="mt-3 text-[15px] leading-relaxed text-white/60">{a.excerpt}</p>}
                      <span className="mt-auto pt-5 font-mono text-[12px] font-semibold text-brand-soft">Читать →</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
