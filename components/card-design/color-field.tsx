"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale } from "@/components/locale-provider";
import { pick } from "@/lib/locale";
import { dominantColors, parseColor } from "./color-tools";

/** The browser's eyedropper (Chrome and Edge on a computer); not yet in the DOM types. */
type EyeDropperApi = { open: () => Promise<{ sRGBHex: string }> };
type EyeDropperWindow = Window & { EyeDropper?: new () => EyeDropperApi };

const subscribeToNothing = () => () => undefined;

const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 text-label font-medium text-text transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60";

/** Reads a logo through a canvas and returns its main colours. */
async function logoColors(url: string): Promise<string[]> {
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  await image.decode();
  const side = 96;
  const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return dominantColors(context.getImageData(0, 0, canvas.width, canvas.height).data);
}

/**
 * The exact-colour controls of the card editor: a hex field to type or paste the
 * brand's code, the system colour picker, an eyedropper to take a colour from
 * anywhere on screen (where the browser has one), and the colours of the
 * uploaded logo as one-tap swatches.
 */
export function ColorField({
  color,
  logoUrl,
  onChange,
}: {
  color: string;
  logoUrl: string | null;
  onChange: (color: string) => void;
}) {
  const locale = useLocale();
  const [text, setText] = useState(color);
  const [fromLogo, setFromLogo] = useState<{ url: string; colors: string[] } | null>(null);
  const [dropperFailed, setDropperFailed] = useState(false);
  const hasEyeDropper = useSyncExternalStore(
    subscribeToNothing,
    () => typeof (window as EyeDropperWindow).EyeDropper === "function",
    () => false
  );

  // A swatch or the picker changed the colour: show its code in the field.
  const [shown, setShown] = useState(color);
  if (shown !== color) {
    setShown(color);
    if (parseColor(text) !== color) setText(color);
  }

  useEffect(() => {
    if (!logoUrl) return;
    let cancelled = false;
    logoColors(logoUrl)
      .then((colors) => !cancelled && setFromLogo({ url: logoUrl, colors }))
      .catch(() => !cancelled && setFromLogo({ url: logoUrl, colors: [] }));
    return () => {
      cancelled = true;
    };
  }, [logoUrl]);
  const logoSwatches = logoUrl && fromLogo?.url === logoUrl ? fromLogo.colors : [];

  const typed = parseColor(text);
  const invalid = text.trim() !== "" && typed === null;

  async function pickFromScreen() {
    const EyeDropper = (window as EyeDropperWindow).EyeDropper;
    if (!EyeDropper) return;
    try {
      const picked = parseColor((await new EyeDropper().open()).sRGBHex);
      setDropperFailed(false);
      if (picked) onChange(picked);
    } catch (error) {
      // Escape cancels the eyedropper; that is not an error worth showing.
      if (!(error instanceof DOMException && error.name === "AbortError")) setDropperFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-label font-medium text-text">
          {pick(locale, { es: "Código del color", en: "Colour code" })}
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(event) => onChange(event.target.value.toLowerCase())}
              aria-label={pick(locale, { es: "Elegir en la paleta", en: "Choose from the palette" })}
              className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-border bg-surface"
            />
            <input
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={24}
              placeholder="#1c5aae"
              value={text}
              aria-invalid={invalid || undefined}
              aria-describedby="card-color-help"
              onChange={(event) => {
                setText(event.target.value);
                const parsed = parseColor(event.target.value);
                if (parsed) onChange(parsed);
              }}
              onBlur={() => typed && setText(typed)}
              className="min-h-11 w-36 rounded-xl border border-border bg-surface px-3 py-2 font-mono text-body uppercase text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent aria-[invalid=true]:border-danger"
            />
          </span>
        </label>
        {hasEyeDropper && (
          <button type="button" className={BUTTON} onClick={pickFromScreen}>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4">
              <path d="m11.5 5.5 3 3M13 4l3 3-1.5 1.5-3-3L13 4ZM12 7l-7 7-1 3 3-1 7-7" />
            </svg>
            {pick(locale, { es: "Tomar color de la pantalla", en: "Pick colour from screen" })}
          </button>
        )}
      </div>
      <p id="card-color-help" className={`text-caption ${invalid || dropperFailed ? "text-danger" : "text-text-muted"}`}>
        {invalid
          ? pick(locale, { es: "Escribe un código como #1C5AAE o rgb(28, 90, 174).", en: "Type a code such as #1C5AAE or rgb(28, 90, 174)." })
          : dropperFailed
            ? pick(locale, { es: "No se pudo tomar el color. Escribe el código.", en: "Could not pick the colour. Type the code instead." })
            : hasEyeDropper
              ? pick(locale, {
                  es: "Pega el código de tu marca, o abre tu logo o tu web en otra ventana y toma el color con el gotero.",
                  en: "Paste your brand's code, or open your logo or website in another window and pick the colour with the eyedropper.",
                })
              : pick(locale, { es: "Pega el código de tu marca (por ejemplo #1C5AAE).", en: "Paste your brand's code (for example #1C5AAE)." })}
      </p>

      {logoSwatches.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-label font-medium text-text">{pick(locale, { es: "Colores de tu logo", en: "Colours from your logo" })}</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={pick(locale, { es: "Colores de tu logo", en: "Colours from your logo" })}>
            {logoSwatches.map((swatch) => (
              <button
                key={swatch}
                type="button"
                role="radio"
                aria-checked={color === swatch}
                aria-label={swatch.toUpperCase()}
                title={swatch.toUpperCase()}
                onClick={() => onChange(swatch)}
                style={{ backgroundColor: swatch }}
                className={`size-11 rounded-full border border-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                  color === swatch ? "ring-2 ring-text ring-offset-2 ring-offset-surface" : ""
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
