"use client";

/** A case study's screenshot (in both lights when the app has both). It is drawn from a client
 *  component on purpose: on a direct visit the server's HTML still preloads it, as the page's largest
 *  picture, but a server component's <img> also puts a preload hint in the route's prefetch payload,
 *  and then every case-study link scrolled past on /work or the home downloaded its full screenshot. */
export default function ShotImage({ src, dark, w, h, alt }: { src: string; dark?: string; w: number; h: number; alt: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={`cs-shot${dark ? " for-light" : ""}`} src={src} width={w} height={h} alt={alt} />
      {dark && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="cs-shot for-dark" src={dark} width={w} height={h} alt={alt} />
      )}
    </>
  );
}
