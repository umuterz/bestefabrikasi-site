// Sunucusuz önizleme (GitHub Pages): sunucu yerine durum.json'daki örnek verileri kullanır, hiçbir yere veri göndermez.
const roller = { guest: 'Ziyaretçi', artist: 'Sanatçı', composer: 'Besteci', staff: 'Yönetici' };
const istenen = new URLSearchParams(location.search).get('rol');
const rol = Object.hasOwn(roller, istenen ?? '') ? istenen : 'guest';
const gercekFetch = window.fetch.bind(window);
const durum = gercekFetch('durum.json').then((r) => r.json()).then((d) => d[rol]);
const yanit = (veri, status = 200) => new Response(JSON.stringify(veri), { status, headers: { 'Content-Type': 'application/json' } });
window.fetch = async (adres, secenek) => {
  const islem = String(adres).match(/^\/api\/([a-z]+)$/)?.[1];
  if (!islem) return gercekFetch(adres, secenek);
  const d = await durum;
  if (islem === 'state') return yanit(d);
  if (islem === 'play' || islem === 'progress') return yanit({ ok: true });
  if (islem === 'logout') { location.href = './'; return new Promise(() => {}); }
  if (islem === 'favorite') {
    const { id } = JSON.parse(secenek.body), eser = d.works.find((w) => w.id === id);
    if (eser) eser.fav = eser.fav ? 0 : 1;
    return yanit({ ok: true });
  }
  return yanit({ error: ['login', 'register'].includes(islem) ? 'Önizlemede hesap açılmaz. Panelleri görmek için en üstten rol seçin.' : 'Bu bir önizleme, işlemler kaydedilmez.' }, 403);
};
for (const a of document.querySelectorAll('.sandbox a[data-rol]')) if (a.dataset.rol === rol) a.setAttribute('aria-current', 'page');
