export const mapColors = {
  food: {fill: "#f8dfb7", edge: "#aa6633", title: ["Makanan & minuman", "Food & drink"]},
  fashion: {fill: "#e6dcf4", edge: "#79619c", title: ["Mode & aksesori", "Fashion & accessories"]},
  beauty: {fill: "#f3dce4", edge: "#985d75", title: ["Kesehatan & kecantikan", "Health & beauty"]},
  retail: {fill: "#dcead8", edge: "#648761", title: ["Toko lainnya", "Other shops"]},
  facility: {fill: "#d9e9f4", edge: "#50819a", title: ["Fasilitas", "Facilities"]},
  schematic: {fill: "#f2e8cf", edge: "#8a734c"},
  start: {fill: "#b9dfca", edge: "#126647"},
  end: {fill: "#f4d5bd", edge: "#aa4825"},
  highlight: {fill: "#ffedaa", edge: "#9d681a"},
  subdued: {fill: "#e9ede7", edge: "#9caea4"},
};

export const floorColors = {
  surround: "#42636a",
  surface: "#e5d6b9",
  outline: "#234b43",
  atrium: "#adc6c3",
  atriumEdge: "#668b88",
  logoLight: "#d7e9e1",
  logoDark: "#24494b",
  logoEdge: "#739890",
};

const food = new Set(["fnb", "cafe", "coffee", "food", "restaurant", "mixed_retail_dining"]);
const fashion = new Set(["fashion", "fashion_beauty", "jewelry_watches", "luxury_retail"]);
const beauty = new Set(["health_beauty", "beauty", "personal_care"]);

export function shopGroup(place) {
  if (place.facility) return "facility";
  if (food.has(place.category)) return "food";
  if (fashion.has(place.category)) return "fashion";
  if (beauty.has(place.category)) return "beauty";
  return "retail";
}

export const routeColors = {active: "#09674b", continuation: "#43866e", preview: "#245b84", corridor: "#c4dcca"};
