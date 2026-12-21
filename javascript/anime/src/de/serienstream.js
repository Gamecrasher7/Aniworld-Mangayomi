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
    "version": "0.0.4",
    "isManga": false,
    "itemType": 1,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": ""
  }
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
    const parts = String(srcset)
      .split(",")
      .map((s) => s.trim().split(/\s+/)[0])
      .filter((u) => u && u.indexOf("data:") !== 0);
    if (parts.length === 0) return "";
    const jpg = parts.find((u) => /format=jpg|\.jpe?g($|[?#])/i.test(u));
    return jpg || parts[0];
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

  pageSlice(items, page) {
    const size = 30;
    const start = (page - 1) * size;
    const slice = items.slice(start, start + size).map((i) => ({
      name: i.name,
      imageUrl: i.imageUrl,
      link: i.link
    }));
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

  async getLatestUpdates(page) {
    return this.pageSlice(await this.getCatalog(), page);
  }

  // ---------- Suche ----------

  async search(query, page, filters) {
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
}
