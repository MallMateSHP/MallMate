import {floorColors} from "./map-palette.js";

const assets = {
  adidas: "adidas.svg",
  boss: "boss.svg",
  "hugo boss": "boss.svg",
  "h&m": "h-and-m.svg",
  nike: "nike.png",
  "princess nail": "princess-nail-storefront.jpg",
  sephora: "sephora.svg",
  uniqlo: "uniqlo.svg",
  zara: "zara.svg",
};

const logoBackings = new WeakMap();
let logoSampler;

export function logoBacking(image, crop) {
  const cached = logoBackings.get(image);
  if (cached) return cached;
  const size = 32;
  if (!logoSampler) {
    const sample = document.createElement("canvas");
    sample.width = sample.height = size;
    logoSampler = sample.getContext("2d", {willReadFrequently: true});
  }
  const [x, y, w, h] = crop ?? [0, 0, image.naturalWidth, image.naturalHeight];
  logoSampler.clearRect(0, 0, size, size);
  logoSampler.drawImage(image, x, y, w, h, 0, 0, size, size);
  const pixels = logoSampler.getImageData(0, 0, size, size).data;
  let visible = 0, light = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    visible++;
    if (.299 * pixels[i] + .587 * pixels[i + 1] + .114 * pixels[i + 2] > 175) light++;
  }
  const color = visible < size * size * .9 && light > visible * .58 ? floorColors.logoDark : floorColors.logoLight;
  logoBackings.set(image, color);
  return color;
}

export function storeLogo(place) {
  if (place.facility) return null;
  if (place.logo) return {url: `/tenant-logos/${encodeURIComponent(place.logo)}`, crop: null};
  const key = place.name.toLowerCase().replace(/\s*\([^)]*\)\s*$/, "").trim();
  const asset = assets[key];
  if (typeof asset !== "string") return null;
  return {url: `/logos/${asset}`, crop: key === "princess nail" ? [380, 252, 94, 54] : null};
}
