import { AlertCircle, Download, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { computeTargetDimensions } from "@/lib/file-tools";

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

function ResizeImagesTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [origMeta, setOrigMeta] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [mode, setMode] = useState<"dimensions" | "percentage">("percentage");
  const [percentage, setPercentage] = useState("50");
  const [targetWidth, setTargetWidth] = useState("800");
  const [targetHeight, setTargetHeight] = useState("500");
  const [lockAspect, setLockAspect] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resizedBlob, setResizedBlob] = useState<{
    blob: Blob;
    width: number;
    height: number;
    filename: string;
  } | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setResizedBlob(null);
    setError(null);
    setOrigMeta(null);

    if (!activeFile) return;

    decodeImageFileToElement(activeFile)
      .then((decoded) => {
        URL.revokeObjectURL(decoded.url);
        if (!active) return;
        setOrigMeta({ width: decoded.width, height: decoded.height });
        setTargetWidth(String(Math.max(1, Math.round(decoded.width / 2))));
        setTargetHeight(String(Math.max(1, Math.round(decoded.height / 2))));
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not decode image.");
        }
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleWidthChange = (val: string) => {
    setTargetWidth(val);
    const numW = Number.parseInt(val, 10);
    if (lockAspect && origMeta && Number.isFinite(numW) && numW > 0) {
      const nextH = Math.max(1, Math.round((numW * origMeta.height) / origMeta.width));
      setTargetHeight(String(nextH));
    }
  };

  const handleHeightChange = (val: string) => {
    setTargetHeight(val);
    const numH = Number.parseInt(val, 10);
    if (lockAspect && origMeta && Number.isFinite(numH) && numH > 0) {
      const nextW = Math.max(1, Math.round((numH * origMeta.width) / origMeta.height));
      setTargetWidth(String(nextW));
    }
  };

  const handleResize = async () => {
    if (!activeFile || !origMeta) return;
    setError(null);
    setResizedBlob(null);

    const calc = computeTargetDimensions(origMeta.width, origMeta.height, {
      mode,
      percentage: Number(percentage),
      targetWidth: Number(targetWidth),
      targetHeight: Number(targetHeight),
      lockAspectRatio: lockAspect,
    });

    if (!calc.ok) {
      setError(calc.error ?? "Invalid target dimensions.");
      return;
    }

    setProcessing(true);
    try {
      const decoded = await decodeImageFileToElement(activeFile);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = calc.width;
        canvas.height = calc.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D context is not available.");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(decoded.img, 0, 0, calc.width, calc.height);

        const mime =
          activeFile.type === "image/jpeg" ||
          activeFile.type === "image/webp" ||
          activeFile.type === "image/png"
            ? activeFile.type
            : "image/png";

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => {
              if (b) resolve(b);
              else reject(new Error("Failed to encode resized image."));
            },
            mime,
            0.92,
          );
        });

        const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
        const base = sanitizeFilename(activeFile.name.replace(/\.[^.]+$/, ""));
        setResizedBlob({
          blob,
          width: calc.width,
          height: calc.height,
          filename: `${base}-${calc.width}x${calc.height}.${ext}`,
        });
      } finally {
        URL.revokeObjectURL(decoded.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resize image.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Resize PNG, JPG, and WebP images by exact pixel dimensions or percentage using
          high-quality browser resampling.
        </p>
        <button
          type="button"
          onClick={() =>
            void createSampleCanvasImageFile("sample-banner.png", 1200, 630).then((f) =>
              setFiles([f]),
            )
          }
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample Image (1200×630)
        </button>
      </div>

      <FileDropzone
        label="Drop an image to resize"
        description="Supports PNG, JPG, JPEG, and WebP up to 30 MB."
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 30 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && origMeta && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-foreground">
              Original Dimensions: {origMeta.width} × {origMeta.height} px (
              {formatBytes(activeFile.size)})
            </span>
            <div
              role="group"
              aria-label="Resize mode"
              className="inline-flex rounded-full border bg-card p-1"
            >
              <button
                type="button"
                onClick={() => setMode("percentage")}
                className={`rounded-full px-4 py-1 text-xs font-semibold ${
                  mode === "percentage" ? "bg-primary text-primary-foreground" : "text-foreground"
                }`}
              >
                By Percentage (%)
              </button>
              <button
                type="button"
                onClick={() => setMode("dimensions")}
                className={`rounded-full px-4 py-1 text-xs font-semibold ${
                  mode === "dimensions" ? "bg-primary text-primary-foreground" : "text-foreground"
                }`}
              >
                By Exact Pixels (px)
              </button>
            </div>
          </div>

          {mode === "percentage" ? (
            <div className="space-y-3">
              <label
                htmlFor="resize-pct-input"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Scale Percentage (1% – 500%)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[25, 50, 75, 150, 200].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPercentage(String(preset))}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      Number(percentage) === preset
                        ? "border-foreground bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
                <input
                  id="resize-pct-input"
                  type="number"
                  min={1}
                  max={500}
                  value={percentage}
                  onChange={(e) => setPercentage(e.target.value)}
                  className="w-24 rounded-xl border bg-card px-3 py-1.5 font-mono text-sm text-foreground"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="resize-width-input"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Width (px)
                </label>
                <input
                  id="resize-width-input"
                  type="number"
                  min={1}
                  max={12000}
                  value={targetWidth}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2 font-mono text-sm text-foreground"
                />
              </div>
              <div>
                <label
                  htmlFor="resize-height-input"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Height (px)
                </label>
                <input
                  id="resize-height-input"
                  type="number"
                  min={1}
                  max={12000}
                  value={targetHeight}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2 font-mono text-sm text-foreground"
                />
              </div>
              <div className="flex items-end">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border bg-card px-3.5 py-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={lockAspect}
                    onChange={(e) => setLockAspect(e.target.checked)}
                    className="h-4 w-4 accent-foreground"
                  />
                  Lock aspect ratio
                </label>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleResize()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? "Resizing..." : "Resize Image"}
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

      {resizedBlob && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-primary/20 p-6"
        >
          <div>
            <h3 className="text-base font-bold text-foreground">
              Resized to {resizedBlob.width} × {resizedBlob.height} px
            </h3>
            <p className="text-xs text-muted-foreground">
              Output file: {resizedBlob.filename} ({formatBytes(resizedBlob.blob.size)})
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob(resizedBlob.blob, resizedBlob.filename)}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Resized Image
          </button>
        </div>
      )}
    </div>
  );
}

export function ResizeImagesWorkspace() {
  return <ResizeImagesTool />;
}
