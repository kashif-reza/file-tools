import { Palette, Pipette, Sparkles } from "lucide-react";

import { useEffect, useRef, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { extractDominantColorsFromRgba, injectPngPhysDpiChunk, rgbToHex, rgbToHslString, type ExtractedColorSwatch } from "@/lib/release2-tools";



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
// 11. EXTRACT COLORS FROM IMAGE
// ============================================================================

function ExtractImageColorsTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [swatches, setSwatches] = useState<ExtractedColorSwatch[]>([]);
  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; hsl: string } | null>(
    null,
  );
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setSwatches([]);
    setPickedColor(null);
    if (!activeFile) return;

    decodeImageFile(activeFile).then((decoded) => {
      try {
        if (!active) return;
        const canvas = previewCanvasRef.current ?? document.createElement("canvas");
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
        const w = Math.max(1, Math.round(decoded.width * scale));
        const h = Math.max(1, Math.round(decoded.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(decoded.img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const extracted = extractDominantColorsFromRgba(imgData.data, 8);
        setSwatches(extracted);
        if (extracted[0]) {
          setPickedColor({
            hex: extracted[0].hex,
            rgb: extracted[0].rgb,
            hsl: extracted[0].hsl,
          });
        }
      } finally {
        URL.revokeObjectURL(decoded.url);
      }
    });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSampleGraphicFile("brand-palette-sample.png", 800, 500);
    setFiles([sample]);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)),
    );
    const y = Math.max(
      0,
      Math.min(
        canvas.height - 1,
        Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height),
      ),
    );
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const r = pixel[0] ?? 0;
    const g = pixel[1] ?? 0;
    const b = pixel[2] ?? 0;
    setPickedColor({
      hex: rgbToHex(r, g, b),
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: rgbToHslString(r, g, b),
    });
  };

  const copyColor = async (val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedHex(val);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Extract the dominant color palette from any image or click anywhere on the canvas to
          sample exact pixel HEX, RGB, and HSL values.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Multi-Color Sample Image
        </button>
      </div>

      <FileDropzone
        label="Drop an image to extract colors"
        description="Supports PNG, JPG, and WebP images."
        accept="image/png,image/jpeg,image/webp"
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 25 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-3xl border bg-card p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Pipette className="h-3.5 w-3.5" aria-hidden /> Click Canvas to Eyedrop Pixel
              </span>
            </div>
            <canvas
              ref={previewCanvasRef}
              onClick={handleCanvasClick}
              className="mx-auto max-h-64 w-full cursor-crosshair rounded-2xl border object-contain"
            />
            {pickedColor && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/30 p-3">
                <div className="flex items-center gap-3">
                  <span
                    style={{ backgroundColor: pickedColor.hex }}
                    className="h-10 w-10 rounded-xl border shadow-sm"
                  />
                  <div className="font-mono text-xs">
                    <p className="font-bold text-foreground">{pickedColor.hex}</p>
                    <p className="text-muted-foreground">
                      {pickedColor.rgb} • {pickedColor.hsl}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyColor(pickedColor.hex)}
                  className="rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background"
                >
                  {copiedHex === pickedColor.hex ? "Copied!" : "Copy HEX"}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border bg-card p-6 lg:col-span-7">
            <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Palette className="h-4 w-4" aria-hidden /> Dominant Color Palette ({swatches.length}{" "}
              Swatches)
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              {swatches.map((s) => (
                <div
                  key={s.hex}
                  className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/20 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      style={{ backgroundColor: s.hex }}
                      className="h-12 w-12 shrink-0 rounded-xl border shadow-sm"
                    />
                    <div className="font-mono text-xs">
                      <p className="font-bold text-foreground">
                        {s.hex}{" "}
                        <span className="font-normal text-muted-foreground">({s.percentage}%)</span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">{s.rgb}</p>
                      <p className="text-[11px] text-muted-foreground">{s.hsl}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyColor(s.hex)}
                    className="rounded-full border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    {copiedHex === s.hex ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExtractImageColorsWorkspace() {
  return <ExtractImageColorsTool />;
}
