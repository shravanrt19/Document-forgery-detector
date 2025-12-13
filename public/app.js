const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const clearBtn = document.getElementById("clearBtn");
const grid = document.getElementById("grid");
const summary = document.getElementById("summary");
const result = document.getElementById("result");

/** @type {File[]} */
let selectedFiles = [];
/** @type {string[]} */
let objectUrls = [];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function setUiState() {
  const count = selectedFiles.length;
  uploadBtn.disabled = count === 0;
  clearBtn.disabled = count === 0;
  summary.textContent = count === 0 ? "No files selected." : `${count} file(s) selected.`;
}

function clearPreviews() {
  for (const url of objectUrls) URL.revokeObjectURL(url);
  objectUrls = [];
  grid.innerHTML = "";
}

function renderPreviews() {
  clearPreviews();
  const frag = document.createDocumentFragment();

  for (const file of selectedFiles) {
    const url = URL.createObjectURL(file);
    objectUrls.push(url);

    const card = document.createElement("div");
    card.className = "thumb";

    const img = document.createElement("img");
    img.alt = file.name;
    img.loading = "lazy";
    img.src = url;

    const meta = document.createElement("div");
    meta.className = "meta";

    const name = document.createElement("div");
    name.className = "name";
    name.title = file.name;
    name.textContent = file.name;

    const size = document.createElement("div");
    size.className = "size";
    size.textContent = formatBytes(file.size);

    meta.appendChild(name);
    meta.appendChild(size);
    card.appendChild(img);
    card.appendChild(meta);
    frag.appendChild(card);
  }

  grid.appendChild(frag);
}

function setResult(payload, isError = false) {
  result.hidden = false;
  result.textContent = typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
  result.style.borderColor = isError ? "#ef4444" : "#22304a";
}

fileInput.addEventListener("change", () => {
  selectedFiles = Array.from(fileInput.files || []);
  renderPreviews();
  setUiState();
  result.hidden = true;
  result.textContent = "";
});

clearBtn.addEventListener("click", () => {
  selectedFiles = [];
  fileInput.value = "";
  clearPreviews();
  setUiState();
  result.hidden = true;
  result.textContent = "";
});

uploadBtn.addEventListener("click", async () => {
  if (selectedFiles.length === 0) return;

  uploadBtn.disabled = true;
  clearBtn.disabled = true;
  summary.textContent = `Uploading ${selectedFiles.length} file(s)…`;
  setResult("Uploading…");

  const form = new FormData();
  for (const f of selectedFiles) form.append("photos", f, f.name);

  try {
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      throw new Error(data?.error || `Upload failed (HTTP ${res.status})`);
    }
    setResult(data);
    summary.textContent = `Uploaded ${data.count} file(s). Saved into /public/uploads.`;
  } catch (e) {
    setResult({ ok: false, error: e?.message || String(e) }, true);
    summary.textContent = "Upload failed. See details below.";
  } finally {
    uploadBtn.disabled = selectedFiles.length === 0;
    clearBtn.disabled = selectedFiles.length === 0;
  }
});

setUiState();

