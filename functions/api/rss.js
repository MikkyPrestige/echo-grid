export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const username = url.searchParams.get("username");
  let feedUrl = url.searchParams.get("url");

  const baseHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  };

  // Build an RSSHub URL for username-based requests.
  if (username) {
    if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) {
      return new Response(JSON.stringify({ error: "Invalid username" }), {
        status: 400,
        headers: baseHeaders,
      });
    }

    const rssHubBase = env.RSSHUB_BASE?.trim();

    if (!rssHubBase) {
      return new Response(
        JSON.stringify({ error: "RSSHUB_BASE is not configured" }),
        { status: 500, headers: baseHeaders },
      );
    }

    try {
      const base = new URL(rssHubBase);

      if (
        !["https:", "http:"].includes(base.protocol) ||
        base.pathname !== "/" ||
        base.search ||
        base.hash ||
        base.username ||
        base.password
      ) {
        throw new Error("Invalid RSSHUB_BASE configuration");
      }

      feedUrl = new URL(
        `/twitter/user/${encodeURIComponent(username)}`,
        base.origin,
      ).href;
    } catch (error) {
      console.error("Invalid RSSHUB_BASE:", error);

      return new Response(
        JSON.stringify({ error: "Invalid RSSHUB_BASE configuration" }),
        { status: 500, headers: baseHeaders },
      );
    }
  }

  // Ensure a feed URL is available.
  if (!feedUrl) {
    return new Response(
      JSON.stringify({ error: 'Missing "url" or "username" query parameter' }),
      { status: 400, headers: baseHeaders },
    );
  }

  // Accept HTTP(S) RSS feeds only.
  let parsedFeedUrl;

  try {
    parsedFeedUrl = new URL(feedUrl);

    if (
      !["http:", "https:"].includes(parsedFeedUrl.protocol) ||
      parsedFeedUrl.username ||
      parsedFeedUrl.password
    ) {
      throw new Error("Unsupported or invalid feed URL");
    }
  } catch {
    return new Response(JSON.stringify({ error: "Invalid feed URL" }), {
      status: 400,
      headers: baseHeaders,
    });
  }

  // Fetch and parse the RSS feed.
  try {
    const response = await fetch(parsedFeedUrl.href, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; EchoGrid/1.0)",
      },
    });

    if (!response.ok) {
      console.error(
        `RSS fetch failed for ${parsedFeedUrl.href}: HTTP ${response.status}`,
      );

      return new Response(
        JSON.stringify({
          error: `The upstream feed service returned HTTP ${response.status}.`,
        }),
        {
          status: 502,
          headers: { ...baseHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    const xml = await response.text();

    // Do not report an upstream HTML/error page as a valid, empty feed.
    if (!/<(?:rss|feed|rdf:rdf)\\b/i.test(xml)) {
      return new Response(
        JSON.stringify({
          error: "The source responded, but it did not return a readable RSS or Atom feed.",
        }),
        {
          status: 502,
          headers: { ...baseHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    if (/<feed\\b/i.test(xml) && !/<item\\b/i.test(xml)) {
      return new Response(
        JSON.stringify({
          error: "This source returned an Atom feed. Atom parsing is not supported yet.",
        }),
        {
          status: 415,
          headers: { ...baseHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    const tweets = parseRSS(xml);

    return new Response(JSON.stringify(tweets), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Cache-Control":
          "public, max-age=0, s-maxage=600, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    console.error("RSS fetch error:", error);

    return new Response(
      JSON.stringify({
        error: "Could not reach the upstream feed service. Try again later.",
      }),
      {
        status: 502,
        headers: { ...baseHeaders, "Cache-Control": "no-store" },
      },
    );
  }
}

// RSS XML parsing.
function parseRSS(xml) {
  const items = extractItems(xml);
  const channelImage = extractChannelImage(xml);

  return items.map((item) => {
    const title = extractTag(item, "title");
    const link = extractTag(item, "link");
    const pubDate = extractTag(item, "pubDate");
    const rawDescription = extractTag(item, "description");
    const author = extractTag(item, "author") || "";

    const imageUrl = extractImageUrl(rawDescription);
    const text = cleanTweetText(rawDescription);

    const urlParts = link.split("/");
    const handle = urlParts[3] ? "@" + urlParts[3] : "";

    const date = new Date(pubDate);

    return {
      id: link.split("/").pop(),
      title,
      text,
      createdAt: Number.isNaN(date.getTime()) ? null : date.toISOString(),
      url: link,
      authorName: author,
      authorHandle: handle,
      avatarUrl: channelImage,
      imageUrl,
      platform: "x",
    };
  });
}

function extractItems(xml) {
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  const items = [];
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    items.push(match[1]);
  }

  return items;
}

function extractTag(itemXml, tag) {
  const regex = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");

  const match = itemXml.match(regex);
  return match ? match[1].trim() : "";
}

function extractChannelImage(xml) {
  const channelMatch = xml.match(
    /<image\b[^>]*>[\s\S]*?<url\b[^>]*>([^<]+)<\/url>/i,
  );

  return channelMatch ? channelMatch[1] : null;
}

function extractImageUrl(html) {
  const decoded = decodeEntities(html);

  const imgRegex = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i;

  const match = decoded.match(imgRegex);
  return match ? match[1] : null;
}

function cleanTweetText(html) {
  let text = decodeEntities(html);

  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<[^>]*>/g, "");
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}