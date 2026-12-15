const WARNA = {'Rumah Sakit':'#b3342f','Puskesmas':'#1f7a5a','Klinik/Praktik':'#2b5fa8'};
const KELAS = [[90,'#0f5c4a'],[75,'#2f8f74'],[50,'#7cbf9e'],[25,'#c9e3b5'],[0,'#f0e9b0']];
const warnaPct = p => p == null ? '#ccc' : (KELAS.find(k => p >= k[0]) || KELAS[4])[1];
const fmt = (v, d = 0) => v == null ? '–' : Number(v).toLocaleString('id-ID', {maximumFractionDigits: d});
const get = n => fetch(`data/${n}.geojson`).then(r => { if (!r.ok) throw new Error(n); return r.json(); });

const map = L.map('map').setView([-7.2575, 112.7521], 11);
const dasar = {
  'OpenStreetMap': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'}).addTo(map),
  'Citra satelit (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, attribution: 'Tiles &copy; Esri'})
};

Promise.all(['kecamatan', 'zona_layanan', 'area_tidak_terlayani', 'faskes'].map(get)).then(([kec, zona, tidak, fas]) => {
  const lKec = L.geoJSON(kec, {
    style: f => ({color: '#44555c', weight: 1, fillColor: warnaPct(f.properties.pct_terlayani), fillOpacity: .55}),
    onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(
      `<b>Kecamatan ${p.name}</b><br>Penduduk: ${fmt(p.penduduk)}<br>Jumlah faskes: ${fmt(p.jml_faskes)} (puskesmas: ${fmt(p.jml_puskesmas)})` +
      `<br>Faskes per 10.000 penduduk: ${fmt(p.rasio_10rb, 2)}<br>Wilayah dalam radius 1 km: ${fmt(p.pct_terlayani, 1)}%`); }
  }).addTo(map);
  const lZona = L.geoJSON(zona, {style: {color: '#1f7a5a', weight: 1, fillColor: '#1f7a5a', fillOpacity: .2}, interactive: false});
  const lTidak = L.geoJSON(tidak, {
    style: {color: '#b3342f', weight: 1, dashArray: '4', fillColor: '#b3342f', fillOpacity: .3},
    onEachFeature: (f, l) => l.bindPopup(`<b>Di luar jangkauan 1 km</b><br>Kecamatan ${f.properties.name}<br>Luas: ${fmt(f.properties.luas_km2, 2)} km²`)
  });
  const marker = [];
  const lFas = L.geoJSON(fas, {
    pointToLayer: (f, ll) => L.circleMarker(ll, {radius: 5, color: '#fff', weight: 1, fillColor: WARNA[f.properties.jenis], fillOpacity: .95}),
    onEachFeature: (f, l) => { const p = f.properties; marker.push({nama: p.name.toLowerCase(), l});
      l.bindPopup(`<b>${p.name}</b><br>${p.jenis}<br>Kecamatan ${p.kecamatan}${p.alamat ? '<br>' + p.alamat : ''}`); }
  }).addTo(map);
  map.fitBounds(lKec.getBounds());

  L.control.layers(dasar, {'Cakupan per kecamatan': lKec, 'Fasilitas kesehatan': lFas,
    'Zona layanan (buffer 1 km)': lZona, 'Area di luar jangkauan': lTidak}, {collapsed: window.innerWidth < 600}).addTo(map);

  const leg = L.control({position: 'bottomright'});
  leg.onAdd = () => { const d = L.DomUtil.create('div', 'legenda');
    d.innerHTML = '<b>Jenis fasilitas</b>' + Object.entries(WARNA).map(([k, c]) => `<div><i class="bulat" style="background:${c}"></i>${k}</div>`).join('') +
      '<b>% wilayah dalam radius 1 km</b>' + KELAS.map((k, i) => `<div><i style="background:${k[1]}"></i>${k[0]}${i ? '–' + KELAS[i-1][0] : '+'}</div>`).join('') +
      '<div><i style="background:#f3cfcd;border-color:#b3342f"></i>Di luar jangkauan</div><small>Sumber: OpenStreetMap, Disdukcapil Surabaya (2025)</small>';
    return d; };
  leg.addTo(map);

  const q = document.getElementById('cari');
  q.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = marker.find(x => x.nama.includes(q.value.trim().toLowerCase()));
    if (m) { map.flyTo(m.l.getLatLng(), 16); m.l.openPopup(); } else { q.value = ''; q.placeholder = 'Tidak ditemukan, coba kata lain'; }
  });
}).catch(() => {
  const p = document.getElementById('pesan');
  p.textContent = 'Data belum dimuat. Jalankan proses_data.py, lalu buka lewat server (python -m http.server), bukan file langsung.';
  p.hidden = false;
});
