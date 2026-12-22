const mangayomiSources = [
  {
    "name": "AniWorld",
    "id": 718305294,
    "lang": "de",
    "baseUrl": "https://aniworld.to",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://aniworld.to",
    "typeSource": "single",
    "itemType": 1,
    "version": "0.0.13",
    "pkgPath": "anime/src/de/aniworld.js",
    "isManga": false,
    "isNsfw": false,
    "hasCloudflare": false,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "sourceCodeUrl": "https://raw.githubusercontent.com/Gamecrasher7/Aniworld-Mangayomi/refs/heads/main/javascript/anime/src/de/aniworld.js",
    "dateFormat": "",
    "dateFormatLocale": "",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": ""
  }
];

// ---- Filter-Auswahllisten (Werte entsprechen dem Filterformular der Genre-Seiten /genre/<slug>) ----
const AW_GENRES = [
  ["Alle", ""],
  ["Sprache: Deutsch (Synchron)", "ger"],
  ["Sprache: Deutsch (Untertitel)", "gersub"],
  ["Sprache: Englisch (Untertitel)", "engsub"],
  ["Abenteuer", "abenteuer"],
  ["Action", "action"],
  ["Anime", "anime"],
  ["Comedy", "comedy"],
  ["Drama", "drama"],
  ["Fantasy", "fantasy"],
  ["Komödie", "komodie"],
  ["Mystery", "mystery"]
];
const AW_SORTS = [
  ["Name A-Z", "name_asc"],
  ["Name Z-A", "name_desc"],
  ["Neueste Aktualisierung", "latest"],
  ["Veröffentlichungsdatum", "release"],
  ["Meiste Bewertungen", "ratings_desc"]
];
const AW_FSK = [
  ["Alle", ""],
  ["FSK 0", "0"],
  ["FSK 6", "6"],
  ["FSK 12", "12"],
  ["FSK 16", "16"],
  ["FSK 18", "18"]
];
const AW_EXCLUDE = [
  ["Keins", ""],
  ["Boys Love", "7"],
  ["Ecchi", "9"],
  ["Fighting-Shounen", "13"],
  ["Ganbatte", "14"],
  ["Harem", "18"],
  ["Magical Girl", "23"],
  ["Mecha", "24"],
  ["Yuri", "33"]
];

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
    // Client ohne Auto-Redirect, um die Hoster-URL aus dem Location-Header zu lesen
    this.noRedirectClient = new Client({ "followRedirects": false });
  }

  get base() {
    return this.source.baseUrl;
  }

  getHeaders(url) {
    return {
      "Referer": this.base + "/",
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
    if (u.startsWith("http")) return u;
    if (u.startsWith("//")) return "https:" + u;
    return this.base + (u.startsWith("/") ? u : "/" + u);
  }

  relUrl(u) {
    return (u || "").replace(this.base, "");
  }

  // ---------- Listen (Popular / Latest) ----------

  // Karten auf /beliebte-animes: <a class="show-card" href="/anime/<slug>[/staffel-N]"><img alt="Titel" ...>
  parseSeriesList(html) {
    this._covers = this._covers || {};
    const doc = new Document(html);
    const seen = {};
    const list = [];
    for (const a of doc.select("a.show-card[href^='/anime/']")) {
      // /anime/banana-fish/staffel-1 -> /anime/banana-fish
      const m = (a.attr("href") || "").match(/^\/anime\/[^\/?#]+/);
      if (!m) continue;
      const link = m[0];
      if (seen[link]) continue;
      const img = a.selectFirst("img");
      if (!img) continue;
      const name = (img.attr("alt") || "").trim();
      if (!name) continue;
      let src = img.attr("data-src") || "";
      if (!src) {
        const s0 = img.attr("src") || "";
        if (s0.indexOf("data:") !== 0) src = s0;
      }
      seen[link] = true;
      const imageUrl = this.absUrl(src);
      if (imageUrl) this._covers[link] = imageUrl;
      list.push({ name, imageUrl, link });
    }
    return list;
  }

  // Katalog /animes: <li class="series-item" data-search="..."><a href="/anime/<slug>">Titel</a></li>
  async getCatalog() {
    if (this._catalog) return this._catalog;
    const res = await this.client.get(this.base + "/animes", this.getHeaders());
    const doc = new Document(res.body);
    const items = [];
    for (const li of doc.select("li.series-item")) {
      const a = li.selectFirst("a[href^='/anime/']");
      if (!a) continue;
      items.push({
        name: a.text.trim(),
        imageUrl: "",
        link: a.attr("href"),
        hay: ((li.attr("data-search") || "") + " " + a.text).toLowerCase()
      });
    }
    this._catalog = items;
    return items;
  }

  // Cover einer Serie von deren Seite holen (mit Zwischenspeicher)
  async fetchCover(link) {
    this._covers = this._covers || {};
    if (this._covers[link]) return this._covers[link];
    let img = "";
    try {
      const res = await this.client.get(this.absUrl(link), this.getHeaders());
      const html = res.body || "";
      const doc = new Document(html);
      const el = doc.selectFirst(".series-hero__poster img");
      if (el) {
        let src = el.attr("data-src") || "";
        if (!src) {
          const s0 = el.attr("src") || "";
          if (s0.indexOf("data:") !== 0) src = s0;
        }
        img = src ? this.absUrl(src) : "";
      }
      if (!img) {
        const og = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "";
        img = og ? this.absUrl(og) : "";
      }
    } catch (e) {}
    if (img) this._covers[link] = img;
    return img;
  }

  // Fehlende Cover der angezeigten Einträge nachladen (in kleinen Gruppen parallel)
  async fillCovers(items) {
    this._covers = this._covers || {};
    const missing = [];
    for (const it of items) {
      if (it.imageUrl) continue;
      if (this._covers[it.link]) it.imageUrl = this._covers[it.link];
      else missing.push(it);
    }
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
    const slice = items.slice(start, start + size).map((i) => ({ name: i.name, imageUrl: i.imageUrl, link: i.link }));
    await this.fillCovers(slice);
    return { list: slice, hasNextPage: start + size < items.length };
  }

  formatDateLocal(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // Neue Folgen aus dem Anime-Kalender (/api/calendar): pro Serie ein Eintrag, nur der Serientitel.
  // Zuerst bereits erschienene Folgen (neueste zuerst), danach kommende.
  async getCalendarEpisodes() {
    if (this._calendarCache) return this._calendarCache;
    const releasedEps = [];
    const upcomingEps = [];
    try {
      const res = await this.client.get(this.base + "/api/calendar", this.getHeaders());
      const json = JSON.parse(res.body || "{}");
      const todayIso = this.formatDateLocal(new Date());
      const dates = Object.keys(json || {}).sort();
      const past = dates.filter((d) => d <= todayIso).reverse();
      const future = dates.filter((d) => d > todayIso);
      const byTime = (x, y) => String(x.time || "").localeCompare(String(y.time || ""));
      for (const d of past) {
        const arr = Array.isArray(json[d]) ? json[d].slice().sort(byTime).reverse() : [];
        for (const ep of arr) (ep.released === false ? upcomingEps : releasedEps).push(ep);
      }
      for (const d of future) {
        const arr = Array.isArray(json[d]) ? json[d].slice().sort(byTime) : [];
        for (const ep of arr) upcomingEps.push(ep);
      }
    } catch (e) {}

    const items = [];
    const seen = {};
    for (const ep of releasedEps.concat(upcomingEps)) {
      const m = String(ep.url || ep.link || ep.series_url || "").match(/\/anime\/[^\/?#]+/);
      const link = m ? m[0] : "";
      const name = String(ep.title || ep.series_title || ep.name || "").replace(/\s+/g, " ").trim();
      if (!link || !name || seen[link]) continue;
      seen[link] = true;
      const coverRaw = ep.cover_url || (ep.poster ? "/media/images/channel/desktop/" + ep.poster : "");
      items.push({ name, imageUrl: coverRaw ? this.absUrl(coverRaw) : "", link });
    }
    this._calendarCache = items;
    return items;
  }

  async getPopular(page) {
    const res = await this.client.get(this.base + "/beliebte-animes", this.getHeaders());
    return { list: this.parseSeriesList(res.body), hasNextPage: false };
  }

  async getLatestUpdates(page) {
    const cal = await this.getCalendarEpisodes();
    if (cal.length > 0) return this.pageSlice(cal, page);
    return this.pageSlice(await this.getCatalog(), page);
  }

  // ---------- Suche ----------

  // Die Webseite filtert den Katalog selbst im Browser (data-search) – das machen wir genauso.
  // Werte aus den Filtern lesen (Reihenfolge wie in getFilterList)
  readFilters(filters) {
    const f = filters || [];
    const pick = (i) => {
      const x = f[i];
      if (!x || typeof x.state !== "number" || !x.values) return "";
      const v = x.values[x.state];
      return v ? String(v.value || "") : "";
    };
    const manual = f[6] && typeof f[6].state === "string" ? f[6].state.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") : "";
    const r = { genre: manual || pick(0), sort: pick(1), fsk: pick(2), from: pick(3), to: pick(4), exclude: pick(5) };
    r.active = !!(r.genre || (r.sort && r.sort !== "name_asc") || r.fsk || r.from || r.to || r.exclude);
    return r;
  }

  // Durchstöbern über die Genre-Seiten mit denselben Parametern wie das Filterformular der Webseite
  async browseGenre(f, page) {
    const slug = f.genre || "anime"; // ohne Genre: Sammelkategorie "Anime"
    const p = [];
    if (f.fsk) p.push("fsk=" + f.fsk);
    if (f.exclude) p.push("exclude_primary=" + f.exclude);
    if (f.from) p.push("prod_start=" + f.from);
    if (f.to) p.push("prod_end=" + f.to);
    if (f.sort && f.sort !== "name_asc") p.push("sort=" + f.sort);
    if (page > 1) p.push("page=" + page);
    const url = this.base + "/genre/" + slug + (p.length ? "?" + p.join("&") : "");
    const res = await this.client.get(url, this.getHeaders());
    const html = res.body || "";
    const list = this.parseSeriesList(html);
    const doc = new Document(html);
    const hasNext = !!doc.selectFirst("a[rel='next']");
    return { list, hasNextPage: hasNext };
  }

  async search(query, page, filters) {
    const f = this.readFilters(filters);
    if (!(query || "").trim() && f.active) return await this.browseGenre(f, page);
    const q = (query || "").toLowerCase().trim();
    const catalog = await this.getCatalog();
    if (!q) return this.pageSlice(catalog, page);
    const words = q.split(/\s+/);
    const hits = catalog.filter((i) => words.every((w) => i.hay.indexOf(w) !== -1));
    // Titel-Treffer vor reinen Alias-Treffern
    hits.sort((x, y) => {
      const tx = x.name.toLowerCase().indexOf(q) !== -1 ? 0 : 1;
      const ty = y.name.toLowerCase().indexOf(q) !== -1 ? 0 : 1;
      return tx - ty;
    });
    return this.pageSlice(hits, page);
  }

  // ---------- Details + Episoden ----------

  async getDetail(url) {
    const link = this.relUrl(url).split("?")[0].replace(/\/staffel-\d+.*$/, "").replace(/\/+$/, "");
    const res = await this.client.get(this.absUrl(link), this.getHeaders());
    const doc = new Document(res.body);

    const titleEl = doc.selectFirst("h1.series-hero__title") || doc.selectFirst("h1");
    const name = titleEl ? titleEl.text.trim() : "";

    const cover = doc.selectFirst(".series-hero__poster img");
    const imageUrl = cover ? this.absUrl(cover.attr("data-src") || cover.attr("src")) : "";

    const descEl = doc.selectFirst("[data-desc-body]");
    const description = descEl ? descEl.text.trim() : "";

    const genre = doc.select(".series-hero__genres a.series-genre-tag").map((g) => g.text.trim());
    const status = 5;

    // Staffeln (Pills) einsammeln, Duplikate entfernen
    const seasons = [];
    const seen = {};
    for (const a of doc.select("#season-nav a[href]")) {
      const href = a.attr("href");
      if (!href || seen[href]) continue;
      seen[href] = true;
      seasons.push(href);
    }
    if (seasons.length === 0) seasons.push(link + "/staffel-1");

    const chapters = [];
    for (const sHref of seasons) {
      const sRes = await this.client.get(this.absUrl(sHref), this.getHeaders());
      const sDoc = new Document(sRes.body);
      const sm = sHref.match(/staffel-(\d+)/);
      const prefix = sm ? (parseInt(sm[1]) === 0 ? "Film" : "S" + parseInt(sm[1])) : "Film";

      const rows = sDoc.select("tr.episode-row");
      for (const row of rows) {
        // Die Zeile ist per onclick="window.location='/anime/...'" verlinkt, nicht per <a>
        const m = (row.attr("onclick") || "").match(/'([^']+)'/);
        if (!m) continue;
        const numEl = row.selectFirst("th");
        const epNo = numEl ? numEl.text.trim() : "?";
        const ger = row.selectFirst("strong.episode-title-ger");
        const eng = row.selectFirst("span.episode-title-eng");
        let title = ger ? ger.text.trim() : "";
        if (!title && eng) title = eng.text.trim();
        chapters.push({
          name: prefix + " E" + epNo + (title ? " - " + title : ""),
          url: m[1],
          scanlator: ""
        });
      }

      // Fallback: Episoden-Navigation, falls die Tabelle fehlt
      if (rows.length === 0) {
        for (const a of sDoc.select("#episode-nav a[href]")) {
          chapters.push({ name: prefix + " E" + a.text.trim(), url: a.attr("href"), scanlator: "" });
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
        info = "HTTP " + res.statusCode + " hdr=" + Object.keys(h).join(",") + " body=" + body.length + "B " + body.replace(/\s+/g, " ").substring(0, 130);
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
    const str = String(input).replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, "");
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

  // HLS: IMMER die Master-Playlist als "Auto" anbieten (Bild + Ton, Qualität wählt der Player).
  // Einzelqualitäten nur, wenn der Ton NICHT in einer separaten Spur liegt – sonst wären sie stumm.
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
          const full = u.indexOf("http") === 0 ? u : m3u8.substring(0, m3u8.lastIndexOf("/") + 1) + u;
          variants.push({ h: r ? parseInt(r[1]) : 0, v: { url: full, originalUrl: m3u8, quality: prefix + (r ? r[1] + "p" : "Stream"), headers } });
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
    const playHeaders = { "User-Agent": ua, "Referer": this.origin(url) + "/", "Origin": this.origin(url) };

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
        // Direkter MP4-Link (Bild + Ton in einer Datei, startet am schnellsten) zuerst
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
    if (!dbg.msg) dbg.msg = "kein Stream gefunden (HTML " + html.length + " B, json=" + (jm ? "ja" : "nein") + ")";
    return [];
  }

  // Kurzbeschreibung einer Hoster-Seite für die Diagnose
  sniff(html) {
    const t = String(html || "");
    const has = (x) => (t.indexOf(x) !== -1 ? "ja" : "nein");
    const cf = /cloudflare|cf-chl|captcha|just a moment|attention required|access denied/i.test(t) ? "ja" : "nein";
    return "len=" + t.length + " m3u8=" + has("m3u8") + " mp4=" + has(".mp4") + " eval=" + has("eval(function") + " cf/captcha=" + cf + " Anfang: " + t.replace(/\s+/g, " ").substring(0, 110);
  }

  // Ausführlichere Seitenanalyse (Titel, Skripte, Schlüsselwörter) für die Diagnose
  sniffDeep(html) {
    const t = String(html || "");
    const title = (t.match(/<title[^>]*>([^<]*)/i) || [])[1] || "";
    const srcs = [];
    const re = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = re.exec(t)) && srcs.length < 6) srcs.push(m[1].split("/").pop().split("?")[0]);
    const kw = ["jwplayer", "sources", "atob(", "fetch(", "XMLHttpRequest", "eval(", "iframe", "hls", "file:", "Function("].filter((k) => t.indexOf(k) !== -1);
    const inl = [];
    const re2 = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    while ((m = re2.exec(t)) && inl.length < 3) {
      const c = m[1].replace(/\s+/g, " ").trim();
      if (c.length > 20) inl.push(c.substring(0, 90) + "[" + c.length + "]");
    }
    return "title=" + title.trim() + " scripts=" + srcs.join(",") + " kw=" + kw.join(",") + " inline=" + inl.join(" || ");
  }

  // Dean-Edwards-Packer (eval(function(p,a,c,k,e,d)...)) entpacken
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
        const res = await this.client.get(u, { "User-Agent": ua, "Referer": this.base + "/", "Accept-Language": "de-DE,de;q=0.9,en;q=0.8" });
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
    dbg.msg = "kein Stream. URL=" + url + " versucht: " + tried.join(" ") + " | " + this.sniffDeep(lastHtml);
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
    return [{ url: link, originalUrl: url, quality: prefix + "MP4", headers: { "Referer": "https://streamtape.com/" } }];
  }

  async extractDood(url, prefix, dbg) {
    const ua = this.getHeaders()["User-Agent"];
    const res = await this.client.get(url.replace("/d/", "/e/"), { "User-Agent": ua, "Referer": url });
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
    return [{ url: link, originalUrl: url, quality: prefix + "MP4", headers: { "User-Agent": ua, "Referer": host + "/" } }];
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
    const doc = new Document(res.body);

    // data-language-id: 1 = Deutsch (Synchron), 2 = Englisch (Untertitel), 3 = Deutsch (Untertitel)
    const langNames = { "1": "Deutsch", "2": "Japanisch (Eng Sub)", "3": "Japanisch (Ger Sub)" };
    const prefLang = this.pref("pref_language", "1");
    const prefHoster = this.pref("pref_hoster", "VOE").toLowerCase();
    const debug = this.pref("pref_debug", false) === true;

    const experimental = this.pref("pref_experimental", false) === true;
    const entries = [];
    for (const b of doc.select("button.hb-host-item[data-play-url]")) {
      const hn = (b.attr("data-provider-name") || "").toLowerCase();
      // Filemoon (verschlüsselte SPA) und Doodstream (liefert nur Startseite) funktionieren derzeit nicht
      if (!experimental && (hn.indexOf("filemoon") !== -1 || hn.indexOf("dood") !== -1)) continue;
      entries.push({
        langKey: b.attr("data-language-id"),
        target: b.attr("data-play-url"),
        hoster: b.attr("data-provider-name") || "Unbekannt"
      });
    }

    entries.sort((a, b) => {
      const la = a.langKey === prefLang ? 0 : 1;
      const lb = b.langKey === prefLang ? 0 : 1;
      if (la !== lb) return la - lb;
      const ha = a.hoster.toLowerCase().indexOf(prefHoster) !== -1 ? 0 : 1;
      const hb = b.hoster.toLowerCase().indexOf(prefHoster) !== -1 ? 0 : 1;
      return ha - hb;
    });

    // Alle Hoster parallel auflösen (statt nacheinander) – Reihenfolge bleibt erhalten.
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
        diag = { hoster: e.hoster, text: "⚠ " + label + " - " + e.hoster + " @" + host + ": " + dbg.msg };
      }
      return { vids, diag };
    });
    const results = await Promise.all(jobs);

    // Funktionierende Streams zuerst. Diagnose-Einträge nur auf Wunsch oder wenn gar nichts lief,
    // immer am Ende und mit eindeutiger URL (sonst wählt der Player sie als Standard / führt sie zusammen).
    const videos = [];
    const diags = [];
    for (const r of results) {
      for (const v of r.vids) videos.push(v);
      if (r.diag) diags.push(r.diag);
    }
    if (debug || videos.length === 0) {
      // Pro Hoster nur eine Diagnose, in kurze Zeilen zerlegt (die Qualitätsliste kürzt lange Namen ab).
      const seen = {};
      let n = 0;
      for (const d of diags) {
        if (seen[d.hoster]) continue;
        seen[d.hoster] = true;
        const chunks = d.text.match(/[\s\S]{1,38}/g) || [d.text];
        chunks.forEach((c, i) => {
          n++;
          const u = this.base + "/#diagnose-" + n;
          videos.push({ url: u, originalUrl: u, quality: (i === 0 ? "" : "· ") + c, headers: {} });
        });
      }
    }
    return videos;
  }

  // ---------- Filter / Einstellungen ----------

  getFilterList() {
    const select = (name, table) => ({
      type_name: "SelectFilter",
      name: name,
      state: 0,
      values: table.map((o) => ({ type_name: "SelectOption", name: o[0], value: o[1] }))
    });
    const years = [["Alle", ""]];
    for (let y = new Date().getFullYear(); y >= 1950; y--) years.push([String(y), String(y)]);
    return [
      select("Genre", AW_GENRES),
      select("Sortieren nach", AW_SORTS),
      select("FSK", AW_FSK),
      select("Jahr von", years),
      select("Jahr bis", years),
      select("Ohne Hauptgenre", AW_EXCLUDE),
      { type_name: "TextFilter", name: "Anderes Genre (Slug, z. B. harem)", state: "" }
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
          entries: ["Deutsch", "Japanisch (Eng Sub)", "Japanisch (Ger Sub)"],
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
          summary: "Zeigt am Ende der Qualitätsliste ⚠-Einträge mit der Fehlerursache (ohne funktionierenden Stream immer)",
          value: false
        }
      }
    ];
  }
}
