const mangayomiSources = [
  {
    "name": "AnimeToast",
    "id": 718305295,
    "lang": "de",
    "baseUrl": "https://animetoast.cc",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://animetoast.cc",
    "typeSource": "single",
    "itemType": 1,
    "version": "0.0.1",
    "pkgPath": "anime/src/de/animetoast.js",
    "isManga": false,
    "isNsfw": false,
    "hasCloudflare": true,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "sourceCodeUrl": "https://raw.githubusercontent.com/Gamecrasher7/Aniworld-Mangayomi/refs/heads/main/javascript/anime/src/de/animetoast.js",
    "dateFormat": "",
    "dateFormatLocale": "",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": ""
  }
];

const SERVERS = ["Voe", "FMoon", "VidM", "Mp4Upload"];

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  getHeaders(url = this.source.baseUrl) {
    return {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Referer": url,
    };
  }

  absUrl(href, base = this.source.baseUrl) {
    if (!href) return "";
    const trimmed = href.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    if (trimmed.startsWith("//")) {
      return `https:${trimmed}`;
    }
    return `${base.replace(/\/+$/, "")}/${trimmed.replace(/^\/+/, "")}`;
  }

  pickImage(imgEl) {
    if (!imgEl) return "";
    const srcset = imgEl.attr("srcset") || imgEl.attr("data-srcset") || "";
    if (srcset) {
      let bestUrl = "";
      let bestWidth = -1;
      for (const part of srcset.split(",")) {
        const tokens = part.trim().split(/\s+/);
        const url = tokens[0] || "";
        const widthMatch = (tokens[1] || "").match(/^(\d+)w$/i);
        const width = widthMatch ? parseInt(widthMatch[1], 10) : 0;
        if (url && width >= bestWidth) {
          bestWidth = width;
          bestUrl = url;
        }
      }
      if (bestUrl) return this.absUrl(bestUrl);
    }

    const raw =
      imgEl.attr("data-original") ||
      imgEl.attr("data-src") ||
      imgEl.attr("src") ||
      "";
    return this.absUrl(raw);
  }

  parseListingHtml(html, fallbackUrl) {
    const doc = new Document(html);
    const list = [];
    const seen = new Set();

    const selectors = [
      ".item",
      ".post-item",
      "article.post",
      ".video-item",
      ".loop-content .item",
    ];

    let cards = [];
    for (const sel of selectors) {
      const found = doc.select(sel);
      if (found && found.length > 0) {
        cards = found;
        break;
      }
    }

    for (const card of cards) {
      const linkEl =
        card.selectFirst("h2 a, h3 a, .post-title a, .entry-title a, .item-thumbnail a, a[href]");
      if (!linkEl) continue;

      const url = this.absUrl(linkEl.attr("href") || "");
      if (!url || url === this.source.baseUrl || seen.has(url)) continue;

      const imgEl = card.selectFirst("img");
      const title = (
        linkEl.attr("title") ||
        (imgEl ? imgEl.attr("alt") : "") ||
        linkEl.text ||
        ""
      ).trim();
      if (!title) continue;

      seen.add(url);
      list.push({
        name: title,
        link: url,
        imageUrl: this.pickImage(imgEl),
      });
    }

    const pageMatch = (doc.text || "").match(/Seite\s+(\d+)\s+von\s+(\d+)/i);
    const hasNextPage = pageMatch
      ? parseInt(pageMatch[1], 10) < parseInt(pageMatch[2], 10)
      : Boolean(doc.selectFirst(".next.page-numbers, .pagination .next, a[rel='next']"));

    return {
      list,
      hasNextPage,
      sourceUrl: fallbackUrl,
    };
  }

  async getPopular(page) {
    const url =
      page <= 1
        ? `${this.source.baseUrl}/tag/action/`
        : `${this.source.baseUrl}/tag/action/page/${page}/`;
    const res = await this.client.get(url, this.getHeaders());
    return this.parseListingHtml(res.body, url);
  }

  async getLatestUpdates(page) {
    const url =
      page <= 1
        ? `${this.source.baseUrl}/`
        : `${this.source.baseUrl}/page/${page}/`;
    const res = await this.client.get(url, this.getHeaders());
    return this.parseListingHtml(res.body, url);
  }

  async search(query, page, filters) {
    const encoded = encodeURIComponent(query.trim());
    const url =
      page <= 1
        ? `${this.source.baseUrl}/?s=${encoded}`
        : `${this.source.baseUrl}/page/${page}/?s=${encoded}`;
    const res = await this.client.get(url, this.getHeaders());
    return this.parseListingHtml(res.body, url);
  }

  async getDetail(url) {
    const fullUrl = this.absUrl(url);
    const res = await this.client.get(fullUrl, this.getHeaders());
    const doc = new Document(res.body);

    const titleEl = doc.selectFirst("h1.entry-title, h1.post-title, h1");
    const name = (titleEl ? titleEl.text : "").trim() || "AnimeToast";

    const posterEl = doc.selectFirst(
      ".entry-content img, .post-thumbnail img, .item-thumbnail img, article img"
    );
    const imageUrl = this.pickImage(posterEl);

    const descEl = doc.selectFirst(
      ".entry-content p, .synopsis, .description, meta[name='description']"
    );
    const description = descEl
      ? (descEl.attr("content") || descEl.text || "").trim()
      : "";

    const genre = [];
    const tagEls = doc.select(".tag-links a, .post-tags a, a[rel='tag']");
    for (const t of tagEls) {
      const txt = (t.text || "").trim();
      if (txt && !genre.includes(txt)) genre.push(txt);
    }

    const episodes = [];
    const seenEp = new Set();
    const linkEls = doc.select("a[href*='link=']");

    for (const a of linkEls) {
      const href = this.absUrl(a.attr("href") || "", fullUrl);
      if (!href || seenEp.has(href)) continue;

      const label = (a.text || "").trim();
      const linkMatch = href.match(/[?&]link=(\d+)/);
      const linkIndex = linkMatch ? parseInt(linkMatch[1], 10) : -1;

      const serverGuess =
        linkIndex >= 0 ? SERVERS[Math.floor(linkIndex / 12)] || "Mirror" : "Mirror";
      const epNumber = label || (linkIndex >= 0 ? `Ep. ${(linkIndex % 12) + 1}` : "Episode");

      seenEp.add(href);
      episodes.push({
        name: `${epNumber} (${serverGuess})`,
        url: href,
        scanlator: serverGuess,
      });
    }

    if (episodes.length === 0) {
      episodes.push({
        name: "Episode 1",
        url: fullUrl,
        scanlator: "Default",
      });
    }

    return {
      name,
      imageUrl,
      description,
      genre,
      status: 5,
      episodes: episodes.reverse(),
    };
  }

  extractEmbedsFromHtml(html, baseUrl) {
    const doc = new Document(html);
    const urls = [];

    const iframe = doc.selectFirst("#player-embed iframe, #player iframe, iframe");
    if (iframe) {
      const src =
        iframe.attr("src") ||
        iframe.attr("data-src") ||
        iframe.attr("data-lazy-src") ||
        "";
      if (src) urls.push(this.absUrl(src, baseUrl));
    }

    const attrMatches = html.match(
      /https?:\/\/(?:[^"'\s<>]*(?:vidmoly|voe|mp4upload|fmoon|stream|embed|player)[^"'\s<>]*)/gi
    );
    if (attrMatches) {
      for (const m of attrMatches) {
        if (!urls.includes(m)) urls.push(m);
      }
    }

    return urls;
  }

  async getVideoList(url) {
    const fullUrl = this.absUrl(url);
    const res = await this.client.get(fullUrl, this.getHeaders(fullUrl));
    let embeds = this.extractEmbedsFromHtml(res.body, fullUrl);

    if (embeds.length === 0) {
      const doc = new Document(res.body);
      const currentLink = doc.selectFirst("a.current-link[href], a[href*='link=']");
      if (currentLink) {
        const nextUrl = this.absUrl(currentLink.attr("href") || "", fullUrl);
        if (nextUrl && nextUrl !== fullUrl) {
          const nextRes = await this.client.get(nextUrl, this.getHeaders(fullUrl));
          embeds = this.extractEmbedsFromHtml(nextRes.body, nextUrl);
        }
      }
    }

    const videos = [];
    for (let i = 0; i < embeds.length; i++) {
      const embedUrl = embeds[i];
      const hostName =
        SERVERS.find((s) => embedUrl.toLowerCase().includes(s.toLowerCase())) ||
        `Server ${i + 1}`;
      videos.push({
        url: embedUrl,
        originalUrl: embedUrl,
        quality: hostName,
      });
    }

    return videos;
  }
}