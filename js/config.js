/* Settings you may change. Everything else can stay as it is. */
window.JSR = {
  name: 'jsr',
  tagline: 'See what going out will really cost, before you go.',

  /* Shared database (Supabase). Leave both empty to run in demo mode, where changes stay on one device.
     Use only the PUBLISHABLE key here (it starts with sb_publishable_). Never put the secret key in this file. */
  supabaseUrl: '',
  supabaseKey: '',

  /* Map. To switch provider later, change only this block. */
  map: {
    style: 'https://tiles.openfreemap.org/styles/liberty',
    credit: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap'
  },

  /* Libraries, loaded only when a screen needs them. Fixed versions with safety checks. */
  libs: {
    map: { js: 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js', jsHash: 'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL', css: 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css', cssHash: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' },
    ocr: { js: 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js', jsHash: 'sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM' },
    db: { js: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js', jsHash: 'sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ' }
  }
};
