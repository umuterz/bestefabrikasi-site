// Sunucusuz yayın (GitHub Pages): sunucu yerine durum.json'daki örnek verileri kullanır, hiçbir yere veri göndermez.
// Panel verileri hesap bilgisiyle şifrelidir; doğru e-posta ve şifre girilmeden açılamaz.
if (location.protocol === 'http:' && location.hostname === 'bestefabrikasi.com') location.replace('https:' + location.href.slice(5));
const gercekFetch = window.fetch.bind(window);
const dosya = gercekFetch('durum.json', { cache: 'no-cache' }).then((r) => r.json());
let oturum = JSON.parse(sessionStorage.getItem('bf') || 'null');
const yanit = (veri, status = 200) => new Response(JSON.stringify(veri), { status, headers: { 'Content-Type': 'application/json' } });
const coz = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function giris({ email, password }) {
  const ham = new TextEncoder().encode(String(email).trim().toLowerCase() + '\n' + password);
  const ana = await crypto.subtle.importKey('raw', ham, 'PBKDF2', false, ['deriveKey']);
  for (const k of (await dosya).kilitli) {
    const anahtar = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: coz(k.tuz), iterations: 310000 }, ana, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: coz(k.iv) }, anahtar, coz(k.veri))));
    } catch {} // bu hesap değil, sıradakini dene
  }
  return null;
}
window.fetch = async (adres, secenek) => {
  const islem = String(adres).match(/^\/api\/([a-z]+)$/)?.[1];
  if (!islem) return gercekFetch(adres, secenek);
  if (islem === 'state') return yanit(oturum ?? (await dosya).acik);
  if (islem === 'play' || islem === 'progress') return yanit({ ok: true });
  if (islem === 'login') {
    oturum = await giris(JSON.parse(secenek.body));
    if (!oturum) return yanit({ error: 'E-posta veya şifre hatalı.' }, 403);
  } else if (islem === 'logout') {
    oturum = null;
    sessionStorage.removeItem('bf');
    return yanit({ ok: true });
  } else if (islem === 'favorite' && oturum) {
    const { id } = JSON.parse(secenek.body), eser = oturum.works.find((w) => w.id === id);
    if (eser) eser.fav = eser.fav ? 0 : 1;
  } else return yanit({ error: 'Bu işlem şu an kapalı, site açıldığında kullanılabilecek.' }, 403);
  sessionStorage.setItem('bf', JSON.stringify(oturum));
  return yanit({ ok: true });
};
