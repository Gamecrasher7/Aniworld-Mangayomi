const mangayomiSources = [
  {
    "name": "HentaiFC",
    "id": 925781001,
    "baseUrl": "https://hentaifc.com",
    "lang": "en",
    "typeSource": "single",
    "iconUrl": "https://hentaifc.com/static/img/fav.png",
    "dateFormat": "",
    "dateFormatLocale": "",
    "isNsfw": true,
    "hasCloudflare": false,
    "sourceCodeUrl": "",
    "apiUrl": "",
    "version": "0.0.1",
    "isManga": true,
    "itemType": 0,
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
  }

  get base() {
    return this.source.baseUrl.replace(/\/+$/, "");
  }

  getHeaders(referer) {
    return {
      "Referer": referer || (this.base + "/"),
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    };
  }

  absUrl(u) {
    if (!u) return "";
    u = String(u).trim();
    if (!u || u.indexOf("data:") === 0 || u.indexOf("about:") === 0) return "";
    if (u.indexOf("http") === 0) return u;
    if (u.indexOf("//") === 0) return "https:" + u;
    return this.base + (u.charAt(0) === "/" ? u : "/" + u);
  }

  decodeAsciiCodes(str) {
    if (!str) return "";
    const parts = str.trim().split(/\s+/);
    let out = "";
    for (let i = 0; i < parts.length; i++) {
      const code = parseInt(parts[i], 10);
      if (!isNaN(code)) out += String.fromCharCode(code);
    }
    return out;
  }

  extractYtaw(html) {
    if (!html) return [];
    const match = html.match(/var\s+ytaw\s*=\s*\[([\s\S]*?)\]\s*;/);
    if (!match || !match[1]) return [];
    const rawItems = match[1].match(/'([^']+)'|"([^"]+)"/g) || [];
    const urls = [];
    for (let i = 0; i < rawItems.length; i++) {
      const cleaned = rawItems[i].slice(1, -1);
      const decoded = this.decodeAsciiCodes(cleaned);
      if (decoded) urls.push(decoded);
    }
    return urls;
  }

  parseListPage(html, page) {
    const doc = new Document(html || "");
    const list = [];
    const items = doc.select("#book_list .item");

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const titleLink = item.selectFirst(".title a");
      const href = titleLink ? (titleLink.attr("href") || "") : "";
      const name = titleLink ? (titleLink.text || "").trim() : "";
      if (!href || !name) continue;

      const img = item.selectFirst(".media img");
      const imageUrl = this.absUrl(
        img ? (img.attr("data-src") || img.attr("src") || "") : ""
      );

      list.push({
        name: name,
        imageUrl: imageUrl,
        link: href
      });
    }

    const nextEl = doc.selectFirst("ul.uk-pagination a.next, ul.uk-pagination a[href*='/page/" + (page + 1) + "']");
    return {
      list: list,
      hasNextPage: Boolean(nextEl) || list.length >= 15
    };
  }

  async getPopular(page) {
    const p = page && page > 0 ? page : 1;
    const url = p === 1 ? (this.base + "/") : (this.base + "/page/" + p);
    const res = await this.client.get(url, this.getHeaders(this.base + "/"));
    return this.parseListPage(res.body || "", p);
  }

  async getLatestUpdates(page) {
    return await this.getPopular(page);
  }

  async search(query, page, filters) {
    const p = page && page > 0 ? page : 1;
    const q = encodeURIComponent((query || "").trim());
    let searchBy = "title";
    if (filters && filters.length > 0 && filters[0] && filters[0].state !== undefined) {
      const options = ["title", "artist", "parody"];
      const idx = parseInt(filters[0].state, 10);
      if (!isNaN(idx) && options[idx]) searchBy = options[idx];
    }
    const url =
      this.base +
      "/?search=" +
      q +
      "&search_by=" +
      encodeURIComponent(searchBy) +
      (p > 1 ? "&page=" + p : "");
    const res = await this.client.get(url, this.getHeaders(this.base + "/"));
    return this.parseListPage(res.body || "", p);
  }

  async getDetail(url) {
    const fullUrl = this.absUrl(url);
    const res = await this.client.get(fullUrl, this.getHeaders(this.base + "/"));
    const html = res.body || "";
    const doc = new Document(html);

    const h1 = doc.selectFirst("#single_book h1.heading, h1");
    const name = h1 ? (h1.text || "").trim() : "Titel";

    const readLink = doc.selectFirst("#single_book .thumbs a.label");
    const chapterUrl = readLink
      ? (readLink.attr("href") || (fullUrl.replace(/\/+$/, "") + "/c0"))
      : (fullUrl.replace(/\/+$/, "") + "/c0");

    const artists = [];
    for (const a of doc.select("#single_book ul.meta .authors a, #single_book ul.meta a.author")) {
      const t = (a.text || "").trim();
      if (t) artists.push(t);
    }

    const genres = [];
    for (const a of doc.select("#single_book .genres a[href*='/tag/']")) {
      const t = (a.text || "").trim();
      if (t) genres.push(t);
    }

    const metaLines = [];
    for (const row of doc.select("#single_book ul.meta li.d-row")) {
      const labelEl = row.selectFirst(".label");
      const valEl = row.selectFirst(".value");
      const lbl = labelEl ? (labelEl.text || "").trim() : "";
      const val = valEl ? (valEl.text || "").trim() : "";
      if (lbl || val) metaLines.push(lbl + " " + val);
    }

    const firstThumb = doc.selectFirst("#single_book .thumbs img");
    const thumbUrl = this.absUrl(
      firstThumb ? (firstThumb.attr("data-src") || firstThumb.attr("src") || "") : ""
    );

    return {
      name: name,
      imageUrl: thumbUrl,
      description: metaLines.join("\n"),
      link: url,
      author: artists.join(", "),
      artist: artists.join(", "),
      status: 5,
      genre: genres,
      chapters: [
        {
          name: "Chapter 0",
          url: chapterUrl,
          scanlator: ""
        }
      ]
    };
  }

  async getPageList(url) {
    const fullUrl = this.absUrl(url);
    const res = await this.client.get(fullUrl, this.getHeaders(this.base + "/"));
    const html = res.body || "";
    const urls = this.extractYtaw(html);
    const headers = this.getHeaders(fullUrl);
    const pages = [];

    for (let i = 0; i < urls.length; i++) {
      pages.push({
        url: urls[i],
        headers: headers
      });
    }

    if (pages.length === 0) {
      const doc = new Document(html);
      for (const img of doc.select("#imgs img")) {
        const src = this.absUrl(img.attr("data-src") || img.attr("src") || "");
        if (src) pages.push({ url: src, headers: headers });
      }
    }

    return pages;
  }

  getFilterList() {
    return [
      {
        type_name: "SelectFilter",
        name: "Search by",
        state: 0,
        values: ["Title", "Artist", "Parody"]
      }
    ];
  }

  getSourcePreferences() {
    return [];
  }
}