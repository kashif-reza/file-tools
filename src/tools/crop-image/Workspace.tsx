import { AlertCircle, Crop, Download, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { downloadBlob, formatBytes } from "@/lib/file-utils";

import { computeCropBox, injectPngPhysDpiChunk, type CropAspectPreset } from "@/lib/release2-tools";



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
// 8. CROP IMAGE
// ============================================================================

function CropImageTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [sourceDims, setSourceDims] = useState<{ width: number; height: number } | null>(null);
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>("16:9");
  const [cropX, setCropX] = useState(40);
  const [cropY, setCropY] = useState(40);
  const [cropW, setCropW] = useState(640);
  const [cropH, setCropH] = useState(360);
  const [outputFormat, setOutputFormat] = useState<"image/png" | "image/jpeg" | "image/webp">(
    "image/png",
  );
  const [croppedResult, setCroppedResult] = useState<{
    blob: Blob;
    previewUrl: string;
    width: number;
    height: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setCroppedResult(null);
    setError(null);
    if (!activeFile) {
      setSourceDims(null);
      return;
    }

    decodeImageFile(activeFile)
      .then((d) => {
        URL.revokeObjectURL(d.url);
        if (!active) return;
        setSourceDims({ width: d.width, height: d.height });
        const box = computeCropBox(d.width, d.height, {
          x: 0,
          y: 0,
          width: Math.round(d.width * 0.8),
          height: Math.round(d.height * 0.8),
          aspectPreset,
        });
        setCropX(box.x);
        setCropY(box.y);
        setCropW(box.width);
        setCropH(box.height);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not decode image.");
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handlePresetChange = (preset: CropAspectPreset) => {
    setAspectPreset(preset);
    if (!sourceDims) return;
    const box = computeCropBox(sourceDims.width, sourceDims.height, {
      x: cropX,
      y: cropY,
      width: cropW,
      height: cropH,
      aspectPreset: preset,
    });
    setCropX(box.x);
    setCropY(box.y);
    setCropW(box.width);
    setCropH(box.height);
  };

  const handleLoadSample = async () => {
    const sample = await createSampleGraphicFile("banner-graphic.png", 960, 600);
    setFiles([sample]);
  };

  const handleCrop = async () => {
    if (!activeFile || !sourceDims) return;
    setError(null);
    try {
      const decoded = await decodeImageFile(activeFile);
      try {
        const box = computeCropBox(decoded.width, decoded.height, {
          x: cropX,
          y: cropY,
          width: cropW,
          height: cropH,
          aspectPreset,
        });
        setCropX(box.x);
        setCropY(box.y);
        setCropW(box.width);
        setCropH(box.height);

        const canvas = document.createElement("canvas");
        canvas.width = box.width;
        canvas.height = box.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unavailable.");

        ctx.drawImage(
          decoded.img,
          box.x,
          box.y,
          box.width,
          box.height,
          0,
          0,
          box.width,
          box.height,
        );

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => {
              if (b) resolve(b);
              else reject(new Error("Crop export failed"));
            },
            outputFormat,
            0.92,
          );
        });

        if (croppedResult?.previewUrl) {
          URL.revokeObjectURL(croppedResult.previewUrl);
        }
        setCroppedResult({
          blob,
          previewUrl: URL.createObjectURL(blob),
          width: box.width,
          height: box.height,
        });
      } finally {
        URL.revokeObjectURL(decoded.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to crop image.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Crop images to exact pixel coordinates or standard aspect ratios (1:1, 16:9, 4:3, 3:2).
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample Image
        </button>
      </div>

      <FileDropzone
        label="Drop an image to crop (PNG, JPG, WebP)"
        description="Single image up to 25 MB."
        accept="image/png,image/jpeg,image/webp"
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 25 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && sourceDims && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Original Image: {sourceDims.width} × {sourceDims.height} px
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(["free", "1:1", "16:9", "4:3", "3:2", "9:16"] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetChange(preset)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    aspectPreset === preset
                      ? "border-foreground bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-muted"
                  }`}
                >
                  {preset === "free" ? "Freeform" : preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="crop-x" className="block text-xs font-semibold text-muted-foreground">
                Offset X (px)
              </label>
              <input
                id="crop-x"
                type="number"
                min={0}
                max={sourceDims.width - 1}
                value={cropX}
                onChange={(e) => setCropX(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="crop-y" className="block text-xs font-semibold text-muted-foreground">
                Offset Y (px)
              </label>
              <input
                id="crop-y"
                type="number"
                min={0}
                max={sourceDims.height - 1}
                value={cropY}
                onChange={(e) => setCropY(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="crop-w" className="block text-xs font-semibold text-muted-foreground">
                Crop Width (px)
              </label>
              <input
                id="crop-w"
                type="number"
                min={1}
                max={sourceDims.width}
                value={cropW}
                onChange={(e) => setCropW(Number(e.target.value) || 100)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="crop-h" className="block text-xs font-semibold text-muted-foreground">
                Crop Height (px)
              </label>
              <input
                id="crop-h"
                type="number"
                min={1}
                max={sourceDims.height}
                value={cropH}
                onChange={(e) => setCropH(Number(e.target.value) || 100)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="crop-format"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Export Format
              </label>
              <select
                id="crop-format"
                value={outputFormat}
                onChange={(e) =>
                  setOutputFormat(e.target.value as "image/png" | "image/jpeg" | "image/webp")
                }
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2 text-sm font-medium"
              >
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/webp">WebP</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCrop()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <Crop className="h-4 w-4" aria-hidden /> Crop Image Now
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

      {croppedResult && (
        <div className="space-y-4 rounded-3xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground">
                Cropped Image ({croppedResult.width} × {croppedResult.height} px)
              </h3>
              <p className="text-xs text-muted-foreground">
                Output size: {formatBytes(croppedResult.blob.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const ext =
                  outputFormat === "image/png"
                    ? "png"
                    : outputFormat === "image/jpeg"
                      ? "jpg"
                      : "webp";
                downloadBlob(
                  croppedResult.blob,
                  `cropped-${croppedResult.width}x${croppedResult.height}.${ext}`,
                );
              }}
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-sm font-semibold text-background"
            >
              <Download className="h-4 w-4" aria-hidden /> Download Cropped Image
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border bg-muted/20 p-4 text-center">
            <img
              src={croppedResult.previewUrl}
              alt="Cropped result preview"
              className="mx-auto max-h-72 rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function CropImageWorkspace() {
  return <CropImageTool />;
}
