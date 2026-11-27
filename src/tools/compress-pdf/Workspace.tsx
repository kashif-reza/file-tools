import { AlertCircle, Download, Info, Loader2, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { compressPdfBuffer, generateSamplePdfBytes } from "@/lib/file-tools";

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

function CompressPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    originalBytes: number;
    compressedBytes: number;
    savedBytes: number;
    pageCount: number;
    bytes: Uint8Array;
  } | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSamplePdfFile(
      "unoptimized-document.pdf",
      "Unoptimized Sample PDF",
      4,
    );
    setFiles([sample]);
  };

  const handleCompress = async () => {
    if (!activeFile) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const res = await compressPdfBuffer(bytes, stripMetadata);
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to optimize PDF.");
      } else {
        setResult({
          originalBytes: res.originalBytes ?? bytes.byteLength,
          compressedBytes: res.compressedBytes ?? res.bytes.byteLength,
          savedBytes: res.savedBytes ?? 0,
          pageCount: res.pageCount ?? 1,
          bytes: res.bytes,
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-2xl items-start gap-2.5 rounded-2xl border bg-muted/40 p-3.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden />
          <span>
            <strong>How local PDF compression works:</strong> This tool rebuilds the PDF
            cross-reference table using PDF 1.5+ compressed object streams and optionally strips
            embedded document metadata. Text and vector quality remain 100% lossless. Note: PDFs
            composed primarily of already-compressed JPEG scans may show minimal size reduction
            without lossy image downsampling.
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to optimize"
        description="Single .pdf file up to 50 MB."
        accept=".pdf,application/pdf"
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-muted/40 p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              className="h-4 w-4 accent-foreground"
            />
            Strip document metadata (Author, Title, Producer, Keywords)
          </label>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleCompress()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Optimizing...
              </>
            ) : (
              "Optimize PDF"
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

      {result && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-primary/20 p-6"
        >
          <div>
            <h3 className="text-base font-bold text-foreground">
              Optimization Complete ({result.pageCount} {result.pageCount === 1 ? "page" : "pages"})
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Original: <strong>{formatBytes(result.originalBytes)}</strong> → Optimized:{" "}
              <strong>{formatBytes(result.compressedBytes)}</strong> (
              {result.savedBytes > 0
                ? `Saved ${formatBytes(result.savedBytes)} / ${Math.round((result.savedBytes / result.originalBytes) * 100)}%`
                : "Already compact — structure verified"}
              )
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const base = sanitizeFilename(activeFile?.name.replace(/\.pdf$/i, "") ?? "document");
              downloadBlob(uint8ToPdfBlob(result.bytes), `${base}-optimized.pdf`);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Optimized PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function CompressPdfWorkspace() {
  return <CompressPdfTool />;
}
