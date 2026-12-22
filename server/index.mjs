import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const PORT = 3456;
const DOWNLOAD_DIR = path.join(os.homedir(), "Downloads", "Youtrex");
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

const jobs = new Map();

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}

function isValidYouTubeUrl(url) {
  return Boolean(url && /^https?:\/\/(www\.|m\.)?youtube\.com\/|^https?:\/\/youtu\.be\//.test(url));
}

function extractVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1);
    if (u.pathname.startsWith("/shorts/")) return u.pathname.split("/")[2];
    return u.searchParams.get("v");
  } catch {
    return null;
  }
}

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(bytes)) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
}

function getResolutionLabel(height) {
  if (height >= 4320) return `8K (${height}p)`;
  if (height >= 2160) return `4K (${height}p)`;
  if (height >= 1440) return `2K (${height}p)`;
  if (height >= 1080) return `Full HD (${height}p)`;
  if (height >= 720) return `HD (${height}p)`;
  return `${height}p`;
}

async function fetchFormatsFast(url) {
  const videoId = extractVideoId(url);
  if (!videoId) throw new Error("Invalid YouTube video ID");

  const resp = await fetch("https://www.youtube.com/youtubei/v1/player", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      videoId,
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20261201.00.00",
        },
      },
    }),
  });

  if (!resp.ok) throw new Error(`InnerTube returned ${resp.status}`);
  const data = await resp.json();
  const sd = data?.streamingData;
  if (!sd) throw new Error("No streamingData in InnerTube response");

  const formats = [...(sd.formats || []), ...(sd.adaptiveFormats || [])];

  const videoMap = new Map();
  for (const f of formats) {
    if (!f.height || !f.mimeType?.startsWith("video/")) continue;
    const isMp4 = f.mimeType.includes("video/mp4");
    const fps = f.fps || 0;
    const key = f.height;
    const prev = videoMap.get(key);
    const score = fps * 10 + (isMp4 ? 5 : 0);
    const prevScore = prev ? (prev.fps || 0) * 10 + (prev.ext === "mp4" ? 5 : 0) : -1;

    if (!prev || score > prevScore) {
      videoMap.set(key, {
        formatId: String(f.itag),
        height: f.height,
        fps: fps ? Math.round(fps) : null,
        ext: isMp4 ? "mp4" : "webm",
        label: getResolutionLabel(f.height) + (fps >= 50 ? ` ${Math.round(fps)}fps` : ""),
        size: formatBytes(Number(f.contentLength)),
      });
    }
  }

  const audioMap = new Map();
  for (const f of formats) {
    if (!f.mimeType?.startsWith("audio/")) continue;
    const abr = Math.round((f.bitrate || 0) / 1000);
    if (!abr) continue;
    const ext = f.mimeType.includes("audio/mp4") ? "M4A" : "WEBM";
    const key = `${ext}-${abr}`;
    if (!audioMap.has(key)) {
      audioMap.set(key, {
        formatId: String(f.itag),
        abr,
        ext: ext.toLowerCase(),
        label: `${ext} • ${abr} kbps`,
        size: formatBytes(Number(f.contentLength)),
      });
    }
  }

  const videos = [...videoMap.values()].sort((a, b) => b.height - a.height);
  const audios = [
    {
      formatId: "bestaudio-mp3",
      abr: 320,
      ext: "mp3",
      label: "MP3 • Best Quality",
      size: "",
      isMp3: true,
    },
    ...[...audioMap.values()].sort((a, b) => b.abr - a.abr),
  ];

  return {
    title: data?.videoDetails?.title || "YouTube Video",
    videos,
    audios,
  };
}

function fetchFormatsYtDlp(url) {
  return new Promise((resolve, reject) => {
    const child = spawn("yt-dlp", ["-J", "--no-playlist", url]);
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (err) => reject(err));

    child.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(stderr.trim() || `yt-dlp exited with ${code}`));
      }

      try {
        const info = JSON.parse(stdout);
        const formats = info.formats || [];

        const videoMap = new Map();
        for (const f of formats) {
          if (!f.height || f.vcodec === "none") continue;
          const key = f.height;
          const prev = videoMap.get(key);
          const score = (f.fps || 0) * 10 + (f.ext === "mp4" ? 5 : 0);
          const prevScore = prev ? (prev.fps || 0) * 10 + (prev.ext === "mp4" ? 5 : 0) : -1;
          if (!prev || score > prevScore) {
            videoMap.set(key, {
              formatId: f.format_id,
              height: f.height,
              fps: f.fps ? Math.round(f.fps) : null,
              ext: f.ext || "mp4",
              label: getResolutionLabel(f.height) + (f.fps >= 50 ? ` ${Math.round(f.fps)}fps` : ""),
              size: formatBytes(f.filesize || f.filesize_approx),
            });
          }
        }

        const audioMap = new Map();
        for (const f of formats) {
          if (f.vcodec !== "none" || f.acodec === "none") continue;
          const abr = Math.round(f.abr || f.tbr || 0);
          if (!abr) continue;
          const ext = f.ext === "webm" ? "WEBM" : (f.ext || "M4A").toUpperCase();
          const key = `${ext}-${abr}`;
          if (!audioMap.has(key)) {
            audioMap.set(key, {
              formatId: f.format_id,
              abr,
              ext: ext.toLowerCase(),
              label: `${ext} • ${abr} kbps`,
              size: formatBytes(f.filesize || f.filesize_approx),
            });
          }
        }

        resolve({
          title: info.title || "YouTube Video",
          videos: [...videoMap.values()].sort((a, b) => b.height - a.height),
          audios: [
            {
              formatId: "bestaudio-mp3",
              abr: 320,
              ext: "mp3",
              label: "MP3 • Best Quality",
              size: "",
              isMp3: true,
            },
            ...[...audioMap.values()].sort((a, b) => b.abr - a.abr),
          ],
        });
      } catch {
        reject(new Error("Failed to parse video formats"));
      }
    });
  });
}

async function fetchFormats(url) {
  try {
    return await fetchFormatsFast(url);
  } catch {
    return await fetchFormatsYtDlp(url);
  }
}

function getYtDlpArgs(url, { formatId, type = "video" }) {
  const outputTemplate = path.join(DOWNLOAD_DIR, "%(title)s.%(ext)s");

  if (type === "audio" && formatId === "bestaudio-mp3") {
    return ["--newline", "-x", "--audio-format", "mp3", "--audio-quality", "0", "-o", outputTemplate, url];
  }

  if (type === "audio") {
    return ["--newline", "-f", formatId, "-o", outputTemplate, url];
  }

  return ["--newline", "-f", `${formatId}+bestaudio/best`, "--merge-output-format", "mp4", "-o", outputTemplate, url];
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    return res.end();
  }

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, corsHeaders());
    return res.end(JSON.stringify({ ok: true, dir: DOWNLOAD_DIR }));
  }

  if (req.method === "POST" && req.url === "/formats") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const { url } = JSON.parse(body || "{}");
        if (!isValidYouTubeUrl(url)) {
          res.writeHead(400, corsHeaders());
          return res.end(JSON.stringify({ ok: false, error: "Invalid YouTube URL" }));
        }
        const data = await fetchFormats(url);
        res.writeHead(200, corsHeaders());
        res.end(JSON.stringify({ ok: true, ...data }));
      } catch (err) {
        res.writeHead(500, corsHeaders());
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === "GET" && req.url.startsWith("/status/")) {
    const jobId = req.url.replace("/status/", "");
    const job = jobs.get(jobId);
    if (!job) {
      res.writeHead(404, corsHeaders());
      return res.end(JSON.stringify({ ok: false, error: "Job not found" }));
    }
    res.writeHead(200, corsHeaders());
    return res.end(JSON.stringify({ ok: true, ...job }));
  }

  if (req.method === "POST" && req.url === "/download") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        res.writeHead(400, corsHeaders());
        return res.end(JSON.stringify({ ok: false, error: "Invalid JSON" }));
      }

      const { url, formatId, type = "video", label = "video" } = data;
      if (!isValidYouTubeUrl(url)) {
        res.writeHead(400, corsHeaders());
        return res.end(JSON.stringify({ ok: false, error: "Invalid YouTube URL" }));
      }

      const jobId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const job = { id: jobId, status: "starting", percent: 0, label, dir: DOWNLOAD_DIR, error: null };
      jobs.set(jobId, job);

      const args = getYtDlpArgs(url, { formatId: formatId || "best", type });
      const child = spawn("yt-dlp", args);
      let stderr = "";

      child.stdout.on("data", (chunk) => {
        const text = chunk.toString();
        const match = text.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
        if (match) {
          job.status = "downloading";
          job.percent = Math.min(100, parseFloat(match[1]));
        } else if (text.includes("[Merger]") || text.includes("[ExtractAudio]")) {
          job.status = "merging";
          job.percent = 99;
        }
      });

      child.stderr.on("data", (d) => (stderr += d.toString()));

      child.on("error", (err) => {
        job.status = "error";
        job.error = err.code === "ENOENT" ? "yt-dlp not found in PATH" : err.message;
      });

      child.on("close", (code) => {
        if (code === 0) {
          job.status = "done";
          job.percent = 100;
        } else if (job.status !== "error") {
          job.status = "error";
          job.error = stderr.trim() || `yt-dlp exited with ${code}`;
        }
      });

      res.writeHead(200, corsHeaders());
      res.end(JSON.stringify({ ok: true, jobId, dir: DOWNLOAD_DIR }));
    });
    return;
  }

  res.writeHead(404, corsHeaders());
  res.end(JSON.stringify({ ok: false, error: "Not found" }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Youtrex helper running at http://127.0.0.1:${PORT}`);
  console.log(`Saving downloads to: ${DOWNLOAD_DIR}`);
});