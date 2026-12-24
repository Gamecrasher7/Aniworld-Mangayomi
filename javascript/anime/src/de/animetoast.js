const mangayomiSources = [
  {
    "name": "AnimeToast",
    "id": 718305295,
    "lang": "de",
    "baseUrl": "https://www.animetoast.cc",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://animetoast.cc",
    "typeSource": "single",
    "itemType": 1,
    "version": "0.0.11",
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

  get base() {
    return this.source.baseUrl;
  }

  parseCards(root) {
    const list = [];
    const seen = new Set();
    for (const card of root.select("div.video-item")) {
      const a = card.selectFirst("div.item-thumbnail a[href]");
      if (!a) continue;
      const url = a.attr("href") || "";
      if (!/animetoast\.cc\//.test(url) || seen.has(url)) continue;
      const heading = card.selectFirst("h3 a");
      const title = (a.attr("title") || (heading ? heading.text : "") || "").trim();
      if (!title) continue;
      seen.add(url);
      list.push({ name: title, link: url, imageUrl: this.pickImage(a.selectFirst("img")) });
    }
    return list;
  }

  async fetchDoc(url) {
    const res = await this.client.get(url, this.getHeaders());
    const doc = new Document(res.body);
    if (!doc.selectFirst("div.video-item, article") && /just a moment|challenge-platform/i.test(res.body)) {
      throw new Error("Cloudflare blockiert die Seite. Bitte im WebView öffnen.");
    }
    return doc;
  }

  // Hochformat-Cover von der Serienseite holen und merken
  async getCover(item) {
    const key = `cover_${item.link}`;
    const prefs = new SharedPreferences();
    try {
      const saved = prefs.getString(key, "");
      if (saved) return saved;
    } catch (e) {}
    try {
      const doc = await this.fetchDoc(item.link);
      const cover = this.pickImage(doc.selectFirst("article div.item-content p img"));
      if (!cover) return item.imageUrl;
      try {
        prefs.setString(key, cover);
      } catch (e) {}
      return cover;
    } catch (e) {
      return item.imageUrl;
    }
  }

  async withCovers(list) {
    // Jeweils 5 gleichzeitig, um die Seite nicht zu überlasten
    for (let i = 0; i < list.length; i += 5) {
      await Promise.all(
        list.slice(i, i + 5).map(async (item) => {
          item.imageUrl = await this.getCover(item);
        })
      );
    }
    return list;
  }

  // Startseite in 20er-Seiten aufteilen
  async pageOf(list, page) {
    const end = page * 20;
    return { list: await this.withCovers(list.slice(end - 20, end)), hasNextPage: list.length > end };
  }

  async parseListing(url) {
    const doc = await this.fetchDoc(url);
    const list = await this.withCovers(this.parseCards(doc));
    return { list, hasNextPage: Boolean(doc.selectFirst("a.nextpostslink")) };
  }

  // Beliebt: alle Kacheln der Startseite
  async getPopular(page) {
    const doc = await this.fetchDoc(`${this.base}/`);
    return await this.pageOf(this.parseCards(doc), page);
  }

  // Neu: nur der Abschnitt "Letzte Updates"
  async getLatestUpdates(page) {
    const doc = await this.fetchDoc(`${this.base}/`);
    const box = doc.selectFirst("div.smart-box");
    return await this.pageOf(this.parseCards(box || doc), page);
  }

  getFilterList() {
    const option = (name, value) => ({ type_name: "SelectOption", name, value });
    return [
      {
        type_name: "SelectFilter",
        name: "Sprache",
        state: 0,
        values: [option("Alle", ""), option("Ger Dub", "Ger Dub"), option("Ger Sub", "Ger Sub")],
      },
    ];
  }

  async search(query, page, filters) {
    const filter = filters && filters[0];
    const language = filter ? filter.values[filter.state || 0].value : "";
    const term = `${(query || "").trim()} ${language}`.trim();
    const encoded = encodeURIComponent(term);
    const url =
      page <= 1
        ? `${this.base}/?s=${encoded}`
        : `${this.base}/page/${page}/?s=${encoded}`;

    const doc = await this.fetchDoc(url);
    let list = this.parseCards(doc);
    if (language) {
      const ending = new RegExp(language.replace(" ", "\\s*") + "\\s*$", "i");
      list = list.filter((item) => ending.test(item.name));
    }
    return {
      list: await this.withCovers(list),
      hasNextPage: Boolean(doc.selectFirst("a.nextpostslink")),
    };
  }

  async getDetail(url) {
    const fullUrl = this.absUrl(url);
    const doc = await this.fetchDoc(fullUrl);

    const titleEl = doc.selectFirst("h1");
    const name = (titleEl ? titleEl.text : "").trim();
    const imageUrl = this.pickImage(doc.selectFirst("article div.item-content p img"));

    let description = "";
    for (const p of doc.select("article div.item-content p")) {
      if (p.selectFirst("img")) {
        description = (p.text || "").trim();
        break;
      }
    }
    const genre = doc.select("div.item-tax-list a[href*='/tag/']").map((t) => t.text.trim());

    const tabs = {};
    for (const t of doc.select("ul.nav-tabs a[href^='#multi_link_tab']")) {
      tabs[t.attr("href").slice(1)] = t.text.trim();
    }

    // Eine Folge pro Nummer, alle Server darin gesammelt
    const byLabel = new Map();
    for (const id of Object.keys(tabs)) {
      for (const a of doc.select(`#${id} a[href]`)) {
        const label = (a.text || "").trim();
        if (!byLabel.has(label)) byLabel.set(label, []);
        byLabel.get(label).push({ server: tabs[id], href: a.attr("href") });
      }
    }
    const episodes = [];
    for (const [label, links] of byLabel) {
      // Echte Adresse (für WebView), die Server stehen hinter dem #
      const servers = links
        .map((l) => `${encodeURIComponent(l.server)}:${(l.href.match(/link=(\d+)/) || [])[1]}`)
        .join(",");
      episodes.push({ name: label, url: `${links[0].href}#s=${servers}` });
    }
    if (episodes.length === 0) episodes.push({ name: "Film", url: fullUrl });

    return { name, imageUrl, description, genre, status: 5, episodes: episodes.reverse() };
  }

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

    const redir = html.length < 20000 && html.match(/location(?:\.href\s*=|\.replace\(|\.assign\(|\s*=)\s*['"](https?:[^'"]+)['"]/);
    if (redir) {
      url = redir[1];
      hdr.Referer = url;
      res = await this.client.get(url, hdr);
      html = res.body || "";
    }
    const playHeaders = { "User-Agent": ua, "Referer": this.origin(url) + "/", "Origin": this.origin(url) };

    const jm = html.match(/<script[^>]+type=["']?application\/json["']?[^>]*>\s*\["([^"]+)"\]\s*<\/script>/);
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
          out.push({ url: direct, originalUrl: direct, quality: prefix + "MP4", headers: playHeaders });
        }
        const src = data.source;
        if (src) {
          if (src.indexOf(".m3u8") !== -1) {
            for (const v of await this.hlsList(src, playHeaders, prefix)) out.push(v);
          } else {
            out.push({ url: src, originalUrl: src, quality: prefix + "MP4", headers: playHeaders });
          }
        }
        // Höchste Auflösung der Playlist als Bezeichnung für die MP4-Datei
        const heights = out.map((v) => parseInt((v.quality.match(/(\d+)p$/) || [])[1] || 0, 10));
        const best = Math.max(0, ...heights);
        if (best && direct && out[0].url === direct) out[0].quality = `${prefix}${best}p (MP4)`;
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
    if (!dbg.msg) dbg.msg = "kein Stream gefunden (HTML " + html.length + " B, json=" + (jm ? "ja" : "nein") + ") " + this.sniffDeep(html);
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
    const body = res.body || "";
    const m = (body + this.unpack(body)).match(/src["']?\s*[:=]\s*["'](https?:[^"']+\.mp4[^"']*)["']/);
    if (!m) {
      dbg.msg = "mp4 nicht gefunden " + this.sniffDeep(body);
      return [];
    }
    return [{ url: m[1], originalUrl: m[1], quality: prefix + "MP4", headers: {
      "User-Agent": this.getHeaders()["User-Agent"],
      "Referer": "https://www.mp4upload.com/",
    } }];
  }

  // Dateiseiten in Player-Seiten umwandeln
  toEmbed(url) {
    let m = url.match(/^(https?:\/\/(?:www\.)?voe\.sx)\/([a-z0-9]{8,})(?:\/download)?\/?$/i);
    if (m) return `${m[1]}/e/${m[2]}`;
    m = url.match(/^(https?:\/\/(?:www\.)?mp4upload\.com)\/([a-z0-9]{8,})(?:\.html)?\/?$/i);
    if (m) return `${m[1]}/embed-${m[2]}.html`;
    return url;
  }

  async resolveServer(server, pageUrl, dbg) {
    const res = await this.client.get(pageUrl, this.getHeaders(pageUrl));
    const html = res.body || "";
    const doc = new Document(html);
    const el = doc.selectFirst("#player-embed iframe") || doc.selectFirst("#player-embed a[href]");
    let embed = el ? el.attr("src") || el.attr("data-src") || el.attr("href") : "";
    if (!embed) {
      const m = html.match(/id=["']player-embed["'][\s\S]{0,800}?(?:src|href)=["']((?:https?:)?\/\/[^"']+)/i);
      embed = m ? m[1] : "";
    }
    if (!embed) {
      dbg.msg = `kein Player (Status ${res.statusCode}, ${html.length} B)`;
      return [];
    }
    embed = this.toEmbed(this.absUrl(embed));
    const host = this.origin(embed);
    const key = `${server} ${host}`.toLowerCase();
    const prefix = `${server} `;
    let videos = [];
    if (key.includes("voe")) videos = await this.extractVoe(embed, prefix, dbg);
    else if (key.includes("vidm")) {
      videos = await this.extractVidmoly(embed, prefix, dbg);
      const fixed = videos.filter((v) => !/Auto$/.test(v.quality));
      if (fixed.length) videos = fixed;
    }
    else if (key.includes("mp4upload")) videos = await this.extractVidoza(embed, prefix, dbg);
    else if (key.includes("moon")) videos = await this.extractFilemoon(embed, prefix, dbg);
    if (videos.length === 0) dbg.msg = `@${embed.replace(/^https?:\/\//, "")} ${dbg.msg || "nicht unterstützt"}`;
    return videos;
  }

  pref(key, fallback) {
    const v = new SharedPreferences().get(key);
    return v === undefined || v === null || v === "" ? fallback : v;
  }

  getSourcePreferences() {
    return [
      {
        key: "pref_hoster",
        listPreference: {
          title: "Bevorzugter Hoster",
          summary: "Steht in der Videoliste ganz oben",
          valueIndex: 0,
          entries: ["VOE", "VidM", "Mp4Upload (experimentell)", "FMoon (experimentell)"],
          entryValues: ["Voe", "VidM", "Mp4Upload", "FMoon"],
        },
      },
      {
        key: "pref_experimental",
        switchPreferenceCompat: {
          title: "Experimentelle Hoster (Mp4Upload, FMoon)",
          summary: "Derzeit nicht zuverlässig bzw. nicht funktionsfähig",
          value: false,
        },
      },
      {
        key: "pref_debug",
        switchPreferenceCompat: {
          title: "Fehlermeldungen anzeigen",
          summary: "Zeigt am Ende der Videoliste, warum ein Hoster nicht ging",
          value: false,
        },
      },
    ];
  }

  async getVideoList(url) {
    const experimental = this.pref("pref_experimental", false);
    const debug = this.pref("pref_debug", false);
    const preferred = String(this.pref("pref_hoster", "Voe")).toLowerCase();

    const [pageUrl, servers] = url.split("#s=");
    let entries = servers
      ? servers.split(",").map((e) => {
          const [name, index] = e.split(":");
          return {
            server: decodeURIComponent(name),
            page: pageUrl.replace(/link=\d+/, `link=${index}`),
          };
        })
      : [{ server: "Stream", page: this.absUrl(pageUrl) }];
    if (!experimental) {
      entries = entries.filter((e) => !/mp4upload|moon/i.test(e.server));
    }
    const rank = (name) => (name.toLowerCase().startsWith(preferred) ? 0 : 1);
    entries.sort((a, b) => rank(a.server) - rank(b.server));

    const videos = [];
    const errors = [];
    for (const e of entries) {
      const dbg = { msg: "" };
      try {
        videos.push(...(await this.resolveServer(e.server, e.page, dbg)));
      } catch (err) {
        dbg.msg = `Fehler: ${err}`;
      }
      if (dbg.msg) errors.push(`⚠ ${e.server}: ${dbg.msg}`);
    }
    if (entries.length === 0) errors.push("⚠ Nur experimentelle Hoster vorhanden");

    if (debug) {
      (errors.join(" | ").match(/[\s\S]{1,38}/g) || []).forEach((text, i) => {
        const u = `${this.base}/#diagnose-${i}`;
        videos.push({ url: u, originalUrl: u, quality: text, headers: {} });
      });
    }
    return videos;
  }
}
