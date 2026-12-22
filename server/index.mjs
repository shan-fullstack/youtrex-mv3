import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const PORT = 3456;
const DOWNLOAD_DIR = path.join(os.homedir(), "Downloads", "Youtrex");
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

// Active job tracker
const jobs = new Map();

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
      "--newline",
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

  const heightMap = { "1080p": "1080", "720p": "720", "480p": "480" };
  const h = heightMap[quality] || "720";

  return [
    "--newline",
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

      const jobId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const job = { id: jobId, status: "starting", percent: 0, quality, dir: DOWNLOAD_DIR, error: null };
      jobs.set(jobId, job);

      const args = getYtDlpArgs(url, quality);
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

      child.stderr.on("data", (d) => {
        stderr += d.toString();
      });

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

      // Return immediately with jobId so the UI can poll live progress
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