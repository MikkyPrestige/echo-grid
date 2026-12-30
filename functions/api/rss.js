export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const feedUrl = url.searchParams.get("url");

  const baseHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  };

  if (!feedUrl) {
    return new Response(
      JSON.stringify({ error: 'Missing "url" query parameter' }),
      { status: 400, headers: baseHeaders },
    );
  }

  // Accept HTTP(S) RSS feeds only.
  let parsedFeedUrl;
  try {
    parsedFeedUrl = new URL(feedUrl);
    if (!["http:", "https:"].includes(parsedFeedUrl.protocol)) {
      throw new Error("Unsupported protocol");
    }
  } catch {
    return new Response(JSON.stringify({ error: "Invalid feed URL" }), {
      status: 400,
      headers: baseHeaders,
    });
  }

  try {
    const response = await fetch(parsedFeedUrl.href, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; EchoGrid/1.0)",
      },
    });

    if (!response.ok) {
      console.error(`RSS fetch failed for ${feedUrl}: HTTP ${response.status}`);

      return new Response("[]", {
        status: 200,
        headers: baseHeaders,
      });
    }

    const xml = await response.text();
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
    console.error(`RSS fetch error for ${feedUrl}:`, error);

    return new Response("[]", {
      status: 200,
      headers: baseHeaders,
    });
  }
}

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
