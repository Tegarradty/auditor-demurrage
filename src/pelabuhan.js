// Kotak area perkiraan: [latMin, lonMin, latMax, lonMax].
// Rapikan nanti memakai geojson.io dan peta satelit.
export const PELABUHAN = {
  'Tanjung Priok': [-6.15, 106.70, -5.85, 107.05],
  Merak: [-6.10, 105.85, -5.80, 106.15],
  Balikpapan: [-1.45, 116.65, -1.10, 117.05],
  'Singapura (cadangan)': [1.10, 103.55, 1.35, 104.10],
};

// Zona waktu setempat. SOF ditulis dalam waktu lokal, jadi tampilan harus sama.
export const ZONA = {
  'Tanjung Priok': { nama: 'WIB', jam: 7 },
  Merak: { nama: 'WIB', jam: 7 },
  Balikpapan: { nama: 'WITA', jam: 8 },
  'Singapura (cadangan)': { nama: 'SGT', jam: 8 },
};
