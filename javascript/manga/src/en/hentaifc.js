  parseTagQuery(rawQuery) {
    const trimmed = (rawQuery || "").trim();
    const match = trimmed.match(/^(?:tag|filter)\s*:\s*(.+)$/i);
    if (!match) return null;

    let body = match[1].trim();
    let includeMode = "and";
    let order = "latest";

    const modeMatch = body.match(/^(and|or)\s*:\s*(.+)$/i);
    if (modeMatch) {
      includeMode = modeMatch[1].toLowerCase();
      body = modeMatch[2].trim();
    }

    const orderMatch = body.match(/^(latest|views|popular)\s*:\s*(.+)$/i);
    if (orderMatch) {
      order = orderMatch[1].toLowerCase();
      body = orderMatch[2].trim();
    }

    const tokens = body
      .split(/[\s,]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const includeSlugs = [];
    const excludeSlugs = [];

    for (const token of tokens) {
      if (token.startsWith("-") && token.length > 1) {
        excludeSlugs.push(token.slice(1));
      } else {
        includeSlugs.push(token);
      }
    }

    return { includeSlugs, excludeSlugs, includeMode, order };
  }

  async search(query, page, filters) {
    const p = page && page > 0 ? page : 1;
    const tagSearch = this.parseTagQuery(query);

    if (tagSearch && (tagSearch.includeSlugs.length > 0 || tagSearch.excludeSlugs.length > 0)) {
      const url =
        this.base +
        "/tag-search/?filter=1" +
        "&include=" + encodeURIComponent(tagSearch.includeSlugs.join("_")) +
        "&exclude=" + encodeURIComponent(tagSearch.excludeSlugs.join("_")) +
        "&include_mode=" + encodeURIComponent(tagSearch.includeMode) +
        "&pages=" +
        "&order=" + encodeURIComponent(tagSearch.order) +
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