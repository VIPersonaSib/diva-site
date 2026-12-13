'use client'

/**
 * Контакты для шапки (мобильное меню) и окна консультации.
 * Телефон — первый номер из «Подвал» в админке, Telegram — запись
 * с платформой telegram из «Соцсети». Пока данные не пришли или их нет —
 * показываются прежние контакты из кода.
 */

import { useEffect, useState } from 'react'
import { getFooterConfig, getSocialLinks } from '@/lib/cms'

export type SiteContacts = {
  phone: string
  phoneHref: string
  telegramHref: string
  telegramLabel: string
}

const FALLBACK_CONTACTS: SiteContacts = {
  phone: '+7 996 636-69-71',
  phoneHref: 'tel:+79966366971',
  telegramHref: 'https://t.me/diva_accounting',
  telegramLabel: '@diva_accounting',
}

function telegramLabelFromHref(href: string): string {
  const m = href.match(/t\.me\/([A-Za-z0-9_]+)/)
  return m ? `@${m[1]}` : 'Telegram'
}

// Один запрос на страницу, даже если хук используют несколько компонентов.
let cache: Promise<SiteContacts> | null = null

function loadContacts(): Promise<SiteContacts> {
  if (!cache) {
    cache = Promise.all([getFooterConfig(), getSocialLinks()])
      .then(([footer, socials]) => {
        const phone = Array.isArray(footer?.phones) && footer.phones[0]
          ? String(footer.phones[0])
          : FALLBACK_CONTACTS.phone
        const tg = socials.find((s) => s.platform === 'telegram')
        return {
          phone,
          phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
          telegramHref: tg?.href || FALLBACK_CONTACTS.telegramHref,
          telegramLabel: tg?.href ? telegramLabelFromHref(tg.href) : FALLBACK_CONTACTS.telegramLabel,
        }
      })
      .catch(() => FALLBACK_CONTACTS)
  }
  return cache
}

export function useSiteContacts(): SiteContacts {
  const [contacts, setContacts] = useState<SiteContacts>(FALLBACK_CONTACTS)
  useEffect(() => {
    let alive = true
    loadContacts().then((c) => { if (alive) setContacts(c) })
    return () => { alive = false }
  }, [])
  return contacts
}
