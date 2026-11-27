import { AlertCircle, Check, Download, Loader2, Sparkles, Stamp } from "lucide-react";

import { useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";

import { addWatermarkToPdfBuffer, type WatermarkPlacement } from "@/lib/release2-tools";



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
// 4. ADD WATERMARK TO PDF
// ============================================================================

function AddWatermarkToPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("CONFIDENTIAL — DO NOT DISTRIBUTE");
  const [fontSize, setFontSize] = useState(42);
  const [opacity, setOpacity] = useState(0.22);
  const [rotationDegrees, setRotationDegrees] = useState(-35);
  const [colorHex, setColorHex] = useState("#DC2626");
  const [placement, setPlacement] = useState<WatermarkPlacement>("center");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{ bytes: Uint8Array; pageCount: number } | null>(null);

  const activeFile = files[0] ?? null;

  const handleLoadSample = async () => {
    setError(null);
    const sample = await createSamplePdfFile("investor-memo-3p.pdf", "Investor Memo", 3);
    setFiles([sample]);
  };

  const handleWatermark = async () => {
    if (!activeFile) return;
    setError(null);
    setOutput(null);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const res = await addWatermarkToPdfBuffer(bytes, {
        text,
        fontSize,
        opacity,
        rotationDegrees,
        colorHex,
        placement,
      });
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to apply watermark.");
      } else {
        setOutput({ bytes: res.bytes, pageCount: res.pageCount ?? 1 });
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Stamp custom diagonal or tiled watermarks onto every page of a PDF document.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to watermark"
        description="Single .pdf file up to 50 MB."
        accept=".pdf,application/pdf"
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={(next) => {
          setFiles(next);
          setOutput(null);
          setError(null);
        }}
      />

      {activeFile && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="wm-text"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Watermark Text
              </label>
              <input
                id="wm-text"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="CONFIDENTIAL / DRAFT"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-semibold text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="wm-placement"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Placement Style
              </label>
              <select
                id="wm-placement"
                value={placement}
                onChange={(e) => setPlacement(e.target.value as WatermarkPlacement)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="center">Single Centered Stamp</option>
                <option value="diagonal-tiled">Repeated Multi-Grid Tile (6× per page)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="wm-fontsize"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Font Size: {fontSize} pt
              </label>
              <input
                id="wm-fontsize"
                type="range"
                min={18}
                max={84}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="mt-3 w-full accent-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="wm-opacity"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Opacity: {Math.round(opacity * 100)}%
              </label>
              <input
                id="wm-opacity"
                type="range"
                min={5}
                max={90}
                value={Math.round(opacity * 100)}
                onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                className="mt-3 w-full accent-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="wm-rotation"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Angle: {rotationDegrees}°
              </label>
              <input
                id="wm-rotation"
                type="range"
                min={-60}
                max={60}
                step={5}
                value={rotationDegrees}
                onChange={(e) => setRotationDegrees(Number(e.target.value))}
                className="mt-3 w-full accent-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="wm-color"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Stamp Color
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="wm-color"
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-lg border bg-card p-1"
                />
                <input
                  type="text"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  aria-label="Watermark hex color"
                  className="w-full rounded-xl border bg-card px-3 py-2 font-mono text-xs text-foreground"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={processing || !text.trim()}
            onClick={() => void handleWatermark()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Applying Watermark...
              </>
            ) : (
              <>
                <Stamp className="h-4 w-4" aria-hidden /> Stamp Watermark on PDF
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

      {output && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-primary/20 p-6"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Check className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h3 className="text-base font-bold text-foreground">
                Watermarked PDF Ready ({output.pageCount} pages)
              </h3>
              <p className="text-xs text-muted-foreground">
                Stamped &ldquo;{text}&rdquo; ({Math.round(opacity * 100)}% opacity,{" "}
                {rotationDegrees}°) • {formatBytes(output.bytes.byteLength)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadBlob(uint8ToBlob(output.bytes, "application/pdf"), "watermarked-document.pdf")
            }
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Watermarked PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function AddWatermarkToPdfWorkspace() {
  return <AddWatermarkToPdfTool />;
}
