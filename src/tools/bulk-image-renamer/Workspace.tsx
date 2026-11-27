import { Archive, Download, Sparkles } from "lucide-react";

import { useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { downloadBlob } from "@/lib/file-utils";

import { buildZipArchive, generateBulkRenamedFilenames, injectPngPhysDpiChunk, type RenameCaseStyle } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const ab = await file.arrayBuffer();
  return new Uint8Array(ab);
}

async function createSampleGraphicFile(
  filename = "sample-artwork.png",
  width = 960,
  height = 600,
  injectDpi?: number,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Rich multi-swatch geometric artwork for palette extraction, cropping, DPI, and compression
    ctx.fillStyle = "#111113";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#D6F538";
    ctx.fillRect(48, 48, width - 96, 140);

    ctx.fillStyle = "#2563EB";
    ctx.fillRect(48, 220, Math.floor((width - 128) / 3), height - 268);

    ctx.fillStyle = "#EA580C";
    ctx.fillRect(
      48 + Math.floor((width - 128) / 3) + 16,
      220,
      Math.floor((width - 128) / 3),
      height - 268,
    );

    ctx.fillStyle = "#10B981";
    ctx.fillRect(
      48 + (Math.floor((width - 128) / 3) + 16) * 2,
      220,
      Math.floor((width - 128) / 3),
      height - 268,
    );

    ctx.fillStyle = "#111113";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("IJM Studio Sample", 76, 118);
    ctx.font = "20px monospace";
    ctx.fillText(`${width} × ${height} px • RGB Test Card`, 76, 156);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });

  if (injectDpi && injectDpi > 0) {
    const rawBytes = new Uint8Array(await blob.arrayBuffer());
    const withPhys = injectPngPhysDpiChunk(rawBytes, injectDpi);
    return new File([uint8ToBlob(withPhys, "image/png")], filename, { type: "image/png" });
  }

  return new File([blob], filename, { type: "image/png" });
}

// ============================================================================
// 12. BULK IMAGE RENAMER
// ============================================================================

function BulkImageRenamerTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [pattern, setPattern] = useState("product-{index}-{name}");
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [startIndex, setStartIndex] = useState(1);
  const [padDigits, setPadDigits] = useState(2);
  const [caseStyle, setCaseStyle] = useState<RenameCaseStyle>("kebab");
  const [downloading, setDownloading] = useState(false);

  const handleLoadSampleBatch = async () => {
    const f1 = await createSampleGraphicFile("DSC_0042 Hero Banner.png", 400, 300);
    const f2 = await createSampleGraphicFile("IMG_9821 Feature Overview.png", 400, 300);
    const f3 = await createSampleGraphicFile("Screenshot 2026 Pricing Table.png", 400, 300);
    setFiles([f1, f2, f3]);
  };

  const renamePairs = generateBulkRenamedFilenames(
    files.map((f) => f.name),
    {
      pattern,
      prefix,
      suffix,
      startIndex,
      padDigits,
      dateStamp: new Date().toISOString().slice(0, 10),
      caseStyle,
    },
  );

  const handleDownloadZip = async () => {
    if (files.length === 0) return;
    setDownloading(true);
    try {
      const entries = await Promise.all(
        files.map(async (f, i) => ({
          filename: renamePairs[i]?.newName ?? f.name,
          bytes: await readFileAsUint8Array(f),
        })),
      );
      const zipBytes = buildZipArchive(entries);
      downloadBlob(uint8ToBlob(zipBytes, "application/zip"), "renamed-images-batch.zip");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Batch-rename multiple image files using custom patterns ({"{name}"}, {"{index}"},{" "}
          {"{date}"}) and download them as a .ZIP archive.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSampleBatch()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 3 Sample Images
        </button>
      </div>

      <FileDropzone
        label="Drop multiple images to batch rename"
        description="Supports PNG, JPG, WebP, GIF, and SVG files."
        accept="image/*"
        multiple
        allowReorder
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp", "gif", "svg"],
          maxSizeBytes: 25 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {files.length > 0 && (
        <div className="space-y-5 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="rename-pattern"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Filename Pattern (use {"{name}"}, {"{index}"}, {"{date}"})
              </label>
              <input
                id="rename-pattern"
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="product-{index}-{name}"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="rename-start-idx"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Start Number & Zero Padding
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="rename-start-idx"
                  type="number"
                  min={0}
                  value={startIndex}
                  onChange={(e) => setStartIndex(Number(e.target.value) || 0)}
                  className="w-1/2 rounded-xl border bg-card px-3 py-2.5 font-mono text-sm"
                  aria-label="Start number"
                />
                <select
                  value={padDigits}
                  onChange={(e) => setPadDigits(Number(e.target.value))}
                  aria-label="Zero padding digits"
                  className="w-1/2 rounded-xl border bg-card px-2.5 py-2.5 font-mono text-sm"
                >
                  <option value={1}>1 (1, 2)</option>
                  <option value={2}>2 (01, 02)</option>
                  <option value={3}>3 (001)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="rename-case"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Casing & Separator Rule
              </label>
              <select
                id="rename-case"
                value={caseStyle}
                onChange={(e) => setCaseStyle(e.target.value as RenameCaseStyle)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="kebab">kebab-case (SEO friendly)</option>
                <option value="snake">snake_case</option>
                <option value="lower">lowercase</option>
                <option value="preserve">Preserve Original Case</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rename-prefix"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Optional Prefix
              </label>
              <input
                id="rename-prefix"
                type="text"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="e.g. studio-"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="rename-suffix"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Optional Suffix
              </label>
              <input
                id="rename-suffix"
                type="text"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder="e.g. -2x"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Original Filename</th>
                  <th className="px-4 py-3">New Filename Preview</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono text-xs">
                {renamePairs.map((pair, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 text-muted-foreground">{idx + 1}</td>
                    <td className="px-4 py-3 text-muted-foreground">{pair.originalName}</td>
                    <td className="px-4 py-3 font-bold text-foreground">{pair.newName}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const f = files[idx];
                          if (f) downloadBlob(f, pair.newName);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-3 py-1 font-sans text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        <Download className="h-3 w-3" aria-hidden /> Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadZip()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90"
            >
              <Archive className="h-4 w-4" aria-hidden />
              {downloading
                ? "Building .ZIP Archive..."
                : `Download All ${files.length} Renamed Images (.ZIP)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BulkImageRenamerWorkspace() {
  return <BulkImageRenamerTool />;
}
