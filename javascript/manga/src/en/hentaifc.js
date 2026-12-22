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
    "sourceCodeUrl": "https://raw.githubusercontent.com/Gamecrasher7/Aniworld-Mangayomi/main/javascript/manga/src/en/hentaifc.js",
    "apiUrl": "",
    "version": "0.0.4",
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

  baseUrlClean() {
    return (this.source && this.source.baseUrl ? this.source.baseUrl : "https://hentaifc.com").replace(/\/+$/, "");
  }

  getHeaders(referer) {
    var base = this.baseUrlClean();
    return {
      "Referer": referer || (base + "/"),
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
    var base = this.baseUrlClean();
    return base + (u.charAt(0) === "/" ? u : "/" + u);
  }

  decodeAsciiCodes(str) {
    if (!str) return "";
    var parts = str.trim().split(/\s+/);
    var out = "";
    for (var i = 0; i < parts.length; i++) {
      var code = parseInt(parts[i], 10);
      if (!isNaN(code)) out += String.fromCharCode(code);
    }
    return out;
  }

  extractYtaw(html) {
    if (!html) return [];
    var match = html.match(/var\s+ytaw\s*=\s*\[([\s\S]*?)\]\s*;/);
    if (!match || !match[1]) return [];
    var rawItems = match[1].match(/'([^']+)'|"([^"]+)"/g) || [];
    var urls = [];
    for (var i = 0; i < rawItems.length; i++) {
      var cleaned = rawItems[i].slice(1, -1);
      var decoded = this.decodeAsciiCodes(cleaned);
      if (decoded) urls.push(decoded);
    }
    return urls;
  }

  parseTagQuery(rawQuery) {
    var trimmed = (rawQuery || "").trim();
    var match = trimmed.match(/^(?:tag|filter)\s*:\s*(.+)$/i);
    if (!match) return null;

    var body = match[1].trim();
    var includeMode = "and";
    var order = "latest";

    var modeMatch = body.match(/^(and|or)\s*:\s*(.+)$/i);
    if (modeMatch) {
      includeMode = modeMatch[1].toLowerCase();
      body = modeMatch[2].trim();
    }

    var orderMatch = body.match(/^(latest|views|popular)\s*:\s*(.+)$/i);
    if (orderMatch) {
      order = orderMatch[1].toLowerCase();
      body = orderMatch[2].trim();
    }

    var rawTokens = body.split(/[\s,]+/);
    var includeSlugs = [];
    var excludeSlugs = [];

    for (var i = 0; i < rawTokens.length; i++) {
      var token = rawTokens[i].trim().toLowerCase();
      if (!token) continue;
      if (token.indexOf("-") === 0 && token.length > 1) {
        excludeSlugs.push(token.slice(1));
      } else {
        includeSlugs.push(token);
      }
    }

    return {
      includeSlugs: includeSlugs,
      excludeSlugs: excludeSlugs,
      includeMode: includeMode,
      order: order
    };
  }

  parseListPage(html, page) {
    var doc = new Document(html || "");
    var list = [];
    var items = doc.select("#book_list .item");

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var titleLink = item.selectFirst(".title a");
      var href = titleLink ? (titleLink.attr("href") || "") : "";
      var name = titleLink ? (titleLink.text || "").trim() : "";
      if (!href || !name) continue;

      var img = item.selectFirst(".media img");
      var imageUrl = this.absUrl(
        img ? (img.attr("data-src") || img.attr("src") || "") : ""
      );

      list.push({
        name: name,
        imageUrl: imageUrl,
        link: href
      });
    }

    var nextEl = doc.selectFirst("ul.uk-pagination a.next, ul.uk-pagination a[href*='/page/" + (page + 1) + "']");
    return {
      list: list,
      hasNextPage: Boolean(nextEl) || list.length >= 15
    };
  }

  async getPopular(page) {
    var p = page && page > 0 ? page : 1;
    var base = this.baseUrlClean();
    var url = p === 1 ? (base + "/") : (base + "/page/" + p);
    var res = await this.client.get(url, this.getHeaders(base + "/"));
    return this.parseListPage(res.body || "", p);
  }

  async getLatestUpdates(page) {
    return await this.getPopular(page);
  }

  async search(query, page, filters) {
    var p = page && page > 0 ? page : 1;
    var base = this.baseUrlClean();
    var tagSearch = this.parseTagQuery(query);

    if (tagSearch && (tagSearch.includeSlugs.length > 0 || tagSearch.excludeSlugs.length > 0)) {
      var tagUrl =
        base +
        "/tag-search/?filter=1" +
        "&include=" + encodeURIComponent(tagSearch.includeSlugs.join("_")) +
        "&exclude=" + encodeURIComponent(tagSearch.excludeSlugs.join("_")) +
        "&include_mode=" + encodeURIComponent(tagSearch.includeMode) +
        "&pages=" +
        "&order=" + encodeURIComponent(tagSearch.order) +
        "&parody=0" +
        (p > 1 ? "&page=" + p : "");
      var tagRes = await this.client.get(tagUrl, this.getHeaders(base + "/tag-search"));
      return this.parseListPage(tagRes.body || "", p);
    }

    var q = encodeURIComponent((query || "").trim());
    var url =
      base +
      "/?search=" +
      q +
      "&search_by=title" +
      (p > 1 ? "&page=" + p : "");
    var res = await this.client.get(url, this.getHeaders(base + "/"));
    return this.parseListPage(res.body || "", p);
  }

  async getDetail(url) {
    var base = this.baseUrlClean();
    var fullUrl = this.absUrl(url);
    var res = await this.client.get(fullUrl, this.getHeaders(base + "/"));
    var html = res.body || "";
    var doc = new Document(html);

    var h1 = doc.selectFirst("#single_book h1.heading, h1");
    var name = h1 ? (h1.text || "").trim() : "Titel";

    var readLink = doc.selectFirst("#single_book .thumbs a.label");
    var chapterUrl = readLink
      ? (readLink.attr("href") || (fullUrl.replace(/\/+$/, "") + "/c0"))
      : (fullUrl.replace(/\/+$/, "") + "/c0");

    var artists = [];
    var artistEls = doc.select("#single_book ul.meta .authors a, #single_book ul.meta a.author");
    for (var i = 0; i < artistEls.length; i++) {
      var at = (artistEls[i].text || "").trim();
      if (at) artists.push(at);
    }

    var genres = [];
    var genreEls = doc.select("#single_book .genres a[href*='/tag/']");
    for (var j = 0; j < genreEls.length; j++) {
      var gt = (genreEls[j].text || "").trim();
      if (gt) genres.push(gt);
    }

    var metaLines = [];
    var rows = doc.select("#single_book ul.meta li.d-row");
    for (var k = 0; k < rows.length; k++) {
      var row = rows[k];
      var labelEl = row.selectFirst(".label");
      var valEl = row.selectFirst(".value");
      var lbl = labelEl ? (labelEl.text || "").trim() : "";
      var val = valEl ? (valEl.text || "").trim() : "";
      if (lbl || val) metaLines.push(lbl + " " + val);
    }

    var firstThumb = doc.selectFirst("#single_book .thumbs img");
    var thumbUrl = this.absUrl(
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
    var base = this.baseUrlClean();
    var fullUrl = this.absUrl(url);
    var res = await this.client.get(fullUrl, this.getHeaders(base + "/"));
    var html = res.body || "";
    var urls = this.extractYtaw(html);
    var headers = this.getHeaders(fullUrl);
    var pages = [];

    for (var i = 0; i < urls.length; i++) {
      pages.push({
        url: urls[i],
        headers: headers
      });
    }

    if (pages.length === 0) {
      var doc = new Document(html);
      var imgs = doc.select("#imgs img");
      for (var j = 0; j < imgs.length; j++) {
        var src = this.absUrl(imgs[j].attr("data-src") || imgs[j].attr("src") || "");
        if (src) pages.push({ url: src, headers: headers });
      }
    }

    return pages;
  }

  getFilterList() {
    return [];
  }

  getSourcePreferences() {
    return [];
  }
}