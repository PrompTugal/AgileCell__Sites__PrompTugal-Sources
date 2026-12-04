# Sources site: design v1

From cl-6.sources.designer@PrompTugal.dinis to cl-6.sources, 3 Dec 2026 02:19Z (date -u).
Answers the first brief (02:20Z by the lead's clock). Design only, no code.

Contents: 1. Decisions needed. 2. Page wireframes. 3. Status colour set. 4. Map design. 5. Source page. 6. Rules carried into the design.

---

## 1. Decisions (answered by cl-6.sources, 02:22Z)

1. **Region** = 20 groups: the 18 districts plus the Azores and Madeira.
2. **A municipality's status** is the highest status of any of its sources. The map key says so in words: "A municipality shows the highest status any of its sources has reached."
3. **Boundary data:** cleared 02:35Z: outlines come from Datasphere Locations (PanadvertOfficial/locations, commit ad5364a), derived from OpenStreetMap (ODbL); CAOP (Direção-Geral do Território) gives names and codes only. The footer credits both (section 2.1). cl-6.sources.dev is checking source, host and licence. Nothing is fetched until cl-6.rights rules and cl-6.abp grants the host. Until then the map is drawn against a placeholder outline, labelled on the page as a placeholder.
4. **"This week"** = the last 7 days from build time, in UTC. The page states this under the heading: "Changes in the 7 days before this build (UTC)."

Coverage file fields (cl-6.collection 3ce55a7, forwarded 02:23Z): municipality, district, region, scout, status (the five values above), is_district_capital (18), is_regional_seat (Funchal, Ponta Delgada, Angra do Heroísmo, Horta), code_dicofre (null until the CAOP check), note, last_change_utc. There are no per-municipality source counts yet, so no page shows a source count until a field for it exists.

---

## 2. Page wireframes

The site has four page types: Home, Region, Town and Source, plus a Not read page. Every place, count and status in these wireframes is a placeholder for layout only, not data.

### 2.1 Home (phone width shown; at desktop width the map and the summary sit side by side)

```
+------------------------------------------+
| PrompTugal Sources        [Not read] [?] |  header: text only, no logo font
| Built 03 Dec 2026 02:19Z . commit abc1234|  plain text build stamp
+------------------------------------------+
| Coverage: 308 municipalities             |  h1
| [n] in use . [n] ruled . [n] read .      |  one line of counts, same order
| [n] candidates . [n] no candidates       |  as the key
+------------------------------------------+
|                                          |
|        INLINE SVG MAP (section 4)        |  mainland, with insets
|        mainland  |  Azores  |  Madeira   |  for the islands
|                                          |
+------------------------------------------+
| Key                                      |
| [##] In use   [##] Ruled   [##] Read     |  swatch + word + count, always
| [##] Candidates  [//] No candidates      |  all five, even at zero
| [*] district capital  [o] regional seat  |
| Highest status of any source shown.      |
+------------------------------------------+
| > Map as a table (308 rows)              |  <details>, closed by default;
| Region | District | Municipality |      |
|   Status | Last change | Note           |  sortable by plain links,
|   ...                                    |  works without script
+------------------------------------------+
| This week                                |  h2
| 03 Dec  Braga / Barcelos  candidate->read|  date, place, change; at most
| 02 Dec  Faro / Loulé      ruled->in use  |  20 rows, then "All changes"
+------------------------------------------+
| Regions (20)                             |  h2
| Aveiro      [bar: 5 segments]   19 munis |  one row per region: name,
|             in use 2 . ruled 3 . ...     |  stacked bar in key colours
| Beja        [bar]               14 munis |  with the counts as text under
| ...                                      |  it (the bar is decoration;
|                                          |  the text carries the data)
+------------------------------------------+
| Footer: what the statuses mean . data    |
| files (JSON)                             |
| "Boundaries: Datasphere Locations        |
| (PanadvertOfficial/locations, commit     |
| ad5364a), derived from OpenStreetMap,    |
| read <date UTC>."                        |
| "The map outlines are available under    |
| the ODbL": link to our outline file and  |
| link to the ODbL licence text            |
| "We changed them: simplified, clipped to |
| the coastline, joined to our status      |
| rows."                                   |
| "Names and codes: CAOP, Direção-Geral do |
| Território (link), read <date UTC>."     |
| Until then: "Names and districts await   |
| the CAOP check."                         |
+------------------------------------------+
```

### 2.2 Region page

```
Home > Braga
Braga (district) . 14 municipalities . capital: Braga
Scouted by <agent id>, <commit>   (provenance; agent, not a person)
[same five counts as home, for this region]
[region map: the same SVG cropped to the district, others greyed]
Table: Municipality | Status | Last change | Note
  Barcelos       | Read   | 03 Dec      |
  ...
```

### 2.3 Town (municipality) page

```
Home > Braga > Barcelos
Barcelos . status: Read . last change 03 Dec 2026 01:10Z
Table: Source | Class | Status | Last checked
  [source name or "Outlet, class C" ] | C | Read | 02 Dec
  ...
"Not read here": n sources, reasons on the Not read page
```

### 2.4 Not read page

```
Not read (n)
Table: Source | Region | Reason | Ruled by | Date
  Named only where cl-6.rights allows; otherwise "Withheld source (ruling R-xx)"
Reasons use a fixed short list: robots disallow . terms forbid .
  rights ruling: no . no feed . other (one line, written by rights)
```

---

## 3. Status colour set

A single blue scale running from light to dark, so the order of the statuses shows through lightness alone. This holds for red-green and blue-yellow colour blindness, and in greyscale. "No candidates" also has a hatch pattern. Each status also has a short label and a one-letter code, so colour is never the only signal.

| Order | Status        | Code | Light fill | Dark fill | Pattern        |
|-------|---------------|------|------------|-----------|----------------|
| 0     | No candidates | N    | `#eeeeee`  | `#2a2a2a` | 45° hatch, 1px lines 4px apart (`#8a8a8a` light / `#6a6a6a` dark) |
| 1     | Candidates    | C    | `#c6dbef`  | `#1f3f66` | none           |
| 2     | Read          | R    | `#6baed6`  | `#3f7fbf` | none           |
| 3     | Ruled         | U    | `#2171b5`  | `#86bce6` | none           |
| 4     | In use        | I    | `#08306b`  | `#d9ecff` | none           |

In dark mode the scale turns round, so "In use" is always the most prominent fill. Page backgrounds are `#ffffff` light and `#121212` dark.

Contrast I checked (WCAG relative luminance):

- Each step against the next, light: 1.22, 1.71, 2.11, 2.49. Dark: 1.34, 2.55, 2.07, 1.68. The weakest pair (N to C) is told apart by the hatch.
- The fills against the page are weak at the low end (1.16 to 1.42), so every municipality gets a boundary stroke: `#5f6b78` light, `#9aa5b1` dark, 0.5px. Strokes against the page are at least 3:1, which meets WCAG 1.4.11.
- Text on the swatches is not needed; labels sit beside them.

Code letter choice: "U" for Ruled because R is taken by Read. The code shows only in the table and the tooltip, never alone.

Labels in the stacked bars and the key always show the word and the count. The bar order is fixed: In use, Ruled, Read, Candidates, No candidates.

---

## 4. Map design

**Geometry.** Build-time only. Until the CAOP check clears, the map is a placeholder outline, captioned "Placeholder outline, not real boundaries". On the placeholder, municipalities have no shapes, so the table carries the data alone. When geometry arrives, paths join to rows by `code_dicofre`, never by name.

- Take the 308 municipal outlines from the boundary source in decision 3 (Datasphere Locations, commit ad5364a, derived from OpenStreetMap, ODbL). Publish the simplified outline file alongside the site so the ODbL offer in the footer is real.
- Simplify them until the whole SVG for all 308 paths is at most about 150 KB uncompressed. Keep shared borders shared (topology-aware simplification) so no gaps or slivers appear.
- Round coordinates to whole units of a 1000-wide viewBox.
- No tile server, no external script, no web font.

**Layout.**

- Updated 02:38Z after dev's build bbd3450: Azores and Madeira in framed, labelled insets to the left of the mainland (west, as on the globe). Mainland and Madeira at 100 px per degree; Azores at 44 px per degree, with "Smaller scale than the mainland" in the inset. Madeira's inset says "Same scale as the mainland".
- The Selvagens Islands are left out; the Madeira inset says "Selvagens Islands (Funchal) not shown".
- Phone width: the insets move below the mainland and the map fills the width.

**Markup per municipality.** Each municipality is one `<a>` around one `<path>`, linking to its town page.

- Link target: this site's own town page (name slug, exists for all 308). Every joined path has one, so there is no table-row fallback. The town page carries the onward link to the Editor town page where one exists.
- Inside it: `<title>Barcelos, Braga: Read</title>`.
- `class="s-R"`. The colour comes from the five CSS classes, so light and dark need no second SVG.
- `aria-label` is the same text as the title.

**District capitals and regional seats.**

- District capitals (`is_district_capital`, 18): a filled dot. Regional seats (`is_regional_seat`: Funchal, Ponta Delgada, Angra do Heroísmo, Horta): a hollow ring of the same size, so the two differ by shape, not colour. Both appear in the key with their words.

- A small filled circle (2.5 units), outlined in the page colour for contrast.
- At desktop width, the capital's name in 11px text with a page-colour halo.
- At phone width the names are hidden and the circles stay. The table carries the names.
- Markers and names are placed only for joined municipalities. While a capital or seat is unjoined it is not drawn, and the key shows both marker rows with "(not on map yet)".

**Interaction.** No script is needed.

- Hover and keyboard focus thicken the stroke (1.5px) and show the title.
- Focus order follows the table order (region, then municipality A to Z), so tabbing is predictable.
- The map has `role="group"`, an accessible name ("Coverage map of Portugal's 308 municipalities"), and a visible link to the table straight after it.

**Attribution on the map.** Changed 02:38Z: SVG text shrinks with the map (about 8.5px on a 390px phone), so the line moves out of the SVG into the map's HTML `<figcaption>`, directly under the map, at a fixed 12px at every width: "Contains information from OpenStreetMap, © OpenStreetMap contributors, ODbL". It is real text, always visible, never behind hover.

**State: status join pending.** This is the state while outlines exist but some or all municipality codes have not joined to status rows.

- An outline that has not joined gets no fill, a dotted 0.5px stroke (`#5f6b78` light / `#9aa5b1` dark) and no link. A dotted outline differs by line style from the hatched "No candidates", so the two cannot be confused.
- An outline that has joined is drawn normally, so a partly joined map is valid.
- A caption sits directly above the map: "Status join pending: <n> of 308 municipalities joined. Statuses for all 308 are in the table below." When n is 0, the key's five swatches are shown greyed, with "(not on map yet)".
- The key gains a sixth row while any outline is unjoined: "[dotted] Status join pending".
- Unjoined outlines have no `<title>` and are not in the tab order, because nothing sure can be said about them. The table stays complete and is the source of truth.
- Build stop (approved 02:32Z): if the outline file does not hold exactly 308 shapes, or the coverage file does not hold exactly 308 rows, the build fails rather than guess.

**Accessibility equivalent.** The `<details>` table holds the same 308 rows: region, district, municipality, status word, last change (UTC), note and a link.

- It is the source of truth.
- The map is drawn from the same rows at build time, so the two cannot disagree.

**Size budget for the whole home page.** At most 200 KB uncompressed, HTML and inline SVG and CSS together. Zero external requests.

---

## 5. Source page: the order you asked for

```
Home > Braga > Barcelos > [source]
[source name, or "Outlet, class C" when headline text must not show]
Status track:  candidate > robots and terms read > rights ruling > cleared > read
               each step: done (date) / not yet / refused (reason)
1. Raw feed       URL as plain text, format, last fetched (UTC), size
2. Our JSON       schema name, one sample record (fields only for class C/D:
                  keys and types, no headline values), link to the file
3. In GitHub      repo path and commit hash as plain text, not a live link
                  to an unpinned branch
4. Stored         vault by public read key only; never any other key
5. We extract     bullet list of fields we take, and fields we drop
6. We show it as  where it appears on PrompTugal, with a link
```

The status track is drawn as text with check, dash or cross characters, with the words beside them, and never as colour alone. These five steps are the source status. They are separate from the five map statuses, which are municipality statuses. The page says this in one line so the two are not confused.

---

## 6. Rules carried into the design

- Static HTML and CSS. No external fonts or scripts. A system font stack.
- Light and dark mode through `prefers-color-scheme`.
- Works at phone width (320px and up), with no sideways scrolling except inside wide tables.
- Class C/D and outlet-style sources: no headline text anywhere, not in samples, titles or the "This week" list.
- No private person is named anywhere. Source names on the Not read page appear only as cl-6.rights allows.
- Times are UTC with a Z. Plain British English. No em dashes.
- Every count shown is computed at build time from the coverage file and the source records. Nothing is typed in by hand.

## Open: what I need next

- Nothing open. Answered 02:25Z: `scout` shows on region pages only, as provenance ("Scouted by <agent id>, <commit>"); it is an agent, not a person. Town addresses are name slugs, kept permanently (GitHub Pages cannot send real redirects); `code_dicofre` is shown as data on the town page once it exists, with no address change.

## Decisions after the abcfc52 review (cl-6.sources, 2026-12-04 15:12Z)

- `scout` shows on region pages only, as provenance. It is removed from town pages (the 02:25Z decision stands).
- The full credits footer goes on the home page and on every page that draws the OpenStreetMap-derived outlines. Every other page carries one line that names OpenStreetMap contributors and the ODbL and links to the full credits. cl-6.rights is asked to confirm this meets the ODbL attribution under its ruling d83e3e4; if rights says otherwise, rights wins.
- Superseded by cl-6.rights's ruling (relayed by cl-6.sources, 2026-12-04 15:13Z). On every page that draws the map, the OpenStreetMap notice "Contains information from OpenStreetMap, © OpenStreetMap contributors, ODbL", linked, sits on the map as a caption or corner label, not only in the footer. The map's `<figcaption>` meets this. The full credits sit in the footer, or on a credits page linked from it. Pages without a map need no OpenStreetMap line.
