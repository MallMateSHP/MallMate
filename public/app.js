import {setupDirectoryMap} from "./floor-viewer.js";
import {facilityKind, facilitySigns} from "./facilities.js";
import {storeLogo} from "./store-logos.js";
import {mapColors, routeColors, shopGroup} from "./map-palette.js";

const words = {
  title: ["Mau ke mana?", "Where are you going?"],
  map: ["Peta mal", "Mall map"], floor: ["Lantai", "Floor"],
  directory: ["Direktori", "Directory"], search: ["Cari toko atau nomor unit", "Search shops or unit numbers"],
  all: ["Semua", "All"], cafes: ["Kafe", "Cafés"], fashion: ["Mode", "Fashion"],
  food: ["Makanan", "Food"], toilet: ["Toilet", "Toilets"], emptyList: ["Tempat tidak ditemukan.", "No places found."],
  demo: ["Mal fiktif · Data simulasi", "Fictional mall · Simulated data"],
  estimated: ["Perkiraan", "Estimated"], live: ["Live BestTime", "BestTime live"],
  forecast: ["Prakiraan BestTime", "BestTime forecast"], mall: ["Berdasarkan keramaian mal", "Based on mall busyness"],
  simulated: ["Simulasi", "Simulated"], mixed: ["Live dan simulasi", "Live and simulated"], tomtom: ["Live TomTom", "TomTom live"],
  quiet: ["Sepi", "Quiet"], moderate: ["Sedang", "Moderate"], busy: ["Ramai", "Busy"], packed: ["Penuh", "Packed"],
  busyNow: ["Keramaian saat ini", "Busy right now"], parking: ["Parkir", "Parking"],
  details: ["Lihat detail", "View details"], bestEntrance: ["Pintu masuk yang disarankan", "Suggested entrance"],
  mallTraffic: ["Keramaian mal", "Mall foot traffic"], roadTraffic: ["Kemacetan jalan", "Road congestion"],
  roadSegmentClosed: ["Segmen jalan terpantau ditutup", "Monitored road segment closed"],
  entrances: ["Pintu masuk", "Entrances"], closed: ["Ditutup", "Closed"], noEntrances: ["Belum ada pintu masuk yang dipetakan.", "No entrances are mapped yet."],
  quietest: ["Jam kedatangan tersepi", "Quietest arrival hour"],
  trafficAssumption: ["Dengan asumsi kondisi lalu lintas tetap sama.", "Assumes traffic stays at its current level."],
  google: ["Buka di Google Maps", "Open in Google Maps"], back: ["Kembali", "Back"],
  loading: ["Memuat…", "Loading…"], loadError: ["Data belum dapat dimuat.", "Could not load data."],
  retry: ["Coba lagi", "Try again"], trend: ["Perkiraan per jam", "Hourly outlook"],
  wait: ["menit antre", "min wait"], reportTitle: ["Antreannya gimana sekarang?", "How’s the queue now?"],
  empty: ["Kosong", "Empty"], short: ["Antrean pendek", "Short queue"], long: ["Antrean panjang", "Long queue"],
  thanks: ["Laporan diterima.", "Report received."], reportError: ["Laporan tidak tersimpan. Coba lagi.", "Could not save the report. Try again."],
  recentReports: ["laporan dalam 30 menit terakhir", "reports in the last 30 min"],
  temporary: ["Laporan demo dapat terhapus saat server dimulai ulang.", "Demo reports can reset when the server restarts."],
  directions: ["Petunjuk arah", "Directions"], where: ["Kamu di mana?", "Where are you?"],
  near: ["Pilih tempat terdekat", "Choose a nearby place"], choose: ["Pilih tempat", "Select a place"],
  floorTransferMode: ["Cara pindah lantai", "Floor transfer"],
  transferAuto: ["Otomatis", "Automatic"],
  transferLift: ["Lift (tanpa tangga)", "Lift (step-free)"],
  transferEscalator: ["Eskalator", "Escalator"],
  unavailable: ["Petunjuk arah belum tersedia untuk tempat ini.", "Directions are unavailable for this place."],
  no_route: ["Tidak ada rute yang sesuai. Coba titik awal lain.", "No matching route. Try a different starting point."],
  invalid_route: ["Pilih titik awal pada jalur yang dipetakan.", "Choose a starting point on a mapped walkway."],
  destination: ["Tujuan", "Destination"], step: ["Langkah", "Step"], min: ["mnt", "min"],
  straight: ["Jalan", "Walk"], left: ["Belok kiri, jalan", "Turn left, walk"], right: ["Belok kanan, jalan", "Turn right, walk"],
  around: ["Putar balik, jalan", "Turn around, walk"], pass: ["Lewati", "Pass"],
  lift: ["Naik lift", "Take the lift"], escalator: ["Naik eskalator", "Take the escalator"], stairs: ["Gunakan tangga", "Take the stairs"],
  to: ["ke", "to"], previous: ["Sebelumnya", "Previous"], next: ["Lanjut", "Next"],
  arrive: ["Kamu sudah sampai", "You’ve arrived"], done: ["Selesai", "Done"],
  selectMall: ["Pilih mal", "Choose a mall"],
  category: ["Kategori", "Category"],
  stores: ["Toko", "Stores"], facilities: ["Fasilitas", "Facilities"],
  more: ["Tampilkan lagi", "Show more"], unknownFloor: ["Lantai belum diketahui", "Floor unlisted"],
  access: ["Titik akses mal", "Mall access points"],
  unverifiedParking: ["Titik akses ini mencakup pintu masuk, taksi, dan antar-jemput. Pintu parkir belum terverifikasi.", "These access points include entrances, taxis, and drop-off areas. Parking gates are unverified."],
  plan: ["Rencanakan perjalanan", "Plan a route"], startPoint: ["Titik awal", "Start point"],
  findPlace: ["Ketik nama toko atau nomor unit", "Type a shop name or unit number"],
  findRoute: ["Tampilkan rute", "Show route"], samePlace: ["Pilih dua tempat yang berbeda.", "Choose two different places."],
  no_step_free: ["Rute tanpa tangga belum dipetakan untuk dua tempat ini.", "A step-free route has not been mapped for these places."],
  no_escalator_route: ["Rute eskalator belum dipetakan untuk pilihan ini. Pilih Lift atau Otomatis.",
    "An escalator route is unavailable for these locations. Choose Lift or Automatic."],
  approximate: ["Jalur perkiraan · Ikuti papan petunjuk di mal.", "Approximate path · Follow signs at the mall."],
  directoryGuide: ["Panduan direktori", "Directory guidance"],
  directoryOnly: ["Rute untuk lokasi ini belum dipetakan. Gunakan informasi lantai, area, dan unit berikut sebagai panduan.", "A mapped route is unavailable for these locations. Use the floor, wing, and unit information as a guide."],
  startAt: ["Mulai dari", "Start at"], changeFloor: ["Ikuti petunjuk menuju", "Follow signs to"],
  findOnFloor: ["Cari", "Look for"],
  checkLift: ["Tanyakan lift aksesibel ke petugas mal.", "Ask mall staff for an accessible lift."],
  leftBrief: ["Belok kiri", "Turn left"], rightBrief: ["Belok kanan", "Turn right"],
  straightBrief: ["Jalan terus", "Continue ahead"], aroundBrief: ["Putar balik", "Turn around"],
  exitPlace: ["Keluar dari", "Exit"],
  zoomIn: ["Perbesar peta", "Zoom in"], zoomOut: ["Perkecil peta", "Zoom out"],
  fitMap: ["Lihat seluruh peta", "Fit map"],
  useStart: ["Jadikan titik awal", "Set as start"], useDestination: ["Jadikan tujuan", "Set as destination"],
  markerHint: ["Ketuk pin untuk memilih titik awal atau tujuan.", "Select a pin to set your start or destination."],
  coordinateMap: ["Denah skematik dari koordinat toko. Dinding, pintu, dan lorong merupakan ilustrasi.", "Schematic floor plan from store coordinates. Walls, doors, and aisles are illustrative."],
  sourceFloorPlan: ["Bentuk lantai dan unit mengikuti denah yang tersedia.", "Floor and storefront outlines follow the supplied map."],
  estimatedFloorPins: ["Beberapa posisi toko diperkirakan dari pin geografis.", "Some store positions are estimated from geographic pins."],
  corridorKey: ["Lorong", "Walkable corridors"],
  corridorPreview: ["Pratinjau jalur", "Route preview"],
  positionUnlisted: ["Posisi belum tersedia", "Position unlisted"],
  changeWing: ["Lanjut ke area", "Continue to"],
  checkTransferTo: ["Periksa akses menuju", "Check service to"],
  transferListed: ["Lift terdaftar untuk lantai tujuan. Ikuti petunjuk di lantai tersebut.", "The directory lists this lift on the destination floor. Follow the mall signs from the landing."],
  routeToTransfer: ["Jalur ke", "Path to"],
  nearestLift: ["Lift terdekat", "Nearest lift"],
  no_mapped_lift: ["Belum ada lift terpetakan yang dapat dicapai dari titik awal ini.", "No reachable lift is mapped from this starting point."],
  directionOnly: ["Panah hanya menunjukkan arah. Jalur lorong belum tersedia untuk pilihan ini.", "The arrow shows the direction. A corridor route is unavailable for these locations."],
  unavailableLiftRoute: ["Rute lift belum tersedia untuk pilihan ini.", "A lift route is unavailable for these locations."],
  unavailableWingRoute: ["Ikuti papan petunjuk menuju area tujuan di lantai ini.", "Follow the mall signs to the destination wing on this level."],
  walkTo: ["Berjalan ke", "Walk to"],
  leaveTransfer: ["Lanjut dari", "Continue from"],
  unplacedPlanStores: ["Toko tanpa posisi yang cocok tetap tersedia di direktori.", "Stores without a matched map position are available in the directory."],
  noCoordinates: ["Belum ada koordinat dalam ruangan untuk lantai ini.", "This floor has no indoor coordinates in the dataset."],
  bearing: ["Garis putus-putus menunjukkan arah ke tujuan. Jalur jalan kaki belum dipetakan.", "The dashed arrow points toward the destination. The walking path is unmapped."],
  directoryArrow: ["Panah putus-putus menghubungkan posisi ilustratif. Gunakan petunjuk mal untuk berjalan.", "The dashed arrow links illustrative positions. Follow mall signs for the walking route."],
  floorTransfer: ["Pindah lantai", "Change floors"],
  mapView: ["Tampilan peta", "Map view"],
  map3d: ["Peta lantai 3D", "3D floor map"],
  orbitHint: ["Geser untuk memutar. Cubit atau gulir untuk memperbesar.", "Drag to rotate. Pinch or scroll to zoom."],
  noWebGL: ["Peta 3D tidak dapat dimuat. Peta 2D tersedia.", "Could not load the 3D map. The 2D map is available."],
  routeKey: ["Jalur aktif", "Active path"],
  previewKey: ["Arah perkiraan", "Direction preview"],
  routeOverview: ["Ringkasan rute", "Route overview"],
  walkingTotal: ["total jalan kaki", "walking distance"],
  liftTotal: ["waktu di lift", "lift time"],
  transferTotal: ["waktu pindah lantai", "floor transfer time"],
  travelTotal: ["dari awal ke tujuan", "door to door"],
  routeTiming: ["Perkiraan waktu berdasarkan kecepatan jalan kaki dan waktu tunggu normal.", "Estimates use a typical walking pace and transfer wait."],
  highlightFacilities: ["Sorot fasilitas", "Highlight facilities"],
  floorFacilities: ["Fasilitas di lantai ini", "Facilities on this floor"],
  indoorUnmapped: ["Titik dalam ruangan belum dipetakan", "Indoor position unlisted"],
  outdoorAccess: ["Akses dari luar mal", "Outdoor mall access"],
  noOutdoorPin: ["Koordinat luar belum tersedia", "Outdoor coordinates unlisted"],
  useUnverified: ["Penggunaan saat ini belum terverifikasi", "Current use is unverified"],
  inferredRoute: ["Rute perkiraan dari koordinat direktori. Cek lorong dan koneksi lift di mal.", "Route inferred from directory coordinates. Check the corridors and lift connections at the mall."],
  floorPlanRoute: ["Rute perkiraan dari lorong pada denah. Ikuti petunjuk mal untuk menemukan pintu masuk toko.", "Estimated route through corridors on the floor plan. Follow mall signs to find store entrances."],
  floorPlanLiftRoute: ["Periksa lantai yang dilayani lift di mal.", "Check which floors the lift serves at the mall."],
  floorPlanEscalatorRoute: ["Ikuti rambu arah eskalator di mal.", "Follow the escalator direction signs at each landing."],
  geographicRoute: ["Pratinjau arah dari pin geografis. Cek lokasi dan ikuti papan petunjuk di mal.", "Direction preview from geographic pins. Check store locations and follow mall signage."],
  geographicFloor: ["Tapak bangunan dengan pin geografis toko. Posisi dalam ruangan belum diverifikasi.", "Building footprint with geographic store pins. Indoor positions are unverified."],
  footprintFloor: ["Tapak bangunan digunakan sebagai dasar tampilan lantai.", "This floor view uses the building footprint."],
  schematicPlacement: ["Posisi ilustratif", "Illustrative placement"],
  schematicNotice: ["Blok bergaris putus-putus menampilkan toko yang belum memiliki koordinat.", "Dashed blocks show directory entries without store coordinates."],
  floorDirectory: ["Direktori lantai", "Floor directory"],
  showOnPlan: ["Lihat di denah", "Show on floor plan"],
  showOnAccessMap: ["Lihat di peta akses", "Show on access map"],
  indoorAccess: ["Akses di lantai ini", "Access on this floor"],
  accessNorth: ["Utara", "North"],
  accessMapLabel: ["Denah akses luar mal", "Outdoor access map"],
  followMap: ["Ikuti jalur pada peta", "Follow the path on the map"],
};

const app = document.querySelector("#app");
const langButton = document.querySelector("#language");
const state = {
  mapMode: "2d",
  directoryOpen: false,
  accessOpen: false,
  language: localStorage.getItem("mallmate-language") === "en" ? "en" : "id",
  page: "home", floor: null, category: "all", query: "", origin: null, transfer: "auto",
  details: new Map(), reportStatus: "", routeError: "", overviewError: false,
  limit: 24,
  planner: {start: "", end: "", startText: "", endText: "", active: "", error: ""},
  marker: null, routeBack: "origin",
  facilityFilter: "",
};
const pageParams = new URLSearchParams(location.search);
let mall;
let places;
let mapObserver;
let cleanupViewer;
let plannerPreview;

const t = key => words[key]?.[state.language === "en" ? 1 : 0] ?? key;
const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

async function api(url, body) {
  const mallId = mall?.id ?? pageParams.get("mall");
  if (mallId) url += `?mall=${encodeURIComponent(mallId)}`;
  const options = body ? {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body),
  } : {};
  const response = await fetch(url, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? "loadError");
  }
  return response.json();
}

function plannedRoutePreview(start, end) {
  if (!mall.dataset || !start || !end || start.id === end.id || !hasPosition(start) ||
      (start.floor === end.floor && !hasPosition(end))) return null;
  const origin = {place: start.id};
  const key = JSON.stringify([origin, end.id, state.transfer]);
  if (plannerPreview?.key !== key) {
    const result = api("/api/route", {origin, destination: end.id, transfer: state.transfer});
    plannerPreview = {key, result};
    result.catch(() => { if (plannerPreview?.result === result) plannerPreview = null; });
  }
  return plannerPreview.result;
}

function originPlace(origin) {
  return places.get(origin?.place);
}

function plannerStart() {
  return places.get(state.planner.start);
}

function badge(score) {
  return `<span class="badge ${score.band}">${t(score.band)}</span>`;
}

function source(key) {
  return t(key === "demo" ? "simulated" : key);
}

function floorLabel(id) {
  const floor = mall.floors.find(floor => floor.id === id);
  return [floor?.section, floor?.label ?? t("unknownFloor")].filter(Boolean).join(" · ");
}

function hasPosition(place) {
  return Number.isFinite(place?.x) && Number.isFinite(place?.y);
}

function sameLevel(start, end) {
  return mall.floors.find(floor => floor.id === start.floor)?.label ===
    mall.floors.find(floor => floor.id === end.floor)?.label;
}

function displayedFloor() {
  return mall.floors.find(floor => floor.id === state.floor);
}

function placeFloorLabel(place) {
  return [place.section, floorLabel(place.floor)].filter(Boolean).join(" · ");
}

function categoryLabel(category) {
  return mall.categories[category] ?? words[category]?.[state.language === "en" ? 1 : 0]
    ?? category.replaceAll("_", " ");
}

function facilityTitle(kind) {
  return facilitySigns[kind]?.[state.language === "en" ? 2 : 1] ?? categoryLabel(kind);
}

function compassName(direction) {
  const directions = {North: "Utara", Northeast: "Timur Laut", East: "Timur", Southeast: "Tenggara",
    South: "Selatan", Southwest: "Barat Daya", West: "Barat", Northwest: "Barat Laut"};
  return state.language === "en" ? direction : directions[direction];
}

function accessName(place) {
  if (!place.direction || state.language === "en") return place.name;
  return ["Pintu Masuk", compassName(place.direction), place.entranceNumber].filter(Boolean).join(" ");
}

const compassOrder = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];

function compassBadge(place) {
  if (!place.compass) return "";
  const angle = compassOrder.indexOf(place.compass) * 45;
  return `<span class="compass-badge"><span style="--bearing:${angle}deg" aria-hidden="true">↑</span>
    ${compassName(place.compass)}</span>`;
}

function facilityBadge(kind) {
  const [symbol, , , color] = facilitySigns[kind] ?? ["•", "", "", "#576375"];
  return `<span class="facility-symbol" style="--sign-color:${color}" aria-hidden="true">${symbol}</span>`;
}

function facilityControls(floor) {
  const available = [...places.values()].filter(place => place.facility);
  if (!available.length) return "";
  const kinds = [...new Set(available.map(facilityKind))].sort((a, b) => facilityTitle(a).localeCompare(facilityTitle(b)));
  const active = state.facilityFilter;
  const list = active ? available.filter(place => facilityKind(place) === active)
    .sort((a, b) => Number(b.floor === floor.id) - Number(a.floor === floor.id))
    : floor.places.filter(place => place.facility);
  return `<label class="field" for="facility-filter">${t("highlightFacilities")}
    <select id="facility-filter"><option value="">${t("all")}</option>${kinds.map(kind =>
      `<option value="${escape(kind)}" ${active === kind ? "selected" : ""}>${escape(facilityTitle(kind))}</option>`).join("")}</select>
  </label>
  <details class="facility-list" ${active ? "open" : ""}>
    <summary>${t(active ? "facilities" : "floorFacilities")} · ${list.length}</summary>
    <div>${list.map(place => `<button class="place" type="button" data-map-place="${escape(place.id)}">
      ${facilityBadge(facilityKind(place))}<span><strong>${escape(place.name)}</strong> ${compassBadge(place)}<small>${escape(floorLabel(place.floor))}
      ${Number.isFinite(place.x) ? "" : ` · ${t("indoorUnmapped")}`}</small></span>
    </button>`).join("") || `<p class="muted small">${t("emptyList")}</p>`}</div>
  </details>`;
}

function accessCard(floor) {
  const indoorAccess = floor.places.filter(place => place.facility && !place.access && hasPosition(place) &&
    ["entrance", "exit", "lobby", "gate", "emergency_exit", "dropoff", "taxi", "shuttle", "valet"].includes(facilityKind(place)));
  if (!mall.access.length && !indoorAccess.length) return "";
  const plotted = mall.access.filter(item => item.position);
  return `<details class="map-access" ${state.accessOpen ? "open" : ""}>
    <summary>${t("access")}</summary>
    ${indoorAccess.length ? `<h3>${t("indoorAccess")}</h3>
      <div class="access-floor">${indoorAccess.map(place => `<button class="place" type="button" data-map-place="${escape(place.id)}">
        ${facilityBadge(facilityKind(place))}<span><strong>${escape(place.name)}</strong></span>${compassBadge(place)}
      </button>`).join("")}</div>` : ""}
    ${mall.access.length ? `<h3>${t("outdoorAccess")}</h3>` : ""}
    ${plotted.length ? `<div class="access-map" role="group" aria-label="${t("accessMapLabel")}">
      <span class="access-north" title="${t("accessNorth")}" aria-label="${t("accessNorth")}">↑</span>
      ${mall.accessOutlines.map(ring => `<div class="access-outline" aria-hidden="true"
        style="clip-path:polygon(${ring.map(([x, y]) => `${x}% ${y}%`).join(",")})"></div>`).join("")}
      ${plotted.map(item => {
        const [x, y] = item.position;
        return `<button type="button" data-access-pin="${escape(item.id)}" class="access-pin" aria-pressed="false"
          style="--pin-x:${x}%;--pin-y:${y}%;" title="${escape(accessName(item))}" aria-label="${escape(accessName(item))}">
          ${facilityBadge(facilityKind(item))}
        </button>`;
      }).join("")}
    </div>${mall.accessOutlines.length ? '<small class="access-attribution"><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></small>' : ""}` : ""}
    <ul class="access-list">${mall.access.map(item => {
      const indoor = places.get(item.place);
      const name = escape(accessName(item));
      const title = item.position ? `<button type="button" class="access-name" data-show-access="${escape(item.id)}"
        aria-label="${t("showOnAccessMap")} · ${name}">${name}</button>` : `<strong>${name}</strong>`;
      const label = item.role === "entrance_and_taxi_pickup"
        ? `${facilityTitle(facilityKind(item))} · ${facilityTitle("taxi")}` : facilityTitle(facilityKind(item));
      return `<li data-access-row="${escape(item.id)}" tabindex="-1">
        ${facilityBadge(facilityKind(item))}<div>${title} ${compassBadge(item)}
        <small class="muted">${[label, indoor ? placeFloorLabel(indoor) : item.floor,
          item.useUnverified ? t("useUnverified") : "", item.position ? "" : t("noOutdoorPin")].filter(Boolean).map(escape).join(" · ")}</small>
        <div class="actions">
          ${indoor ? `<button type="button" class="outline" data-map-place="${escape(indoor.id)}">${t("showOnPlan")}</button>` : ""}
          ${link(item.maps, t("google"))}
        </div></div>
      </li>`;
    }).join("")}</ul>
  </details>`;
}

function floorDirectory(floor) {
  const tenants = floor.places.filter(place => !place.facility).sort((a, b) => a.name.localeCompare(b.name));
  if (!tenants.length) return "";
  return `<details class="floor-directory" ${state.directoryOpen ? "open" : ""}>
    <summary>${t("floorDirectory")} · ${tenants.length}</summary>
    <div>${tenants.map(place => `<button class="place" type="button" data-map-place="${escape(place.id)}">
      ${brandLabel(place)}
      <span><strong>${escape(place.name)}</strong><small>${[place.section, place.unit,
        hasPosition(place) ? "" : t("positionUnlisted")].filter(Boolean).map(escape).join(" · ")}</small></span>
    </button>`).join("")}</div>
  </details>`;
}

function mallURL(id) {
  return `/?${new URLSearchParams({mall: id})}`;
}

function link(url, title) {
  return url ? `<a class="button outline" href="${escape(url)}" target="_blank" rel="noopener">${title} ↗</a>` : "";
}

function placeRow(place, score) {
  return `<button class="place" type="button" data-place="${escape(place.id)}">
    ${brandLabel(place)}
    <span><strong>${escape(place.name)}</strong><small>${t("floor")} ${escape(floorLabel(place.floor))}${place.unit ? ` · ${escape(place.unit)}` : ""}${score ? ` · ${source(score.source)}` : ""}</small></span>
    ${score ? badge(score) : '<span aria-hidden="true">›</span>'}
  </button>`;
}

function brandLabel(place) {
  const logo = storeLogo(place);
  if (!logo) return "";
  if (logo.crop) {
    return `<span class="directory-logo logo-crop" aria-hidden="true"><img src="${logo.url}" alt="" loading="lazy"></span>`;
  }
  return `<img class="directory-logo" src="${logo.url}" alt="" loading="lazy">`;
}

function back() {
  return `<button type="button" class="back" data-action="back">← ${t("back")}</button>`;
}

function floorSelect() {
  const options = mall.floors.map(floor =>
    `<option value="${escape(floor.id)}" ${floor.id === state.floor ? "selected" : ""}>${escape(floorLabel(floor.id))}</option>`);
  return `<label class="field" for="floor">${t("floor")}<select id="floor">${options.join("")}</select></label>`;
}

function mapCard(onRoute = false) {
  const selected = state.marker && places.get(state.marker);
  const selectedAccess = selected?.access && mall.access.find(item => item.id === selected.access);
  const start = onRoute ? originPlace(state.origin) : plannerStart();
  const end = places.get(onRoute ? state.destination : state.planner.end);
  const floor = displayedFloor();
  const hasCoordinates = floor.places.some(place => Number.isFinite(place.x) && Number.isFinite(place.y));
  const hasSchematic = floor.places.some(place => !Number.isFinite(place.x) || !Number.isFinite(place.y));
  const planGeometry = floor.coordinateSource === "floorplan";
  const hasMap = hasCoordinates || Boolean(floor.shape?.length);
  const showsBearing = (!onRoute || state.route.mode === "directory") &&
    [start, end].every(place => place?.floor === floor.id && (!planGeometry || hasPosition(place))) &&
    start.id !== end.id;
  const hasIllustrativeEndpoint = showsBearing && [start, end].some(place => !Number.isFinite(place.x));
  const walkingHere = onRoute && state.route.steps?.some(step => step.kind === "walk" && step.start.floor === floor.id);
  const routePreview = showsBearing || (walkingHere && state.route.coordinateSource === "geographic");
  const groups = new Set(floor.places.map(shopGroup));
  const changesFloor = start && end && start.floor !== end.floor;
  const mapPair = start && end && start.id !== end.id &&
    [start, end].some(place => place.floor === floor.id);
  const missing = [start, end].filter(place => place && !hasPosition(place)).map(place => place.name);
  const useViewer = hasMap && (mall.dataset || state.page !== "origin");
  const datasetMap = hasMap ? `<div class="floor-viewer">
    <div class="map-view-switch" role="group" aria-label="${t("mapView")}">
      <button type="button" data-map-mode="2d" aria-pressed="true">2D</button>
      <button type="button" data-map-mode="3d" aria-pressed="false">3D</button>
    </div>
    <div class="map-surface">
    <div class="map-scroll" tabindex="0" aria-label="${t("map")}">
      <div class="map-stage">
        <canvas class="map indoor-canvas" role="img" aria-label="${t("map")} · ${escape(floorLabel(floor.id))}"></canvas>
        <span class="map-tooltip" hidden></span>
      </div>
    </div>
    <div class="map-3d" hidden aria-label="${t("map3d")} · ${escape(floorLabel(floor.id))}">
      <div class="map-3d-tooltip" hidden></div>
    </div>
    <div class="map-tools">
      <button type="button" data-zoom="out" aria-label="${t("zoomOut")}" title="${t("zoomOut")}">−</button>
      <button type="button" data-zoom="in" aria-label="${t("zoomIn")}" title="${t("zoomIn")}">+</button>
      <button type="button" data-zoom="fit" aria-label="${t("fitMap")}" title="${t("fitMap")}">⤢</button>
    </div>
    </div>
    <p class="map-orbit-help muted small" hidden>${t("orbitHint")}</p>
    ${mapPair ? `<p class="map-route-status muted small" role="status" ${missing.length ? "" : "hidden"}>${missing.length ? `${t("positionUnlisted")} · ${escape(missing.join(", "))}` : ""}</p>` : ""}
    <p class="map-status muted small" role="status" hidden></p>
  </div>` : `<p class="muted no-coordinate-map">${t("noCoordinates")}</p>`;
  return `<section class="card map-card">
    <div class="section-head"><h2>${t("map")}${onRoute ? ` · ${escape(floorLabel(state.floor))}` : ""}</h2>${onRoute ? "" : floorSelect()}</div>
    ${mall.dataset && (start || end) && (onRoute || state.page === "home") ? `<div class="map-endpoints">
      ${[["A", start], ["B", end]].filter(([, place]) => place).map(([label, place]) => `
        ${label === "B" && changesFloor ? `<div class="floor-transfer"><span aria-hidden="true">⇢</span>${t(sameLevel(start, end) ? "changeWing" : "floorTransfer")}</div>` : ""}
        <div>
        <span class="endpoint-icon ${label === "B" ? "end" : "start"}" aria-hidden="true">${label}</span>
        ${place.facility ? facilityBadge(facilityKind(place)) : brandLabel(place)}
        <span><strong>${escape(place.name)}</strong><small>${escape(placeFloorLabel(place))}</small></span>
      </div>`).join("")}
    </div>` : ""}
    ${useViewer || mall.dataset ? datasetMap : `<canvas class="map" role="img" aria-label="${t("map")} · ${escape(floorLabel(state.floor))}"></canvas>`}
    ${useViewer ? `<div class="map-legend muted small">
      ${planGeometry ? `<span><i style="--key-fill:${routeColors.corridor};--key-edge:#a5b8a7" aria-hidden="true"></i> ${t("corridorKey")}</span>` : ""}
      ${walkingHere || routePreview ? `<span><i class="path-key ${routePreview ? "preview-key" : ""}"
        style="--key-edge:${routePreview ? routeColors.preview : routeColors.active}" aria-hidden="true"></i>
        ${t(routePreview ? "previewKey" : "routeKey")}</span>` : ["food", "fashion", "beauty", "retail", "facility"]
      .filter(group => groups.has(group)).map(group => {
        const {fill, edge, title} = mapColors[group];
        return `<span><i style="--key-fill:${fill};--key-edge:${edge}" aria-hidden="true"></i> ${title[state.language === "en" ? 1 : 0]}</span>`;
      }).join("")}
      ${hasSchematic && !planGeometry ? `<span><i class="schematic-key" aria-hidden="true"></i> ${t("schematicPlacement")}</span>` : ""}
      ${["toilet", "escalator", "lift", "entrance", "lobby", "gate", "exit", "dropoff", "taxi", "shuttle", "valet"].filter(kind =>
        floor.places.some(place => place.facility && Number.isFinite(place.x) && facilityKind(place) === kind) ||
        mall.routing?.edges.some(edge => edge.kind === kind && [edge.from, edge.to].some(id => mall.routing.nodes[id].floor === floor.id)))
      .map(kind => `<span>${facilityBadge(kind)} ${facilityTitle(kind)}</span>`).join("")}
    </div>` : ""}
    ${selected?.floor === floor.id && state.page === "home" ? `<div class="marker-panel" tabindex="-1">
      <strong>${escape(selected.name)}</strong> ${compassBadge(selected)}
      <p class="small muted">${escape(selected.facility ? facilityTitle(facilityKind(selected)) : categoryLabel(selected.category))}${selected.unit ? ` · ${escape(selected.unit)}` : ""}</p>
      ${hasPosition(selected) ? "" : `<p class="small muted">${t("positionUnlisted")}</p>`}
      <div class="actions"><button class="outline" data-assign="start" type="button">${t("useStart")}</button>
        <button class="outline" data-assign="end" type="button">${t("useDestination")}</button>
        ${link(selectedAccess?.maps, t("google"))}</div>
    </div>` : ""}
    ${mall.dataset && hasMap ? `<p class="muted small">
      ${t(showsBearing && !planGeometry ? (hasIllustrativeEndpoint ? "directoryArrow" : "bearing") :
      floor.coordinateSource === "geographic" ? "geographicFloor" :
      floor.coordinateSource === "footprint" ? "footprintFloor" : planGeometry ? "sourceFloorPlan" : "coordinateMap")}
      ${hasSchematic ? t(planGeometry ? "unplacedPlanStores" : "schematicNotice") : ""}
      ${planGeometry && floor.places.some(place => place.coordinateSource === "geographic") ? t("estimatedFloorPins") : ""}
      ${state.page === "home" && floor.places.length ? t("markerHint") : ""}
      ${floor.outlineSource === "osm" || ["geographic", "footprint"].includes(floor.coordinateSource)
        ? ' · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' : ""}</p>` : ""}
    ${state.page === "home" ? (mall.dataset ? floorDirectory(floor) + accessCard(floor) : "") + facilityControls(floor) : ""}
  </section>`;
}

function finder(key) {
  const label = t(key === "start" ? "startPoint" : "destination");
  const text = state.planner[`${key}Text`];
  return `<div class="endpoint">
    <label class="field" for="plan-${key}"><span><span class="endpoint-icon ${key}" aria-hidden="true">${key === "start" ? "A" : "B"}</span> ${label}</span>
      <input type="search" id="plan-${key}" data-finder="${key}" placeholder="${t("findPlace")}" value="${escape(text)}"
        autocomplete="off" aria-controls="choices-${key}"></label>
    <div class="endpoint-choices" id="choices-${key}">${state.planner.active === key ? matchesFor(key) : ""}</div>
  </div>`;
}

function matchesFor(key) {
  const text = state.planner[`${key}Text`].trim().toLowerCase();
  if (!text || state.planner[key]) return "";
  const matches = [...places.values()].filter(place =>
    `${place.name} ${place.unit}`.toLowerCase().includes(text));
  matches.sort((a, b) => Number(!a.name.toLowerCase().startsWith(text)) - Number(!b.name.toLowerCase().startsWith(text)));
  return matches.slice(0, 6).map(place =>
    `<button class="place" data-endpoint="${key}" data-choice="${escape(place.id)}" type="button">
      <span><strong>${escape(place.name)}</strong><small>${escape(placeFloorLabel(place))}${place.unit ? ` · ${escape(place.unit)}` : ""}${hasPosition(place) ? "" : ` · ${t("positionUnlisted")}`}</small></span>
    </button>`).join("") || `<p class="muted small">${t("emptyList")}</p>`;
}

function transferControl() {
  return `<label class="field" for="route-transfer">${t("floorTransferMode")}
    <select id="route-transfer">${[["auto", "transferAuto"], ["lift", "transferLift"], ["escalator", "transferEscalator"]]
      .map(([value, label]) => `<option value="${value}" ${state.transfer === value ? "selected" : ""}>${t(label)}</option>`).join("")}</select>
  </label>`;
}

function planner() {
  return `<section class="card planner" aria-labelledby="planner-title">
    <h2 id="planner-title">${t("plan")}</h2>
    <div class="endpoint-grid">${finder("start")}${finder("end")}</div>
    <div class="planner-actions">
      ${transferControl()}
      ${mall.dataset ? `<button class="outline" type="button" data-action="nearest-lift"
        ${!hasPosition(plannerStart()) || state.gettingRoute ? "disabled" : ""}>${t("nearestLift")}</button>` : ""}
      <button class="primary" type="button" id="plan-submit" data-action="plan-route" ${!state.planner.start || !state.planner.end || state.gettingRoute ? "disabled" : ""}>${t(state.gettingRoute ? "loading" : "findRoute")} →</button>
    </div>
    ${state.planner.error ? `<p role="alert" class="notice">${t(state.planner.error)}</p>` : ""}
  </section>`;
}

function directoryFilters() {
  if (!mall.dataset) {
    return `<div class="chips">${["all", "cafes", "fashion", "food", "toilet"].map(category =>
      `<button type="button" class="chip" data-category="${category}" aria-pressed="${state.category === category}">${t(category)}</button>`).join("")}</div>`;
  }
  const groups = [["stores", false], ["facilities", true]];
  return `<label class="field" for="category">${t("category")}<select id="category">
    <option value="all">${t("all")}</option>${groups.map(([label, facility]) => {
      const categories = [...new Set([...places.values()].filter(place => place.facility === facility)
        .map(place => place.category))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)));
      const prefix = facility ? "facility:" : "store:";
      return `<optgroup label="${t(label)}"><option value="${prefix}" ${state.category === prefix ? "selected" : ""}>${t("all")} · ${t(label)}</option>
        ${categories.map(category => `<option value="${escape(prefix + category)}" ${state.category === prefix + category ? "selected" : ""}>${escape(categoryLabel(category))}</option>`).join("")}</optgroup>`;
    }).join("")}</select></label>`;
}

function home() {
  const parking = state.overview?.parking;
  const busy = state.overview?.busy ?? [];
  return `<section class="hero">
    <div><h1>${t("title")}</h1><p>${escape(mall.name)}${mall.demo ? ` · ${t("demo")}` : ""}</p>
      ${mall.address ? `<p class="small">${escape(mall.address)}</p>` : ""}
    </div>
    <div class="parking-card">
      <div class="row"><h2>${t("parking")}</h2>${parking ? badge(parking) : ""}</div>
      ${parking ? `<p class="small">${t("estimated")}${parking.best ? ` · ${escape(parking.best.name)}` : ""}${parking.mall.source === "demo" || parking.traffic.source === "demo" || parking.traffic.source === "mixed" ? ` · ${t("simulated")}` : ""}</p>` : ""}
      <button class="outline" type="button" data-action="parking">${t("details")} →</button>
    </div>
  </section>
  ${mall.malls.length > 1 ? `<div class="catalog-bar">
    <label class="field" for="mall">${t("selectMall")}<select id="mall">${mall.malls.map(item =>
      `<option value="${escape(item.id)}" ${item.id === mall.id ? "selected" : ""}>${escape(item.name)}</option>`).join("")}</select></label>
    ${link(mall.google, t("google"))}
  </div>` : ""}
  <div class="layout">
    <div class="stack">${planner()}${mapCard()}</div>
    <div class="stack">
      <section class="card">
        <h2>${t("directory")}</h2>
        <label class="sr-only" for="query">${t("search")}</label>
        <input type="search" id="query" placeholder="${t("search")}" value="${escape(state.query)}">
        ${directoryFilters()}
        <div id="results" class="place-list"></div>
      </section>
      <section class="card"><h2>${t("busyNow")}</h2>
        ${state.overviewError ? overviewError() : state.overview
          ? (busy.map(score => placeRow(places.get(score.id), score)).join("") || `<p class="muted">${t("emptyList")}</p>`)
          : `<p class="muted">${t("loading")}</p>`}
      </section>
    </div>
  </div>`;
}

function results() {
  const query = state.query.trim().toLowerCase();
  const categories = {cafes: ["cafe", "coffee"], food: ["food", "restaurant"], toilet: ["toilet", "restroom", "wc"]};
  const matches = [...places.values()].filter(place => {
    const [kind, selected] = state.category.split(":");
    const categoryMatch = mall.dataset
      ? place.facility === (kind === "facility") && (!selected || selected === place.category)
      : (categories[state.category] ?? [state.category]).includes(place.category);
    return (state.category === "all" || categoryMatch)
      && `${place.name} ${place.unit}`.toLowerCase().includes(query);
  });
  document.querySelector("#results").innerHTML = matches.slice(0, state.limit).map(place => placeRow(place)).join("")
    || `<p class="muted">${t("emptyList")}</p>`;
  if (matches.length > state.limit) {
    document.querySelector("#results").insertAdjacentHTML("beforeend",
      `<button class="outline" data-action="more" type="button">${t("more")} · ${state.limit}/${matches.length}</button>`);
  }
}

function overviewError() {
  return `<p class="notice">${t("loadError")}</p><button type="button" class="outline" data-action="reload">${t("retry")}</button>`;
}

function meter(label, data) {
  return `<div><div class="row"><strong>${label}</strong><span class="muted small">${source(data.source)} · ${data.score}/100</span></div>
    <div class="meter" aria-hidden="true"><span style="width:${data.score}%"></span></div></div>`;
}

function parkingPage() {
  const parking = state.overview?.parking;
  if (!parking) return `<div class="stack">${back()}<h1>${t("parking")}</h1><div class="card">${state.overviewError ? overviewError() : t("loading")}</div></div>`;
  const best = parking.best;
  const mapsUrl = best?.lat != null && `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${best.lat},${best.lng}`)}`;
  return `<div class="stack">${back()}<h1>${t("parking")}</h1>
    <div class="layout">
      <section class="card">
        <div class="section-head"><h2>${t("estimated")} · ${parking.score}/100</h2>${badge(parking)}</div>
        ${meter(t("mallTraffic"), parking.mall)}
        ${meter(t("roadTraffic"), parking.traffic)}
        ${parking.traffic.closed ? `<p><span class="badge packed">${t("roadSegmentClosed")}</span></p>` : ""}
        <h3>${t("quietest")} · ${parking.quietest.hour} WIB</h3>
        <p class="muted small">${source(parking.quietest.source)} · ${t("trafficAssumption")}</p>
      </section>
      <section class="card">
        <h2>${t("entrances")}</h2>
        ${best ? `<p>${t("bestEntrance")}: <strong>${escape(best.name)}</strong></p>` : ""}
        ${parking.entrances.map(item => `<div class="row"><span>${escape(item.name)} <small class="muted">· ${source(item.source)}</small></span>
          ${item.closed ? `<span class="badge packed">${t("closed")}</span>` : badge(item)}</div>`).join("")
          || `<p class="muted">${mall.dataset ? t("unverifiedParking") : t("noEntrances")}</p>`}
        ${mapsUrl ? `<a class="button primary" href="${mapsUrl}" target="_blank" rel="noopener">${t("google")} ↗</a>` : ""}
        ${mall.access.length ? `<h3>${t("access")}</h3>${mall.access.map(item =>
          `<div class="row"><span>${escape(accessName(item))} ${compassBadge(item)} <small class="muted">· ${escape(categoryLabel(item.category))}</small></span>${link(item.maps, t("google"))}</div>`).join("")}` : ""}
      </section>
    </div>
  </div>`;
}

function crowdCard(data) {
  return `<section class="card">
    <div class="row"><strong>${t("estimated")}</strong>${badge(data)}</div>
    <p class="muted small">${source(data.source)}${data.reports ? ` · ${data.reports} ${t("recentReports")}` : ""}
      ${data.wait != null ? ` · ${data.wait} ${t("wait")}` : ""}</p>
    <h3>${t("trend")}</h3>
    <div class="trend">${data.trend.map(item => `<div class="trend-item" title="${item.hour} · ${item.score}/100 · ${source(item.source)}">
      <div class="column" aria-hidden="true"><span style="height:${item.score}%"></span></div>
      <span>${item.hour}</span><span class="sr-only"> · ${item.score}/100 · ${source(item.source)}</span></div>`).join("")}</div>
    <p class="muted small">${[...new Set(data.trend.map(item => source(item.source)))].join(" · ")}</p>
  </section>
  <section class="card">
    <h2>${t("reportTitle")}</h2>
    <div class="actions">${["empty", "short", "long"].map(value =>
      `<button class="outline" type="button" data-report="${value}" ${state.sendingReport ? "disabled" : ""}>${t(value)}</button>`).join("")}</div>
    ${state.reportStatus ? `<p role="status">${t(state.reportStatus)}</p>` : ""}
    ${mall.temporaryReports ? `<p class="muted small">${t("temporary")}</p>` : ""}
  </section>`;
}

function detailsPage() {
  const place = places.get(state.destination);
  const details = state.details.get(place.id);
  return `<div class="stack">${back()}<h1>${escape(place.name)}</h1>
    <p class="muted">${t("floor")} ${escape(floorLabel(place.floor))}${place.unit ? ` · ${escape(place.unit)}` : ""}${mall.dataset ? ` · ${escape(categoryLabel(place.category))}` : ""}</p>
    <div class="layout">
      ${mapCard()}
      <div class="stack">
        ${details?.crowd ? crowdCard(details.crowd) : ""}
        ${details ? "" : `<section class="card">${state.detailsError ? `<p>${t("loadError")}</p><button class="outline" type="button" data-action="retry-details">${t("retry")}</button>` : t("loading")}</section>`}
        ${mall.dataset || (mall.routing && Object.hasOwn(mall.routing.anchors, place.id))
          ? `<button type="button" class="primary" data-action="origin">${t("directions")} →</button>`
          : `<p class="muted">${t("unavailable")}</p>`}
        ${mall.dataset ? link(place.maps, t("google")) : ""}
      </div>
    </div></div>`;
}

function originPage() {
  const origins = [...places.values()].filter(place => Object.hasOwn(mall.routing.anchors, place.id));
  return `<div class="stack">${back()}<h1>${t("where")}</h1>
    <p class="muted">${t("destination")} · ${escape(places.get(state.destination).name)}</p>
    <div class="layout">
      ${mapCard()}
      <section class="card">
        <label class="field" for="origin">${t("near")}
          <select id="origin"><option value="">${t("choose")}</option>${origins.map(place =>
            `<option value="${escape(place.id)}" ${state.origin?.place === place.id ? "selected" : ""}>${escape(place.name)} · ${escape(floorLabel(place.floor))}</option>`).join("")}</select>
        </label>
        ${transferControl()}
        ${state.routeError ? `<p class="notice">${t(state.routeError)}</p>` : ""}
        <button type="button" class="primary" data-action="route" ${!state.origin || state.gettingRoute ? "disabled" : ""}>${state.gettingRoute ? t("loading") : t("findRoute")} →</button>
      </section>
    </div></div>`;
}

function durationLabel(seconds) {
  return seconds < 60 ? `~${Math.round(seconds)} ${state.language === "en" ? "sec" : "dtk"}`
    : `~${Math.round(seconds / 60)} ${t("min")}`;
}

function routeOverview(start, end, route) {
  const pieces = [{icon: "A", title: start.name,
    subtitle: [floorLabel(start.floor), start.unit].filter(Boolean).join(" · "), index: 0, type: "start"}];
  let nextIndex = 1;
  if (route) {
    const {steps} = route;
    let walking = [];
    function addWalking(index) {
      if (!walking.length) return;
      const labels = [];
      if (route.calibrated) labels.push(`${Math.round(walking.reduce((sum, step) => sum + step.meters, 0))} m`);
      const landmarks = [...new Set(walking.flatMap(step => step.landmarks))];
      if (landmarks.length) labels.push(`${t("pass")} ${landmarks.join(", ")}`);
      else {
        const turn = walking.find(step => ["left", "right", "around"].includes(step.turn));
        if (turn) labels.push(t(`${turn.turn}Brief`));
      }
      pieces.push({leg: true, title: labels.join(" · ") || t("followMap"), index: index - walking.length});
      walking = [];
    }
    steps.forEach((step, index) => {
      if (step.kind === "walk") {
        walking.push(step);
        return;
      }
      addWalking(index);
      const icon = facilitySigns[step.kind]?.[0] ?? "↕";
      pieces.push({icon, title: step.name ?? t(step.kind),
        subtitle: `${floorLabel(step.start.floor)} → ${floorLabel(step.end.floor)}`,
        index, type: "transfer"});
    });
    addWalking(steps.length);
    nextIndex = steps.length;
  } else if (start.floor !== end.floor) {
    const horizontal = sameLevel(start, end);
    pieces.push({icon: horizontal ? "→" : "↕", title: t(horizontal ? "changeWing" : "floorTransfer"),
      subtitle: floorLabel(end.floor), index: 1, type: "transfer"});
    nextIndex = 2;
  }
  if (route?.remaining?.kind) {
    pieces.push({icon: facilitySigns[route.remaining.kind][0], title: route.remaining.name,
      subtitle: `${t(route.remaining.action === "listed_transfer" ? "to" : "checkTransferTo")} ${floorLabel(end.floor)}`,
      index: nextIndex, type: "transfer"});
  } else {
    pieces.push({icon: "B", title: end.name, subtitle: [floorLabel(end.floor), end.unit].filter(Boolean).join(" · "),
      index: nextIndex, type: "end"});
  }
  const active = pieces.findLast(piece => piece.index <= state.step);
  const transfers = route?.steps.filter(step => step.kind !== "walk") ?? [];
  const transferSeconds = transfers.reduce((sum, step) => sum + (step.seconds ?? 0), 0);
  return `<section class="journey card">
    <h2>${t("routeOverview")}</h2>
    <ol class="journey-steps">${pieces.map((piece, i) => `<li class="${piece.leg ? "journey-leg" : "journey-stop"}">
      ${!piece.leg && i && !pieces[i - 1].leg ? '<span class="journey-between" aria-hidden="true">→</span>' : ""}
      <button type="button" class="${piece.type ?? ""}" data-route-step="${piece.index}" ${active === piece ? 'aria-current="step"' : ""}>
        <span class="journey-icon" aria-hidden="true">${piece.leg ? "→" : piece.icon}</span>
        <strong>${escape(piece.title)}</strong>
        ${piece.subtitle ? `<small>${escape(piece.subtitle)}</small>` : ""}
      </button>
    </li>`).join("")}</ol>
    ${route?.calibrated ? `<div class="journey-metrics">
      <div><strong>${route.meters} m</strong><span>${t("walkingTotal")}</span></div>
      ${transferSeconds ? `<div><strong>${durationLabel(transferSeconds)}</strong><span>${t(transfers.every(step => step.kind === "lift") ? "liftTotal" : "transferTotal")}</span></div>` : ""}
      <div><strong>${durationLabel(route.seconds)}</strong><span>${t("travelTotal")}</span></div>
    </div><p class="small muted">${t("routeTiming")}</p>` : ""}
  </section>`;
}

function routePage() {
  const {steps, remaining} = state.route;
  const step = steps[state.step];
  const start = originPlace(state.origin);
  const end = places.get(state.destination);
  const nextTransfer = steps[state.step + 1];
  const lastTransfer = steps[state.step - 1];
  const check = remaining?.action === "check_transfer";
  const listedTransfer = remaining?.action === "listed_transfer";
  const walkTarget = (nextTransfer?.kind !== "walk" ? nextTransfer?.name : null) ??
    (remaining?.kind ? remaining.name : state.route.destination ? end.name : null);
  const finalTitle = check ? `${t("checkTransferTo")} ${floorLabel(end.floor)}`
    : listedTransfer ? `${t(remaining.kind)} (${remaining.name}) ${t("to")} ${floorLabel(end.floor)}`
      : remaining ? `${t("findOnFloor")} ${end.name}` : t("arrive");
  const title = !step ? finalTitle : step.kind === "walk"
    ? walkTarget ? `${t("walkTo")} ${walkTarget}`
      : step.points ? t("followMap") : step.meters == null ? t(`${step.turn}Brief`) : `${t(step.turn)} ${Math.round(step.meters)} m`
    : `${t(step.kind)}${step.name ? ` (${step.name})` : ""} ${t("to")} ${floorLabel(step.end.floor)}`;
  return `<div class="stack">${back()}<h1>${t("directions")}</h1>
    <p class="muted">${start ? `${escape(start.name)} → ` : ""}${escape(end.name)}</p>
    ${state.route.calibrated ? "" : `<p class="guide-note">${t(state.route.coordinateSource === "geographic"
      ? "geographicRoute" : state.route.coordinateSource === "floorplan" ? "floorPlanRoute"
        : state.route.inferred ? "inferredRoute" : "approximate")}
      ${state.route.coordinateSource === "floorplan" && steps.some(step => step.kind === "lift") ? t("floorPlanLiftRoute") : ""}
      ${state.route.coordinateSource === "floorplan" && steps.some(step => step.kind === "escalator") ? t("floorPlanEscalatorRoute") : ""}</p>`}
    ${check ? `<p class="guide-note">${t("routeToTransfer")} ${escape(remaining.name)}.
      ${t("checkTransferTo")} ${escape(floorLabel(end.floor))}.</p>` : ""}
    ${listedTransfer ? `<p class="guide-note">${t("transferListed")}</p>` : ""}
    ${routeOverview(start, end, state.route)}
    <div class="layout route-layout">
      ${mapCard(true)}
      <section class="card step-card sticky${state.route.coordinateSource === "floorplan" ? " floor-plan-step" : ""}">
        <p class="muted small">${step ? `${t("step")} ${state.step + 1}/${steps.length}` : escape(end.name)}</p>
        ${steps.length ? `<progress class="route-progress" value="${Math.min(state.step + 1, steps.length)}" max="${steps.length}" aria-label="${t("directions")}"></progress>` : ""}
        <h2>${escape(title)}</h2>
        ${step && state.step === 0 && start ? `<p>${t("exitPlace")} ${escape(start.name)}.</p>` : ""}
        ${step?.kind === "walk" && lastTransfer?.kind !== "walk" && lastTransfer?.name
          ? `<p>${t("leaveTransfer")} ${escape(lastTransfer.name)}.</p>` : ""}
        ${step?.kind === "walk" && !remaining && state.step === steps.length - 1 ? `<p>${t("findOnFloor")} ${escape(end.name)}.</p>` : ""}
        ${!step && remaining?.kind ? `<p>${escape(remaining.name)} · ${escape(floorLabel(state.route.arrival.floor))}</p>` : ""}
        ${!step && remaining?.action === "find_store" ? `<p>${escape(floorLabel(end.floor))}${end.unit ? ` · ${escape(end.unit)}` : ""}</p>` : ""}
        ${step?.landmarks.length ? `<p>${t("pass")} ${escape(step.landmarks.join(", "))}</p>` : ""}
        <div class="actions">
          ${state.step > 0 ? `<button type="button" class="outline" data-action="previous">${t("previous")}</button>` : ""}
          <button type="button" class="primary" data-action="${step ? "next" : "done"}">${t(step ? "next" : "done")} →</button>
        </div>
      </section>
    </div></div>`;
}

function directoryRoutePage() {
  const start = originPlace(state.origin), end = places.get(state.destination);
  const checkpoints = [{place: start, label: "startAt"}];
  if (start.floor !== end.floor) checkpoints.push({place: end, label: sameLevel(start, end) ? "changeWing" : "changeFloor"});
  checkpoints.push({place: end, label: "findOnFloor"});
  const current = checkpoints[state.step], done = !current;
  return `<div class="stack">${back()}<h1>${t("directoryGuide")}</h1>
    <p class="muted">${t("directoryOnly")}</p>
    ${routeOverview(start, end, null)}
    <div class="layout route-layout">
      ${mapCard(true)}
      <div class="stack">
        <section class="card step-card">
          <p class="muted small">${t("step")} ${Math.min(state.step + 1, checkpoints.length)}/${checkpoints.length}</p>
          <h2>${done ? escape(end.name) : `${t(current.label)} ${escape(["changeFloor", "changeWing"].includes(current.label)
            ? floorLabel(current.place.floor) : current.place.name)}`}</h2>
          ${current?.label === "changeFloor" && state.transfer === "lift" ? `<p>${t("checkLift")}</p>` : ""}
          <div class="actions">
            ${state.step ? `<button type="button" class="outline" data-action="previous">${t("previous")}</button>` : ""}
            <button type="button" class="primary" data-action="${done ? "done" : "next"}">${t(done ? "done" : "next")} →</button>
          </div>
        </section>
      </div>
    </div></div>`;
}
function mountIndoorMap(canvas) {
  const onRoute = state.page === "route";
  const start = onRoute ? originPlace(state.origin) : plannerStart();
  const destination = places.get(state.page === "home" ? state.planner.end : state.destination);
  const floor = displayedFloor();
  cleanupViewer = setupDirectoryMap(canvas, {
    initialMode: state.mapMode,
    onMode: mode => { state.mapMode = mode; },
    loadingLabel: t("loading"), failureLabel: t("noWebGL"),
    previewLabel: route => {
      if (route.remaining?.action === "check_transfer") {
        return `${t("routeToTransfer")} ${route.remaining.name} · ${t("checkTransferTo")} ${floorLabel(destination.floor)}`;
      }
      if (route.remaining?.action === "listed_transfer") {
        return `${t("walkTo")} ${route.remaining.name} · ${t("to")} ${floorLabel(destination.floor)}`;
      }
      const transfer = route.steps.find(step => step.kind !== "walk" && step.start.floor === floor.id);
      const incoming = route.steps.find(step => step.kind !== "walk" && step.end.floor === floor.id);
      if (transfer?.name) return `${t("walkTo")} ${transfer.name} · ${t("to")} ${floorLabel(transfer.end.floor)}`;
      return incoming?.name ? `${t("leaveTransfer")} ${incoming.name}` : t("corridorPreview");
    },
    directionOnly: t("directionOnly"),
    transferUnavailable: t(start && destination && sameLevel(start, destination) ? "unavailableWingRoute" :
      state.transfer === "escalator" ? "no_escalator_route" : "unavailableLiftRoute"),
    floor, network: mall.routing, route: onRoute && state.route.mode !== "directory" ? state.route : null,
    preview: state.page === "home" ? plannedRoutePreview(start, destination) : null,
    stepIndex: state.step,
    highlight: state.page === "home" ? state.facilityFilter : "",
    schematicLabel: t("schematicPlacement"),
    start, destination, selected: state.page === "home" ? state.marker : state.destination,
    onSelect: state.page === "home" ? place => { state.marker = place.id; render(); } : null,
  });
}

function refreshPlannerMap() {
  const current = app.querySelector(".map-card");
  if (!current) return;
  const next = document.createElement("template");
  next.innerHTML = mapCard();
  cleanupViewer?.();
  cleanupViewer = null;
  current.replaceWith(next.content);
  const canvas = app.querySelector(".indoor-canvas");
  if (canvas) mountIndoorMap(canvas);
}

function render() {
  document.documentElement.lang = state.language;
  langButton.textContent = state.language === "en" ? "Indonesia" : "English";
  langButton.lang = state.language === "en" ? "id" : "en";
  mapObserver?.disconnect();
  cleanupViewer?.();
  cleanupViewer = null;
  if (!mall) {
    app.innerHTML = state.startupError ? `<div class="card">${overviewError()}</div>` : `<p>${t("loading")}</p>`;
    return;
  }
  document.querySelector("#footer-note").textContent = mall.demo ? t("demo") : mall.name;
  const views = {home, parking: parkingPage, details: detailsPage, origin: originPage,
    route: state.route?.mode === "directory" ? directoryRoutePage : routePage};
  app.innerHTML = views[state.page]();
  if (state.page === "home") results();
  const canvas = app.querySelector("canvas");
  if (canvas?.classList.contains("indoor-canvas")) mountIndoorMap(canvas);
  else if (canvas) setupMap(canvas);
}

function open(page) {
  state.page = page;
  render();
  window.scrollTo(0, 0);
}

async function loadOverview() {
  state.overviewError = false;
  try {
    state.overview = await api("/api/overview");
  } catch {
    state.overviewError = true;
  }
  if (state.page === "parking") render();
  if (state.page === "home") {
    // Update estimates without disrupting someone typing in the directory.
    const nextHome = document.createElement("template");
    nextHome.innerHTML = home();
    app.querySelector(".parking-card")?.replaceWith(nextHome.content.querySelector(".parking-card"));
    app.querySelector(".layout > .stack:last-child > section:last-child")?.replaceWith(
      nextHome.content.querySelector(".layout > .stack:last-child > section:last-child"),
    );
  }
}

async function loadDetails(id) {
  state.detailsError = false;
  try {
    state.details.set(id, await api(`/api/places/${encodeURIComponent(id)}`));
  } catch {
    if (state.destination === id) state.detailsError = true;
  }
  if (state.page === "details" && state.destination === id) render();
}

function showDetails(id) {
  state.destination = id;
  state.floor = places.get(id).floor;
  state.reportStatus = "";
  state.detailsError = false;
  open("details");
  loadDetails(id);
}

async function sendReport(value) {
  if (state.sendingReport) return;
  const id = state.destination;
  state.sendingReport = true;
  render();
  let status;
  try {
    state.details.set(id, await api("/api/reports", {place: id, value}));
    status = "thanks";
    loadOverview();
  } catch {
    status = "reportError";
  } finally {
    state.sendingReport = false;
    if (state.page === "details") {
      if (state.destination === id) state.reportStatus = status;
      render();
    }
  }
}

function setStep(index) {
  state.step = index;
  state.floor = state.route.mode === "directory"
    ? (index === 0 ? originPlace(state.origin) : places.get(state.destination)).floor
    : (state.route.steps[index]?.start ?? state.route.arrival).floor;
  render();
  app.querySelector(".step-card .primary")?.focus({preventScroll: true});
}

async function getRoute(nearestLift = false) {
  if (!state.origin || state.gettingRoute) return;
  const fromPage = state.page;
  if (!nearestLift && state.origin.place === state.destination) {
    if (fromPage === "home") state.planner.error = "samePlace";
    else state.routeError = "samePlace";
    render();
    return;
  }
  state.gettingRoute = true;
  state.routeError = "";
  state.planner.error = "";
  render();
  const destination = state.destination;
  const origin = state.origin;
  const transfer = state.transfer;
  const selectionIsCurrent = () => state.page === fromPage && state.destination === destination &&
    (nearestLift || state.transfer === transfer) &&
    (fromPage !== "home" || (state.planner.start === origin.place && (nearestLift || state.planner.end === destination)));
  try {
    const preview = !nearestLift && fromPage === "home" && plannedRoutePreview(originPlace(origin), places.get(destination));
    const route = await (preview || api("/api/route", {destination, origin, transfer: nearestLift ? "auto" : transfer, nearestLift}));
    if (!selectionIsCurrent()) return;
    if (nearestLift) state.destination = route.destination;
    state.route = route.mapSource === "directory" ? {mode: "directory"} : route;
    state.routeBack = fromPage;
    state.page = "route";
    setStep(0);
    app.querySelector(".map-card")?.scrollIntoView({block: "nearest"});
  } catch (error) {
    if (selectionIsCurrent()) {
      if (mall.dataset && !nearestLift && error.message === "routing_unavailable") {
        state.routeBack = fromPage;
        state.route = {mode: "directory"};
        state.page = "route";
        setStep(0);
        window.scrollTo(0, 0);
        return;
      }
      const reason = ["no_route", "invalid_route", "no_step_free", "no_mapped_lift", "no_escalator_route"].includes(error.message)
        ? error.message : "loadError";
      if (fromPage === "home") state.planner.error = reason;
      else state.routeError = reason;
    }
  } finally {
    state.gettingRoute = false;
    if (state.page === fromPage) render();
  }
}

function setupMap(canvas) {
  const floor = mall.floors.find(item => item.id === state.floor);
  function layout() {
    const rect = canvas.getBoundingClientRect();
    const inset = 22;
    return {width: rect.width, height: rect.height, inset,
      innerWidth: rect.width - 2 * inset, innerHeight: rect.height - 2 * inset};
  }

  function draw() {
    const {width, height, inset, innerWidth, innerHeight} = layout();
    if (innerWidth <= 0 || innerHeight <= 0) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    const point = node => [inset + innerWidth * node.x / 100, inset + innerHeight * node.y / 100];
    function line(start, end, stroke, size) {
      ctx.beginPath();
      ctx.moveTo(...point(start));
      ctx.lineTo(...point(end));
      ctx.lineCap = "round";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = size;
      ctx.stroke();
    }
    function tile(x, y, w, h, radius, color) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fillStyle = color;
      ctx.fill();
    }
    tile(9, 9, width - 18, height - 18, 10, "#e4ece0");
    for (let x = 18; x < width - 10; x += 12) {
      for (let y = 18; y < height - 10; y += 12) {
        ctx.fillStyle = "#cedccf";
        ctx.fillRect(x, y, 1.2, 1.2);
      }
    }
    const nodes = mall.routing?.nodes ?? {};
    for (const edge of mall.routing?.edges ?? []) {
      const start = nodes[edge.from], end = nodes[edge.to];
      if (start.floor === floor.id && end.floor === floor.id) line(start, end, "#fff", 16);
    }
    for (const place of floor.places) {
      const [x, y] = point(place);
      const selected = place.id === state.destination && state.page !== "home";
      const w = Math.min(width * .215, 116);
      const h = Math.max(22, Math.min(42, height * .10));
      const left = Math.min(Math.max(10, x - w / 2), width - 10 - w);
      const top = Math.min(Math.max(10, y - h / 2), height - 10 - h);
      tile(left, top, w, h, 6, selected ? "#ddf694" : place.facility ? "#ccdcd0" : "#f7faf3");
      ctx.font = `600 ${width < 380 ? 10 : 12}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#244c3c";
      const sign = place.facility ? facilitySigns[facilityKind(place)] : null;
      ctx.fillText(sign ? `${sign[0]} ${place.name}` : place.name, left + w / 2, top + h / 2, w - 8);
    }
    if (state.page === "origin" && state.origin) {
      const start = nodes[mall.routing.anchors[state.origin.place]];
      if (start?.floor === floor.id) {
        const [x, y] = point(start);
        tile(x - 6, y - 6, 12, 12, 6, "#145941");
      }
    }
    if (state.page !== "route") return;
    const route = state.route;
    route.steps.forEach((step, index) => {
      if (step.kind === "walk" && step.start.floor === floor.id) {
        line(step.start, step.end, index === state.step ? "#145941" : "#75a88a", index === state.step ? 6 : 4);
      }
    });
    const step = route.steps[state.step];
    const [x, y] = point(step?.start ?? route.arrival);
    const segment = step?.kind === "walk" ? step : route.steps[state.step - 1];
    ctx.save();
    ctx.translate(x, y);
    if (segment?.kind === "walk") {
      const [dx, dy] = point(segment.start);
      const [ex, ey] = point(segment.end);
      ctx.rotate(Math.atan2(ey - dy, ex - dx));
    }
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#145941";
    ctx.fill();
    ctx.restore();
  }
  mapObserver = new ResizeObserver(draw);
  mapObserver.observe(canvas);
}

function assignEndpoint(key, id) {
  const place = places.get(id);
  state.planner[key] = id;
  state.planner[`${key}Text`] = place.name;
  state.planner.active = "";
  state.planner.error = "";
  state.marker = null;
  const start = plannerStart();
  state.floor = start && state.planner.end ? start.floor : place.floor;
  render();
  app.querySelector(key === "start" && !state.planner.end ? "#plan-end" : `#plan-${key}`)?.focus({preventScroll: true});
}

const actions = {
  back() {
    if (state.page === "route") open(state.routeBack);
    else if (state.page === "origin") showDetails(state.destination);
    else open("home");
  },
  parking() { open("parking"); },
  more() {
    state.limit += 24;
    if (state.page === "home") results();
    else render();
  },
  reload() { if (mall) loadOverview(); else start(); },
  "retry-details"() { loadDetails(state.destination); },
  origin() {
    if (mall.dataset) {
      const place = places.get(state.destination);
      state.planner.end = place.id;
      state.planner.endText = place.name;
      state.planner.active = "";
      state.planner.error = "";
      open("home");
      app.querySelector("#plan-start").focus();
      return;
    }
    state.origin = null;
    state.routeError = "";
    open("origin");
  },
  route: getRoute,
  "nearest-lift"() {
    const start = plannerStart();
    if (!hasPosition(start) || state.gettingRoute) return;
    state.origin = {place: start.id};
    state.destination = null;
    getRoute(true);
  },
  "plan-route"() {
    const start = plannerStart();
    if (!start || !state.planner.end || state.gettingRoute) return;
    state.destination = state.planner.end;
    state.origin = {place: start.id};
    getRoute();
  },
  previous() { setStep(state.step - 1); },
  next() { setStep(state.step + 1); },
  done() { showDetails(state.destination); },
};

app.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const {action, category, place, report, endpoint, choice, assign, mapPlace, routeStep, accessPin, showAccess} = button.dataset;
  if (action) actions[action]?.();
  else if (routeStep !== undefined && state.page === "route") {
    setStep(Number(routeStep));
    app.querySelector(".step-card")?.scrollIntoView({block: "nearest"});
  }
  else if (place) showDetails(place);
  else if (report) sendReport(report);
  else if (accessPin || showAccess) {
    const id = accessPin ?? showAccess;
    app.querySelectorAll("[data-access-pin]").forEach(pin => {
      const selected = pin.dataset.accessPin === id;
      pin.setAttribute("aria-pressed", String(selected));
      if (selected && showAccess) {
        pin.focus({preventScroll: true});
        pin.scrollIntoView({block: "nearest"});
      }
    });
    app.querySelectorAll("[data-access-row]").forEach(row => {
      const selected = row.dataset.accessRow === id;
      row.classList.toggle("selected", selected);
      if (selected && accessPin) {
        row.focus({preventScroll: true});
        row.scrollIntoView({block: "nearest"});
      }
    });
  }
  else if (mapPlace) {
    state.floor = places.get(mapPlace).floor;
    state.marker = mapPlace;
    render();
    app.querySelector(".marker-panel")?.focus();
  }
  else if (endpoint) assignEndpoint(endpoint, choice);
  else if (assign && state.marker) assignEndpoint(assign, state.marker);
  else if (category) {
    state.category = category;
    app.querySelectorAll("[data-category]").forEach(item =>
      item.setAttribute("aria-pressed", String(item.dataset.category === category)));
    results();
  }
});

app.addEventListener("toggle", event => {
  if (event.target.matches(".map-access")) state.accessOpen = event.target.open;
  if (event.target.matches(".floor-directory")) state.directoryOpen = event.target.open;
}, true);

app.addEventListener("input", event => {
  const finder = event.target.dataset.finder;
  if (finder) {
    const hadSelection = Boolean(state.planner[finder]);
    state.planner[finder] = "";
    state.planner[`${finder}Text`] = event.target.value;
    state.planner.active = finder;
    state.planner.error = "";
    app.querySelector(".planner [role=alert]")?.remove();
    app.querySelector(`#choices-${finder}`).innerHTML = matchesFor(finder);
    app.querySelector(`#choices-${finder === "start" ? "end" : "start"}`).replaceChildren();
    app.querySelector("#plan-submit").disabled = true;
    if (finder === "start") {
      const nearby = app.querySelector('[data-action="nearest-lift"]');
      if (nearby) nearby.disabled = true;
    }
    if (hadSelection && mall.dataset) refreshPlannerMap();
  }
  if (event.target.id === "query") {
    state.query = event.target.value;
    state.limit = 24;
    results();
  }
});

app.addEventListener("keydown", event => {
  const finder = event.target.dataset.finder;
  if (!finder) return;
  const choice = app.querySelector(`#choices-${finder} button`);
  if (!choice) return;
  if (event.key === "ArrowDown" || event.key === "Enter") {
    event.preventDefault();
    if (event.key === "Enter") choice.click();
    else choice.focus();
  }
});

app.addEventListener("change", event => {
  if (event.target.id === "facility-filter") {
    state.facilityFilter = event.target.value;
    render();
    app.querySelector("#facility-filter")?.focus();
    return;
  }
  if (event.target.id === "mall") location.assign(mallURL(event.target.value));
  if (event.target.id === "category") {
    state.category = event.target.value;
    state.limit = 24;
    results();
  }
  if (event.target.id === "route-transfer") {
    state.transfer = event.target.value;
    state.planner.error = "";
    state.routeError = "";
    render();
    app.querySelector("#route-transfer")?.focus({preventScroll: true});
    return;
  }
  if (event.target.id === "floor") {
    state.floor = event.target.value;
    state.marker = null;
    render();
    app.querySelector("#floor")?.focus();
  }
  if (event.target.id === "origin") {
    const place = places.get(event.target.value);
    state.origin = place ? {place: place.id} : null;
    if (place) state.floor = place.floor;
    state.routeError = "";
    render();
    app.querySelector("#origin")?.focus();
  }
});

langButton.addEventListener("click", () => {
  state.language = state.language === "en" ? "id" : "en";
  localStorage.setItem("mallmate-language", state.language);
  render();
});
document.querySelector("#home").addEventListener("click", () => { if (mall) open("home"); });

async function start() {
  state.startupError = false;
  render();
  try {
    mall = await api("/api/mall");
    places = new Map(mall.floors.flatMap(floor => floor.places).map(place => [place.id, place]));
    const positioned = floor => floor.places.some(place => Number.isFinite(place.x));
    state.floor = (mall.floors.find(floor => positioned(floor) &&
      ["g", "gf", "ground", "ground floor"].includes(floor.label?.toLowerCase())) ??
      mall.floors.find(floor => floor.coordinateSource === "indoor" && positioned(floor)) ??
      mall.floors.find(positioned) ?? mall.floors[0]).id;
  } catch {
    state.startupError = true;
  }
  render();
  if (mall) {
    const place = pageParams.get("place");
    if (places.has(place)) showDetails(place);
    loadOverview();
  }
}

start();
