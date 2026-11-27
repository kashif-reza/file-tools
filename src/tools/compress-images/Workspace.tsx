import { AlertCircle, Archive, Download, Sparkles } from "lucide-react";

import { useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { downloadBlob, formatBytes, sanitizeFilename } from "@/lib/file-utils";

import { buildZipArchive, injectPngPhysDpiChunk } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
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

async function decodeImageFile(file: File): Promise<{
  img: HTMLImageElement;
  width: number;
  height: number;
  url: string;
}> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        width: img.naturalWidth || img.width || 600,
        height: img.naturalHeight || img.height || 400,
        url,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode image "${file.name}".`));
    };
    img.src = url;
  });
}

// ============================================================================
// 7. COMPRESS IMAGES
// ============================================================================

interface CompressedImageItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  blob: Blob;
  bytes: Uint8Array;
}

function CompressImagesTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [quality, setQuality] = useState(75);
  const [outputFormat, setOutputFormat] = useState<"image/webp" | "image/jpeg">("image/webp");
  const [maxWidthCap, setMaxWidthCap] = useState<number>(0); // 0 = keep original dimensions
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<CompressedImageItem[]>([]);

  const handleLoadSample = async () => {
    setError(null);
    const sample = await createSampleGraphicFile("studio-photo-uncompressed.png", 1200, 800);
    setFiles([sample]);
  };

  const handleCompressAll = async () => {
    if (files.length === 0) return;
    setError(null);
    setProcessing(true);
    setResults([]);
    try {
      const items: CompressedImageItem[] = [];
      for (const file of files) {
        const decoded = await decodeImageFile(file);
        try {
          let targetW = decoded.width;
          let targetH = decoded.height;
          if (maxWidthCap > 0 && targetW > maxWidthCap) {
            const ratio = maxWidthCap / targetW;
            targetW = maxWidthCap;
            targetH = Math.max(1, Math.round(targetH * ratio));
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas context unavailable.");

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(decoded.img, 0, 0, targetW, targetH);

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (b) => {
                if (b) resolve(b);
                else reject(new Error("Compression failed"));
              },
              outputFormat,
              Math.max(0.05, Math.min(1, quality / 100)),
            );
          });

          const ext = outputFormat === "image/webp" ? "webp" : "jpg";
          const stem = file.name.replace(/\.[^.]+$/, "");
          const outputName = sanitizeFilename(`${stem}-compressed.${ext}`, `compressed.${ext}`);
          const bytes = new Uint8Array(await blob.arrayBuffer());

          items.push({
            originalName: file.name,
            outputName,
            originalSize: file.size,
            compressedSize: blob.size,
            width: targetW,
            height: targetH,
            blob,
            bytes,
          });
        } finally {
          URL.revokeObjectURL(decoded.url);
        }
      }
      setResults(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compress images.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Compress PNG, JPG, and WebP images in batches with adjustable lossy quality and dimension
          caps.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample High-Res PNG
        </button>
      </div>

      <FileDropzone
        label="Drop images to compress (PNG, JPG, WebP)"
        description="Supports multiple images up to 25 MB each."
        accept="image/png,image/jpeg,image/webp"
        multiple
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 25 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={(next) => {
          setFiles(next);
          setResults([]);
          setError(null);
        }}
      />

      {files.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="compress-img-quality"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Compression Quality: {quality}%
              </label>
              <input
                id="compress-img-quality"
                type="range"
                min={10}
                max={95}
                step={5}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-3 w-full accent-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="compress-img-format"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Output Codec
              </label>
              <select
                id="compress-img-format"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as "image/webp" | "image/jpeg")}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="image/webp">WebP (Smallest File Size)</option>
                <option value="image/jpeg">JPEG (Universal Compatibility)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="compress-max-width"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Max Width Cap (Optional)
              </label>
              <select
                id="compress-max-width"
                value={maxWidthCap}
                onChange={(e) => setMaxWidthCap(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value={0}>Keep Original Dimensions</option>
                <option value={1920}>Max 1920 px (Full HD)</option>
                <option value={1280}>Max 1280 px (Web Standard)</option>
                <option value={800}>Max 800 px (Email / Thumbnail)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleCompressAll()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? "Compressing Images..." : "Compress Images Now"}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-foreground">
              Compressed {results.length} {results.length === 1 ? "Image" : "Images"}
            </h3>
            {results.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const zip = buildZipArchive(
                    results.map((r) => ({ filename: r.outputName, bytes: r.bytes })),
                  );
                  downloadBlob(uint8ToBlob(zip, "application/zip"), "compressed-images.zip");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden /> Download All (.ZIP)
              </button>
            )}
          </div>

          <ul className="divide-y">
            {results.map((r, idx) => {
              const savedPct =
                r.originalSize > 0
                  ? Math.round(((r.originalSize - r.compressedSize) / r.originalSize) * 100)
                  : 0;
              return (
                <li
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{r.outputName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.width}×{r.height} px • {formatBytes(r.originalSize)} →{" "}
                      <strong className="text-foreground">{formatBytes(r.compressedSize)}</strong>{" "}
                      {savedPct > 0 && (
                        <span className="ml-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                          −{savedPct}%
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(r.blob, r.outputName)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background transition hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden /> Download
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CompressImagesWorkspace() {
  return <CompressImagesTool />;
}
