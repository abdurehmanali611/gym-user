"use client";

import * as React from "react";
import { Award, ImagePlus, X } from "lucide-react";
import { Spin } from "@/components/app/loaders";
import { errMsg } from "@/lib/api";
import { isCloudinaryImageConfigured, uploadImageToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

const MAX_MB = 5;
export const MAX_CERTIFICATES = 10;

/** Certificate images: add several at once, drop them in, remove any. `value` holds the stored addresses. */
export function CertificateUpload({ value, onChange, onBusy }: { value: string[]; onChange: (urls: string[]) => void; onBusy: (busy: boolean) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function add(files: FileList | null) {
    const picked = Array.from(files ?? []);
    if (!picked.length || uploading) return;
    setError(null);
    if (picked.some((f) => !f.type.startsWith("image/"))) return setError("Choose image files only.");
    if (picked.some((f) => f.size > MAX_MB * 1024 * 1024)) return setError(`Keep each image under ${MAX_MB} MB.`);
    if (value.length + picked.length > MAX_CERTIFICATES) return setError(`Add up to ${MAX_CERTIFICATES} certificates.`);
    if (!isCloudinaryImageConfigured()) return setError("Image upload is not configured.");
    setUploading(true);
    onBusy(true);
    const done: string[] = [];
    try {
      for (const file of picked) done.push(await uploadImageToCloudinary(file, { folder: "certifications" }));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      // Whatever did upload is kept, even if a later one failed.
      if (done.length) onChange([...value, ...done]);
      setUploading(false);
      onBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {value.map((url, i) => (
          <li key={url} className="group relative aspect-[4/3] overflow-hidden rounded-2xl ring-2 ring-[color-mix(in_oklab,var(--tile)_55%,transparent)]">
            <a href={url} target="_blank" rel="noreferrer" aria-label={`Open certificate ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded certificate, on a remote host */}
              <img src={url} alt={`Certificate ${i + 1}`} className="size-full object-cover transition-transform group-hover:scale-105" />
            </a>
            <button type="button" aria-label={`Remove certificate ${i + 1}`} onClick={() => onChange(value.filter((u) => u !== url))} className="absolute right-1.5 top-1.5 grid size-7 cursor-pointer place-items-center rounded-full bg-black/70 text-white outline-none transition-colors hover:bg-destructive focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-4" />
            </button>
          </li>
        ))}
        {value.length < MAX_CERTIFICATES && (
          <li className={cn(!value.length && "col-span-full")}>
            <button
              type="button"
              disabled={uploading}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                add(e.dataTransfer.files);
              }}
              className={cn(
                "grid w-full cursor-pointer place-content-center justify-items-center gap-1.5 rounded-2xl border-2 border-dashed border-[color-mix(in_oklab,var(--tile)_55%,var(--border))] bg-[color-mix(in_oklab,var(--tile)_10%,transparent)] p-3 text-center outline-none transition hover:bg-[color-mix(in_oklab,var(--tile)_18%,transparent)] focus-visible:ring-2 focus-visible:ring-ring",
                value.length ? "aspect-[4/3]" : "h-28",
                over && "scale-[1.02] bg-[color-mix(in_oklab,var(--tile)_24%,transparent)]",
              )}
            >
              {uploading ? (
                <>
                  <Spin className="size-6" /> <span className="text-xs font-semibold">Uploading…</span>
                </>
              ) : value.length ? (
                <>
                  <ImagePlus className="size-6 text-[var(--tile)]" /> <span className="text-xs font-semibold">Add more</span>
                </>
              ) : (
                <>
                  <Award className="size-7 text-[var(--tile)]" />
                  <span className="text-sm font-semibold">Upload certificates</span>
                  <span className="text-xs text-muted-foreground">Click or drop images, up to {MAX_MB} MB each</span>
                </>
              )}
            </button>
          </li>
        )}
      </ul>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
