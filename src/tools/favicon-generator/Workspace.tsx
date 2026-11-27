import { Download } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { downloadBlob } from "@/lib/file-utils";



export function FaviconGeneratorWorkspace() {
  const [files, setFiles] = useState<File[]>([]);
  const [badgeText, setBadgeText] = useState("IJM");
  const [bgColor, setBgColor] = useState("#D6F538");
  const [textColor, setTextColor] = useState("#111111");
  const [previews, setPreviews] = useState<{ size: number; dataUrl: string }[]>([]);

  const sizes = [16, 32, 48, 180, 512];

  useEffect(() => {
    let cancelled = false;
    const renderFavicons = async () => {
      let imgEl: HTMLImageElement | null = null;
      const uploaded = files[0];
      if (uploaded) {
        const url = URL.createObjectURL(uploaded);
        try {
          imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error("Image load failed"));
            img.src = url;
          });
        } catch {
          imgEl = null;
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      const generated: { size: number; dataUrl: string }[] = [];
      for (const sz of sizes) {
        const canvas = document.createElement("canvas");
        canvas.width = sz;
        canvas.height = sz;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        ctx.fillStyle = bgColor;
        ctx.beginPath();
        ctx.roundRect(0, 0, sz, sz, Math.round(sz * 0.2));
        ctx.fill();

        if (imgEl) {
          ctx.drawImage(imgEl, 0, 0, sz, sz);
        } else {
          ctx.fillStyle = textColor;
          ctx.font = `bold ${Math.round(sz * 0.48)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(badgeText.slice(0, 3) || "U", sz / 2, sz / 2 + sz * 0.03);
        }

        generated.push({ size: sz, dataUrl: canvas.toDataURL("image/png") });
      }
      if (!cancelled) {
        setPreviews(generated);
      }
    };

    void renderFavicons();
    return () => {
      cancelled = true;
    };
  }, [files, badgeText, bgColor, textColor]);

  const htmlSnippet = `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <FileDropzone
            label="Upload Logo Image (Optional)"
            description="PNG, JPG, WebP, or SVG. Or use the monogram badge designer on the right."
            accept="image/*"
            files={files}
            onFilesChange={setFiles}
          />
          <div className="grid grid-cols-1 gap-3 rounded-2xl border bg-background p-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Badge Text (1–3 chars)
              </label>
              <input
                type="text"
                maxLength={3}
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-1.5 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Background
              </label>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded-xl border bg-card p-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Text Color
              </label>
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded-xl border bg-card p-1"
              />
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-card sm:p-6">
          <h3 className="text-base font-bold">Generated Multi-Size Favicons</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previews.map((p) => (
              <div
                key={p.size}
                className="flex flex-col items-center justify-between rounded-2xl border bg-background p-3 text-center"
              >
                <img
                  src={p.dataUrl}
                  alt={`${p.size}x${p.size} favicon`}
                  className="h-12 w-12 object-contain"
                />
                <p className="mt-2 font-mono text-xs font-bold">
                  {p.size}×{p.size}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(p.dataUrl);
                    const b = await r.blob();
                    downloadBlob(b, `favicon-${p.size}x${p.size}.png`);
                  }}
                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground"
                >
                  <Download className="h-3 w-3" /> PNG
                </button>
              </div>
            ))}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted-foreground">HTML Head Snippet:</p>
            <pre className="mt-1 max-w-full overflow-x-auto rounded-xl border bg-muted/30 p-3 font-mono text-[11px]">
              {htmlSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}