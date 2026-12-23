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
    "version": "0.0.6",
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

  getTagList() {
    return [
      ["age-progression", "Age Progression"],
      ["age-regression", "Age Regression"],
      ["ahegao", "Ahegao"],
      ["alien", "Alien"],
      ["alien-girl", "Alien Girl"],
      ["all-the-way-through", "All The Way Through"],
      ["amputee", "Amputee"],
      ["anal", "Anal"],
      ["angel", "Angel"],
      ["apron", "Apron"],
      ["armpit-licking", "Armpit Licking"],
      ["armpit-sex", "Armpit Sex"],
      ["asphyxiation", "Asphyxiation"],
      ["assjob", "Assjob"],
      ["aunt", "Aunt"],
      ["autofellatio", "Autofellatio"],
      ["bald", "Bald"],
      ["ball-sucking", "Ball Sucking"],
      ["bandages", "Bandages"],
      ["bbm", "Bbm"],
      ["bbw", "Bbw"],
      ["bdsm", "Bdsm"],
      ["beauty-mark", "Beauty Mark"],
      ["bestiality", "Bestiality"],
      ["big-areolae", "Big Areolae"],
      ["big-ass", "Big Ass"],
      ["big-balls", "Big Balls"],
      ["big-breasts", "Big Breasts"],
      ["big-clit", "Big Clit"],
      ["big-nipples", "Big Nipples"],
      ["big-penis", "Big Penis"],
      ["bike-shorts", "Bike Shorts"],
      ["bikini", "Bikini"],
      ["birth", "Birth"],
      ["bisexual", "Bisexual"],
      ["blackmail", "Blackmail"],
      ["blind", "Blind"],
      ["blindfold", "Blindfold"],
      ["blood", "Blood"],
      ["bloomers", "Bloomers"],
      ["blowjob", "Blowjob"],
      ["blowjob-face", "Blowjob Face"],
      ["body-modification", "Body Modification"],
      ["body-painting", "Body Painting"],
      ["body-swap", "Body Swap"],
      ["body-writing", "Body Writing"],
      ["bodystocking", "Bodystocking"],
      ["bodysuit", "Bodysuit"],
      ["bondage", "Bondage"],
      ["brain-fuck", "Brain Fuck"],
      ["breast-expansion", "Breast Expansion"],
      ["breast-feeding", "Breast Feeding"],
      ["bride", "Bride"],
      ["brother", "Brother"],
      ["bukkake", "Bukkake"],
      ["bunny-girl", "Bunny Girl"],
      ["business-suit", "Business Suit"],
      ["butler", "Butler"],
      ["cannibalism", "Cannibalism"],
      ["catboy", "Catboy"],
      ["catgirl", "Catgirl"],
      ["cbt", "Cbt"],
      ["cervix-penetration", "Cervix Penetration"],
      ["chastity-belt", "Chastity Belt"],
      ["cheating", "Cheating"],
      ["cheerleader", "Cheerleader"],
      ["chikan", "Chikan"],
      ["chinese-dress", "Chinese Dress"],
      ["chloroform", "Chloroform"],
      ["christmas", "Christmas"],
      ["clothed-female-nude-male", "Clothed Female Nude Male"],
      ["clothed-male-nude-female", "Clothed Male Nude Female"],
      ["coach", "Coach"],
      ["collar", "Collar"],
      ["condom", "Condom"],
      ["coprophagia", "Coprophagia"],
      ["corruption", "Corruption"],
      ["corset", "Corset"],
      ["cosplaying", "Cosplaying"],
      ["cousin", "Cousin"],
      ["cowgirl", "Cowgirl"],
      ["crossdressing", "Crossdressing"],
      ["crotch-tattoo", "Crotch Tattoo"],
      ["cunnilingus", "Cunnilingus"],
      ["dark-skin", "Dark Skin"],
      ["daughter", "Daughter"],
      ["deepthroat", "Deepthroat"],
      ["defloration", "Defloration"],
      ["demon", "Demon"],
      ["demon-girl", "Demon Girl"],
      ["diaper", "Diaper"],
      ["dick-growth", "Dick Growth"],
      ["dickgirl-on-dickgirl", "Dickgirl On Dickgirl"],
      ["dickgirl-on-male", "Dickgirl On Male"],
      ["dilf", "Dilf"],
      ["dog", "Dog"],
      ["dog-girl", "Dog Girl"],
      ["double-anal", "Double Anal"],
      ["double-blowjob", "Double Blowjob"],
      ["double-penetration", "Double Penetration"],
      ["double-vaginal", "Double Vaginal"],
      ["dougi", "Dougi"],
      ["drugs", "Drugs"],
      ["drunk", "Drunk"],
      ["ear-fuck", "Ear Fuck"],
      ["eggs", "Eggs"],
      ["electric-shocks", "Electric Shocks"],
      ["elf", "Elf"],
      ["emotionless-sex", "Emotionless Sex"],
      ["enema", "Enema"],
      ["exhibitionism", "Exhibitionism"],
      ["eyemask", "Eyemask"],
      ["eyepatch", "Eyepatch"],
      ["facesitting", "Facesitting"],
      ["fairy", "Fairy"],
      ["farting", "Farting"],
      ["females-only", "Females Only"],
      ["femdom", "Femdom"],
      ["feminization", "Feminization"],
      ["ffm-threesome", "Ffm Threesome"],
      ["filming", "Filming"],
      ["fingering", "Fingering"],
      ["fisting", "Fisting"],
      ["foot-licking", "Foot Licking"],
      ["footjob", "Footjob"],
      ["forniphilia", "Forniphilia"],
      ["fox-girl", "Fox Girl"],
      ["freckles", "Freckles"],
      ["frottage", "Frottage"],
      ["full-body-tattoo", "Full Body Tattoo"],
      ["full-censorship", "Full Censorship"],
      ["full-color", "Full Color"],
      ["fundoshi", "Fundoshi"],
      ["futanari", "Futanari"],
      ["gag", "Gag"],
      ["gaping", "Gaping"],
      ["garter-belt", "Garter Belt"],
      ["gender-bender", "Gender Bender"],
      ["ghost", "Ghost"],
      ["giantess", "Giantess"],
      ["glasses", "Glasses"],
      ["glory-hole", "Glory Hole"],
      ["gloves", "Gloves"],
      ["goblin", "Goblin"],
      ["gokkun", "Gokkun"],
      ["gothic-lolita", "Gothic Lolita"],
      ["group", "Group"],
      ["guro", "Guro"],
      ["gyaru", "Gyaru"],
      ["hairjob", "Hairjob"],
      ["hairy", "Hairy"],
      ["hairy-armpits", "Hairy Armpits"],
      ["handjob", "Handjob"],
      ["harem", "Harem"],
      ["heterochromia", "Heterochromia"],
      ["hidden-sex", "Hidden Sex"],
      ["horns", "Horns"],
      ["horse", "Horse"],
      ["hotpants", "Hotpants"],
      ["huge-breasts", "Huge Breasts"],
      ["huge-penis", "Huge Penis"],
      ["human-cattle", "Human Cattle"],
      ["human-pet", "Human Pet"],
      ["humiliation", "Humiliation"],
      ["impregnation", "Impregnation"],
      ["incest", "Incest"],
      ["inflation", "Inflation"],
      ["insect", "Insect"],
      ["inseki", "Inseki"],
      ["inverted-nipples", "Inverted Nipples"],
      ["invisible", "Invisible"],
      ["josou-seme", "Josou Seme"],
      ["kemonomimi", "Kemonomimi"],
      ["kimono", "Kimono"],
      ["kissing", "Kissing"],
      ["kunoichi", "Kunoichi"],
      ["lab-coat", "Lab Coat"],
      ["lactation", "Lactation"],
      ["large-insertions", "Large Insertions"],
      ["latex", "Latex"],
      ["layer-cake", "Layer Cake"],
      ["leg-lock", "Leg Lock"],
      ["leotard", "Leotard"],
      ["lingerie", "Lingerie"],
      ["living-clothes", "Living Clothes"],
      ["long-tongue", "Long Tongue"],
      ["machine", "Machine"],
      ["magical-girl", "Magical Girl"],
      ["maid", "Maid"],
      ["male-on-dickgirl", "Male On Dickgirl"],
      ["males-only", "Males Only"],
      ["masked-face", "Masked Face"],
      ["masturbation", "Masturbation"],
      ["mecha-girl", "Mecha Girl"],
      ["mermaid", "Mermaid"],
      ["metal-armor", "Metal Armor"],
      ["miko", "Miko"],
      ["milf", "Milf"],
      ["military", "Military"],
      ["milking", "Milking"],
      ["mind-break", "Mind Break"],
      ["mind-control", "Mind Control"],
      ["minigirl", "Minigirl"],
      ["miniguy", "Miniguy"],
      ["mmf-threesome", "Mmf Threesome"],
      ["monster", "Monster"],
      ["monster-girl", "Monster Girl"],
      ["moral-degeneration", "Moral Degeneration"],
      ["mosaic-censorship", "Mosaic Censorship"],
      ["mother", "Mother"],
      ["multiple-breasts", "Multiple Breasts"],
      ["multiple-penises", "Multiple Penises"],
      ["muscle", "Muscle"],
      ["nakadashi", "Nakadashi"],
      ["necrophilia", "Necrophilia"],
      ["netorare", "Netorare"],
      ["niece", "Niece"],
      ["ninja", "Ninja"],
      ["nipple-fuck", "Nipple Fuck"],
      ["no-penetration", "No Penetration"],
      ["non-h", "Non-h"],
      ["nose-hook", "Nose Hook"],
      ["nudity-only", "Nudity Only"],
      ["nun", "Nun"],
      ["nurse", "Nurse"],
      ["old-man", "Old Man"],
      ["onahole", "Onahole"],
      ["oni", "Oni"],
      ["orc", "Orc"],
      ["orgasm-denial", "Orgasm Denial"],
      ["oyakodon", "Oyakodon"],
      ["paizuri", "Paizuri"],
      ["pantyhose", "Pantyhose"],
      ["pantyjob", "Pantyjob"],
      ["parasite", "Parasite"],
      ["pasties", "Pasties"],
      ["pegging", "Pegging"],
      ["petrification", "Petrification"],
      ["phimosis", "Phimosis"],
      ["piercing", "Piercing"],
      ["pig", "Pig"],
      ["piss-drinking", "Piss Drinking"],
      ["policeman", "Policeman"],
      ["policewoman", "Policewoman"],
      ["ponytail", "Ponytail"],
      ["possession", "Possession"],
      ["pregnant", "Pregnant"],
      ["prolapse", "Prolapse"],
      ["prostate-massage", "Prostate Massage"],
      ["prostitution", "Prostitution"],
      ["pubic-stubble", "Pubic Stubble"],
      ["public-use", "Public Use"],
      ["race-queen", "Race Queen"],
      ["randoseru", "Randoseru"],
      ["rape", "Rape"],
      ["rimjob", "Rimjob"],
      ["robot", "Robot"],
      ["ryona", "Ryona"],
      ["scar", "Scar"],
      ["scat", "Scat"],
      ["school-swimsuit", "School Swimsuit"],
      ["schoolboy-uniform", "Schoolboy Uniform"],
      ["schoolgirl-uniform", "Schoolgirl Uniform"],
      ["selfcest", "Selfcest"],
      ["sex-toys", "Sex Toys"],
      ["shared-senses", "Shared Senses"],
      ["shemale", "Shemale"],
      ["shibari", "Shibari"],
      ["shimapan", "Shimapan"],
      ["shota", "Shota"],
      ["sister", "Sister"],
      ["slave", "Slave"],
      ["sleeping", "Sleeping"],
      ["slime", "Slime"],
      ["small-breasts", "Small Breasts"],
      ["small-penis", "Small Penis"],
      ["smegma", "Smegma"],
      ["smell", "Smell"],
      ["snuff", "Snuff"],
      ["sole-dickgirl", "Sole Dickgirl"],
      ["sole-female", "Sole Female"],
      ["sole-male", "Sole Male"],
      ["solo-action", "Solo Action"],
      ["spanking", "Spanking"],
      ["squirting", "Squirting"],
      ["stockings", "Stockings"],
      ["stomach-deformation", "Stomach Deformation"],
      ["story-arc", "Story Arc"],
      ["strap-on", "Strap-on"],
      ["stuck-in-wall", "Stuck In Wall"],
      ["sumata", "Sumata"],
      ["sundress", "Sundress"],
      ["sunglasses", "Sunglasses"],
      ["sweating", "Sweating"],
      ["swimsuit", "Swimsuit"],
      ["swinging", "Swinging"],
      ["table-masturbation", "Table Masturbation"],
      ["tail", "Tail"],
      ["tail-plug", "Tail Plug"],
      ["tailjob", "Tailjob"],
      ["tall-girl", "Tall Girl"],
      ["tall-man", "Tall Man"],
      ["tanlines", "Tanlines"],
      ["teacher", "Teacher"],
      ["tentacles", "Tentacles"],
      ["thick-eyebrows", "Thick Eyebrows"]
    ];
  }

  parseTagSlugs(raw) {
    if (!raw || typeof raw !== "string") return [];
    const parts = raw.toLowerCase().split(/[\s,]+/);
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      const slug = parts[i].replace(/[^a-z0-9-]/g, "");
      if (slug && out.indexOf(slug) === -1) out.push(slug);
    }
    return out;
  }

  parseListPage(html, page) {
    const doc = new Document(html || "");
    const list = [];
    const items = doc.select("#book_list .wrap_item .item[data-id], #book_list .item");

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const titleLink = item.selectFirst(".text h3.title a, .title a");
      const href = titleLink ? (titleLink.attr("href") || "") : "";
      const name = titleLink ? (titleLink.text || "").trim() : "";
      if (!href || !name) continue;

      const img = item.selectFirst(".media .wrap_img img, .media img");
      const imageUrl = this.absUrl(
        img ? (img.attr("data-src") || img.attr("src") || "") : ""
      );

      list.push({
        name: name,
        imageUrl: imageUrl,
        link: this.absUrl(href)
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
    const includeSlugs = [];
    const excludeSlugs = [];
    let includeMode = "and";
    let order = "latest";

    const addSlugs = (target, raw) => {
      const parsed = this.parseTagSlugs(raw);
      for (let k = 0; k < parsed.length; k++) {
        if (target.indexOf(parsed[k]) === -1) target.push(parsed[k]);
      }
    };

    if (filters && filters.length > 0) {
      for (let i = 0; i < filters.length; i++) {
        const f = filters[i];
        if (!f) continue;

        if (f.name === "Include Mode" && f.state !== undefined) {
          const modes = ["and", "or"];
          const idx = parseInt(f.state, 10);
          const opt = Array.isArray(f.values) ? f.values[idx] : null;
          if (opt && typeof opt === "object" && opt.value) includeMode = String(opt.value);
          else if (!isNaN(idx) && modes[idx]) includeMode = modes[idx];
        } else if (f.name === "Order" && f.state !== undefined) {
          const orders = ["latest", "az", "numpg"];
          const idx = parseInt(f.state, 10);
          const opt = Array.isArray(f.values) ? f.values[idx] : null;
          if (opt && typeof opt === "object" && opt.value) order = String(opt.value);
          else if (!isNaN(idx) && orders[idx]) order = orders[idx];
        } else if (f.name === "Include Tags" && typeof f.state === "string") {
          addSlugs(includeSlugs, f.state);
        } else if (f.name === "Exclude Tags" && typeof f.state === "string") {
          addSlugs(excludeSlugs, f.state);
        } else if (Array.isArray(f.state)) {
          for (let j = 0; j < f.state.length; j++) {
            const item = f.state[j];
            if (!item || !item.value) continue;
            if (item.state === 1) addSlugs(includeSlugs, item.value);
            else if (item.state === 2) addSlugs(excludeSlugs, item.value);
          }
        }
      }
    }

    if (includeSlugs.length > 0 || excludeSlugs.length > 0) {
      const url =
        this.base +
        "/tag-search/?filter=1" +
        "&include=" + encodeURIComponent(includeSlugs.join("_")) +
        "&exclude=" + encodeURIComponent(excludeSlugs.join("_")) +
        "&include_mode=" + encodeURIComponent(includeMode) +
        "&pages=" +
        "&order=" + encodeURIComponent(order) +
        "&parody=0" +
        (p > 1 ? "&page=" + p : "");
      const res = await this.client.get(url, this.getHeaders(this.base + "/tag-search"));
      return this.parseListPage(res.body || "", p);
    }

    const q = encodeURIComponent((query || "").trim());
    const url =
      this.base +
      "/?search=" +
      q +
      "&search_by=title" +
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
    const select = (name, options) => ({
      type_name: "SelectFilter",
      name: name,
      state: 0,
      values: options.map((entry) => ({
        type_name: "SelectOption",
        name: entry[0],
        value: entry[1]
      }))
    });

    return [
      select("Include Mode", [
        ["AND", "and"],
        ["OR", "or"]
      ]),
      select("Order", [
        ["Latest update", "latest"],
        ["A-Z", "az"],
        ["Number of pages", "numpg"]
      ]),
      {
        type_name: "TextFilter",
        name: "Include Tags",
        state: ""
      },
      {
        type_name: "TextFilter",
        name: "Exclude Tags",
        state: ""
      }
    ];
  }

  getSourcePreferences() {
    return [];
  }
}