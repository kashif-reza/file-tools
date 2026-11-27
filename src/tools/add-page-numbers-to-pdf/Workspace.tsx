import { AlertCircle, Check, Download, Hash, Loader2, Sparkles } from "lucide-react";

import { useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";

import { addPageNumbersToPdfBuffer, formatPageNumberLabel, type PageNumberFormat, type PageNumberPosition } from "@/lib/release2-tools";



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
// 3. ADD PAGE NUMBERS TO PDF
// ============================================================================

function AddPageNumbersToPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [position, setPosition] = useState<PageNumberPosition>("bottom-center");
  const [format, setFormat] = useState<PageNumberFormat>("page-of-total");
  const [startNumber, setStartNumber] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [marginPoints, setMarginPoints] = useState(28);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{ bytes: Uint8Array; pageCount: number } | null>(null);

  const activeFile = files[0] ?? null;

  const handleLoadSample = async () => {
    setError(null);
    const sample = await createSamplePdfFile("thesis-draft-4p.pdf", "Research Thesis Draft", 4);
    setFiles([sample]);
  };

  const handleStampNumbers = async () => {
    if (!activeFile) return;
    setError(null);
    setOutput(null);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const res = await addPageNumbersToPdfBuffer(bytes, {
        position,
        format,
        startNumber,
        fontSize,
        marginPoints,
      });
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to stamp page numbers.");
      } else {
        setOutput({ bytes: res.bytes, pageCount: res.pageCount ?? 1 });
      }
    } finally {
      setProcessing(false);
    }
  };

  const sampleLabelPreview = formatPageNumberLabel(startNumber, startNumber + 3, format);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Stamp clean, customizable page numbers onto every page of your PDF document.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 4-Page Sample PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to add page numbers"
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="pg-num-position"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Page Position
              </label>
              <select
                id="pg-num-position"
                value={position}
                onChange={(e) => setPosition(e.target.value as PageNumberPosition)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pg-num-format"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Number Format
              </label>
              <select
                id="pg-num-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as PageNumberFormat)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="page-of-total">Page 1 of N</option>
                <option value="slash">1 / N</option>
                <option value="number-only">1</option>
                <option value="dash">— 1 —</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pg-num-start"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Starting Number
              </label>
              <input
                id="pg-num-start"
                type="number"
                min={1}
                max={9999}
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="pg-num-fontsize"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Font Size ({fontSize} pt) & Margin ({marginPoints} pt)
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="pg-num-fontsize"
                  type="number"
                  min={8}
                  max={28}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value) || 11)}
                  className="w-1/2 rounded-xl border bg-card px-3 py-2.5 font-mono text-sm text-foreground"
                  aria-label="Font size in points"
                />
                <input
                  type="number"
                  min={14}
                  max={72}
                  value={marginPoints}
                  onChange={(e) => setMarginPoints(Number(e.target.value) || 28)}
                  className="w-1/2 rounded-xl border bg-card px-3 py-2.5 font-mono text-sm text-foreground"
                  aria-label="Margin in points"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Stamp preview:{" "}
              <strong className="font-mono text-foreground">{sampleLabelPreview}</strong> at{" "}
              <span className="font-semibold text-foreground">{position}</span>
            </span>

            <button
              type="button"
              disabled={processing}
              onClick={() => void handleStampNumbers()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Adding Page Numbers...
                </>
              ) : (
                <>
                  <Hash className="h-4 w-4" aria-hidden /> Add Page Numbers to PDF
                </>
              )}
            </button>
          </div>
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
                Numbered PDF Ready ({output.pageCount} pages)
              </h3>
              <p className="text-xs text-muted-foreground">
                Stamped &ldquo;{sampleLabelPreview}&rdquo; at {position} •{" "}
                {formatBytes(output.bytes.byteLength)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadBlob(uint8ToBlob(output.bytes, "application/pdf"), "numbered-document.pdf")
            }
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Numbered PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function AddPageNumbersToPdfWorkspace() {
  return <AddPageNumbersToPdfTool />;
}
