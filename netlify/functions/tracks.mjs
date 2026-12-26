import { getStore } from "@netlify/blobs";

const ytId = s => {
  const m = String(s).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/);
  return m && m[1];
};

async function meta(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
    if (!r.ok) return null;
    const d = await r.json();
    return { title: d.title, artist: d.author_name };
  } catch { return null; }
}

export default async (req) => {
  const store = getStore("crushplays");
  let tracks = (await store.get("playlist", { type: "json" })) || [];
  const save = () => store.setJSON("playlist", tracks);

  if (req.method === "GET") return Response.json(tracks);

  if (req.method === "POST") {
    const { url } = await req.json().catch(() => ({}));
    const id = ytId(url || "");
    if (!id) return Response.json({ error: "That doesn't look like a YouTube link" }, { status: 400 });
    if (!tracks.some(t => t.id === id)) {
      const m = await meta(id);
      if (!m) return Response.json({ error: "Video not found or can't be embedded" }, { status: 400 });
      tracks.push({ id, ...m });
      await save();
    }
    return Response.json(tracks);
  }

  if (req.method === "DELETE") {
    const id = new URL(req.url).pathname.split("/").pop();
    tracks = tracks.filter(t => t.id !== id);
    await save();
    return Response.json(tracks);
  }

  return Response.json({ error: "Not found" }, { status: 405 });
};

export const config = { path: ["/api/tracks", "/api/tracks/*"] };
