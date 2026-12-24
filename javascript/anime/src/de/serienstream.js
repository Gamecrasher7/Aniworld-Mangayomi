const mangayomiSources = [
  {
    "name": "SerienStream",
    "id": 842917365,
    "baseUrl": "https://serienstream.to",
    "lang": "de",
    "typeSource": "single",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://serienstream.to",
    "dateFormat": "",
    "dateFormatLocale": "",
    "isNsfw": false,
    "hasCloudflare": false,
    "sourceCodeUrl": "https://raw.githubusercontent.com/Gamecrasher7/Aniworld-Mangayomi/refs/heads/main/javascript/anime/src/de/serienstream.js",
    "apiUrl": "",
    "version": "0.0.10",
    "isManga": false,
    "itemType": 1,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": ""
  }
];

// ---- Filter-Auswahllisten (Werte entsprechen dem Filterformular der Genre-Seiten /genre/<slug>) ----
const SS_GENRES = [
  ["(Genre wählen)", ""],
  ["Abenteuer", "abenteuer"],
  ["Action", "action"],
  ["Animation", "animation"],
  ["Anime", "anime"],
  ["Comedy", "comedy"],
  ["Dokumentation", "dokumentation|doku"],
  ["Dokusoap", "doku-soap|dokusoap"],
  ["Drama", "drama"],
  ["Dramedy", "dramedy"],
  ["Familie", "familie"],
  ["Fantasy", "fantasy"],
  ["History", "historie|history"],
  ["Horror", "horror"],
  ["Jugend", "jugend"],
  ["K-Drama", "k-drama|kdrama"],
  ["Kinderserie", "kinderserie"],
  ["Krankenhaus", "krankenhausserie|krankenhaus"],
  ["Krimi", "krimi"],
  ["Mystery", "mystery"],
  ["Reality-TV", "reality-tv|realitytv"],
  ["Romantik", "romantik"],
  ["Science-Fiction", "science-fiction|sciencefiction"],
  ["Sitcom", "sitcom"],
  ["Telenovela", "telenovela"],
  ["Thriller", "thriller"],
  ["True Crime", "true-crime|truecrime"],
  ["Western", "western"],
  ["Zeichentrick", "zeichentrick"]
];
const SS_SORTS = [
  ["Name A-Z", "name_asc"],
  ["Name Z-A", "name_desc"],
  ["Neueste Aktualisierung", "latest"],
  ["Veröffentlichungsdatum", "release"],
  ["Meiste Bewertungen", "ratings_desc"]
];
const SS_FSK = [
  ["Alle", ""],
  ["FSK 0", "0"],
  ["FSK 6", "6"],
  ["FSK 12", "12"],
  ["FSK 16", "16"],
  ["FSK 18", "18"]
];

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
    this.noRedirectClient = new Client({ "followRedirects": false });
  }

  get base() {
    return this.source.baseUrl.replace(/\/+$/, "");
  }

  getHeaders(url) {
    return {
      "Referer": this.base + "/",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    };
  }

  pref(key, fallback) {
    try {
      const v = new SharedPreferences().get(key);
      return v === null || v === undefined || v === "" ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  absUrl(u) {
    if (!u) return "";
    u = String(u).trim();
    if (!u || u.indexOf("data:") === 0) return "";
    if (u.startsWith("http")) return u;
    if (u.startsWith("//")) return "https:" + u;
    return this.base + (u.startsWith("/") ? u : "/" + u);
  }

  relUrl(u) {
    return (u || "").replace(this.base, "");
  }

  // ---------- Bild- & Titel-Helfer (Listen / Details) ----------

  pickFromSrcset(srcset) {
    if (!srcset) return "";
    const rawParts = String(srcset).split(",");
    const parts = [];
    for (let i = 0; i < rawParts.length; i++) {
      const u = rawParts[i].trim().split(/\s+/)[0];
      if (u && u.indexOf("data:") !== 0) parts.push(u);
    }
    if (parts.length === 0) return "";
    for (let i = 0; i < parts.length; i++) {
      if (/format=jpg|\.jpe?g($|[?#])/i.test(parts[i])) return parts[i];
    }
    return parts[0];
  }

  extractImageUrl(container, img) {
    const candidates = [];
    if (img) {
      for (const attr of ["data-src", "data-lazy-src", "data-original", "src"]) {
        const val = img.attr(attr) || "";
        if (val && val.indexOf("data:") !== 0) candidates.push(val);
      }
      const imgSrcset = this.pickFromSrcset(img.attr("data-srcset") || img.attr("srcset") || "");
      if (imgSrcset) candidates.push(imgSrcset);
    }

    if (container) {
      const sources = container.select("picture source");
      const jpgSources = [];
      const otherSources = [];
      for (const srcEl of sources) {
        const raw = srcEl.attr("data-srcset") || srcEl.attr("srcset") || "";
        const picked = this.pickFromSrcset(raw);
        if (!picked) continue;
        const type = (srcEl.attr("type") || "").toLowerCase();
        if (type.indexOf("jpeg") !== -1 || type.indexOf("jpg") !== -1 || /format=jpg/i.test(picked)) {
          jpgSources.push(picked);
        } else {
          otherSources.push(picked);
        }
      }
      for (const u of jpgSources) candidates.push(u);
      for (const u of otherSources) candidates.push(u);
    }

    if (container) {
      const bgAttr = container.attr("data-bg") || container.attr("data-background") || "";
      if (bgAttr) candidates.push(bgAttr);
      const styleAttr = container.attr("style") || "";
      const bgMatch = styleAttr.match(/url\(["']?([^"')]+)["']?\)/i);
      if (bgMatch && bgMatch[1]) candidates.push(bgMatch[1]);
    }

    for (const raw of candidates) {
      const resolved = this.absUrl(raw);
      if (resolved) return resolved;
    }
    return "";
  }

  cleanSeriesTitle(raw) {
    if (!raw) return "";
    return String(raw)
      .replace(/\s+/g, " ")
      .replace(/^(Empfohlen|Brandneue Episode)\s*★?\s*[\d.,]+\s*Bewertungen.*$/i, "")
      .replace(/^Empfohlen\s*★?\s*[\d.,]+\s*Bewertungen\s*/i, "")
      .replace(/\s*•\s*\d+\s*Episoden.*$/i, "")
      .replace(/\s+Jetzt\s+anschauen$/i, "")
      .replace(/\s+backdrop$/i, "")
      .trim();
  }

  titleFromSlug(link) {
    const slug = (link || "").replace(/^\/serie\//, "").split(/[/?#]/)[0];
    if (!slug) return "";
    return slug
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  // ---------- Listen (Popular / Latest) ----------

  parseSeriesList(html) {
    const doc = new Document(html);
    const seen = {};
    const list = [];

    const pushItem = (link, name, imageUrl) => {
      const cleanName = this.cleanSeriesTitle(name) || this.titleFromSlug(link);
      if (!link || !cleanName || cleanName.length < 2) return;
      if (seen[link]) {
        if (!seen[link].imageUrl && imageUrl) seen[link].imageUrl = imageUrl;
        return;
      }
      const entry = { name: cleanName, imageUrl: imageUrl || "", link };
      if (imageUrl) {
        this._covers = this._covers || {};
        this._covers[link] = imageUrl;
      }
      seen[link] = entry;
      list.push(entry);
    };

    // 1. Hero-Slides & Thumbnails (verhindert Badge/Rating-Text im Titel)
    for (const slide of doc.select(".home-hero-main .swiper-slide, .home-hero-thumbs .swiper-slide")) {
      const a = slide.selectFirst("a[href*='/serie/']");
      const href = a ? (a.attr("href") || "") : "";
      const m = href.match(/\/serie\/[^\/?#]+/);
      const link = m ? m[0] : "";
      const titleEl =
        slide.selectFirst(".home-hero-title") ||
        slide.selectFirst(".home-hero-thumb-overlay h4");
      const img = slide.selectFirst("img");
      const name = titleEl ? titleEl.text : (img ? img.attr("alt") : "");
      const imageUrl = this.extractImageUrl(slide, img);
      if (link) pushItem(link, name, imageUrl);
    }

    // 2. „Das schauen andere“-Karten
    for (const card of doc.select(".continue-widget .swiper-slide")) {
      const a = card.selectFirst("a[href*='/serie/']");
      const m = ((a && a.attr("href")) || "").match(/\/serie\/[^\/?#]+/);
      if (!m) continue;
      const titleEl = card.selectFirst(".continue-title .fw-semibold") || card.selectFirst(".continue-title");
      const img = card.selectFirst("img");
      const name = titleEl ? titleEl.text : (img ? img.attr("alt") : "");
      const imageUrl = this.extractImageUrl(card, img);
      pushItem(m[0], name, imageUrl);
    }

    // 3. Standard-Serienkarten (.show-card) & restliche Links
    for (const a of doc.select("a[href*='/serie/']")) {
      const href = a.attr("href") || "";
      const m = href.match(/\/serie\/[^\/?#]+/);
      if (!m) continue;
      const link = m[0];
      if (a.closest && a.closest(".home-hero-overlay")) continue;

      const img = a.selectFirst("img");
      const imageUrl = this.extractImageUrl(a, img);

      let name = img ? (img.attr("alt") || "").trim() : "";
      if (!name) name = (a.attr("title") || "").trim();
      if (!name && !a.selectFirst(".home-hero-badge, .home-hero-ratings")) {
        const t = (a.text || "").replace(/\s+/g, " ").trim();
        if (t && t.indexOf("★") === -1 && t.indexOf("Brandneue Episode") === -1) {
          name = t;
        }
      }
      pushItem(link, name, imageUrl);
    }

    return list;
  }

  async getCatalog() {
    if (this._catalog) return this._catalog;
    const items = [];
    const seen = {};

    for (const path of ["/serien", "/serien-alphabet", "/"]) {
      try {
        const res = await this.client.get(this.base + path, this.getHeaders());
        const doc = new Document(res.body || "");

        for (const li of doc.select("li.series-item, .series-list li, [data-search]")) {
          const a = li.selectFirst("a[href*='/serie/']");
          if (!a) continue;
          const m = (a.attr("href") || "").match(/\/serie\/[^\/?#]+/);
          if (!m) continue;
          const link = m[0];
          if (seen[link]) continue;
          const cImg = li.selectFirst("img");
          const name =
            this.cleanSeriesTitle((cImg && cImg.attr("alt")) || a.attr("title") || a.text || "") ||
            this.titleFromSlug(link);
          if (!name) continue;
          seen[link] = true;
          const imageUrl = this.extractImageUrl(li, cImg);
          items.push({
            name,
            imageUrl,
            link,
            hay: ((li.attr("data-search") || "") + " " + name).toLowerCase()
          });
        }

        if (items.length > 0) break;
      } catch (e) {}
    }

    this._catalog = items;
    return items;
  }

  // Cover einer Serie von deren Detailseite holen (mit Zwischenspeicher)
  async fetchCover(link) {
    this._covers = this._covers || {};
    if (this._covers[link]) return this._covers[link];
    let img = "";
    try {
      const res = await this.client.get(this.absUrl(link), this.getHeaders());
      const html = res.body || "";
      const doc = new Document(html);
      const container = doc.selectFirst(".series-hero__poster, .series-cover, .poster, .show-cover-mobile") || null;
      const cover =
        doc.selectFirst(".series-hero__poster img, .series-cover img, .poster img, [itemprop='image']") || null;
      img = this.extractImageUrl(container, cover);
      if (!img) {
        const og = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "";
        img = this.absUrl(og);
      }
    } catch (e) {}
    if (img) this._covers[link] = img;
    return img;
  }

  async fillCovers(items) {
    this._covers = this._covers || {};
    const missing = [];
    for (const it of items) {
      if (it.imageUrl) continue;
      if (this._covers[it.link]) it.imageUrl = this._covers[it.link];
      else missing.push(it);
    }
    // in kleinen Gruppen parallel laden, um den Server nicht zu überlasten
    for (let i = 0; i < missing.length; i += 8) {
      const batch = missing.slice(i, i + 8);
      await Promise.all(
        batch.map(async (it) => {
          it.imageUrl = await this.fetchCover(it.link);
        })
      );
    }
    return items;
  }

  async pageSlice(items, page) {
    const size = 30;
    const start = (page - 1) * size;
    const slice = items.slice(start, start + size).map((i) => ({
      name: i.name,
      imageUrl: i.imageUrl,
      link: i.link
    }));
    await this.fillCovers(slice);
    return { list: slice, hasNextPage: start + size < items.length };
  }

  async getPopular(page) {
    const res = await this.client.get(this.base + "/", this.getHeaders());
    const list = this.parseSeriesList(res.body || "");
    if (list.length > 0) {
      return this.pageSlice(list, page);
    }
    return this.pageSlice(await this.getCatalog(), page);
  }

  formatDateLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  async getCalendarEpisodes() {
    if (this._calendarCache) return this._calendarCache;
    const items = [];
    const seen = {};

    const pushCalEntry = (ep) => {
      if (!ep) return;
      const rawUrl = ep.url || ep.link || ep.series_url || "";
      const m = String(rawUrl).match(/\/serie\/[^\/?#]+/);
      const link = m ? m[0] : "";
      if (!link) return;
      // Eine Serie nur einmal (die zuerst gelieferte Folge = die neueste bereits erschienene)
      if (seen[link]) return;

      const title = this.cleanSeriesTitle(ep.title || ep.series_title || ep.name || "") || this.titleFromSlug(link);
      if (!title) return;
      seen[link] = true;

      // Nur ein vom Kalender tatsächlich gelieferte Cover-URL verwenden; sonst bleibt es leer
      // und wird in fillCovers() von der Serienseite geholt.
      const coverRaw =
        ep.cover_url ||
        ep.image_url ||
        ep.imageUrl ||
        ep.image ||
        (ep.poster ? "/media/images/channel/desktop/" + ep.poster : "");
      const imageUrl = this.absUrl(coverRaw);

      items.push({ name: title, imageUrl, link });
    };

    try {
      const res = await this.client.get(this.base + "/api/calendar", this.getHeaders());
      const json = JSON.parse(res.body || "{}");
      const dates = Object.keys(json || {}).sort().reverse();
      const todayIso = this.formatDateLocal(new Date());
      const orderedDates = [];
      for (const d of dates) {
        if (d <= todayIso) orderedDates.push(d);
      }
      for (const d of dates) {
        if (orderedDates.indexOf(d) === -1) orderedDates.push(d);
      }
      for (const d of orderedDates) {
        const arr = Array.isArray(json[d]) ? json[d] : [];
        for (const ep of arr) {
          pushCalEntry(Object.assign({ date: d }, ep));
        }
      }
    } catch (e) {}

    if (items.length === 0) {
      try {
        const res = await this.client.get(this.base + "/serienkalender", this.getHeaders());
        const doc = new Document(res.body || "");
        for (const el of doc.select(".episode-item, .episode-cover-item, a[href*='/serie/']")) {
          const href = el.attr("href") || (el.selectFirst("a[href*='/serie/']") ? el.selectFirst("a[href*='/serie/']").attr("href") : "");
          const m = String(href || "").match(/\/serie\/[^\/?#]+/);
          if (!m) continue;
          const img = el.selectFirst("img");
          const titleEl = el.selectFirst(".episode-cover-title, .title");
          const title = (titleEl ? titleEl.text : "") || (img ? img.attr("alt") : "") || el.text || "";
          const imageUrl = this.extractImageUrl(el, img);
          pushCalEntry({ url: m[0], title, imageUrl });
        }
      } catch (e) {}
    }

    this._calendarCache = items;
    return items;
  }

  async getLatestUpdates(page) {
    const cal = await this.getCalendarEpisodes();
    if (cal.length > 0) {
      return this.pageSlice(cal, page);
    }
    return this.pageSlice(await this.getCatalog(), page);
  }

  // ---------- Suche ----------

  // Werte aus den Filtern lesen (Reihenfolge wie in getFilterList)
  readFilters(filters) {
    const f = filters || [];
    const pick = (i) => {
      const x = f[i];
      if (!x || typeof x.state !== "number" || !x.values) return "";
      const v = x.values[x.state];
      return v ? String(v.value || "") : "";
    };
    const manual = f[5] && typeof f[5].state === "string" ? f[5].state.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") : "";
    return { genre: manual || pick(0), sort: pick(1), fsk: pick(2), from: pick(3), to: pick(4) };
  }

  // Durchstöbern über die Genre-Seiten mit denselben Parametern wie das Filterformular der Webseite
  async browseGenre(f, page) {
    const p = [];
    if (f.fsk) p.push("fsk=" + f.fsk);
    if (f.from) p.push("prod_start=" + f.from);
    if (f.to) p.push("prod_end=" + f.to);
    if (f.sort && f.sort !== "name_asc") p.push("sort=" + f.sort);
    if (page > 1) p.push("page=" + page);
    const qs = p.length ? "?" + p.join("&") : "";
    // "a|b" = mehrere mögliche Schreibweisen der Genre-Adresse; die erste mit Treffern gewinnt
    const slugs = String(f.genre).split("|").filter((x) => x);
    let last = { list: [], hasNextPage: false };
    for (const slug of slugs) {
      const res = await this.client.get(this.base + "/genre/" + slug + qs, this.getHeaders());
      const html = res.body || "";
      const list = this.parseSeriesList(html);
      const doc = new Document(html);
      const result = { list, hasNextPage: !!doc.selectFirst("a[rel='next']") };
      if (list.length > 0) return result;
      last = result;
    }
    return last;
  }

  async search(query, page, filters) {
    const f = this.readFilters(filters);
    // Ohne Suchtext und mit gewähltem Genre: Genre-Seite mit Filtern durchblättern
    if (!(query || "").trim() && f.genre) return await this.browseGenre(f, page);
    const q = (query || "").toLowerCase().trim();
    const catalog = await this.getCatalog();

    if (!q) return this.pageSlice(catalog, page);

    const words = q.split(/\s+/);
    const hits = catalog.filter((i) => words.every((w) => i.hay.indexOf(w) !== -1));

    if (hits.length === 0) {
      try {
        const res = await this.client.get(
          this.base + "/api/random/search-shows?q=" + encodeURIComponent(q),
          this.getHeaders()
        );
        const data = JSON.parse(res.body || "[]");
        const arr = Array.isArray(data) ? data : (data.results || data.shows || []);
        for (const item of arr) {
          const slug = item.slug || item.url || item.link || "";
          const name = item.title || item.name || "";
          if (!slug || !name) continue;
          const link = slug.indexOf("/serie/") === 0 ? slug : "/serie/" + slug.replace(/^\/+/, "");
          hits.push({ name, imageUrl: this.absUrl(item.cover || item.image || ""), link });
        }
      } catch (e) {}
    }

    hits.sort((x, y) => {
      const tx = x.name.toLowerCase().indexOf(q) !== -1 ? 0 : 1;
      const ty = y.name.toLowerCase().indexOf(q) !== -1 ? 0 : 1;
      return tx - ty;
    });
    return this.pageSlice(hits, page);
  }

  // ---------- Details + Episoden ----------

  async getDetail(url) {
    const link = this.relUrl(url)
      .split("?")[0]
      .replace(/\/staffel-\d+.*$/, "")
      .replace(/\/+$/, "");
    const res = await this.client.get(this.absUrl(link), this.getHeaders());
    const doc = new Document(res.body || "");

    const rawHtml = res.body || "";
    const ogTitle = (rawHtml.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "";
    const titleEl =
      doc.selectFirst("h1.series-hero__title") ||
      doc.selectFirst(".series-title h1, .series-header h1, [itemprop='name']") ||
      doc.selectFirst("h1");
    let name = this.cleanSeriesTitle(titleEl ? titleEl.text : "");
    if (!name && ogTitle) {
      name = ogTitle.replace(/\s*[-|–].*$/, "").trim();
    }

    const ogImg = (rawHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "";
    const coverContainer =
      doc.selectFirst(".series-hero__poster, .series-cover, .poster, .show-cover-mobile") || null;
    const cover =
      doc.selectFirst(".series-hero__poster img, .series-cover img, .poster img, .show-header-wrapper picture img, [itemprop='image']") ||
      null;
    let imageUrl = this.extractImageUrl(coverContainer || doc.selectFirst(".show-header-wrapper"), cover);
    if (!imageUrl && ogImg) {
      imageUrl = this.absUrl(ogImg);
    }
    if (!imageUrl) {
      const bgMatch = rawHtml.match(/(?:background-image\s*:\s*url\(|data-bg=["'])([^"')]+)[)"']/i);
      if (bgMatch) imageUrl = this.absUrl(bgMatch[1]);
    }

    const descEl = doc.selectFirst("[data-desc-body], .series-description .description-text, .series-description, [itemprop='description']");
    const description = descEl ? descEl.text.trim() : "";

    const genre = doc
      .select(".series-hero__genres a, .genres a, a[href*='/genre/']")
      .map((g) => g.text.trim())
      .filter((g) => g.length > 0);
    const status = 5;

    const seasons = [];
    const seenSeasons = {};
    for (const a of doc.select("#season-nav a[href], a[href*='/staffel-']")) {
      const href = a.attr("href") || "";
      const m = href.match(/(\/serie\/[^\/?#]+\/staffel-\d+)/);
      if (!m) continue;
      const sLink = m[1];
      if (seenSeasons[sLink]) continue;
      seenSeasons[sLink] = true;
      seasons.push(sLink);
    }
    if (seasons.length === 0) seasons.push(link + "/staffel-1");

    const chapters = [];
    const seenEpisodes = {};

    for (const sHref of seasons) {
      const sRes = await this.client.get(this.absUrl(sHref), this.getHeaders());
      const sDoc = new Document(sRes.body || "");
      const sm = sHref.match(/staffel-(\d+)/);
      const prefix = sm ? (parseInt(sm[1]) === 0 ? "Film" : "S" + parseInt(sm[1])) : "S1";

      const rows = sDoc.select("tr.episode-row");
      for (const row of rows) {
        const m = (row.attr("onclick") || "").match(/'([^']+)'/);
        const a = !m ? row.selectFirst("a[href*='/episode-']") : null;
        const epUrl = m ? m[1] : (a ? a.attr("href") : "");
        if (!epUrl || seenEpisodes[epUrl]) continue;
        seenEpisodes[epUrl] = true;

        const numEl = row.selectFirst("th");
        const epNo = numEl ? numEl.text.trim() : "?";
        const ger = row.selectFirst("strong.episode-title-ger");
        const eng = row.selectFirst("span.episode-title-eng");
        const title = (ger ? ger.text.trim() : "") || (eng ? eng.text.trim() : "");

        chapters.push({
          name: prefix + " E" + epNo + (title ? " - " + title : ""),
          url: epUrl,
          scanlator: ""
        });
      }

      if (rows.length === 0) {
        for (const a of sDoc.select("a[href*='/staffel-'][href*='/episode-']")) {
          const epUrl = a.attr("href") || "";
          const em = epUrl.match(/episode-(\d+)/);
          if (!em || seenEpisodes[epUrl]) continue;
          seenEpisodes[epUrl] = true;
          const title = (a.text || "").replace(/\s+/g, " ").trim();
          chapters.push({
            name: prefix + " E" + em[1] + (title ? " - " + title : ""),
            url: epUrl,
            scanlator: ""
          });
        }
      }
    }

    chapters.reverse();
    return { name, imageUrl, description, link, status, genre, chapters };
  }

  // ---------- Redirect-Auflösung (/r?t=...) ----------

  async resolveRedirect(target, dbg) {
    const url = this.absUrl(target);
    const hdr = this.getHeaders();
    let info = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await this.noRedirectClient.get(url, hdr);
        const h = res.headers || {};
        const loc = h["location"] || h["Location"];
        if (loc) return this.absUrl(loc);
        const body = res.body || "";
        info =
          "HTTP " +
          res.statusCode +
          " hdr=" +
          Object.keys(h).join(",") +
          " body=" +
          body.length +
          "B " +
          body.replace(/\s+/g, " ").substring(0, 130);
        const m =
          body.match(/location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/) ||
          body.match(/location\.(?:replace|assign)\(\s*['"]([^'"]+)['"]/) ||
          body.match(/http-equiv=["']refresh["'][^>]*url=([^"'>\s]+)/i) ||
          body.match(/<iframe[^>]+src=["']([^"']+)["']/i);
        if (m) return this.absUrl(m[1]);

        // Nur echte Video-Links (mit Video-ID), keine Favicons/Bilder/Skripte
        const m2 = body.match(/https?:\/\/[^"'\s<>\\\/]*(?:voe|vidmoly|filemoon|dood|d0o0d|streamtape|vidoza|mixdrop)[^"'\s<>\\\/]*\/(?:embed-|e\/|w\/|v\/|d\/)?[A-Za-z0-9]{8,16}(?:\.html)?(?=["'\s<>?#\/\\]|$)/i);

        if (m2) return m2[0];
      } catch (e) {
        info = "Fehler: " + e;
      }
      try {
        const res2 = await this.client.get(url, hdr);
        const fin = (res2.request && res2.request.url) || res2.url || "";
        if (fin && fin.indexOf("/r?t=") === -1) return fin;
        info += " | folgen: HTTP " + res2.statusCode + ", " + (res2.body || "").length + " B";
      } catch (e2) {
        info += " | folgen-Fehler: " + e2;
      }
    }
    if (dbg) dbg.msg = "Weiterleitung nicht aufgelöst (" + info + ")";
    return null;
  }

  // ---------- Hilfsfunktionen (QuickJS: kein atob/btoa) ----------

  b64decode(input) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const str = String(input)
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .replace(/[^A-Za-z0-9+/=]/g, "");
    let out = "";
    for (let i = 0; i < str.length; i += 4) {
      const c0 = chars.indexOf(str.charAt(i));
      const c1 = chars.indexOf(str.charAt(i + 1));
      const c2 = chars.indexOf(str.charAt(i + 2));
      const c3 = chars.indexOf(str.charAt(i + 3));
      if (c0 < 0 || c1 < 0) break;
      const n = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
      out += String.fromCharCode((n >> 16) & 0xff);
      if (c2 >= 0) out += String.fromCharCode((n >> 8) & 0xff);
      if (c3 >= 0) out += String.fromCharCode(n & 0xff);
    }
    return out;
  }

  rot13(s) {
    return s.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
    });
  }

  origin(url) {
    const m = String(url).match(/^(https?:\/\/[^/]+)/);
    return m ? m[1] : "";
  }

  async hlsList(m3u8, headers, prefix) {
    const out = [{ url: m3u8, originalUrl: m3u8, quality: prefix + "Auto", headers }];
    try {
      const res = await this.client.get(m3u8, headers);
      const body = res.body || "";
      if (body.indexOf("#EXT-X-STREAM-INF") < 0) return out;
      if (/#EXT-X-MEDIA:[^\n]*TYPE=AUDIO/.test(body)) return out;
      const variants = [];
      const lines = body.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        const r = line.match(/RESOLUTION=\d+x(\d+)/);
        for (let j = i + 1; j < lines.length; j++) {
          const u = lines[j].trim();
          if (!u || u.charAt(0) === "#") continue;
          const full =
            u.indexOf("http") === 0 ? u : m3u8.substring(0, m3u8.lastIndexOf("/") + 1) + u;
          variants.push({
            h: r ? parseInt(r[1]) : 0,
            v: {
              url: full,
              originalUrl: m3u8,
              quality: prefix + (r ? r[1] + "p" : "Stream"),
              headers
            }
          });
          break;
        }
      }
      variants.sort((x, y) => y.h - x.h);
      for (const x of variants) out.push(x.v);
    } catch (e) {}
    return out;
  }

  // ---------- Hoster ----------

  async extractVoe(url, prefix, dbg) {
    const ua = this.getHeaders()["User-Agent"];
    const hdr = { "User-Agent": ua, "Referer": url };
    let res = await this.client.get(url, hdr);
    let html = res.body || "";

    const redir = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
    if (redir) {
      url = redir[1];
      hdr.Referer = url;
      res = await this.client.get(url, hdr);
      html = res.body || "";
    }
    const playHeaders = {
      "User-Agent": ua,
      "Referer": this.origin(url) + "/",
      "Origin": this.origin(url)
    };

    const jm = html.match(/<script[^>]+type="application\/json"[^>]*>\s*\["([^"]+)"\]\s*<\/script>/);
    if (jm) {
      try {
        let t = this.rot13(jm[1]);
        t = t.replace(/@\$|\^\^|~@|%\?|\*~|!!|#&/g, "");
        t = this.b64decode(t);
        let shifted = "";
        for (let i = 0; i < t.length; i++) shifted += String.fromCharCode(t.charCodeAt(i) - 3);
        const data = JSON.parse(this.b64decode(shifted.split("").reverse().join("")));
        const out = [];
        const direct = data.direct_access_url;
        if (direct && direct.indexOf("http") === 0) {
          out.push({ url: direct, originalUrl: direct, quality: prefix + "MP4 (direkt)", headers: playHeaders });
        }
        const src = data.source;
        if (src) {
          if (src.indexOf(".m3u8") !== -1) {
            for (const v of await this.hlsList(src, playHeaders, prefix)) out.push(v);
          } else {
            out.push({ url: src, originalUrl: src, quality: prefix + "MP4", headers: playHeaders });
          }
        }
        if (out.length) return out;
        dbg.msg = "JSON ohne source";
      } catch (e) {
        dbg.msg = "JSON-Decode fehlgeschlagen: " + e;
      }
    }

    const hls = html.match(/['"]hls['"]\s*:\s*['"]([^'"]+)['"]/);
    if (hls) {
      const src = hls[1].indexOf("http") === 0 ? hls[1] : this.b64decode(hls[1]);
      return await this.hlsList(src, playHeaders, prefix);
    }
    const mp4 = html.match(/['"]mp4['"]\s*:\s*['"]([^'"]+)['"]/);
    if (mp4) {
      const src = mp4[1].indexOf("http") === 0 ? mp4[1] : this.b64decode(mp4[1]);
      return [{ url: src, originalUrl: src, quality: prefix + "MP4", headers: playHeaders }];
    }
    if (!dbg.msg) {
      dbg.msg = "kein Stream gefunden (HTML " + html.length + " B, json=" + (jm ? "ja" : "nein") + ")";
    }
    return [];
  }

  sniff(html) {
    const t = String(html || "");
    const has = (x) => (t.indexOf(x) !== -1 ? "ja" : "nein");
    const cf = /cloudflare|cf-chl|captcha|just a moment|attention required|access denied/i.test(t)
      ? "ja"
      : "nein";
    return (
      "len=" +
      t.length +
      " m3u8=" +
      has("m3u8") +
      " mp4=" +
      has(".mp4") +
      " eval=" +
      has("eval(function") +
      " cf/captcha=" +
      cf +
      " Anfang: " +
      t.replace(/\s+/g, " ").substring(0, 110)
    );
  }

  sniffDeep(html) {
    const t = String(html || "");
    const title = (t.match(/<title[^>]*>([^<]*)/i) || [])[1] || "";
    const srcs = [];
    const re = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = re.exec(t)) && srcs.length < 6) srcs.push(m[1].split("/").pop().split("?")[0]);
    const kw = [
      "jwplayer",
      "sources",
      "atob(",
      "fetch(",
      "XMLHttpRequest",
      "eval(",
      "iframe",
      "hls",
      "file:",
      "Function("
    ].filter((k) => t.indexOf(k) !== -1);
    const inl = [];
    const re2 = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    while ((m = re2.exec(t)) && inl.length < 3) {
      const c = m[1].replace(/\s+/g, " ").trim();
      if (c.length > 20) inl.push(c.substring(0, 90) + "[" + c.length + "]");
    }
    return (
      "title=" +
      title.trim() +
      " scripts=" +
      srcs.join(",") +
      " kw=" +
      kw.join(",") +
      " inline=" +
      inl.join(" || ")
    );
  }

  unpack(src) {
    const m = src.match(/\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/);
    if (!m) return "";
    let payload = m[1].replace(/\\'/g, "'").replace(/\\\\/g, "\\");
    const radix = parseInt(m[2]);
    const count = parseInt(m[3]);
    const dict = m[4].split("|");
    const toBase = (n) =>
      (n < radix ? "" : toBase(Math.floor(n / radix))) +
      ((n = n % radix) > 35 ? String.fromCharCode(n + 29) : n.toString(36));
    for (let c = count - 1; c >= 0; c--) {
      if (dict[c]) {
        payload = payload.replace(new RegExp("\\b" + toBase(c) + "\\b", "g"), dict[c]);
      }
    }
    return payload;
  }

  findM3u8(text) {
    const m =
      text.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/) ||
      text.match(/["']file["']\s*:\s*["']([^"']+\.m3u8[^"']*)["']/) ||
      text.match(/["'](https?:[^"'\s]+\.m3u8[^"'\s]*)["']/) ||
      text.match(/(https?:\\?\/\\?\/[^"'\s]+\.m3u8[^"'\s]*)/) ||
      text.match(/sources\s*:\s*\[\s*\{\s*["']?file["']?\s*:\s*["'](https?:[^"']+)["']/) ||
      text.match(/["'](https?:[^"'\s]+\/(?:hls|master)[^"'\s]*\.txt[^"'\s]*)["']/);
    return m ? m[1].replace(/\\\//g, "/") : null;
  }

  async extractFilemoon(url, prefix, dbg) {
    const ua = this.getHeaders()["User-Agent"];
    let hdr = { "User-Agent": ua, "Referer": this.base + "/" };
    let res = await this.client.get(url, hdr);
    let html = res.body || "";
    let steps = "len=" + html.length;
    for (let depth = 0; depth < 2; depth++) {
      let text = html;
      const packed = html.match(/eval\(function\(p,a,c,k,e,d\)[\s\S]*?\.split\('\|'\)[^\n]*\)\)/);
      if (packed) {
        text = this.unpack(packed[0]) || html;
        steps += ",packed";
      }
      const found = this.findM3u8(text);
      if (found) {
        const play = { "User-Agent": ua, "Referer": this.origin(url) + "/" };
        return await this.hlsList(found, play, prefix);
      }
      const ifr = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
      if (!ifr) break;
      const inner = ifr[1].indexOf("http") === 0 ? ifr[1] : this.origin(url) + ifr[1];
      steps += ",iframe";
      hdr = { "User-Agent": ua, "Referer": url };
      res = await this.client.get(inner, hdr);
      html = res.body || "";
      url = inner;
      steps += ",len2=" + html.length;
    }
    dbg.msg = "kein m3u8 (" + steps + "): " + this.sniff(html);
    return [];
  }

  async extractVidmoly(url, prefix, dbg) {
    const ua = this.getHeaders()["User-Agent"];
    const o = this.origin(url);
    const idm = url.match(/\/(?:embed-|w\/|e\/|v\/)?([A-Za-z0-9]{8,16})(?:\.html)?(?:[?#].*)?$/);
    const candidates = [url];
    if (idm) {
      for (const c of [o + "/embed-" + idm[1] + ".html", o + "/w/" + idm[1]]) {
        if (candidates.indexOf(c) === -1) candidates.push(c);
      }
    }
    let lastHtml = "";
    const tried = [];
    for (const u of candidates) {
      let html = "";
      try {
        const res = await this.client.get(u, {
          "User-Agent": ua,
          "Referer": this.base + "/",
          "Accept-Language": "de-DE,de;q=0.9,en;q=0.8"
        });
        html = res.body || "";
      } catch (e) {
        tried.push(u.replace(/^https?:\/\/[^/]+/, "") + "=Fehler");
        continue;
      }
      lastHtml = html;
      tried.push(u.replace(/^https?:\/\/[^/]+/, "") + "=" + html.length);
      const play = { "User-Agent": ua, "Referer": o + "/", "Origin": o };
      const found = this.findM3u8(html);
      if (found) return await this.hlsList(found, play, prefix);
      const mp4 = html.match(/file\s*:\s*["']([^"']+\.mp4[^"']*)["']/);
      if (mp4) return [{ url: mp4[1], originalUrl: mp4[1], quality: prefix + "MP4", headers: play }];
    }
    dbg.msg =
      "kein Stream. URL=" +
      url +
      " versucht: " +
      tried.join(" ") +
      " | " +
      this.sniffDeep(lastHtml);
    return [];
  }

  async extractStreamtape(url, prefix, dbg) {
    const res = await this.client.get(url, this.getHeaders());
    const html = res.body || "";
    const m = html.match(/(?:robotlink|ideoooolink)'\)\.innerHTML\s*=\s*(.+?);/);
    if (!m) {
      dbg.msg = "robotlink nicht gefunden (HTML " + html.length + " B)";
      return [];
    }
    const parts = m[1].match(/'([^']*)'\s*\+\s*\(\s*'([^']*)'\s*\)((?:\.substring\(\d+\))*)/);
    if (!parts) {
      dbg.msg = "robotlink-Format unbekannt";
      return [];
    }
    let tail = parts[2];
    const subs = parts[3].match(/\d+/g) || [];
    for (const n of subs) tail = tail.substring(parseInt(n));
    let link = parts[1] + tail;
    if (link.indexOf("//") === 0) link = "https:" + link;
    return [
      {
        url: link,
        originalUrl: url,
        quality: prefix + "MP4",
        headers: { "Referer": "https://streamtape.com/" }
      }
    ];
  }

  async extractDood(url, prefix, dbg) {
    const ua = this.getHeaders()["User-Agent"];
    const res = await this.client.get(url.replace("/d/", "/e/"), {
      "User-Agent": ua,
      "Referer": url
    });
    const html = res.body || "";
    const pm = html.match(/\/pass_md5\/[^'"]+/);
    if (!pm) {
      dbg.msg = "pass_md5 fehlt: " + this.sniff(html);
      return [];
    }
    const host = res.request && res.request.url ? this.origin(res.request.url) : this.origin(url);
    const md5 = await this.client.get(host + pm[0], { "User-Agent": ua, "Referer": host + "/" });
    const base = (md5.body || "").trim();
    if (base.indexOf("http") !== 0) {
      dbg.msg = "pass_md5 lieferte keine URL";
      return [];
    }
    const tm = html.match(/token=([a-z0-9]+)/i);
    const pathToken = pm[0].match(/\/([^/]+)$/);
    const token = tm ? tm[1] : pathToken ? pathToken[1] : "";
    let rand = "";
    const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    for (let i = 0; i < 10; i++) rand += abc.charAt(Math.floor(Math.random() * abc.length));
    const link = base + rand + "?token=" + token + "&expiry=" + Date.now();
    return [
      {
        url: link,
        originalUrl: url,
        quality: prefix + "MP4",
        headers: { "User-Agent": ua, "Referer": host + "/" }
      }
    ];
  }

  async extractVidoza(url, prefix, dbg) {
    const res = await this.client.get(url, this.getHeaders());
    const m = (res.body || "").match(/src:\s*"(https?:[^"]+\.mp4)"/);
    if (!m) {
      dbg.msg = "mp4 nicht gefunden";
      return [];
    }
    return [{ url: m[1], originalUrl: m[1], quality: prefix + "MP4", headers: { "Referer": url } }];
  }

  async extractFromHoster(hoster, url, label, dbg) {
    const h = hoster.toLowerCase();
    const prefix = label + " - " + hoster + " - ";
    if (h.indexOf("voe") !== -1) return await this.extractVoe(url, prefix, dbg);
    if (h.indexOf("filemoon") !== -1) return await this.extractFilemoon(url, prefix, dbg);
    if (h.indexOf("vidmoly") !== -1) return await this.extractVidmoly(url, prefix, dbg);
    if (h.indexOf("streamtape") !== -1) return await this.extractStreamtape(url, prefix, dbg);
    if (h.indexOf("dood") !== -1) return await this.extractDood(url, prefix, dbg);
    if (h.indexOf("vidoza") !== -1) return await this.extractVidoza(url, prefix, dbg);
    dbg.msg = "Hoster nicht unterstützt";
    return [];
  }

  async getVideoList(url) {
    const res = await this.client.get(this.absUrl(url), this.getHeaders());
    const doc = new Document(res.body || "");

    const langNames = {
      "1": "Deutsch",
      "2": "Englisch (Original)",
      "3": "Deutsch (Untertitel)"
    };
    const prefLang = this.pref("pref_language", "1");
    const prefHoster = this.pref("pref_hoster", "VOE").toLowerCase();
    const debug = this.pref("pref_debug", false) === true;
    const experimental = this.pref("pref_experimental", false) === true;

    const entries = [];
    for (const b of doc.select("button.hb-host-item[data-play-url]")) {
      const hn = (b.attr("data-provider-name") || "").toLowerCase();
      if (!experimental && (hn.indexOf("filemoon") !== -1 || hn.indexOf("dood") !== -1)) continue;
      entries.push({
        langKey: b.attr("data-language-id") || "1",
        target: b.attr("data-play-url"),
        hoster: b.attr("data-provider-name") || "Unbekannt"
      });
    }

    if (entries.length === 0) {
      for (const el of doc.select("[data-link-id], a[href*='/r?t=']")) {
        const target = el.attr("data-play-url") || el.attr("href") || "";
        if (!target) continue;
        const hoster =
          el.attr("data-provider-name") ||
          el.attr("data-provider") ||
          el.attr("title") ||
          (el.text || "").trim() ||
          "Unbekannt";
        const hn = hoster.toLowerCase();
        if (!experimental && (hn.indexOf("filemoon") !== -1 || hn.indexOf("dood") !== -1)) continue;
        entries.push({
          langKey: el.attr("data-language-id") || "1",
          target,
          hoster
        });
      }
    }

    entries.sort((a, b) => {
      const la = a.langKey === prefLang ? 0 : 1;
      const lb = b.langKey === prefLang ? 0 : 1;
      if (la !== lb) return la - lb;
      const ha = a.hoster.toLowerCase().indexOf(prefHoster) !== -1 ? 0 : 1;
      const hb = b.hoster.toLowerCase().indexOf(prefHoster) !== -1 ? 0 : 1;
      return ha - hb;
    });

    const jobs = entries.map(async (e) => {
      const label = langNames[e.langKey] || "Sprache " + e.langKey;
      const dbg = { msg: "" };
      let hosterUrl = null;
      let vids = [];
      try {
        hosterUrl = await this.resolveRedirect(e.target, dbg);
        if (hosterUrl) vids = await this.extractFromHoster(e.hoster, hosterUrl, label, dbg);
      } catch (err) {
        dbg.msg = "Fehler: " + err;
      }
      let diag = null;
      if (vids.length === 0) {
        const host = hosterUrl ? this.origin(hosterUrl).replace(/^https?:\/\//, "") : "?";
        diag = {
          hoster: e.hoster,
          text: "⚠ " + label + " - " + e.hoster + " @" + host + ": " + dbg.msg
        };
      }
      return { vids, diag };
    });
    const results = await Promise.all(jobs);

    const videos = [];
    const diags = [];
    for (const r of results) {
      for (const v of r.vids) videos.push(v);
      if (r.diag) diags.push(r.diag);
    }

    if (debug || videos.length === 0) {
      const seen = {};
      let n = 0;
      for (const d of diags) {
        if (seen[d.hoster]) continue;
        seen[d.hoster] = true;
        const chunks = d.text.match(/[\s\S]{1,38}/g) || [d.text];
        chunks.forEach((c, i) => {
          n++;
          const u = this.base + "/#diagnose-" + n;
          videos.push({
            url: u,
            originalUrl: u,
            quality: (i === 0 ? "" : "· ") + c,
            headers: {}
          });
        });
      }
    }
    return videos;
  }

  getFilterList() {
    const select = (name, table) => ({
      type_name: "SelectFilter",
      name: name,
      state: 0,
      values: table.map((o) => ({ type_name: "SelectOption", name: o[0], value: o[1] }))
    });
    const years = [["Beliebig", ""]];
    for (let y = new Date().getFullYear(); y >= 1950; y--) years.push([String(y), String(y)]);
    return [
      select("Genre", SS_GENRES),
      select("Sortieren nach", SS_SORTS),
      select("FSK", SS_FSK),
      select("Von Jahr", years),
      select("Bis Jahr", years),
      { type_name: "TextFilter", name: "Anderes Genre (Slug, z. B. comedy)", state: "" }
    ];
  }

  getSourcePreferences() {
    return [
      {
        key: "pref_language",
        listPreference: {
          title: "Bevorzugte Sprache",
          summary: "",
          valueIndex: 0,
          entries: ["Deutsch", "Englisch (Original)", "Deutsch (Untertitel)"],
          entryValues: ["1", "2", "3"]
        }
      },
      {
        key: "pref_hoster",
        listPreference: {
          title: "Bevorzugter Hoster",
          summary: "",
          valueIndex: 0,
          entries: ["VOE", "Vidmoly"],
          entryValues: ["VOE", "Vidmoly"]
        }
      },
      {
        key: "pref_experimental",
        switchPreferenceCompat: {
          title: "Experimentelle Hoster (Filemoon, Doodstream)",
          summary: "Derzeit nicht funktionsfähig – nur zum Testen einschalten",
          value: false
        }
      },
      {
        key: "pref_debug",
        switchPreferenceCompat: {
          title: "Diagnose-Einträge anzeigen",
          summary:
            "Zeigt am Ende der Qualitätsliste ⚠-Einträge mit der Fehlerursache (ohne funktionierenden Stream immer)",
          value: false
        }
      }
    ];
  }
}