import fs from "node:fs";

const apiKey = process.env.YT_API_KEY;
if (!apiKey) {
  console.error("Missing YT_API_KEY");
  process.exit(1);
}

const queries = [
  "AI anime short film",
  "AI cinema trailer",
  "Midjourney anime film",
  "Runway Gen AI animation",
];

const ids = new Set();

for (const q of queries) {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("q", q);
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "15");
  url.searchParams.set("order", "viewCount");
  url.searchParams.set("key", apiKey);

  const res = await fetch(url);
  if (!res.ok) {
    console.error("Search failed:", res.status, await res.text());
    process.exit(1);
  }
  const data = await res.json();
  for (const item of data.items || []) {
    if (item.id?.videoId) ids.add(item.id.videoId);
  }
}

const idList = [...ids].slice(0, 50);
if (idList.length === 0) {
  fs.writeFileSync("videos.json", JSON.stringify({ updatedAt: new Date().toISOString(), videos: [] }, null, 2));
  process.exit(0);
}

const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
detailsUrl.searchParams.set("part", "snippet,statistics");
detailsUrl.searchParams.set("id", idList.join(","));
detailsUrl.searchParams.set("key", apiKey);

const detailsRes = await fetch(detailsUrl);
if (!detailsRes.ok) {
  console.error("Videos fetch failed:", detailsRes.status, await detailsRes.text());
  process.exit(1);
}
const detailsData = await detailsRes.json();

const videos = (detailsData.items || [])
  .map((v) => {
    const views = Number(v.statistics?.viewCount || 0);
    const likes = Number(v.statistics?.likeCount || 0);
    const likeRatio = views > 0 ? likes / views : 0;
    return {
      id: v.id,
      title: v.snippet?.title || "",
      channel: v.snippet?.channelTitle || "",
      publishedAt: v.snippet?.publishedAt || "",
      thumbnail:
        v.snippet?.thumbnails?.high?.url ||
        v.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      views,
      likes,
      likeRatio: Number(likeRatio.toFixed(4)),
    };
  })
  .filter((v) => v.views >= 10000 && v.likeRatio >= 0.01)
  .sort((a, b) => b.likeRatio - a.likeRatio || b.views - a.views)
  .slice(0, 24);

fs.writeFileSync(
  "videos.json",
  JSON.stringify({ updatedAt: new Date().toISOString(), videos }, null, 2)
);
console.log(`Saved ${videos.length} videos to videos.json`);
