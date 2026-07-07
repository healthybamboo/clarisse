# Clarisse — Requirements & Phasing Notes

Living notes for the Clarisse design mocks (`design/`). Captures product decisions that aren't obvious from the mock HTML itself.

## Phasing

### Phase 1 (current mocks)
- **No accounts / no auth.** Log in / Sign up are intentionally **removed** from all chrome. Clarisse is usable anonymously in Phase 1.
- **No user-facing settings UI.** The "Sources / ソース設定" screen is **deferred** (the `settings.html` mock is kept on disk as a reference for the future feature below, but is not linked from navigation).
- Reading experience only: Today (home) → Causal Map → Opinion Map → Article reader, plus category / search list, and light legal pages.

### Later phases (not built yet)
- Accounts, personalization, saved sources, muting, generation-mode preferences (the `settings.html` mock previews these).

## Source / media configuration — by delivery country (REQUIREMENT)

The set of news outlets Clarisse pulls from **must be configurable per delivery-target country**, and the mechanism must be **generic** (not hard-coded per country).

- Rationale: Japanese newspapers/broadcasters and overseas outlets are largely disjoint sets. A reader in Japan and a reader in the US should see country-appropriate outlets in the causal map's opinion panel and the opinion map.
- Implication for data model: outlets belong to one or more **country/region catalogs**; the active catalog is selected by the delivery target (and later, by user preference). The causal-map opinion panel, the opinion-map spectrum, and the "how each outlet frames it" list all read from the active catalog.
- The camp classification (Fix / Neutral / Accept, etc.) and the axis are **language/locale-independent concepts** but the outlet roster feeding them is **country-specific**.
- Primary target is international / English-first (see memory `clarisse-target-audience`), so the country-catalog system must not assume Japan as the default.

## Navigation the mocks now wire

- `top` → `map` (hero, story cards, rankings, category headlines)
- `map` opinion panel → `opinion` (full-issue opinion map) via the "全体を見る / See the full opinion map" link and the masthead 👁 icon
- `map` / `opinion` outlet cards → external search (Google) as a stand-in for the source's original article; `article` is the internal reader-view mock
- category nav + search icon → `list` (article list / search results)
- footer → `terms`, `privacy`, `contact` (light legal pages); **no "About / 会社概要"** (solo project)

## Pages still to build / redesign

- `list` — article list / search-results page (category + query header, result cards, filters)
- `terms`, `privacy`, `contact` — light legal pages
- `onboarding` — redesign away from the emoji "STEP 01/02/03" treatment toward a crafted, intuitive, Fahrenheit-451-flavored intro (keep the "story behind the story" headline). 3D / interactive direction under discussion.
