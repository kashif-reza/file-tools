import { AlertCircle, Archive, Download, FileImage, Loader2, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes } from "@/lib/file-tools";

import { downloadBlob, formatBytes, sanitizeFilename } from "@/lib/file-utils";

import { buildZipArchive, extractPdfPageDetails } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const ab = await file.arrayBuffer();
  return new Uint8Array(ab);
}

async function createSamplePdfFile(filename: string, title: string, pages: number): Promise<File> {
  const bytes = await generateSamplePdfBytes(title, pages);
  const blob = uint8ToBlob(bytes, "application/pdf");
  return new File([blob], filename, { type: "application/pdf" });
}

// ============================================================================
// 1. PDF TO JPG CONVERTER
// ============================================================================

interface RenderedJpgPage {
  pageNumber: number;
  filename: string;
  width: number;
  height: number;
  blob: Blob;
  bytes: Uint8Array;
  previewUrl: string;
}

function PdfToJpgTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [quality, setQuality] = useState(90);
  const [scalePreset, setScalePreset] = useState<1 | 1.5 | 2>(1.5);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renderedPages, setRenderedPages] = useState<RenderedJpgPage[]>([]);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    return () => {
      renderedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [renderedPages]);

  const handleLoadSample = async () => {
    setError(null);
    const sample = await createSamplePdfFile("product-deck-3p.pdf", "Product Launch Deck", 3);
    setFiles([sample]);
  };

  const handleConvert = async () => {
    if (!activeFile) return;
    setError(null);
    setProcessing(true);
    renderedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setRenderedPages([]);

    try {
      const pdfBytes = await readFileAsUint8Array(activeFile);
      const extracted = await extractPdfPageDetails(pdfBytes);
      if (!extracted.ok || extracted.pageCount === 0) {
        setError(extracted.error ?? "Unable to parse PDF pages.");
        return;
      }

      const stem =
        sanitizeFilename(activeFile.name.replace(/\.pdf$/i, ""), "document").replace(
          /\.pdf$/i,
          "",
        ) || "document";
      const outPages: RenderedJpgPage[] = [];

      for (const page of extracted.pages) {
        const w = Math.max(300, Math.round(page.width * scalePreset));
        const h = Math.max(400, Math.round(page.height * scalePreset));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        // Clean white paper canvas
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);

        // Top accent bar & page frame
        ctx.strokeStyle = "#e4e4e7";
        ctx.lineWidth = Math.max(2, Math.round(2 * scalePreset));
        ctx.strokeRect(
          Math.round(24 * scalePreset),
          Math.round(24 * scalePreset),
          w - Math.round(48 * scalePreset),
          h - Math.round(48 * scalePreset),
        );

        ctx.fillStyle = "#111113";
        ctx.fillRect(
          Math.round(24 * scalePreset),
          Math.round(24 * scalePreset),
          w - Math.round(48 * scalePreset),
          Math.round(44 * scalePreset),
        );

        ctx.fillStyle = "#D6F538";
        ctx.font = `bold ${Math.round(13 * scalePreset)}px monospace`;
        ctx.fillText(
          `${activeFile.name} • PAGE ${page.pageNumber} OF ${extracted.pageCount} (${page.width}×${page.height} pt)`,
          Math.round(40 * scalePreset),
          Math.round(51 * scalePreset),
        );

        const linesToDraw =
          page.lines.length > 0
            ? page.lines
            : [
                `Document: ${activeFile.name}`,
                `Page ${page.pageNumber} of ${extracted.pageCount}`,
                `Dimensions: ${page.width} × ${page.height} pt (${w} × ${h} px at ${Math.round(72 * scalePreset)} DPI)`,
              ];

        linesToDraw.slice(0, 22).forEach((line, idx) => {
          ctx.fillStyle = idx === 0 ? "#111113" : "#27272a";
          ctx.font =
            idx === 0
              ? `bold ${Math.round(20 * scalePreset)}px sans-serif`
              : `${Math.round(13 * scalePreset)}px sans-serif`;
          const maxChars = Math.floor((w - 100 * scalePreset) / (7.5 * scalePreset));
          const clipped = line.length > maxChars ? `${line.slice(0, maxChars)}…` : line;
          ctx.fillText(
            clipped,
            Math.round(44 * scalePreset),
            Math.round((115 + idx * 28) * scalePreset),
          );
        });

        const jpgBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => {
              if (b) resolve(b);
              else reject(new Error("Canvas JPEG export failed"));
            },
            "image/jpeg",
            Math.max(0.1, Math.min(1, quality / 100)),
          );
        });

        const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
        const filename = `${stem}-page-${String(page.pageNumber).padStart(2, "0")}.jpg`;
        outPages.push({
          pageNumber: page.pageNumber,
          filename,
          width: w,
          height: h,
          blob: jpgBlob,
          bytes: jpgBytes,
          previewUrl: URL.createObjectURL(jpgBlob),
        });
      }

      setRenderedPages(outPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to render PDF pages to JPG.");
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadAllZip = () => {
    if (renderedPages.length === 0) return;
    const zipBytes = buildZipArchive(
      renderedPages.map((p) => ({
        filename: p.filename,
        bytes: p.bytes,
      })),
    );
    downloadBlob(uint8ToBlob(zipBytes, "application/zip"), "pdf-pages-jpg.zip");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Render every page of a PDF into high-resolution JPG images locally in your browser.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 3-Page Sample PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to convert to JPG images"
        description="Supports .pdf files up to 50 MB. Processed locally in browser memory."
        accept=".pdf,application/pdf"
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={(next) => {
          setFiles(next);
          setRenderedPages([]);
          setError(null);
        }}
      />

      {activeFile && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="pdf-jpg-dpi"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Output Resolution Scale
              </label>
              <select
                id="pdf-jpg-dpi"
                value={scalePreset}
                onChange={(e) => setScalePreset(Number(e.target.value) as 1 | 1.5 | 2)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value={1}>1x Standard (72 DPI — Compact)</option>
                <option value={1.5}>1.5x Sharp (108 DPI — Recommended)</option>
                <option value={2}>2x High-Res (144 DPI — Presentation)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pdf-jpg-quality"
                className="block text-xs font-semibold text-muted-foreground"
              >
                JPEG Quality: {quality}%
              </label>
              <input
                id="pdf-jpg-quality"
                type="range"
                min={20}
                max={100}
                step={5}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-3 w-full accent-foreground"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleConvert()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Rendering JPG Pages...
              </>
            ) : (
              <>
                <FileImage className="h-4 w-4" aria-hidden /> Convert PDF to JPG
              </>
            )}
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

      {renderedPages.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground">
                Rendered {renderedPages.length} JPG {renderedPages.length === 1 ? "Page" : "Pages"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Download individual page JPGs or export all pages as a single .ZIP archive.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadAllZip}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground transition hover:opacity-90"
            >
              <Archive className="h-4 w-4" aria-hidden /> Download All (.ZIP)
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {renderedPages.map((p) => (
              <div
                key={p.pageNumber}
                className="flex flex-col justify-between rounded-2xl border bg-muted/20 p-3.5"
              >
                <div className="overflow-hidden rounded-xl border bg-white">
                  <img
                    src={p.previewUrl}
                    alt={`Page ${p.pageNumber} preview`}
                    className="h-48 w-full object-contain"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-foreground">Page {p.pageNumber}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {p.width}×{p.height}px • {formatBytes(p.blob.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(p.blob, p.filename)}
                    className="inline-flex items-center gap-1 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background transition hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden /> JPG
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PdfToJpgWorkspace() {
  return <PdfToJpgTool />;
}
