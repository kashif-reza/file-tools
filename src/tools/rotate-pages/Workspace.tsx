import { AlertCircle, Download, RotateCw, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes, inspectPdfBytes, rotatePdfBuffer } from "@/lib/file-tools";

import { downloadBlob, formatBytes, sanitizeFilename } from "@/lib/file-utils";



function uint8ToPdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const arrayBuffer = await file.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

async function createSamplePdfFile(filename: string, title: string, pages: number): Promise<File> {
  const bytes = await generateSamplePdfBytes(title, pages);
  const blob = uint8ToPdfBlob(bytes);
  return new File([blob], filename, { type: "application/pdf" });
}

function RotatePagesTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [scope, setScope] = useState<"all" | "custom">("all");
  const [customRange, setCustomRange] = useState("1");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{
    bytes: Uint8Array;
    rotatedCount: number;
  } | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setOutput(null);
    setError(null);
    setTotalPages(null);

    if (!activeFile) return;

    readFileAsUint8Array(activeFile)
      .then((bytes) => inspectPdfBytes(bytes))
      .then((res) => {
        if (!active) return;
        if (!res.ok) setError(res.error ?? "Invalid PDF");
        else setTotalPages(res.pageCount);
      })
      .catch(() => {
        if (active) setError("Could not read PDF.");
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSamplePdfFile("scanned-pages.pdf", "Scanned Pages", 3);
    setFiles([sample]);
  };

  const handleRotate = async () => {
    if (!activeFile) return;
    setError(null);
    setOutput(null);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const rangeStr = scope === "all" ? "all" : customRange;
      const res = await rotatePdfBuffer(bytes, angle, rangeStr);
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to rotate pages.");
      } else {
        setOutput({
          bytes: res.bytes,
          rotatedCount: res.rotatedCount ?? 0,
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Rotate all or selected pages in a PDF document by 90°, 180°, or 270°.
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
        label="Drop a PDF file to rotate"
        description="Single .pdf file up to 50 MB."
        accept=".pdf,application/pdf"
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && totalPages !== null && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="rotate-angle"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Rotation Angle
              </label>
              <select
                id="rotate-angle"
                value={String(angle)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setAngle(v === 180 ? 180 : v === 270 ? 270 : 90);
                }}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="90">90° Clockwise</option>
                <option value="180">180° Upside Down</option>
                <option value="270">270° (90° Counter-Clockwise)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rotate-scope"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Pages to Rotate ({totalPages} total)
              </label>
              <select
                id="rotate-scope"
                value={scope}
                onChange={(e) => setScope(e.target.value === "custom" ? "custom" : "all")}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="all">All Pages (1–{totalPages})</option>
                <option value="custom">Specific Page Range</option>
              </select>
            </div>

            {scope === "custom" && (
              <div>
                <label
                  htmlFor="rotate-custom-range"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Page Numbers / Ranges
                </label>
                <input
                  id="rotate-custom-range"
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1, 3-4"
                  className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleRotate()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            <RotateCw className="h-4 w-4" aria-hidden />
            {processing ? "Rotating..." : "Apply Rotation"}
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
          <div>
            <h3 className="text-base font-bold text-foreground">
              Rotated {output.rotatedCount} {output.rotatedCount === 1 ? "page" : "pages"} by{" "}
              {angle}°
            </h3>
            <p className="text-xs text-muted-foreground">
              Output size: {formatBytes(output.bytes.byteLength)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const base = sanitizeFilename(activeFile?.name.replace(/\.pdf$/i, "") ?? "document");
              downloadBlob(uint8ToPdfBlob(output.bytes), `${base}-rotated.pdf`);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Rotated PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function RotatePagesWorkspace() {
  return <RotatePagesTool />;
}
