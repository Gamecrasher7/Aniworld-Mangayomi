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
    "version": "0.0.6",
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
      list.push({ name, imageUrl: this.absUrl(src), link });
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

  pageSlice(items, page) {
    const size = 30;
    const start = (page - 1) * size;
    const slice = items.slice(start, start + size).map((i) => ({ name: i.name, imageUrl: i.imageUrl, link: i.link }));
    return { list: slice, hasNextPage: start + size < items.length };
  }

  async getPopular(page) {
    const res = await this.client.get(this.base + "/beliebte-animes", this.getHeaders());
    return { list: this.parseSeriesList(res.body), hasNextPage: false };
  }

  // Die Seite bietet keine "neu"-Liste mit bekannter Struktur; Fallback: kompletter Katalog (A-Z).
  async getLatestUpdates(page) {
    return this.pageSlice(await this.getCatalog(), page);
  }

  // ---------- Suche ----------

  // Die Webseite filtert den Katalog selbst im Browser (data-search) – das machen wir genauso.
  async search(query, page, filters) {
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

  async resolveRedirect(target) {
    const url = this.absUrl(target);
    try {
      const res = await this.noRedirectClient.get(url, this.getHeaders());
      const loc = res.headers && (res.headers["location"] || res.headers["Location"]);
      if (loc) return this.absUrl(loc);
      const body = res.body || "";
      const m =
        body.match(/(?:window\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/) ||
        body.match(/http-equiv=["']refresh["'][^>]*url=([^"'>\s]+)/i) ||
        body.match(/<iframe[^>]+src=["']([^"']+)["']/i);
      if (m && m[1].indexOf("http") === 0) return m[1];
    } catch (e) {}
    try {
      const res = await this.client.get(url, this.getHeaders());
      if (res.request && res.request.url && res.request.url.indexOf("/r?t=") === -1) return res.request.url;
    } catch (e) {}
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

  // Master-Playlist in einzelne Qualitäten zerlegen (wie bei HiAnime)
  async hlsVariants(m3u8, headers, prefix) {
    const out = [];
    try {
      const res = await this.client.get(m3u8, headers);
      const body = res.body || "";
      if (body.indexOf("#EXT-X-STREAM-INF") < 0) throw new Error("flat");
      const lines = body.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        const r = line.match(/RESOLUTION=\d+x(\d+)/);
        for (let j = i + 1; j < lines.length; j++) {
          const u = lines[j].trim();
          if (!u || u.charAt(0) === "#") continue;
          let full = u;
          if (u.indexOf("http") !== 0) full = m3u8.substring(0, m3u8.lastIndexOf("/") + 1) + u;
          out.push({ url: full, originalUrl: m3u8, quality: prefix + (r ? r[1] + "p" : "Auto"), headers });
          break;
        }
      }
      out.sort((a, b) => (parseInt(b.quality.replace(/\D/g, "")) || 0) - (parseInt(a.quality.replace(/\D/g, "")) || 0));
    } catch (e) {}
    if (out.length === 0) out.push({ url: m3u8, originalUrl: m3u8, quality: prefix + "Auto", headers });
    return out;
  }

  // ---------- Hoster ----------

  async extractVoe(url, prefix) {
    const hdr = { "User-Agent": this.getHeaders()["User-Agent"], "Referer": url };
    let res = await this.client.get(url, hdr);
    let html = res.body || "";

    // VOE leitet teils per JS auf eine Mirror-Domain weiter
    const redir = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
    if (redir) {
      url = redir[1];
      hdr.Referer = url;
      res = await this.client.get(url, hdr);
      html = res.body || "";
    }
    const playHeaders = { "User-Agent": hdr["User-Agent"], "Referer": this.origin(url) + "/" };

    // Variante A: verschleiertes JSON in <script type="application/json">
    const jm = html.match(/<script[^>]+type="application\/json"[^>]*>\s*\["([^"]+)"\]\s*<\/script>/);
    if (jm) {
      try {
        let t = this.rot13(jm[1]);
        t = t.replace(/@\$|\^\^|~@|%\?|\*~|!!|#&/g, "");
        t = this.b64decode(t);
        let shifted = "";
        for (let i = 0; i < t.length; i++) shifted += String.fromCharCode(t.charCodeAt(i) - 3);
        const data = JSON.parse(this.b64decode(shifted.split("").reverse().join("")));
        const src = data.source || data.direct_access_url;
        if (src) {
          if (src.indexOf(".m3u8") !== -1) return await this.hlsVariants(src, playHeaders, prefix);
          return [{ url: src, originalUrl: src, quality: prefix + "MP4", headers: playHeaders }];
        }
      } catch (e) {}
    }

    // Variante B: ältere Seiten mit base64 in 'hls' / 'mp4'
    const hls = html.match(/['"]hls['"]\s*:\s*['"]([^'"]+)['"]/);
    if (hls) {
      const src = hls[1].indexOf("http") === 0 ? hls[1] : this.b64decode(hls[1]);
      return await this.hlsVariants(src, playHeaders, prefix);
    }
    const mp4 = html.match(/['"]mp4['"]\s*:\s*['"]([^'"]+)['"]/);
    if (mp4) {
      const src = mp4[1].indexOf("http") === 0 ? mp4[1] : this.b64decode(mp4[1]);
      return [{ url: src, originalUrl: src, quality: prefix + "MP4", headers: playHeaders }];
    }
    return [];
  }

  async extractStreamtape(url, prefix) {
    const res = await this.client.get(url, this.getHeaders());
    const html = res.body || "";
    const m = html.match(/(?:robotlink|ideoooolink)'\)\.innerHTML\s*=\s*(.+?);/);
    if (!m) return [];
    // Ausdruck wie: '//streamtape.com/get_video?id=..&token=' + ('xcdMtoken').substring(2).substring(1)
    const parts = m[1].match(/'([^']*)'\s*\+\s*\(\s*'([^']*)'\s*\)((?:\.substring\(\d+\))*)/);
    if (!parts) return [];
    let tail = parts[2];
    const subs = parts[3].match(/\d+/g) || [];
    for (const n of subs) tail = tail.substring(parseInt(n));
    let link = parts[1] + tail;
    if (link.indexOf("//") === 0) link = "https:" + link;
    return [{ url: link, originalUrl: url, quality: prefix + "Streamtape", headers: { "Referer": "https://streamtape.com/" } }];
  }

  async extractDood(url, prefix) {
    const ua = this.getHeaders()["User-Agent"];
    const res = await this.client.get(url.replace("/d/", "/e/"), { "User-Agent": ua, "Referer": url });
    const html = res.body || "";
    const pm = html.match(/\/pass_md5\/[^'"]+/);
    if (!pm) return [];
    const host = (res.request && res.request.url) ? this.origin(res.request.url) : this.origin(url);
    const tokenM = pm[0].match(/\/([^/]+)$/);
    const md5 = await this.client.get(host + pm[0], { "User-Agent": ua, "Referer": host + "/" });
    const base = (md5.body || "").trim();
    if (!base || base.indexOf("http") !== 0) return [];
    let rand = "";
    const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    for (let i = 0; i < 10; i++) rand += abc.charAt(Math.floor(Math.random() * abc.length));
    const link = base + rand + "?token=" + (tokenM ? tokenM[1] : "") + "&expiry=" + Date.now();
    return [{ url: link, originalUrl: url, quality: prefix + "Doodstream", headers: { "User-Agent": ua, "Referer": host + "/" } }];
  }

  async extractVidoza(url, prefix) {
    const res = await this.client.get(url, this.getHeaders());
    const m = (res.body || "").match(/src:\s*"(https?:[^"]+\.mp4)"/);
    if (!m) return [];
    return [{ url: m[1], originalUrl: m[1], quality: prefix + "Vidoza", headers: { "Referer": url } }];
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

  async extractFilemoon(url, prefix) {
    const ua = this.getHeaders()["User-Agent"];
    let hdr = { "User-Agent": ua, "Referer": this.base + "/" };
    let res = await this.client.get(url, hdr);
    let html = res.body || "";
    // Filemoon bettet den Player teils in ein iframe ein
    const ifr = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (ifr && html.indexOf("eval(function(p,a,c,k,e,d)") === -1) {
      const inner = ifr[1].indexOf("http") === 0 ? ifr[1] : this.origin(url) + ifr[1];
      hdr = { "User-Agent": ua, "Referer": url };
      res = await this.client.get(inner, hdr);
      html = res.body || "";
      url = inner;
    }
    let text = html;
    const packed = html.match(/eval\(function\(p,a,c,k,e,d\)[\s\S]*?\.split\('\|'\)[^\n]*\)\)/);
    if (packed) text = this.unpack(packed[0]) || html;
    const m = text.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/) || text.match(/["'](https?:[^"']+\.m3u8[^"']*)["']/);
    if (!m) return [];
    const play = { "User-Agent": ua, "Referer": this.origin(url) + "/" };
    return await this.hlsVariants(m[1], play, prefix);
  }

  async extractVidmoly(url, prefix) {
    const ua = this.getHeaders()["User-Agent"];
    const res = await this.client.get(url, { "User-Agent": ua, "Referer": this.base + "/" });
    const html = res.body || "";
    const m = html.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/) || html.match(/sources\s*:\s*\[\s*\{\s*file\s*:\s*["']([^"']+)["']/);
    if (!m) return [];
    const play = { "User-Agent": ua, "Referer": this.origin(url) + "/" };
    if (m[1].indexOf(".m3u8") !== -1) return await this.hlsVariants(m[1], play, prefix);
    return [{ url: m[1], originalUrl: m[1], quality: prefix + "MP4", headers: play }];
  }

  async extractFromHoster(hoster, url, label) {
    const h = hoster.toLowerCase();
    const prefix = label + " - " + hoster + " - ";
    try {
      if (h.indexOf("voe") !== -1) return await this.extractVoe(url, prefix);
      if (h.indexOf("filemoon") !== -1) return await this.extractFilemoon(url, prefix);
      if (h.indexOf("vidmoly") !== -1) return await this.extractVidmoly(url, prefix);
      if (h.indexOf("streamtape") !== -1) return await this.extractStreamtape(url, prefix);
      if (h.indexOf("dood") !== -1) return await this.extractDood(url, prefix);
      if (h.indexOf("vidoza") !== -1) return await this.extractVidoza(url, prefix);
    } catch (e) {}
    return [];
  }

  async getVideoList(url) {
    const res = await this.client.get(this.absUrl(url), this.getHeaders());
    const doc = new Document(res.body);

    // data-language-id: 1 = Deutsch (Synchron), 2 = Englisch (Untertitel), 3 = Deutsch (Untertitel)
    const langNames = { "1": "Deutsch", "2": "Japanisch (Eng Sub)", "3": "Japanisch (Ger Sub)" };
    const prefLang = this.pref("pref_language", "1");
    const prefHoster = this.pref("pref_hoster", "VOE").toLowerCase();

    const entries = [];
    for (const b of doc.select("button.hb-host-item[data-play-url]")) {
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

    const videos = [];
    for (const e of entries) {
      const hosterUrl = await this.resolveRedirect(e.target);
      if (!hosterUrl) continue;
      const label = langNames[e.langKey] || "Sprache " + e.langKey;
      const vids = await this.extractFromHoster(e.hoster, hosterUrl, label);
      for (const v of vids) videos.push(v);
    }
    return videos;
  }

  // ---------- Filter / Einstellungen ----------

  getFilterList() {
    return [];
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
          entries: ["VOE", "Filemoon", "Vidmoly", "Doodstream"],
          entryValues: ["VOE", "Filemoon", "Vidmoly", "Doodstream"]
        }
      }
    ];
  }
}
