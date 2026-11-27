import { AlertCircle, Check, Download, Eraser, Loader2, PenTool, ShieldAlert, Sparkles, Type } from "lucide-react";

import { useEffect, useRef, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";

import { signPdfBuffer, type SignaturePageTarget, type SignaturePlacementPosition } from "@/lib/release2-tools";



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
// 5. SIGN PDF (VISUAL SIGNATURE STAMP WITH EXPLICIT NON-PKI DISCLOSURE)
// ============================================================================

function SignPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [sigMode, setSigMode] = useState<"draw" | "type">("type");
  const [typedSignature, setTypedSignature] = useState("Alex Morgan");
  const [signerName, setSignerName] = useState("Alex Morgan, Managing Partner");
  const [inkColor, setInkColor] = useState("#1d4ed8");
  const [pageTarget, setPageTarget] = useState<SignaturePageTarget>("last");
  const [customPage, setCustomPage] = useState(1);
  const [position, setPosition] = useState<SignaturePlacementPosition>("bottom-right");
  const [widthPoints, setWidthPoints] = useState(170);
  const [includeDateStamp, setIncludeDateStamp] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{ bytes: Uint8Array; pageCount: number } | null>(null);

  const padCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    const canvas = padCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = inkColor;
  }, [inkColor, sigMode]);

  const handleClearPad = () => {
    const canvas = padCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleLoadSample = async () => {
    setError(null);
    const sample = await createSamplePdfFile("nda-agreement-2p.pdf", "Mutual NDA Agreement", 2);
    setFiles([sample]);
  };

  const buildSignaturePngBytes = async (): Promise<Uint8Array> => {
    if (sigMode === "draw" && padCanvasRef.current) {
      const blob = await new Promise<Blob>((resolve, reject) => {
        padCanvasRef.current?.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error("Could not export drawn signature"));
        }, "image/png");
      });
      return new Uint8Array(await blob.arrayBuffer());
    }

    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 150;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 122);
      ctx.lineTo(460, 122);
      ctx.stroke();

      ctx.fillStyle = inkColor;
      ctx.font = "italic bold 48px Georgia, serif";
      ctx.fillText(typedSignature.trim() || "Signed", 28, 96);
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error("Could not render typed signature"));
      }, "image/png");
    });
    return new Uint8Array(await blob.arrayBuffer());
  };

  const handleSignPdf = async () => {
    if (!activeFile) return;
    if (sigMode === "type" && !typedSignature.trim()) {
      setError("Please enter your signature text before signing.");
      return;
    }

    setError(null);
    setOutput(null);
    setProcessing(true);
    try {
      const [pdfBytes, sigPngBytes] = await Promise.all([
        readFileAsUint8Array(activeFile),
        buildSignaturePngBytes(),
      ]);
      const res = await signPdfBuffer(pdfBytes, sigPngBytes, "image/png", {
        pageTarget,
        customPageNumber: customPage,
        position,
        widthPoints,
        signerName,
        includeDateStamp,
      });
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to sign PDF.");
      } else {
        setOutput({ bytes: res.bytes, pageCount: res.pageCount ?? 1 });
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-foreground">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
        <div>
          <strong className="font-bold">Visual Signature Stamp Disclosure:</strong> This utility
          embeds a visual electronic signature graphic and date caption directly onto your PDF pages
          locally in your browser. It does <strong>not</strong> apply a cryptographic X.509 / PKI
          digital certificate (PAdES).
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Type or draw your signature, choose target pages and placement, and stamp it onto your
          PDF.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample NDA PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to sign"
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
        <div className="space-y-5 rounded-3xl border bg-muted/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border bg-card p-1">
              <button
                type="button"
                onClick={() => setSigMode("type")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  sigMode === "type"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Type className="h-3.5 w-3.5" aria-hidden /> Type Signature
              </button>
              <button
                type="button"
                onClick={() => setSigMode("draw")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  sigMode === "draw"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden /> Draw Signature Pad
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="sig-ink-color"
                className="text-xs font-semibold text-muted-foreground"
              >
                Ink Color:
              </label>
              <input
                id="sig-ink-color"
                type="color"
                value={inkColor}
                onChange={(e) => setInkColor(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border bg-card p-0.5"
              />
            </div>
          </div>

          {sigMode === "type" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="sig-typed-input"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Typed Signature Script
                </label>
                <input
                  id="sig-typed-input"
                  type="text"
                  value={typedSignature}
                  onChange={(e) => setTypedSignature(e.target.value)}
                  placeholder="Alex Morgan"
                  className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-base font-semibold text-foreground"
                />
              </div>

              <div className="flex flex-col justify-center rounded-2xl border bg-white px-5 py-3">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Live Stamp Preview
                </span>
                <p
                  style={{ color: inkColor, fontFamily: "Georgia, serif" }}
                  className="mt-1 border-b border-current pb-1 text-2xl font-bold italic"
                >
                  {typedSignature || "Signature"}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  Draw your signature inside the pad below:
                </span>
                <button
                  type="button"
                  onClick={handleClearPad}
                  className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden /> Clear Pad
                </button>
              </div>
              <canvas
                ref={padCanvasRef}
                width={520}
                height={150}
                onMouseDown={(e) => {
                  const canvas = padCanvasRef.current;
                  if (!canvas) return;
                  const rect = canvas.getBoundingClientRect();
                  const ctx = canvas.getContext("2d");
                  if (!ctx) return;
                  isDrawingRef.current = true;
                  ctx.beginPath();
                  ctx.moveTo(
                    ((e.clientX - rect.left) / rect.width) * canvas.width,
                    ((e.clientY - rect.top) / rect.height) * canvas.height,
                  );
                }}
                onMouseMove={(e) => {
                  if (!isDrawingRef.current) return;
                  const canvas = padCanvasRef.current;
                  if (!canvas) return;
                  const rect = canvas.getBoundingClientRect();
                  const ctx = canvas.getContext("2d");
                  if (!ctx) return;
                  ctx.strokeStyle = inkColor;
                  ctx.lineTo(
                    ((e.clientX - rect.left) / rect.width) * canvas.width,
                    ((e.clientY - rect.top) / rect.height) * canvas.height,
                  );
                  ctx.stroke();
                }}
                onMouseUp={() => {
                  isDrawingRef.current = false;
                }}
                onMouseLeave={() => {
                  isDrawingRef.current = false;
                }}
                className="h-36 w-full cursor-crosshair rounded-2xl border bg-white"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="sig-page-target"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Target Page(s)
              </label>
              <select
                id="sig-page-target"
                value={pageTarget}
                onChange={(e) => setPageTarget(e.target.value as SignaturePageTarget)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="last">Last Page Only</option>
                <option value="first">First Page Only</option>
                <option value="all">Every Page</option>
                <option value="custom">Specific Page Number</option>
              </select>
            </div>

            {pageTarget === "custom" && (
              <div>
                <label
                  htmlFor="sig-custom-page"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Page Number
                </label>
                <input
                  id="sig-custom-page"
                  type="number"
                  min={1}
                  value={customPage}
                  onChange={(e) => setCustomPage(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="sig-position"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Page Placement
              </label>
              <select
                id="sig-position"
                value={position}
                onChange={(e) => setPosition(e.target.value as SignaturePlacementPosition)}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-center">Bottom Center</option>
                <option value="center">Center of Page</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sig-signer-caption"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Signer Name / Title Caption
              </label>
              <input
                id="sig-signer-caption"
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Alex Morgan"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="sig-width"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Stamp Width: {widthPoints} pt
              </label>
              <input
                id="sig-width"
                type="range"
                min={90}
                max={280}
                step={10}
                value={widthPoints}
                onChange={(e) => setWidthPoints(Number(e.target.value))}
                className="mt-3 w-full accent-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <input
                type="checkbox"
                checked={includeDateStamp}
                onChange={(e) => setIncludeDateStamp(e.target.checked)}
                className="h-4 w-4 rounded border"
              />
              Include current ISO date stamp under signature
            </label>

            <button
              type="button"
              disabled={processing}
              onClick={() => void handleSignPdf()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Signing PDF...
                </>
              ) : (
                <>
                  <PenTool className="h-4 w-4" aria-hidden /> Apply Signature & Download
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
                Signed PDF Ready ({output.pageCount} pages)
              </h3>
              <p className="text-xs text-muted-foreground">
                Visual signature stamped at {position} ({pageTarget} page) •{" "}
                {formatBytes(output.bytes.byteLength)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadBlob(uint8ToBlob(output.bytes, "application/pdf"), "signed-document.pdf")
            }
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Signed PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function SignPdfWorkspace() {
  return <SignPdfTool />;
}
