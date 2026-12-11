"use client";

import * as React from "react";
import { ImagePlus, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { SIGNUP_HINT, SIGNUP_LABEL } from "@/components/app/signup-ui";
import { Spin } from "@/components/app/loaders";
import { uploadImageToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

const MAX_MB = 5;
const ACTION =
  "group/action inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold ring-1 outline-none transition hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white/70 active:translate-y-0 motion-reduce:transform-none";
const ACTION_REPLACE =
  "bg-linear-to-b from-[oklch(0.74_0.12_200/0.28)] to-[oklch(0.74_0.12_200/0.12)] text-[oklch(0.92_0.08_195)] ring-[oklch(0.76_0.12_200/0.45)] hover:from-[oklch(0.74_0.12_200/0.42)] hover:shadow-[0_8px_18px_-10px_oklch(0.74_0.12_200/0.9)]";
const ACTION_REMOVE =
  "bg-linear-to-b from-[oklch(0.65_0.19_18/0.24)] to-[oklch(0.65_0.19_18/0.1)] text-[oklch(0.86_0.09_18)] ring-[oklch(0.66_0.18_18/0.42)] hover:from-[oklch(0.65_0.19_18/0.4)] hover:shadow-[0_8px_18px_-10px_oklch(0.65_0.19_18/0.9)]";

/**
 * Logo picker: click or drop an image and see it at once, then replace or remove it. The whole image
 * is shown; a blurred copy fills whatever its shape leaves empty. The local preview shows while the
 * upload is still running.
 */
export function LogoUpload({ value, onChange, onBusy }: { value: string; onChange: (url: string) => void; onBusy: (busy: boolean) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [local, setLocal] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Release the temporary preview when it is replaced or the step closes.
  React.useEffect(() => {
    if (!local) return;
    return () => URL.revokeObjectURL(local);
  }, [local]);

  async function take(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Keep it under ${MAX_MB} MB.`);
    setLocal(URL.createObjectURL(file));
    setBusy(true);
    onBusy(true);
    try {
      onChange(await uploadImageToCloudinary(file, { folder: "gym-logos" }));
    } catch (e) {
      setLocal(null);
      setError(e instanceof Error ? e.message : "Upload failed. Try again.");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  const shown = local ?? value;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className={SIGNUP_LABEL}>Gym logo</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        aria-label={shown ? "Replace gym logo" : "Upload gym logo"}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "group relative flex min-h-36 w-full flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl text-center outline-none transition focus-visible:ring-2 focus-visible:ring-white/60",
          shown
            ? "bg-slate-200 ring-1 ring-white/20 shadow-[0_14px_30px_-16px_rgb(0_0_0/0.8)]"
            : "border-2 border-dashed border-white/18 bg-white/[0.03] px-3 hover:border-[oklch(0.8_0.12_190/0.8)] hover:bg-[oklch(0.74_0.12_200/0.1)]",
          over && "scale-[1.02] border-[oklch(0.82_0.13_175)] bg-[oklch(0.74_0.12_200/0.18)]",
        )}
      >
        {shown ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local or just-uploaded preview */}
            <img src={shown} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover blur-xl saturate-150" />
            {/* eslint-disable-next-line @next/next/no-img-element -- a local or just-uploaded preview */}
            <img src={shown} alt="Your gym logo" className="absolute inset-0 size-full object-contain drop-shadow-[0_4px_14px_rgb(0_0_0/0.25)] transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" />
            {busy ? (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[oklch(0.17_0.03_265/0.75)] text-xs font-bold text-white backdrop-blur-[2px]">
                <Spin className="size-7" /> Uploading…
              </span>
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[oklch(0.17_0.03_265/0.7)] text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <UploadCloud className="size-6" /> Click or drop to replace
              </span>
            )}
          </>
        ) : (
          <>
            <span className="grid size-12 place-items-center rounded-2xl bg-[oklch(0.74_0.12_200/0.18)] text-[oklch(0.87_0.11_195)] ring-1 ring-[oklch(0.74_0.12_200/0.4)] transition-transform group-hover:-translate-y-0.5">
              <ImagePlus className="size-5" />
            </span>
            <span className="mt-2.5 text-[13px] font-bold text-white">Upload logo</span>
            <span className={SIGNUP_HINT}>Click or drag an image</span>
          </>
        )}
      </button>
      {shown && !busy ? (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button type="button" className={cn(ACTION, ACTION_REPLACE)} onClick={() => input.current?.click()}>
            <RefreshCw className="size-3.5 transition-transform duration-500 group-hover/action:rotate-180 motion-reduce:transform-none" /> Replace
          </button>
          <button
            type="button"
            className={cn(ACTION, ACTION_REMOVE)}
            onClick={() => {
              setLocal(null);
              setError(null);
              onChange("");
            }}
          >
            <Trash2 className="size-3.5 transition-transform group-hover/action:-rotate-12 motion-reduce:transform-none" /> Remove
          </button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      ) : !shown ? (
        <p className={SIGNUP_HINT}>Optional · max {MAX_MB} MB</p>
      ) : null}
    </div>
  );
}
