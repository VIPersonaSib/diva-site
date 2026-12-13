#!/usr/bin/env python3
"""
Генерирует ops/seed-content.sql из встроенных (fallback) данных сайта.

Зачем: при пустой базе сайт показывает тексты, зашитые в код, а в админке
их нет — заказчик не может их править. Этот SQL переносит те же тексты в базу.
Каждая таблица заполняется ТОЛЬКО если она пустая — повторный запуск
ничего не перезапишет.

Запуск (из корня репозитория): python3 ops/scripts/gen-seed-content.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEC = ROOT / "web" / "src" / "components" / "sections"


def read(name: str) -> str:
    return (SEC / name).read_text(encoding="utf-8")


def block(src: str, const_name: str) -> str:
    """Текст массива/объекта после `const <name>` до закрывающей скобки."""
    start = src.index(f"const {const_name}")
    eq = src.index("=", start)  # пропускаем аннотацию типа вида `: Stat[]`
    open_pos = min(p for p in (src.find("[", eq), src.find("{", eq)) if p != -1)
    opener = src[open_pos]
    closer = "]" if opener == "[" else "}"
    depth = 0
    for i in range(open_pos, len(src)):
        if src[i] == opener:
            depth += 1
        elif src[i] == closer:
            depth -= 1
            if depth == 0:
                return src[open_pos : i + 1]
    raise ValueError(const_name)


STR = r"'((?:[^'\\]|\\.)*)'"


def objects(arr: str) -> list[str]:
    """Разбивает массив на объекты верхнего уровня { ... }."""
    out, depth, cur = [], 0, None
    for i, ch in enumerate(arr):
        if ch == "{":
            if depth == 0:
                cur = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                out.append(arr[cur : i + 1])
    return out


def field(obj: str, name: str, default=None):
    m = re.search(rf"\b{name}:\s*{STR}", obj)
    return m.group(1).replace("\\'", "'") if m else default


def num(obj: str, name: str, default=None):
    m = re.search(rf"\b{name}:\s*(-?\d+)", obj)
    return int(m.group(1)) if m else default


def str_list(obj: str, name: str) -> list[str]:
    m = re.search(rf"\b{name}:\s*\[(.*?)\]", obj, re.S)
    return [s.replace("\\'", "'") for s in re.findall(STR, m.group(1))] if m else []


def q(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def qj(v) -> str:
    return q(json.dumps(v, ensure_ascii=False)) + "::jsonb"


def insert(table: str, cols: list[str], rows: list[list[str]]) -> str:
    values = ",\n  ".join("(" + ", ".join(r) + ")" for r in rows)
    return (
        f"-- {table}: {len(rows)} шт.\n"
        f"INSERT INTO {table} ({', '.join(cols)})\n"
        f"SELECT * FROM (VALUES\n  {values}\n) AS v({', '.join(cols)})\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM {table});\n"
    )


parts = []

# --- Главный экран -----------------------------------------------------------
hero = block(read("hero.tsx"), "FALLBACK_HERO")
parts.append(insert(
    "hero_configs",
    ["key", "headline", "subheadline", "cta_text", "badges", "stat_number", "stat_label"],
    [[q("main"),
      q(field(hero, "headline").replace("\\n", "\n")),
      q(re.search(r"subheadline:\s*" + STR, hero, re.S).group(1)),
      q(field(hero, "ctaText")),
      qj(str_list(hero, "badges")),
      q(field(hero, "statNumber")),
      q(field(hero, "statLabel"))]],
))

# --- Цифры и «доверие» -------------------------------------------------------
ts = read("trust-strip.tsx")
stat_keys = ["years_experience", "clients", "grants", "deadline_success", "team", "satisfaction"]
stats = objects(block(ts, "fallbackStats"))
parts.append(insert(
    "site_statistics",
    ["key", "value", "suffix", "label", "caption", "sort_order"],
    [[q(stat_keys[i]), q(num(o, "to")), q(field(o, "suffix")), q(field(o, "label")),
      q(field(o, "caption")), q(i)] for i, o in enumerate(stats)],
))
pillars = objects(block(ts, "fallbackPillars"))
parts.append(insert(
    "trust_pillars",
    ["number", "title", "content", "hue", "sort_order"],
    [[q(field(o, "num")), q(field(o, "title")), q(field(o, "text")), q(num(o, "hueA")), q(i)]
     for i, o in enumerate(pillars)],
))

# --- Тарифы ------------------------------------------------------------------
sv = read("services.tsx")
tax_by_icon = {"Lightning": ("АУСН", "ausn"), "Rocket": ("УСН-Д", "usn"), "Buildings": ("ОСН", "osn")}
hd = (SEC / "header.tsx").read_text(encoding="utf-8")
menu_desc = {re.search(r"Icon:\s*(\w+)", o).group(1): field(o, "desc")
             for o in objects(block(hd, "FALLBACK_SERVICES"))}
rows = []
for i, o in enumerate(objects(block(sv, "fallbackNormalServices"))):
    icon = re.search(r"icon:\s*'(\w+)'", o).group(1)
    tax, slug = tax_by_icon[icon]
    rows.append([q(field(o, "title")), q(slug), q(tax),
                 q(int(field(o, "price").replace(" ", ""))), qj(str_list(o, "items")),
                 q(menu_desc.get(icon)), q(False), q(icon), q(i)])
fsi = block(sv, "fallbackFsiService")
rows.append([q(field(fsi, "title")), q("fsi"), q("ФСИ"),
             q(int(field(fsi, "price").replace(" ", ""))), qj(str_list(fsi, "items")),
             q(menu_desc.get("Trophy")), q(True), q("Trophy"), q(len(rows))])
parts.append(insert(
    "services",
    ["title", "slug", "tax_system", "base_price", "includes", "target_audience", "is_highlighted", "key", "sort_order"],
    rows,
))

# --- Кейсы -------------------------------------------------------------------
# Результат хранится как «цифра | подпись» — сайт делит его по «|».
cs = read("cases.tsx")
rows = []
for i, o in enumerate(objects(block(cs, "fallbackCases"))):
    rows.append([q(field(o, "name")), q(f"case-{i + 1}"), q(field(o, "name")),
                 qj([field(o, "niche")]), q(field(o, "did")),
                 q(f"{field(o, 'metric')} | {field(o, 'metricLabel')}"), q(i)])
parts.append(insert(
    "case_studies",
    ["title", "slug", "client_name", "tags", "task", "result", "sort_order"],
    rows,
))

# --- Отзывы ------------------------------------------------------------------
tm = read("testimonials.tsx")
parts.append(insert(
    "reviews",
    ["author_name", "text", "source", "source_url", "rating", "sort_order"],
    [[q(field(o, "name")), q(field(o, "text")), q("ВКонтакте"), q(field(o, "vkUrl")), q(5), q(i)]
     for i, o in enumerate(objects(block(tm, "fallbackTestimonials")))],
))

# --- Видео и соцсети ---------------------------------------------------------
ct = read("content.tsx")
rows = []
for i, o in enumerate(objects(block(ct, "fallbackVideos"))):
    rows.append([q(field(o, "title")), q(field(o, "videoId")), q(field(o, "channel")),
                 q(field(o, "description")), q(int(field(o, "views"))),
                 q(field(o, "duration")), q(field(o, "cover")), q(i)])
parts.append(insert(
    "videos",
    ["title", "video_id", "platform", "description", "views", "duration", "thumbnail_url", "sort_order"],
    rows,
))
platform_by_icon = {"vk": "vk", "tg": "telegram", "youtube": "youtube", "rutube": "rutube"}
parts.append(insert(
    "social_links",
    ["platform", "label", "href", "action_text", "sort_order"],
    [[q(platform_by_icon[field(o, "icon")]), q(field(o, "label")), q(field(o, "href")),
      q(field(o, "action")), q(i)]
     for i, o in enumerate(objects(block(ct, "fallbackSocialLinks")))],
))

# --- Меню шапки --------------------------------------------------------------
parts.append(insert(
    "navigation_items",
    ["label", "href", "type", "sort_order"],
    [[q(field(o, "label")), q(field(o, "href")), q("nav"), q(i)]
     for i, o in enumerate(objects(block(hd, "FALLBACK_NAV")))],
))

# --- Подвал ------------------------------------------------------------------
ft = read("footer.tsx")
fb = block(ft, "FALLBACK_FOOTER")
cols = []
for title, const in (("Услуги", "servicesLinks"), ("Компания", "companyLinks"), ("Документы", "docsLinks")):
    links = [{"label": field(o, "label"), "href": field(o, "href")} for o in objects(block(ft, const))]
    cols.append({"title": title, "links": links})
parts.append(insert(
    "footer_configs",
    ["key", "email", "phones", "address", "work_hours", "legal_info", "copyright", "nav_columns"],
    [[q("main"), q(field(fb, "email")), qj(str_list(fb, "phones")), q(field(fb, "address")),
      q(field(fb, "workHours")), q(field(fb, "legalInfo")), q(field(fb, "copyright")), qj(cols)]],
))

header = (
    "-- Сгенерировано ops/scripts/gen-seed-content.py — не править руками.\n"
    "-- Переносит встроенные тексты сайта в базу, чтобы их можно было менять в админке.\n"
    "-- Каждая таблица заполняется только если она пустая.\n"
    "BEGIN;\n\n"
)
sql = header + "\n".join(parts) + "\nCOMMIT;\n"
out = ROOT / "ops" / "seed-content.sql"
out.write_text(sql, encoding="utf-8")
print(f"OK: {out.relative_to(ROOT)} ({len(sql)} байт)", file=sys.stderr)
