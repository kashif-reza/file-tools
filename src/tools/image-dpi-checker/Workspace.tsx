import { AlertCircle, Info, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { formatBytes } from "@/lib/file-utils";

import { injectPngPhysDpiChunk, inspectImageDpiAndMetadata, type ImageDpiMetadataReport } from "@/lib/release2-tools";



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
// 9. IMAGE DPI & DIMENSIONS CHECKER
// ============================================================================

function ImageDpiCheckerTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [report, setReport] = useState<ImageDpiMetadataReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setReport(null);
    setError(null);
    if (!activeFile) return;

    Promise.all([readFileAsUint8Array(activeFile), decodeImageFile(activeFile)])
      .then(([bytes, decoded]) => {
        URL.revokeObjectURL(decoded.url);
        if (!active) return;
        const info = inspectImageDpiAndMetadata(bytes, decoded.width, decoded.height);
        setReport(info);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to inspect image.");
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample300Dpi = async () => {
    const sample = await createSampleGraphicFile("print-ready-poster-300dpi.png", 1200, 900, 300);
    setFiles([sample]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Inspect binary PNG pHYs and JPEG JFIF DPI headers, pixel dimensions, aspect ratio, and
          physical print sizes.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample300Dpi()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample 300-DPI PNG
        </button>
      </div>

      <FileDropzone
        label="Drop an image to inspect DPI & dimensions"
        description="Supports PNG, JPG, and WebP files up to 50 MB."
        accept="image/png,image/jpeg,image/webp"
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {report && activeFile && (
        <div className="space-y-5 rounded-3xl border bg-card p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Pixel Dimensions</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {report.widthPx} × {report.heightPx} px
              </p>
            </div>

            <div className="rounded-2xl border bg-primary/25 p-4">
              <p className="text-xs font-semibold text-foreground">Embedded Header DPI</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {report.embeddedDpiX ? `${report.embeddedDpiX} DPI` : "Unset (72 DPI default)"}
              </p>
            </div>

            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Aspect Ratio & MP</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {report.aspectRatioLabel} ({report.megapixels} MP)
              </p>
            </div>

            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Container & File Size</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {report.detectedFormat} • {formatBytes(activeFile.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-foreground" aria-hidden />
            <span>
              <strong>Header Metadata Source:</strong> {report.dpiSource}
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Print Density Standard</th>
                  <th className="px-4 py-3">Physical Size (Inches)</th>
                  <th className="px-4 py-3">Physical Size (Centimeters)</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono text-xs">
                {report.printSizes.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-3 font-sans font-semibold text-foreground">
                      {row.label}
                    </td>
                    <td className="px-4 py-3">
                      {row.widthInches}&quot; × {row.heightInches}&quot;
                    </td>
                    <td className="px-4 py-3">
                      {row.widthCm} cm × {row.heightCm} cm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ImageDpiCheckerWorkspace() {
  return <ImageDpiCheckerTool />;
}
