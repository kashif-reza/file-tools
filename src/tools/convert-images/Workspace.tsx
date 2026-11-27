import { AlertCircle, Download, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { downloadBlob, formatBytes, sanitizeFilename } from "@/lib/file-utils";



async function createSampleCanvasImageFile(
  filename = "sample-graphic.png",
  width = 800,
  height = 500,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#d9f99d";
    ctx.fillRect(40, 40, width - 80, 120);
    ctx.fillStyle = "#18181b";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("IJM Sample Image", 70, 112);
    ctx.fillStyle = "#ffffff";
    ctx.font = "22px sans-serif";
    ctx.fillText(`Original Size: ${width} × ${height} px`, 70, 240);
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText("Processed 100% locally in your browser.", 70, 290);
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });
  return new File([blob], filename, { type: "image/png" });
}

async function decodeImageFileToElement(
  file: File,
): Promise<{ img: HTMLImageElement; width: number; height: number; url: string }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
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

function ConvertImagesTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [targetMime, setTargetMime] = useState<"image/png" | "image/jpeg" | "image/webp">(
    "image/webp",
  );
  const [quality, setQuality] = useState(90);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [convertedItems, setConvertedItems] = useState<
    {
      filename: string;
      blob: Blob;
      originalSize: number;
      width: number;
      height: number;
    }[]
  >([]);

  useEffect(() => {
    setConvertedItems([]);
    setError(null);
  }, [files, targetMime, quality]);

  const handleConvertAll = async () => {
    if (files.length === 0) return;
    setError(null);
    setConvertedItems([]);
    setProcessing(true);

    try {
      const results: {
        filename: string;
        blob: Blob;
        originalSize: number;
        width: number;
        height: number;
      }[] = [];

      const ext =
        targetMime === "image/jpeg" ? "jpg" : targetMime === "image/webp" ? "webp" : "png";

      for (const f of files) {
        const decoded = await decodeImageFileToElement(f);
        try {
          const canvas = document.createElement("canvas");
          canvas.width = decoded.width;
          canvas.height = decoded.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas 2D context is not available.");

          if (targetMime === "image/jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, decoded.width, decoded.height);
          }
          ctx.drawImage(decoded.img, 0, 0);

          const qParam =
            targetMime === "image/png" ? undefined : Math.min(1, Math.max(0.1, quality / 100));

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (b) => {
                if (b) resolve(b);
                else reject(new Error(`Failed to convert "${f.name}".`));
              },
              targetMime,
              qParam,
            );
          });

          const base = sanitizeFilename(f.name.replace(/\.[^.]+$/, ""));
          results.push({
            filename: `${base}.${ext}`,
            blob,
            originalSize: f.size,
            width: decoded.width,
            height: decoded.height,
          });
        } finally {
          URL.revokeObjectURL(decoded.url);
        }
      }

      setConvertedItems(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert images.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Convert images between PNG (lossless), JPEG, and WebP formats right in your browser.
          Transparent areas are composited onto white when converting to JPEG.
        </p>
        <button
          type="button"
          onClick={() =>
            void createSampleCanvasImageFile("illustration.png", 900, 600).then((f) =>
              setFiles([f]),
            )
          }
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample PNG
        </button>
      </div>

      <FileDropzone
        label="Drop images to convert format"
        description="Supports PNG, JPG, JPEG, and WebP up to 30 MB each."
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        multiple
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 30 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {files.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="convert-target-format"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Target Image Format
              </label>
              <select
                id="convert-target-format"
                value={targetMime}
                onChange={(e) =>
                  setTargetMime(
                    e.target.value === "image/jpeg"
                      ? "image/jpeg"
                      : e.target.value === "image/png"
                        ? "image/png"
                        : "image/webp",
                  )
                }
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="image/webp">WebP (Modern, compact)</option>
                <option value="image/jpeg">JPEG (.jpg)</option>
                <option value="image/png">PNG (.png — Lossless)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="convert-quality"
                className="block text-xs font-semibold text-muted-foreground"
              >
                {targetMime === "image/png"
                  ? "Compression (PNG is always lossless)"
                  : `Encoding Quality: ${quality}%`}
              </label>
              <input
                id="convert-quality"
                type="range"
                min={10}
                max={100}
                step={5}
                disabled={targetMime === "image/png"}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-3 w-full accent-foreground disabled:opacity-40"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleConvertAll()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? "Converting..." : "Convert Images Now"}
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

      {convertedItems.length > 0 && (
        <div className="space-y-3 rounded-3xl border bg-card p-6">
          <h3 className="text-base font-bold text-foreground">
            Converted {convertedItems.length} {convertedItems.length === 1 ? "Image" : "Images"}
          </h3>
          <ul className="divide-y">
            {convertedItems.map((item, idx) => (
              <li
                key={`${item.filename}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.width} × {item.height} px • {formatBytes(item.originalSize)} →{" "}
                    <strong>{formatBytes(item.blob.size)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadBlob(item.blob, item.filename)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background transition hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden /> Download
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ConvertImagesWorkspace() {
  return <ConvertImagesTool />;
}
