const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();

const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, "public", "uploads");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.static(path.join(__dirname, "public")));

function safeExtFromOriginalName(originalName) {
  const ext = path.extname(originalName || "").toLowerCase();
  // Allow common camera image extensions; if unknown, keep ext only if it looks sane.
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"].includes(ext)) {
    return ext;
  }
  return ext && ext.length <= 10 ? ext : "";
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = safeExtFromOriginalName(file.originalname);
    const id = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex");
    cb(null, `${Date.now()}-${id}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    files: 200,
    fileSize: 25 * 1024 * 1024 // 25MB per file
  },
  fileFilter: (_req, file, cb) => {
    // Accept images; many cameras use image/* but some HEIC may be application/octet-stream.
    const looksLikeImage = typeof file.mimetype === "string" && file.mimetype.startsWith("image/");
    const ext = safeExtFromOriginalName(file.originalname);
    const looksLikeHeic = ext === ".heic" || ext === ".heif";
    if (looksLikeImage || looksLikeHeic) return cb(null, true);
    cb(new Error(`Unsupported file type: ${file.mimetype || "unknown"}`));
  }
});

app.post("/api/upload", upload.array("photos", 200), (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  res.json({
    ok: true,
    savedTo: UPLOAD_DIR,
    count: files.length,
    files: files.map((f) => ({
      originalName: f.originalname,
      savedName: f.filename,
      bytes: f.size
    }))
  });
});

// Friendly error responses for upload failures
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status =
    err && (err.code === "LIMIT_FILE_SIZE" || err.code === "LIMIT_FILE_COUNT") ? 413 : 400;
  res.status(status).json({ ok: false, error: err?.message || "Upload error" });
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
  // eslint-disable-next-line no-console
  console.log(`Uploads folder: ${UPLOAD_DIR}`);
});
