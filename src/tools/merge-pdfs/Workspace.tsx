import { AlertCircle, Check, Download, Loader2, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes, inspectPdfBytes, mergePdfBuffers } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";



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

function MergePdfsTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mergedOutput, setMergedOutput] = useState<{
    bytes: Uint8Array;
    totalPages: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setMergedOutput(null);
    setError(null);

    const inspectAll = async () => {
      const counts: Record<string, number> = {};
      for (const f of files) {
        const bytes = await readFileAsUint8Array(f);
        const info = await inspectPdfBytes(bytes);
        if (!active) return;
        if (!info.ok) {
          setError(`"${f.name}": ${info.error ?? "Invalid PDF"}`);
          return;
        }
        counts[`${f.name}-${f.size}`] = info.pageCount;
      }
      if (active) setPageCounts(counts);
    };

    if (files.length > 0) {
      void inspectAll();
    } else {
      setPageCounts({});
    }
    return () => {
      active = false;
    };
  }, [files]);

  const handleLoadSample = async () => {
    setError(null);
    const f1 = await createSamplePdfFile("project-overview.pdf", "Project Overview", 2);
    const f2 = await createSamplePdfFile("financial-summary.pdf", "Financial Summary", 3);
    setFiles([f1, f2]);
  };

  const handleMerge = async () => {
    setError(null);
    setMergedOutput(null);
    if (files.length < 2) {
      setError("Please select at least 2 PDF files to merge.");
      return;
    }

    setProcessing(true);
    try {
      const buffers: Uint8Array[] = [];
      for (const f of files) {
        buffers.push(await readFileAsUint8Array(f));
      }
      const res = await mergePdfBuffers(buffers);
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to merge PDFs.");
      } else {
        setMergedOutput({
          bytes: res.bytes,
          totalPages: res.totalPages ?? 0,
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
          Upload 2 or more PDF files, use the up/down arrows to arrange their order, and merge them
          into a single document.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 2 Sample PDFs
        </button>
      </div>

      <FileDropzone
        label="Drop PDF files here to merge"
        description="Supports multiple .pdf files up to 50 MB each. Reorder files before merging."
        accept=".pdf,application/pdf"
        multiple
        allowReorder
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-muted/40 p-4">
          <div className="text-sm">
            <span className="font-semibold text-foreground">
              {files.length} PDF {files.length === 1 ? "file" : "files"} queued
            </span>
            {Object.keys(pageCounts).length > 0 && (
              <span className="ml-2 text-muted-foreground">
                (
                {files
                  .map((f) => `${f.name}: ${pageCounts[`${f.name}-${f.size}`] ?? "?"}p`)
                  .join(" + ")}
                )
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={files.length < 2 || processing}
            onClick={() => void handleMerge()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Merging PDFs...
              </>
            ) : (
              "Merge PDFs Now"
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

      {mergedOutput && (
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
                Merged PDF Ready ({mergedOutput.totalPages} pages)
              </h3>
              <p className="text-xs text-muted-foreground">
                Output size: {formatBytes(mergedOutput.bytes.byteLength)} • Combined {files.length}{" "}
                files
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadBlob(uint8ToPdfBlob(mergedOutput.bytes), "merged-document.pdf")}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Merged PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function MergePdfsWorkspace() {
  return <MergePdfsTool />;
}
