/**
 * /blog/<адрес> — страница статьи. SEO-заголовок и описание берутся из полей
 * «SEO Title» / «SEO Description» в админке, если они заполнены, иначе —
 * из заголовка и краткого описания статьи.
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getServerArticleBySlug } from '@/lib/server-cms'
import { getMediaUrl } from '@/lib/cms'
import { Markdown } from '@/components/blog/markdown'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const a = await getServerArticleBySlug(decodeURIComponent(slug))
  if (!a) return { title: 'Статья не найдена — ДИВА' }
  const title = a.seoTitle?.trim() || `${a.title} — ДИВА`
  const description = a.seoDescription?.trim() || a.excerpt?.trim() || undefined
  const cover = getMediaUrl(a.coverUrl)
  return {
    title,
    description,
    alternates: { canonical: `/blog/${a.slug}` },
    openGraph: {
      type: 'article',
      title,
      description,
      ...(cover ? { images: [cover] } : {}),
    },
  }
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params
  const a = await getServerArticleBySlug(decodeURIComponent(slug))
  if (!a) notFound()
  const cover = getMediaUrl(a.coverUrl)

  return (
    <article className="relative isolate min-h-[70vh] overflow-hidden bg-aurora-dark px-4 pb-24 pt-16 text-white noise-overlay sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-3xl">
        <Link href="/blog" className="font-mono text-[12px] text-white/50 transition hover:text-brand-soft">
          ← Все статьи
        </Link>
        <div className="mt-6 flex flex-wrap items-center gap-2 font-mono text-[11px] text-white/45">
          <span className="rounded-full bg-brand-soft/15 px-2.5 py-1 text-brand-soft">{a.category}</span>
          <span>{formatDate(a.createdAt)}</span>
          <span>· {a.readingMinutes} мин чтения</span>
        </div>
        <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-[-0.02em] sm:text-5xl">{a.title}</h1>
        {a.excerpt && <p className="mt-5 text-lg leading-relaxed text-white/65">{a.excerpt}</p>}
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="mt-10 aspect-[16/9] w-full rounded-3xl object-cover" />
        )}
        <div className="mt-10">
          <Markdown text={a.body ?? ''} />
        </div>
      </div>
    </article>
  )
}
