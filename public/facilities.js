export const facilitySigns = {
  toilet: ["WC", "Toilet", "Restrooms", "#28668c"],
  escalator: ["↗", "Eskalator", "Escalators", "#6a4d86"],
  lift: ["↕", "Lift", "Lifts", "#6a4d86"],
  stairs: ["≋", "Tangga", "Stairs", "#6a4d86"],
  lobby: ["L", "Lobi", "Lobbies", "#157463"],
  gate: ["G", "Gerbang", "Gates", "#157463"],
  entrance: ["→", "Pintu masuk", "Entrances", "#157463"],
  exit: ["↗", "Pintu keluar", "Exits", "#157463"],
  emergency_exit: ["↪", "Pintu darurat", "Emergency exits", "#965045"],
  dropoff: ["D", "Titik turun", "Drop-off points", "#a65c20"],
  taxi: ["T", "Taksi", "Taxi points", "#a65c20"],
  shuttle: ["S", "Antar-jemput", "Shuttle points", "#a65c20"],
  parking: ["P", "Parkir", "Parking", "#305e79"],
  motorcycle_parking: ["P", "Parkir motor", "Motorcycle parking", "#305e79"],
  bicycle_parking: ["P", "Parkir sepeda", "Bicycle parking", "#305e79"],
  ev_charging: ["EV", "Pengisian EV", "EV charging", "#305e79"],
  valet: ["V", "Valet", "Valet", "#a65c20"],
  information_desk: ["i", "Informasi", "Information desks", "#576375"],
  nursery: ["N", "Ruang bayi", "Nurseries", "#576375"],
  prayer_room: ["PR", "Ruang ibadah", "Prayer rooms", "#576375"],
  place_of_worship: ["PR", "Tempat ibadah", "Places of worship", "#576375"],
  atm: ["ATM", "ATM", "ATMs", "#576375"],
  wheelchair: ["♿", "Kursi roda", "Wheelchair service", "#305e79"],
  accessible_access: ["♿", "Akses difabel", "Accessible access", "#305e79"],
  first_aid: ["+", "Pertolongan pertama", "First aid", "#965045"],
  clinic: ["+", "Klinik", "Clinics", "#965045"],
  device_charging: ["C", "Pengisian perangkat", "Device charging", "#576375"],
  stroller: ["ST", "Stroller", "Stroller service", "#576375"],
  pet_stroller: ["PS", "Stroller hewan", "Pet strollers", "#576375"],
  pet_facility: ["PT", "Fasilitas hewan", "Pet facilities", "#576375"],
  lost_found: ["LF", "Barang hilang", "Lost and found", "#576375"],
  play_area: ["PA", "Area bermain", "Play areas", "#576375"],
  lounge: ["LG", "Ruang tunggu", "Lounges", "#576375"],
  luggage_storage: ["LB", "Penitipan bagasi", "Luggage storage", "#576375"],
  wifi: ["WiFi", "Wi-Fi", "Wi-Fi", "#576375"],
  finance: ["F", "Layanan keuangan", "Financial services", "#576375"],
  car_call: ["CC", "Panggilan mobil", "Car call", "#a65c20"],
};

export function facilityKind(place) {
  if (place.category === "entrance") {
    if (/\b(?:gerbang|gate)\b/i.test(place.name)) return "gate";
    if (/\b(?:lobby|lobi)\b/i.test(place.name)) return "lobby";
    if (/\b(?:exit|keluar)\b/i.test(place.name) && !/\b(?:entrance|masuk)\b/i.test(place.name)) return "exit";
  }
  return place.category;
}
