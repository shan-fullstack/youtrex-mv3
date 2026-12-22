import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const PORT = 3456;
const DOWNLOAD_DIR = path.join(os.homedir(), "Downloads", "Youtrex");
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}

function getYtDlpArgs(url, quality) {
  const outputTemplate = path.join(DOWNLOAD_DIR, "%(title)s.%(ext)s");

  if (quality === "audio") {
    return [
      "-x",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "0",
      "-o",
      outputTemplate,
      url,
    ];
  }

  const heightMap = {
    "1080p": "1080",
    "720p": "720",
    "480p": "480",
  };
  const h = heightMap[quality] || "720";

  return [
    "-f",
    `bestvideo[height<=${h}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${h}][ext=mp4]/best`,
    "--merge-output-format",
    "mp4",
    "-o",
    outputTemplate,
    url,
  ];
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

  if (req.method === "POST" && req.url === "/download") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        res.writeHead(400, corsHeaders());
        return res.end(JSON.stringify({ ok: false, error: "Invalid JSON" }));
      }

      const { url, quality = "720p" } = data;
      if (!url || !/^https?:\/\/(www\.|m\.)?youtube\.com\/|^https?:\/\/youtu\.be\//.test(url)) {
        res.writeHead(400, corsHeaders());
        return res.end(JSON.stringify({ ok: false, error: "Invalid YouTube URL" }));
      }

      const args = getYtDlpArgs(url, quality);
      const child = spawn("yt-dlp", args);
      let stderr = "";

      child.stderr.on("data", (d) => (stderr += d.toString()));
      child.on("close", (code) => {
        if (code === 0) {
          res.writeHead(200, corsHeaders());
          res.end(JSON.stringify({ ok: true, quality, dir: DOWNLOAD_DIR }));
        } else {
          res.writeHead(500, corsHeaders());
          res.end(JSON.stringify({ ok: false, error: stderr || `yt-dlp exited with ${code}` }));
        }
      });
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