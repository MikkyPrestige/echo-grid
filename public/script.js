(function () {
  // State
  const state = {
    feeds: [],
    userFeedIndex: 0,
    activeMode: "my",
    activeFilterText: "",
    activeTags: new Set(),
    allTweets: [],
    feedErrors: [],
    filteredTweets: [],
    currentPage: 1,
    tweetsPerPage: 5,
    loading: false,
    usernameFeed: null,
    sourceTypes: [],
    layout: "list",
    theme: "auto",
    configError: "",
    canonicalConfig: false,
  };

  // Local storage helpers
  const STORAGE_KEY = "echo-grid-tags";

  function saveTagsToStorage() {
    const tags = Array.from(state.activeTags);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tags));
  }

  function loadTagsFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  }

  // DOM references
  const $ = (sel) => document.querySelector(sel);

  const dom = {
    app: $("#app"),
    modeTabs: $("#mode-tabs"),
    tabMy: $("#tab-my"),
    tabCommunity: $("#tab-community"),
    filterInput: $("#filter-input"),
    addFilterBtn: $("#add-filter-btn"),
    tagChips: $("#tag-chips"),
    tweetList: $("#tweet-list"),
    pagination: $("#pagination"),
    loading: $("#loading-indicator"),
    error: $("#error-message"),
    activityDot: $("#activity-dot"),
  };

  // Initialisation
  function init() {
    parseConfig();

    if (state.configError) { showError(state.configError); return; }

    if (state.feeds.length === 0) {
      if (window.EchoGridBuilder) {
        window.EchoGridBuilder.mount(document.querySelector("#builder-root"));
      } else {
        showError("The Feed Builder could not be loaded. Please refresh the page.");
      }
      return;
    }

    if (state.feeds.length === 1) {
      state.activeMode = "my";
      dom.modeTabs.classList.add("hidden");
    } else {
      applyModeTabState();
      dom.modeTabs.classList.remove("hidden");
    }

    // Restore shareable filters before falling back to browser-local preferences.
    const params = new URLSearchParams(window.location.search);
    const urlFilter = params.get("filter");
    const canonicalTags = state.canonicalTags || params.getAll("tag");
    state.activeFilterText = state.canonicalQuery || params.get("q") || "";
    dom.filterInput.value = state.activeFilterText;

    if (state.canonicalConfig) {
      canonicalTags.forEach(tag => { const value = tag.trim().toLowerCase(); if (value) state.activeTags.add(value); });
    } else if (urlFilter) {
      urlFilter.split(",").forEach((tag) => {
        const trimmed = tag.trim().toLowerCase();
        if (trimmed) state.activeTags.add(trimmed);
      });

      saveTagsToStorage();
    } else {
      const savedTags = loadTagsFromStorage();
      savedTags.forEach((tag) => state.activeTags.add(tag));
    }

    renderTagChips();

    // Event listeners
    dom.tabMy.addEventListener("click", () => switchMode("my"));
    dom.tabCommunity.addEventListener("click", () => switchMode("community"));

    dom.filterInput.addEventListener("input", debounce(onFilterInput, 250));

    dom.addFilterBtn.addEventListener("click", addChipFromInput);

    dom.filterInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addChipFromInput();
      }
    });

    applyTheme();

    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", applyTheme);

    fetchAllFeeds();
  }

  // Configuration parsing
  function parseConfig() {
    const params = new URLSearchParams(window.location.search);

    // Grid managers and some embed editors can preserve HTML-escaped query keys.
    // Treat repeated "amp;" prefixes as aliases of the original configuration keys.
    const configValues = (key) => {
      // Combine normal and HTML-escaped parameter names. Some host editors
      // preserve an empty normal key alongside an escaped key.
      return Array.from(params.entries())
        .filter(([name]) => name.replace(/^(?:amp;)+/i, "") === key)
        .map(([, value]) => value)
        .filter(value => value !== "");
    };
    const configValue = (key) => {
      const values = configValues(key);
      return values.length ? values[0] : null;
    };

    const canonicalSources = configValues("source");
    const version = configValue("v");
    if (version !== null || canonicalSources.length) {
      if (version !== "1") { state.configError = "This feed uses an unsupported configuration version."; return; }
      if (!canonicalSources.length) {
        state.configError = "No feed source was found. For LUKSO Grid, use the raw feed URL as the IFRAME widget's properties.src, not the HTML iframe snippet.";
        return;
      }
      const seen = new Set();
      for (const rawValue of canonicalSources) {
        let raw = String(rawValue || "").trim();
        // Grid editors may apply more than one URL-encoding layer. Decode only
        // until the typed-source separator is recovered, with a strict bound.
        for (let attempt = 0; attempt < 10 && !raw.includes(":"); attempt++) {
          try {
            const decoded = decodeURIComponent(raw);
            if (decoded === raw) break;
            raw = decoded;
          } catch {
            break;
          }
        }
        raw = raw.replace(/&colon;|&#0*58;|&#x0*3a;/gi, ":");
        const separator = raw.indexOf(":");
        if (separator < 1) {
          state.configError = 'Echo Grid received a source value without a readable type separator. Expected "x:username" or "rss:https://…". In LUKSO Grid, use the raw URL in the IFRAME widget’s properties.src, or use the Add to Grid link from the builder.';
          return;
        }
        const type = raw.slice(0, separator), value = raw.slice(separator + 1).trim();
        try {
          let normalized;
          if (type === "x") {
            const username = value.replace(/^@/, "");
            if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) throw new Error();
            normalized = username;
          } else if (type === "rss") {
            const feedUrl = new URL(value);
            if (!["http:", "https:"].includes(feedUrl.protocol) || feedUrl.username || feedUrl.password) throw new Error();
            feedUrl.hash = ""; normalized = feedUrl.href;
          } else throw new Error();
          const key = type + ":" + normalized;
          if (!seen.has(key)) { seen.add(key); state.sourceTypes.push(type); state.feeds.push(normalized); }
        } catch {
          state.configError = type === "x"
            ? "The X username in this feed URL is invalid."
            : "The RSS source URL is invalid. Use a public HTTP(S) feed URL without embedded credentials.";
          return;
        }
      }
      if (!state.feeds.length) { state.configError = "This configuration does not contain any feed sources."; return; }
      state.canonicalConfig = true;
      const requestedMode = configValue("mode");
      state.activeMode = state.feeds.length > 1 && requestedMode === "community" ? "community" : "my";
      const requestedLayout = configValue("layout");
      const requestedTheme = configValue("theme");
      if (requestedLayout && !["grid", "list"].includes(requestedLayout)) { state.configError = "This feed contains an unsupported layout setting."; return; }
      if (requestedTheme && !["auto", "light", "dark"].includes(requestedTheme)) { state.configError = "This feed contains an unsupported theme setting."; return; }
      if (requestedMode && !["my", "community"].includes(requestedMode)) { state.configError = "This feed contains an unsupported feed mode."; return; }
      state.layout = requestedLayout || "list";
      state.theme = requestedTheme || "auto";
      state.canonicalQuery = configValue("q") || "";
      state.canonicalTags = configValues("tag");
      return;
    }

    const feed = params.get("feed");
    const feeds = params.get("feeds");
    const mode = params.get("mode");

    // 1. Check for a username in the path
    const pathParts = window.location.pathname.split("/").filter(Boolean);

    if (pathParts.length === 1 && !feed && !feeds) {
      const username = pathParts[0];

      if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) {
        state.feeds = [];
        return;
      }

      state.usernameFeed = username;
      state.feeds = [username];
      state.sourceTypes = ["x"];

      return;
    }

    // 2. Fall back to query parameters
    if (feeds) {
      state.feeds = feeds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      state.sourceTypes = state.feeds.map(() => "rss");
    } else if (feed) {
      state.feeds = [feed.trim()];
      state.sourceTypes = ["rss"];
    } else {
      state.feeds = [];
    }

    // Determine active mode
    if (state.feeds.length === 1) {
      state.activeMode = "my";
    } else if (mode === "multi" || mode === "community") {
      state.activeMode = "community";
    } else {
      state.activeMode = "my";
    }
  }

  // Fetch logic
  async function fetchAllFeeds() {
    setLoading(true);
    state.allTweets = [];
    state.feedErrors = [];

    const fetchPromises = state.feeds.map(async (feedUrl, idx) => {
      const endpoint = state.sourceTypes[idx] === "x"
        ? `/api/rss?username=${encodeURIComponent(feedUrl)}`
        : `/api/rss?url=${encodeURIComponent(feedUrl)}`;

      try {
        const response = await fetch(endpoint);
        let data;

        try {
          data = await response.json();
        } catch {
          throw new Error(`Feed service returned an unreadable response (HTTP ${response.status}).`);
        }

        if (!response.ok) {
          throw new Error(
            data?.error || `Request failed with status ${response.status}`,
          );
        }

        if (!Array.isArray(data)) {
          throw new Error(data?.error || "Feed service returned an invalid response.");
        }

        return {
          feedIndex: idx,
          tweets: data.map((tweet) => ({
            ...tweet,
            sourceFeed: idx,
          })),
          error: null,
        };
      } catch (err) {
        console.error(`Failed to fetch feed ${idx}:`, err);
        return {
          feedIndex: idx,
          tweets: [],
          error: err instanceof Error ? err.message : "The feed could not be loaded.",
        };
      }
    });

    const results = await Promise.all(fetchPromises);

    results.forEach(({ tweets, feedIndex, error }) => {
      state.allTweets = state.allTweets.concat(tweets);

      if (error) {
        state.feedErrors.push({ feedIndex, message: error });
      }
    });

    state.allTweets.sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    );

    checkActivity();
    applyFilterAndPaginate();
    setLoading(false);
  }

  // Filtering and mode
  function applyFilterAndPaginate() {
    let tweets = [...state.allTweets];

    if (state.activeMode === "my") {
      tweets = tweets.filter((t) => t.sourceFeed === state.userFeedIndex);
    }

    if (state.activeTags.size > 0) {
      tweets = tweets.filter((t) => {
        const lower = (t.text || "").toLowerCase();

        return Array.from(state.activeTags).some((tag) => lower.includes(tag));
      });
    }

    if (state.activeFilterText.trim()) {
      const query = state.activeFilterText.trim().toLowerCase();

      tweets = tweets.filter((t) =>
        ((t.text || "") + " " + (t.title || "")).toLowerCase().includes(query),
      );
    }

    state.filteredTweets = tweets;
    state.currentPage = 1;

    updateURL();
    renderView();
  }

  function onFilterInput(e) {
    state.activeFilterText = e.target.value;
    applyFilterAndPaginate();
  }

  function addChipFromInput() {
    const value = dom.filterInput.value.trim().toLowerCase();

    if (!value) return;

    state.activeTags.add(value);
    dom.filterInput.value = "";
    state.activeFilterText = "";

    renderTagChips();
    applyFilterAndPaginate();
  }

  function switchMode(mode) {
    state.activeMode = mode;
    applyModeTabState();
    applyFilterAndPaginate();
  }

  function applyModeTabState() {
    if (state.activeMode === "my") {
      dom.tabMy.classList.add("active");
      dom.tabCommunity.classList.remove("active");
    } else {
      dom.tabCommunity.classList.add("active");
      dom.tabMy.classList.remove("active");
    }
  }

  // Tag chips rendering
  function renderTagChips() {
    dom.tagChips.innerHTML = "";

    state.activeTags.forEach((tag) => {
      const chip = document.createElement("span");
      chip.className = "chip active";

      const label = document.createTextNode(`${tag} `);
      chip.appendChild(label);

      const remove = document.createElement("span");
      remove.className = "chip-remove";
      remove.textContent = "×";

      remove.addEventListener("click", (e) => {
        e.stopPropagation();

        state.activeTags.delete(tag);
        renderTagChips();
        applyFilterAndPaginate();
      });

      chip.appendChild(remove);

      chip.addEventListener("click", () => {
        state.activeTags.delete(tag);
        renderTagChips();
        applyFilterAndPaginate();
      });

      dom.tagChips.appendChild(chip);
    });

    saveTagsToStorage();
  }

  // Pagination and rendering
  function renderView() {
    const total = state.filteredTweets.length;
    const totalPages = Math.ceil(total / state.tweetsPerPage);

    const start = (state.currentPage - 1) * state.tweetsPerPage;

    const pageTweets = state.filteredTweets.slice(
      start,
      start + state.tweetsPerPage,
    );

    dom.tweetList.innerHTML = "";

    const visibleFeedErrors = state.feedErrors.filter(({ feedIndex }) =>
      state.activeMode === "my"
        ? feedIndex === state.userFeedIndex
        : true,
    );

    visibleFeedErrors.forEach(({ feedIndex, message }) => {
      const notice = document.createElement("div");
      notice.className = "feed-error";
      notice.setAttribute("role", "status");

      const sourceLabel = state.sourceTypes[feedIndex] === "x"
        ? `@${state.feeds[feedIndex]}`
        : `RSS source ${feedIndex + 1}`;

      notice.textContent = `${sourceLabel} could not be loaded: ${message}`;
      dom.tweetList.appendChild(notice);
    });

    if (pageTweets.length === 0) {
      const emptyState = document.createElement("div");
      emptyState.className = "empty-state";

      const message = document.createElement("p");
      message.textContent = visibleFeedErrors.length
        ? "No posts are available until the feed can be reached."
        : "No tweets found";

      emptyState.appendChild(message);
      dom.tweetList.appendChild(emptyState);
    } else {
      pageTweets.forEach((tweet) =>
        dom.tweetList.appendChild(createTweetCard(tweet)),
      );
    }

    dom.tweetList.scrollTop = 0;

    renderPagination(totalPages);

    if (totalPages <= 1) {
      dom.pagination.classList.add("hidden");
    } else {
      dom.pagination.classList.remove("hidden");
    }
  }

  function renderPagination(totalPages) {
    dom.pagination.innerHTML = "";

    const prev = document.createElement("button");
    prev.className = "page-btn";
    prev.textContent = "‹ Prev";
    prev.disabled = state.currentPage <= 1;

    prev.addEventListener("click", () => {
      if (state.currentPage > 1) {
        state.currentPage--;
        renderView();
      }
    });

    dom.pagination.appendChild(prev);

    // Page indicator
    const indicator = document.createElement("span");
    indicator.className = "page-indicator";
    indicator.textContent = `Page ${state.currentPage} of ${totalPages}`;

    dom.pagination.appendChild(indicator);

    const maxVisible = 5;

    let startPage = Math.max(1, state.currentPage - Math.floor(maxVisible / 2));

    let endPage = startPage + maxVisible - 1;

    if (endPage > totalPages) {
      endPage = totalPages;
      startPage = Math.max(1, endPage - maxVisible + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      const btn = document.createElement("button");

      btn.className = "page-btn" + (i === state.currentPage ? " active" : "");

      btn.textContent = i;

      btn.addEventListener("click", () => {
        state.currentPage = i;
        renderView();
      });

      dom.pagination.appendChild(btn);
    }

    const next = document.createElement("button");
    next.className = "page-btn";
    next.textContent = "Next ›";
    next.disabled = state.currentPage >= totalPages;

    next.addEventListener("click", () => {
      if (state.currentPage < totalPages) {
        state.currentPage++;
        renderView();
      }
    });

    dom.pagination.appendChild(next);
  }

  // Tweet card creation
  function createTweetCard(tweet) {
    const card = document.createElement("div");
    card.className = "tweet-card";

    const author = document.createElement("div");
    author.className = "tweet-author";

    const avatar = document.createElement("img");
    avatar.className = "tweet-avatar";
    avatar.src = tweet.avatarUrl || "";
    avatar.alt = tweet.authorHandle || "Author avatar";

    avatar.onerror = () => {
      avatar.style.display = "none";

      const fallback = document.createElement("div");
      fallback.className = "tweet-avatar fallback-avatar";

      fallback.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24"
          fill="currentColor" opacity="0.5">
          <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v1.2h19.2v-1.2c0-3.2-6.4-4.8-9.6-4.8z"/>
        </svg>
      `;

      avatar.parentNode.insertBefore(fallback, avatar);
    };

    author.appendChild(avatar);

    const info = document.createElement("div");
    info.className = "tweet-author-info";

    const name = document.createElement("span");
    name.className = "tweet-author-name";
    name.textContent = tweet.authorName || tweet.authorHandle;

    info.appendChild(name);

    const handle = document.createElement("span");
    handle.className = "tweet-author-handle";
    handle.textContent = tweet.authorHandle;

    info.appendChild(handle);

    const time = document.createElement("span");
    time.className = "tweet-timestamp";
    time.textContent = relativeTime(tweet.createdAt);

    info.appendChild(time);

    author.appendChild(info);
    card.appendChild(author);

    const text = document.createElement("div");
    text.className = "tweet-text";
    text.textContent = tweet.text || "";

    card.appendChild(text);

    if (tweet.imageUrl) {
      const img = document.createElement("img");

      img.className = "tweet-image";
      img.src = tweet.imageUrl;
      img.alt = "Tweet image";

      img.onerror = () => {
        img.style.display = "none";
      };

      card.appendChild(img);
    }

    const link = document.createElement("a");

    link.className = "tweet-link";
    link.href = tweet.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View on X";

    card.appendChild(link);

    return card;
  }

  // Relative time helper
  function relativeTime(isoString) {
    if (!isoString) return "Unknown date";

    const now = new Date();
    const then = new Date(isoString);

    if (Number.isNaN(then.getTime())) {
      return "Unknown date";
    }

    const diffSec = Math.floor((now - then) / 1000);

    if (diffSec < 60) return "now";

    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;

    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;

    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;

    return then.toLocaleDateString();
  }

  // Activity dot
  function checkActivity() {
    if (state.feeds.length === 0) return;

    const ownerTweets = state.allTweets.filter(
      (t) => t.sourceFeed === state.userFeedIndex && t.createdAt,
    );

    if (ownerTweets.length === 0) {
      dom.activityDot.classList.add("hidden");
      return;
    }

    const latest = new Date(ownerTweets[0].createdAt);

    if (Number.isNaN(latest.getTime())) {
      dom.activityDot.classList.add("hidden");
      return;
    }

    const hoursAgo = (Date.now() - latest.getTime()) / (1000 * 60 * 60);

    if (hoursAgo >= 0 && hoursAgo <= 24) {
      dom.activityDot.classList.remove("hidden");
    } else {
      dom.activityDot.classList.add("hidden");
    }
  }

  // Theme detection
  function applyTheme() {
    const isDark = state.theme === "dark" || (state.theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);

    dom.app.classList.toggle("dark-mode", isDark);
    dom.app.classList.toggle("light-mode", !isDark);
  }

  // URL sync — serialize the same canonical configuration used by the Builder.
  function updateURL() {
    const url = new URL(window.location.href);
    ["v", "source", "mode", "layout", "theme", "q", "tag", "feed", "feeds", "filter"].forEach(key => url.searchParams.delete(key));
    url.pathname = "/";
    url.searchParams.set("v", "1");
    state.feeds.forEach((feed, index) => url.searchParams.append("source", state.sourceTypes[index] + ":" + feed));
    if (state.feeds.length > 1 && state.activeMode === "community") url.searchParams.set("mode", "community");
    url.searchParams.set("layout", state.layout);
    url.searchParams.set("theme", state.theme);
    if (state.activeFilterText.trim()) url.searchParams.set("q", state.activeFilterText.trim());
    state.activeTags.forEach(tag => url.searchParams.append("tag", tag));
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  // Loading and error UI
  function setLoading(loading) {
    state.loading = loading;

    dom.loading.classList.toggle("hidden", !loading);
    dom.tweetList.classList.toggle("hidden", loading);
    dom.pagination.classList.toggle("hidden", loading);
  }

  function showError(msg) {
    dom.error.textContent = msg;
    dom.error.classList.remove("hidden");
  }

  // Debounce utility
  function debounce(fn, delay) {
    let timer;

    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // Start
  window.addEventListener("DOMContentLoaded", init);
})();