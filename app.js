const $ = (id) => document.getElementById(id),
  audio = document.querySelector('audio');
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const tr = (v) => String(v).toLocaleLowerCase('tr').trim();
const labels = {
  composer: 'Besteci',
  artist: 'Sanatçı',
  staff: 'Yönetici',
  approved: 'Onaylı',
  pending: 'Onay bekliyor',
  rejected: 'Reddedildi',
  suspended: 'Askıda',
  unverified: 'E-posta doğrulanmadı',
  secondstep: 'Kodlu giriş bekleniyor',
  review: 'İncelemede',
  published: 'Yayında',
  changes: 'Düzeltme istendi',
  draft: 'Ödeme bekliyor',
  withdrawn: 'Yayından kaldırıldı',
  new: 'Yeni',
  contacted: 'İletişim kuruldu',
  negotiating: 'Görüşülüyor',
  agreed: 'Anlaşıldı',
  closed: 'Kapandı',
  monthly: 'Aylık üyelik',
  single: 'Tek eser',
  waiting: 'Ödeme bekliyor',
  paid: 'Ödeme onaylandı',
  cancelled: 'İptal edildi',
};
const tabs = {
  artist: ['Keşfet', 'Favorilerim', 'Taleplerim', 'Listelerim', 'Geçmiş', 'Bildirimler'],
  composer: ['Eserlerim', 'Beste yükle', 'Paketlerim', 'Performans', 'Gelen talepler', 'Bildirimler'],
  staff: [
    'Üyeler',
    'Eser inceleme',
    'Talepler',
    'Ödemeler',
    'Fiyatlar',
    'Kampanyalar',
    'Site ve duyuru',
    'Raporlar',
  ],
};
let state = {},
  me,
  tab = 0,
  desk = false,
  timer;
const money = (v) =>
  v
    ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v / 100)
    : 'Fiyat belirlenmedi';
const btn = (text, act, id = '', value = '', primary = false) =>
  '<button type="button" class="' +
  (primary ? 'primary' : '') +
  '" data-do="' +
  act +
  '" data-id="' +
  esc(id) +
  '" data-value="' +
  esc(value) +
  '">' +
  text +
  '</button>';
const line = (title, desc, buttons = '') =>
  '<div class="line"><div><strong>' +
  esc(title) +
  '</strong><p>' +
  desc +
  '</p></div><div class="buttons">' +
  buttons +
  '</div></div>';
const empty = (text) => '<p class="empty">' + text + '</p>';
const field = (label, name, type = 'text', attrs = 'required') =>
  '<label>' + label + '<input name="' + name + '" type="' + type + '" ' + attrs + '></label>';
const hidden = (key, v) => '<input type="hidden" name="' + key + '" value="' + esc(v) + '">';
const form = (op, body, submit) =>
  '<form data-op="' + op + '">' + body + '<button class="primary">' + submit + '</button></form>';
const select = (name, values, current) =>
  '<select aria-label="Seçim" name="' +
  name +
  '">' +
  values
    .map(
      (v) =>
        '<option value="' +
        esc(v) +
        '" ' +
        (v === current ? 'selected' : '') +
        '>' +
        esc(labels[v] || v) +
        '</option>',
    )
    .join('') +
  '</select>';
const password = field(
  'Şifre · en az 10 karakter',
  'password',
  'password',
  'required minlength="10" maxlength="128"',
);
const email = field('E-posta', 'email', 'email');
function toast(msg) {
  $('notice').textContent = msg;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('notice').hidden = true), 4200);
}
function modal(title, html) {
  $('error').textContent = '';
  $('content').innerHTML = '<h2>' + esc(title) + '</h2>' + html;
  $('modal').showModal();
}
async function api(op, body) {
  const upload = body instanceof FormData;
  const res = await fetch(
    '/api/' + op,
    body
      ? {
          method: 'POST',
          headers: upload ? {} : { 'Content-Type': 'application/json' },
          body: upload ? body : JSON.stringify(body),
        }
      : {},
  );
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(Error(data.error || 'İşlem tamamlanamadı.'), { step: data.step });
  return data;
}
function showError(e) {
  if ($('modal').open) $('error').textContent = e.message;
  else toast(e.message);
}
function stop() {
  savePosition();
  current = '';
  controller?.abort();
  sequence = [];
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  $('player').hidden = true;
}
// Telefondan kodlu giriş: kurulum, kapatma ve yedek kodlar
const codeField = field(
  'Uygulamadaki 6 haneli kod',
  'code',
  'text',
  'required inputmode="numeric" autocomplete="one-time-code" maxlength="20"',
);
const currentPassword = field('Şifren', 'password', 'password', 'required autocomplete="current-password"');
let pendingLogin = null,
  recoveryCodes = [];
function secondBox() {
  modal(
    'Kodlu giriş',
    me.second
      ? '<p>Açık. Girişte şifrenden sonra telefonundaki kod soruluyor. Telefonunu değiştirdiysen aşağıdan yeniden kur.</p>' +
          form('secondstart', currentPassword + codeField, 'Yeni telefona kur') +
          (state.strict ? '' : '<p>' + btn('Kodlu girişi kapat', 'secondoffbox') + '</p>')
      : '<p>Şifreni başkası öğrense bile telefonun olmadan panele giremez. Telefonuna Google Authenticator veya Microsoft Authenticator kur. iPhone kullanıyorsan Parolalar uygulaması da olur.</p>' +
          form('secondstart', currentPassword, 'Kuruluma başla'),
  );
}
function secondReply(op, data) {
  if (op === 'secondstart')
    return modal(
      'Karekodu okut',
      '<p>Doğrulama uygulamasında hesap ekle deyip bu kareyi okut. Sonra uygulamada çıkan kodu yaz.</p><div class="qr">' +
        data.qr +
        '</div><p>Okutamıyorsan bu anahtarı elle gir:<br><code>' +
        esc(data.secret.match(/.{4}/g).join(' ')) +
        '</code></p>' +
        form('secondconfirm', codeField, 'Kodu onayla'),
    );
  recoveryCodes = data.codes;
  modal(
    'Yedek kodlarını sakla',
    '<p>Kodlu giriş açıldı. Telefonunu kaybedersen bu kodlarla girebilirsin. Her biri bir kez çalışır ve bir daha gösterilmez.</p><pre class="codes">' +
      data.codes.map(esc).join('\n') +
      '</pre><div class="buttons">' +
      btn('Dosya olarak indir', 'savecodes') +
      btn('Sakladım', 'close', '', '', true) +
      '</div>',
  );
}
function openBox(kind, id) {
  if (kind === 'info')
    return modal(
      'Nasıl çalışır?',
      '<h3>01　Eserleri keşfet</h3><p>Başlık veya türe göre arama yap. Demoları dinlemek için sanatçı profili oluştur.</p><h3>02　Sesini bul</h3><p>Ekibimiz profilini onayladığında demoları dinleyebilir, favorilerine ekleyebilirsin.</p><h3>03　Talebini ilet</h3><p>Beğendiğin eser için talep gönder. Görüşmeleri Beste Fabrikası ekibi yönetir.</p>',
    );
  if (kind === 'password')
    return modal(
      'Şifre değiştir',
      form('password', field('Mevcut şifren', 'old', 'password') + password, 'Güncelle'),
    );
  if (kind === 'request')
    return modal(
      'Eser talebi',
      '<p>' +
        esc(state.works.find((w) => w.id === id).title) +
        ' için görüşmeyi ekibimiz yürütecek.</p>' +
        form(
          'request',
          hidden('id', id) +
            '<label>Ekibe notun<textarea name="note" maxlength="800" placeholder="Proje, takvim veya yorumun…"></textarea></label>',
          'Talebi ilet',
        ),
    );
  if (kind === 'changes')
    return modal(
      'Düzeltme iste',
      form(
        'review',
        hidden('id', id) +
          hidden('status', 'changes') +
          '<label>Besteciye not<textarea name="note" maxlength="500" required></textarea></label>',
        'Geri gönder',
      ),
    );
  if (kind === 'settle')
    return modal(
      'Ödemeyi doğrula',
      '<p>Yalnızca tahsilatı doğruladıysan onayla. Bu işlem karttan para çekmez.</p>' +
        form(
          'settle',
          hidden('id', id) + field('Benzersiz dekont referansı', 'receipt'),
          'Ödemeyi onayla',
        ),
    );
  if (me) {
    desk = true;
    render();
    return;
  }
  if (kind === 'forgot')
    return modal(
      'Şifreni mi unuttun?',
      '<p>Hesabının e-posta adresini yaz, sana yeni şifre belirleyebileceğin bir bağlantı gönderelim.</p>' +
        form('forgot', email, 'Bağlantı gönder') +
        '<p>' +
        btn('Girişe dön', 'open', 'login') +
        '</p>',
    );
  if (state.setup) kind = 'staff';
  if (state.closed && kind !== 'login')
    return modal(
      'Başvurular yakında açılıyor',
      '<p>Yeni üyelik şu an alınmıyor. Hesabın varsa giriş yapabilirsin.</p>' +
        btn('Giriş yap', 'open', 'login', '', true),
    );
  if (kind === 'login')
    return modal(
      'Giriş yap',
      form('login', email + password, 'Giriş yap') +
        (state.closed ? '' : '<p>' + btn('Şifremi unuttum', 'open', 'forgot') + '</p>') +
        '<p>İlk kez mi buradasın?</p>' +
        btn('Sanatçı başvurusu', 'open', 'artist') +
        ' ' +
        btn('Besteci kaydı', 'open', 'composer'),
    );
  const intro =
    kind === 'artist'
      ? 'Profilin onaylandıktan sonra kayıtları dinleyebilirsin.'
      : kind === 'staff'
        ? 'İlk yönetici hesabı için terminalde görünen tek kullanımlık kodu gir.'
        : 'Tek eser veya aylık üyelikle çalışabilirsin. Eserler ekip incelemesinden sonra yayımlanır.';
  modal(
    kind === 'artist' ? 'Sanatçı başvurusu' : kind === 'staff' ? 'Yönetici kurulumu' : 'Besteci kaydı',
    '<p>' +
      intro +
      '</p>' +
      form(
        'register',
        hidden('role', kind) +
          (kind === 'staff' ? field('Kurulum kodu', 'setup', 'password') : '') +
          field(kind === 'artist' ? 'Sahne adı' : 'Ad soyad', 'name') +
          field('Telefon', 'phone', 'tel') +
          email +
          (kind === 'artist'
            ? field(
                'Müzik veya sosyal medya profili',
                'profile',
                'url',
                'required placeholder="https://"',
              )
            : '') +
          password,
        kind === 'artist' ? 'Başvuruyu gönder' : 'Hesap oluştur',
      ) +
      (kind === 'staff' ? '' : '<p>' + btn('Zaten üyeyim', 'open', 'login') + '</p>'),
  );
}
function catalog() {
  const can = me?.role === 'artist' && me.status === 'approved';
  const items = (can ? state.works : state.catalog).filter(
    (w) =>
      (!$('genre').value || w.genre === $('genre').value) &&
      tr(w.title + ' ' + w.genre).includes(tr($('q').value)),
  );
  $('state').textContent = items.length
    ? 'Demolar yalnızca onaylı sanatçılara açık.'
    : state.catalog.length
      ? 'Eşleşen eser bulunamadı.'
      : 'Henüz yayımlanmış bir eser yok.';
  $('list').innerHTML = items
    .map(
      (w) =>
        '<div class="row"><div><b>' +
        esc(w.title) +
        '</b><small>' +
        esc(w.genre) +
        '</small></div>' +
        (can
          ? btn('▶ Dinle', 'listen', w.id, '', true)
          : btn(me ? 'Panelim' : 'Dinleme başvurusu', 'open', 'artist')) +
        '</div>',
    )
    .join('');
}
// Ana sayfadaki vitrin: mümkünse dört ayrı türden birer beste.
function picks() {
  const can = me?.role === 'artist' && me.status === 'approved',
    all = can ? state.works : state.catalog,
    first = all.filter((w, i) => all.findIndex((x) => x.genre === w.genre) === i),
    items = [...first, ...all.filter((w) => !first.includes(w))].slice(0, 4);
  $('vitrin').hidden = items.length < 4;
  $('picks').innerHTML = items
    .map(
      (w) =>
        '<article class="disc">' +
        (can ? btn('<i>▶</i>', 'listen', w.id) : btn('<i></i>', 'open', 'artist')).replace(
          '<button',
          '<button aria-label="' + esc(w.title) + (can ? ' · Dinle' : ' · Dinleme başvurusu') + '"',
        ) +
        '<strong>' +
        esc(w.title) +
        '</strong><small>' +
        esc(w.genre) +
        '</small></article>',
    )
    .join('');
}
const vocals = ['Farketmez', 'Kadın', 'Erkek', 'Düet', 'Enstrümantal'];
labels.Farketmez = 'Her vokale uygun';
const opt = (name, title, values) =>
  '<label>' +
  title +
  '<select name="' +
  name +
  '"><option value="">Tümü</option>' +
  values.map((v) => '<option value="' + esc(v) + '">' + esc(labels[v] || v) + '</option>').join('') +
  '</select></label>';
const roleTab = () => tabs[me.role][tab];
const metrics = (items) =>
  '<div class="metrics">' +
  items
    .map(
      ([title, value]) =>
        '<article><small>' + esc(title) + '</small><strong>' + esc(value) + '</strong></article>',
    )
    .join('') +
  '</div>';
const sum = (items, key) => items.reduce((n, w) => n + Number(w[key] || 0), 0);
function summary() {
  if (me.role === 'staff' && state.job !== 'owner') return '<p>' + labels[state.job] + '</p>';
  const w = state.works;
  if (me.role === 'staff')
    return metrics([
      [
        'Tahsil edilen',
        money(
          sum(
            state.orders.filter((o) => o.state === 'paid'),
            'amount',
          ),
        ) === 'Fiyat belirlenmedi'
          ? '₺0'
          : money(
              sum(
                state.orders.filter((o) => o.state === 'paid'),
                'amount',
              ),
            ),
      ],
      ['Aktif aylık üye', state.subscribers],
      ['İncelenecek eser', w.filter((x) => x.status === 'review').length],
      ['Yeni talep', state.requests.filter((r) => r.stage === 'new').length],
    ]);
  if (me.role === 'composer')
    return metrics([
      ['Yayındaki eser', w.filter((x) => x.status === 'published').length],
      ['Dinleme', sum(w, 'plays')],
      ['Favori', sum(w, 'likes')],
      ['Gelen talep', state.leads.length],
    ]);
  return metrics([
    ['Katalog', w.length],
    ['Favoriler', w.filter((x) => x.fav).length],
    ['Listeler', state.lists.length],
    ['Talepler', state.requests.length],
  ]);
}
let queue = [],
  selectedList = '',
  filters = {},
  current = '',
  bars = [],
  controller,
  sequence = [];
Object.assign(labels, {
  starter: 'Başlangıç',
  monthly: 'Profesyonel',
  premium: 'Premium',
  owner: 'Süper yönetici',
  director: 'Müzik direktörü',
  editor: 'Eser editörü',
  sales: 'Satış danışmanı',
  finance: 'Muhasebe',
  support: 'Üye destek',
  open: 'Yayında',
  sent: 'Sanatçıya iletildi',
  declined: 'Uygun bulunmadı',
  priorInstrumental: 'Önceki enstrümantal',
  original: 'Ana kayıt',
  archive: 'Önceki kayıt',
  instrumental: 'Enstrümantal',
});
tabs.artist.push('Sana özel', 'Beste arıyorum', 'Karşılaştır', 'Ses profilim');
tabs.composer.push('İlanlar', 'Taslaklar', 'Arşiv ve hak ediş');
tabs.staff.push('İlan yönetimi', 'Finans', 'Ekip', 'Erişim takibi');
const permissions = [
  'members',
  'music',
  'crm',
  'money',
  'money',
  'money',
  'cms',
  'owner',
  'briefs',
  'money',
  'owner',
  'owner',
];
const allowed = (i) =>
  me.role !== 'staff' || state.job === 'owner' || !!state.permissions?.includes(permissions[i]);
const getWork = (id) => state.works.find((w) => w.id === id);
const dateDay = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10);
const tl = (n) => (n ? money(n) : '₺0');
const input = (label, key, v = '', type = 'text', attrs = '') =>
  field(label, key, type, 'value="' + esc(v) + '" ' + attrs);
const priceField = (label, key) => input(label, key, '', 'number', 'step="0.01" min="0.01" required');
const area = (label, key, value = '', attrs = '') =>
  '<label>' +
  esc(label) +
  '<textarea name="' +
  key +
  '" ' +
  attrs +
  '>' +
  esc(value) +
  '</textarea></label>';
const block = (title, body) =>
  '<article class="block"><h3>' + esc(title) + '</h3>' + body + '</article>';
const grid = (body) => '<div class="grid">' + body + '</div>';
const roleJobs = ['director', 'editor', 'sales', 'finance', 'support'];
const heading = (t, body = '') => '<div class="tools"><h2>' + esc(t) + '</h2>' + body + '</div>';
const noteName = (n) =>
  ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'][n % 12] +
  (Math.floor(n / 12) - 1);
function rangePicker(label, x = {}) {
  return (
    '<fieldset><legend>' +
    label +
    '</legend>' +
    ['low', 'high']
      .map(
        (key, i) =>
          '<label>' +
          (i ? 'En tiz' : 'En pes') +
          '<select name="' +
          key +
          '"><option value="">Belirsiz</option>' +
          Array.from({ length: 61 }, (_, j) => j + 24)
            .map(
              (n) =>
                '<option value="' +
                n +
                '" ' +
                (x[key] === n ? 'selected' : '') +
                '>' +
                noteName(n) +
                '</option>',
            )
            .join('') +
          '</select></label>',
      )
      .join('') +
    '</fieldset>'
  );
}
const fits = (w) =>
  state.profile?.low &&
  state.profile?.high &&
  w.low &&
  w.high &&
  w.low >= state.profile.low &&
  w.high <= state.profile.high;
function briefForm() {
  return form(
    'brief',
    field('İlan başlığı', 'title') +
      field('Tür', 'genre') +
      input('Duygu', 'mood') +
      '<label>Vokal' +
      select('vocal', vocals) +
      '</label>' +
      input('Tempo aralığı', 'tempo', '', 'text', 'placeholder="80–95 BPM"') +
      input('Bütçe aralığı (₺)', 'budget') +
      input('Son gün', 'deadline', '', 'date', 'required min="' + dateDay() + '"') +
      input('Referans eser', 'reference') +
      area('Aradığın besteyi anlat', 'details', '', 'required maxlength="1200"') +
      '<small>İletişim bilgisi ekleme. İlan önce ekip onayına gider.</small>',
    'İncelemeye gönder',
  );
}
function briefs() {
  const artist = me.role === 'artist',
    staff = me.role === 'staff';
  return (
    heading(
      artist ? 'Beste arıyorum' : 'Beste ilanları',
      artist ? btn('＋ İlan oluştur', 'briefbox', '', '', true) : '',
    ) +
    (state.briefs
      .map((b) => {
        const info = [
          b.genre,
          b.mood,
          labels[b.vocal] || b.vocal,
          b.tempo,
          b.budget && b.budget + ' ₺',
          b.deadline,
        ]
          .filter(Boolean)
          .join(' · ');
        const offers = state.pitches.filter((p) => p.brief === b.id);
        let body =
          '<p class="mark">' +
          esc(info) +
          '</p><p>' +
          esc(b.details) +
          '</p><small>' +
          esc(b.reference) +
          '</small>';
        if (staff)
          body +=
            '<div class="buttons">' +
            (b.status !== 'open'
              ? btn('Yayımla', 'moderate', b.id, 'open', true)
              : btn('İlanı kapat', 'moderate', b.id, 'closed')) +
            '</div>';
        for (const p of offers) {
          const w = getWork(p.work);
          if (artist) {
            if (w) body += trackRow(w);
            continue;
          }
          body += line(
            p.title || w?.title || 'Eser',
            labels[p.status],
            staff && p.status === 'pending' && b.status === 'open'
              ? btn('Sanatçıya ilet', 'route', p.id, 'sent', true) +
                  btn('Reddet', 'route', p.id, 'declined')
              : '',
          );
        }
        if (me.role === 'composer') {
          const choices = state.works.filter(
            (w) => w.status === 'published' && !w.reserved && !offers.some((o) => o.work === w.id),
          );
          body += choices.length
            ? form(
                'pitch',
                hidden('id', b.id) +
                  '<label>Yayındaki eserlerinden seç<select name="work">' +
                  choices
                    .map((w) => '<option value="' + w.id + '">' + esc(w.title) + '</option>')
                    .join('') +
                  '</select></label>',
                'Eseri öner',
              )
            : empty('Gönderebileceğin başka bir yayımlanmış eser yok.');
        }
        return block(b.title + ' · ' + labels[b.status], body);
      })
      .join('') || empty('Şimdilik ilan yok.'))
  );
}
let compare = [],
  days = 30;
function discover() {
  const ws = state.works,
    p = state.profile,
    liked = ws.filter((w) => w.fav || state.recent.some((x) => x.work === w.id));
  const score = (w) =>
    (fits(w) ? 8 : 0) +
    (p.genres && tr(p.genres).includes(tr(w.genre)) ? 5 : 0) +
    (p.vocal === w.vocal ? 3 : 0) +
    liked.reduce(
      (a, x) => a + (x.genre === w.genre ? 3 : 0) + (w.mood && x.mood === w.mood ? 1 : 0),
      0,
    );
  const sorted = [...ws].sort((a, b) => score(b) - score(a));
  const last = state.progress.find(
    (x) => getWork(x.work) && x.position > 1 && x.position < x.duration - 2,
  );
  const shelf = (name, arr) =>
    arr.length
      ? heading(name) +
        '<div class="records">' +
        arr
          .slice(0, 4)
          .map(
            (w) =>
              '<article class="disc"><button data-do="listen" data-id="' +
              w.id +
              '" aria-label="Dinle"><i>▶</i></button><strong>' +
              esc(w.title) +
              '</strong><small>' +
              esc(w.genre) +
              (fits(w) ? ' · Sesine uygun' : '') +
              '</small>' +
              btn('İncele', 'details', w.id) +
              '</article>',
          )
          .join('') +
        '</div>'
      : '';
  queue = sorted.map((w) => w.id);
  return (
    '<section class="spot"><div class="eyebrow">KİŞİSEL SEÇKİ</div><h2>Bugün ne söylemek istersin?</h2><p>Ses profiline, favorilerine ve son dinlemelerine göre sıralandı.</p>' +
    (last
      ? btn('▶ Devam et · ' + esc(getWork(last.work).title), 'resume', last.work, '', true)
      : btn('Ses profilini düzenle', 'tab', '9')) +
    '</section>' +
    shelf('Sana özel', sorted) +
    shelf(
      'Editör seçkisi',
      ws.filter((w) => w.featured),
    ) +
    shelf(
      'Öne çıkanlar',
      ws.filter((w) => w.boosted),
    ) +
    shelf('Yeni eklenenler', ws) +
    (!ws.length ? empty('Henüz onaylı bir eser yok.') : '')
  );
}
function workspace() {
  const name = roleTab();
  if (me.role === 'staff' && !allowed(tab)) return empty('Bu alana erişiminiz yok.');
  if (['İlanlar', 'İlan yönetimi', 'Beste arıyorum'].includes(name)) return briefs();
  if (name === 'Sana özel') return discover();
  if (name === 'Ses profilim')
    return form(
      'profile',
      input('Sevdiğin türler', 'genres', state.profile.genres) +
        '<label>Vokal' +
        select('vocal', vocals, state.profile.vocal) +
        '</label>' +
        rangePicker('Rahat söylediğin aralık', state.profile) +
        '<small>Eserin bildirilen en pes ve en tiz notaları aralığına uyduğunda önerilerde öncelik verilir.</small>',
      'Profilimi kaydet',
    );
  if (name === 'Karşılaştır') {
    const arr = compare.map(getWork).filter(Boolean);
    queue = arr.map((w) => w.id);
    return (
      heading('Kısa liste') +
      (arr.length
        ? grid(
            arr
              .map((w) =>
                block(
                  w.title,
                  [
                    ['Tür', w.genre],
                    ['Tempo', w.bpm],
                    ['Ton', w.musical_key],
                    ['Duygu', w.mood],
                    ['Vokal', labels[w.vocal] || w.vocal],
                    ['Ses aralığı', w.low && w.high ? noteName(w.low) + ' – ' + noteName(w.high) : ''],
                    ['Notum', w.note],
                  ]
                    .map(([k, v]) => line(k, esc(v || '—')))
                    .join('') +
                    btn('▶ Dinle', 'listen', w.id) +
                    btn('Çıkar', 'compare', w.id),
                ),
              )
              .join(''),
          )
        : empty('Keşfet bölümünden en fazla üç eser seçebilirsin.'))
    );
  }
  if (name === 'Taslaklar')
    return (
      state.sketches
        .map((x) =>
          line(
            JSON.parse(x.payload).title || 'İsimsiz taslak',
            dateTR(x.created),
            btn('Devam et', 'restore', x.id) + btn('Sil', 'discard', x.id),
          ),
        )
        .join('') || empty('Beste yükle ekranındaki metinleri taslak olarak saklayabilirsin.')
    );
  if (name === 'Arşiv ve hak ediş')
    return (
      heading('Satılan eserler') +
      (state.deals
        .map((x) =>
          line(
            x.title,
            x.share == null ? 'Tahsilat bekleniyor' : tl(x.share),
            x.paid ? 'Ödendi' : 'Bekliyor',
          ),
        )
        .join('') || empty('Tamamlanan satış yok.')) +
      heading('Kayıt geçmişi') +
      state.works
        .map((w) => line(w.title, dateTR(w.created_at), btn('Sürümler', 'archive', w.id)))
        .join('')
    );
  if (name === 'Ekip')
    return (
      heading('Personel', btn('＋ Hesap aç', 'invite', '', '', true)) +
      state.team
        .map((p) =>
          line(
            p.name,
            esc(p.email) + ' · ' + labels[p.job] + (p.second ? ' · Kodlu giriş açık' : ''),
            p.job === 'owner'
              ? 'Tam yetki'
              : form(
                  'teamrole',
                  hidden('id', p.id) +
                    select('job', roleJobs, p.job) +
                    '<label class="check"><input type="checkbox" name="active" ' +
                    (p.status === 'approved' ? 'checked' : '') +
                    '>Etkin</label>',
                  'Kaydet',
                ) + (p.second ? btn('Kodu sıfırla', 'secondreset', p.id) : ''),
          ),
        )
        .join('')
    );
  if (name === 'Erişim takibi')
    return (
      heading('Son 10 dakika') +
      empty(
        'En az 30 ses isteği yapan hesaplar burada görünür. Tarayıcı ön yüklemeleri de sayılabilir.',
      ) +
      state.flags.map((x) => line(x.name, x.hits + ' istek · ' + x.tracks + ' eser')).join('')
    );
  if (name === 'Finans') return finance();
  if (name === 'Talepler' && me.role === 'staff') return crm();
  return null;
}
function crm() {
  return (
    state.requests
      .map((r) => {
        const logs = state.journal.filter((j) => j.request === r.id);
        const meta =
          esc([r.name, r.email, r.phone].join(' · ')) +
          '<br>Besteci · ' +
          esc([r.composer, r.contact, r.composer_phone].join(' · ')) +
          '<br>' +
          esc(r.note);
        return block(
          r.title + ' · ' + (r.sold ? 'Satıldı' : labels[r.stage]),
          '<p>' +
            meta +
            '</p>' +
            (r.offer ? '<p>Teklif · ' + money(r.offer) + '</p>' : '') +
            (r.hold
              ? '<p class="mark">Rezervasyon bitişi · ' +
                dateTR(new Date(r.hold * 1000).toISOString()) +
                '</p>'
              : '') +
            (!r.sold
              ? form(
                  'stage',
                  hidden('id', r.id) +
                    select('stage', ['new', 'contacted', 'negotiating', 'agreed', 'closed'], r.stage),
                  'Durumu kaydet',
                ) +
                '<div class="buttons">' +
                btn('Not ve teklif', 'followbox', r.id) +
                (r.hold
                  ? btn('Rezervasyonu kaldır', 'release', r.id)
                  : r.blocked
                    ? 'Başka talebe rezerve'
                    : r.stage !== 'closed'
                      ? btn('Rezerve et', 'holdbox', r.id)
                      : '') +
                (r.stage === 'agreed' ? btn('Satışı tamamla', 'sale', r.id, '', true) : '') +
                '</div>'
              : '') +
            logs
              .map((j) =>
                line(
                  j.body,
                  esc(j.agent_name) +
                    ' · ' +
                    dateTR(j.created) +
                    (j.next_day ? ' · Takip ' + esc(j.next_day) : ''),
                ),
              )
              .join(''),
        );
      })
      .join('') || empty('Henüz talep gelmedi.')
  );
}
function ledger() {
  const day = (t) =>
    new Date(new Date(t.replace(' ', 'T') + 'Z').getTime() + 10800000).toISOString().slice(0, 10);
  const cutoff = new Date(Date.now() + 10800000 - (days - 1) * 86400000).toISOString().slice(0, 10);
  return [
    ...state.orders
      .filter((o) => o.paid_at)
      .map((o) => [day(o.paid_at), 'Paket', o.email, o.amount, 0]),
    ...state.deals
      .filter((x) => x.collected)
      .map((x) => [day(x.collected), 'Satış', x.title, x.amount, x.share]),
    ...state.expenses.map((e) => [day(e.created), 'Gider', e.body, 0, e.amount]),
  ]
    .filter((r) => r[0] >= cutoff)
    .sort((a, b) => b[0].localeCompare(a[0]));
}
function finance() {
  const rows = ledger(),
    income = sum(rows, 3),
    cost = sum(rows, 4);
  return (
    '<div class="tools"><div class="buttons">' +
    [1, 7, 30, 365]
      .map((d) => btn(d === 1 ? 'Bugün' : d + ' gün', 'days', String(d), '', days === d))
      .join('') +
    '</div><div class="buttons">' +
    btn('Gider gir', 'expensebox') +
    btn('Excel CSV', 'csv') +
    btn('Yazdır / PDF', 'print') +
    '</div></div>' +
    metrics([
      ['Tahsilat', tl(income)],
      ['Hak ediş ve gider', tl(cost)],
      ['Vergi öncesi fark', tl(income - cost)],
      ['Bekleyen ödemeler', state.orders.filter((x) => x.state === 'waiting').length],
    ]) +
    heading('Dönem hareketleri') +
    (rows.map((r) => line(r[2], r[0] + ' · ' + r[1], tl(r[3] - r[4]))).join('') ||
      empty('Bu dönemde kayıt yok.')) +
    heading('Eser satışları') +
    state.deals
      .map((d) =>
        line(
          d.title,
          esc(d.composer) + (d.collected ? ' · ' + tl(d.amount) + ' / Hak ediş ' + tl(d.share) : ''),
          !d.collected
            ? btn('Tahsilat kaydet', 'collectbox', d.work)
            : d.paid
              ? 'Hak ediş ödendi'
              : btn('Ödendi işaretle', 'payout', d.work),
        ),
      )
      .join('') +
    heading('Paket bitiş tarihleri') +
    state.renewals
      .map((x) =>
        line(
          x.email,
          labels[x.tier || 'monthly'] + ' · ' + dateTR(new Date(x.ends_at * 1000).toISOString()),
        ),
      )
      .join('')
  );
}
function csv() {
  const data = [
    ['Gün', 'Tür', 'Açıklama', 'Tahsilat TL', 'Hak ediş ve gider TL'],
    ...ledger().map((r) => [
      ...r.slice(0, 3),
      ...r.slice(3).map((n) => (n / 100).toFixed(2).replace('.', ',')),
    ]),
  ]
    .map((r) =>
      r
        .map(
          (x) =>
            '"' +
            String(x)
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(';'),
    )
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + data], { type: 'text/csv' }));
  a.download = 'BF-' + dateDay() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function deepStats() {
  return (
    heading('Dinleyici davranışı') +
    empty(
      'Süreler oynatıcıdan alınan yaklaşık değerlerdir. Oranlar dinleyici başına toplam süreyi esas alır.',
    ) +
    state.works
      .map((w) =>
        line(
          w.title,
          [
            w.listeners + ' dinleyici',
            Math.round(w.avgtime) + ' sn ortalama',
            '%' + Math.round(100 * w.completion) + ' dinleme',
            '%' + Math.round((100 * w.likes) / (w.listeners || 1)) + ' favori',
            w.sold ? 'Satıldı' : w.leads + ' talep',
          ].join(' · '),
        ),
      )
      .join('')
  );
}
function archive(w) {
  return modal(
    'Kayıt geçmişi',
    '<p>' +
      esc(w.title) +
      '</p>' +
      (w.contract ? '<a download href="/api/contract/' + w.id + '">Sözleşme PDF ↓</a>' : '') +
      '<p>Beklenti · ' +
      (w.asking ? money(w.asking) : 'Belirtilmedi') +
      '</p><p class="lyrics">' +
      esc(w.shares) +
      '</p>' +
      w.versions
        .map((v) =>
          line(
            labels[v.label],
            dateTR(v.created) + '<br>SHA-256 · ' + esc(v.digest),
            me.role === 'staff' ? btn('Dinle', 'version', w.id, v.id) : '',
          ),
        )
        .join(''),
  );
}

function trackRow(w, sub = '') {
  return line(
    w.title,
    esc(
      [w.genre, w.mood, w.musical_key, w.bpm && w.bpm + ' BPM', labels[w.vocal] || w.vocal, sub]
        .filter(Boolean)
        .join(' · '),
    ),
    btn('▶ Dinle', 'listen', w.id, '', true) +
      btn(w.fav ? '♥ Favori' : '♡ Favori', 'favorite', w.id) +
      btn('＋ Liste', 'add', w.id) +
      btn('Detay', 'details', w.id) +
      btn(w.note ? 'Notum' : 'Not', 'noteform', w.id) +
      btn(compare.includes(w.id) ? '✓ Seçildi' : 'Karşılaştır', 'compare', w.id) +
      (w.instrumental ? btn('Enstrümantal', 'version', w.id, w.instrumental) : '') +
      (w.reserved ? '<small>Rezerve</small>' : btn('Talep et', 'request', w.id)),
  );
}
function artistArea() {
  const dest = $('panel');
  if (tab === 2) {
    dest.innerHTML =
      state.requests.map((r) => line(r.title, esc(r.note), labels[r.stage])).join('') ||
      empty('Henüz talep göndermedin.');
    return;
  }
  if (tab === 3) {
    const l = state.lists.find((l) => l.id === selectedList) || state.lists[0];
    queue = l?.ids || [];
    dest.innerHTML =
      '<div class="tools">' +
      btn('＋ Liste oluştur', 'newlist', '', '', true) +
      '<small>Listelerin sana özeldir.</small></div><div class="shelves">' +
      state.lists
        .map((x) => btn(esc(x.title) + ' · ' + x.ids.length, 'choose', x.id, '', x === l))
        .join('') +
      '</div>' +
      (l
        ? '<div class="tools"><h2>' +
          esc(l.title) +
          '</h2>' +
          btn('Listeyi sil', 'dellist', l.id) +
          '</div>' +
          (l.ids.map((id) => trackRow(state.works.find((w) => w.id === id))).join('') ||
            empty('Keşfet sekmesinden listeye eser ekleyebilirsin.'))
        : empty('Örneğin “Yeni albüm” adında bir liste oluştur.'));
    return;
  }
  if (tab === 4) {
    queue = state.recent.map((r) => r.work);
    dest.innerHTML =
      state.recent
        .map((r) =>
          trackRow(
            state.works.find((w) => w.id === r.work),
            dateTR(r.played),
          ),
        )
        .join('') || empty('Dinlediğin kayıtlar burada görünecek.');
    return;
  }
  const options = (key) => [...new Set(state.works.map((w) => w[key]).filter(Boolean))];
  dest.innerHTML =
    '<div class="facets" id="facets">' +
    field('Arama', 'q', 'search', 'placeholder="Örn. yavaş pop"') +
    btn('Filtreler', 'facets') +
    opt('genre', 'Tür', options('genre')) +
    opt('mood', 'Duygu', options('mood')) +
    opt('musical_key', 'Ton', options('musical_key')) +
    opt('vocal', 'Vokal', vocals) +
    field('Min. BPM', 'min', 'number', 'min="1" max="400"') +
    field('Maks. BPM', 'max', 'number', 'min="1" max="400"') +
    btn('Temizle', 'clear') +
    '</div><p id="result"></p><div id="tracks"></div>';
  openFacets(Object.entries(filters).some(([k, v]) => k !== 'q' && v));
  for (const el of $('facets').querySelectorAll('[name]')) {
    el.value = filters[el.name] || '';
    el.oninput = () => {
      filters[el.name] = el.value;
      tracks();
    };
  }
  tracks();
}
function openFacets(open) {
  $('facets').classList.toggle('open', open);
  $('facets').querySelector('[data-do=facets]').setAttribute('aria-expanded', open);
}
function tracks() {
  const f = filters,
    items = state.works.filter(
      (w) =>
        (!tab || w.fav) &&
        matches(w, f.q) &&
        ['genre', 'mood', 'musical_key', 'vocal'].every(
          (k) =>
            !f[k] ||
            w[k] === f[k] ||
            (k === 'vocal' && w.vocal === 'Farketmez' && ['Erkek', 'Kadın'].includes(f[k])),
        ) &&
        (!f.min || w.bpm >= +f.min) &&
        (!f.max || (w.bpm && w.bpm <= +f.max)),
    );
  queue = items.map((w) => w.id);
  $('result').textContent = items.length + ' eser';
  $('tracks').innerHTML =
    items.map((w) => trackRow(w)).join('') || empty('Bu seçimde eser bulunamadı.');
}
function draw() {
  const c = $('wave'),
    ctx = c.getContext('2d'),
    ratio = audio.currentTime / audio.duration || 0;
  ctx.clearRect(0, 0, c.width, c.height);
  bars.forEach((b, i) => {
    ctx.fillStyle = i / bars.length < ratio ? '#ff668e' : '#95838c';
    ctx.fillRect(i * 6, 40 - b, 4, 2 * b);
  });
  $('seek').value = Math.floor(ratio * 1000);
}
async function waveform(url, signal) {
  const bytes = await (await fetch(url, { signal })).arrayBuffer();
  const ctx = new OfflineAudioContext(1, 1, 11025);
  const decoded = await ctx.decodeAudioData(bytes);
  if (signal.aborted) return;
  const data = decoded.getChannelData(0);
  const levels = Array.from({ length: 140 }, (_, i) => {
    let peak = 0;
    for (let j = Math.floor((i * data.length) / 140); j < ((i + 1) * data.length) / 140; j += 3)
      peak = Math.max(peak, Math.abs(data[j]));
    return peak;
  });
  const max = Math.max(0.001, ...levels);
  bars = levels.map((v) => 2 + (36 * v) / max);
  draw();
}
async function listen(id, keep = false, version = '') {
  savePosition();
  const w = state.works.find((x) => x.id === id);
  if (!w) return;
  if (!keep) sequence = queue.includes(id) ? [...queue] : [id];
  current = id;
  controller?.abort();
  controller = new AbortController();
  bars = [];
  draw();
  $('track').textContent = w.title;
  $('player').hidden = false;
  const url = 'ses/' + id + '.wav';
  audio.src = url;
  await audio.play();
  if (current !== id) return;
  waveform(url, controller.signal).catch(() => {});
  if (me.role === 'artist') {
    await api('play', { id });
    if (!state.recent) return;
    state.recent = [
      { work: id, played: new Date().toISOString() },
      ...state.recent.filter((r) => r.work !== id),
    ];
  }
}
function step(n) {
  const i = sequence.indexOf(current) + n;
  if (sequence[i]) listen(sequence[i], true).catch(showError);
  else toast('Sıra burada bitiyor.');
}
audio.ontimeupdate = () => {
  draw();
  syncLyric();
};
audio.onended = () => {
  if (sequence.indexOf(current) < sequence.length - 1) step(1);
};
$('seek').oninput = () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = (audio.duration * $('seek').value) / 1000;
};
const dateTR = (t) =>
  new Date(t.includes('T') ? t : t.replace(' ', 'T') + 'Z').toLocaleString('tr-TR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Istanbul',
  });
let monthly = false;
function chart() {
  const end = new Date(Date.now() + 10800000),
    points = [];
  for (let i = monthly ? 11 : 13; i >= 0; i--) {
    const d = new Date(end);
    if (monthly) {
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() - i);
    } else d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, monthly ? 7 : 10),
      n = sum(
        state.stats.filter((r) => r.day.startsWith(key)),
        'n',
      );
    points.push({ n, key });
  }
  const max = Math.max(1, ...points.map((p) => p.n));
  return (
    '<div class="tools"><h2>Dinlemeler</h2>' +
    btn(monthly ? 'Günlük görünüm' : 'Aylık görünüm', 'period') +
    '</div><div class="chart">' +
    points
      .map((p) =>
        '<div title="' +
        p.key +
        '"><b>' +
        p.n +
        '</b><svg viewBox="0 0 25 100" preserveAspectRatio="none"><rect x="1" y="' +
        (99 - (96 * p.n) / max) +
        '" width="23" height="' +
        (1 + (96 * p.n) / max) +
        '" rx="2"/></svg><small>' +
        monthly
          ? p.key.slice(5)
          : p.key.slice(8) + '.' + p.key.slice(5, 7) + '</small></div>',
      )
      .join('') +
    '</div><small>' +
    (monthly ? 'Son 12 ay' : 'Son 14 gün') +
    ' · Aynı sanatçının 30 saniye içindeki tekrarları tek dinleme sayılır.</small>'
  );
}
function details(id) {
  const w = state.works.find((x) => x.id === id);
  const similar = state.works
    .filter((x) => x.id !== id)
    .map((x) => [
      x,
      (x.genre === w.genre ? 4 : 0) +
        (x.mood && x.mood === w.mood ? 2 : 0) +
        (x.bpm && w.bpm && Math.abs(x.bpm - w.bpm) <= 12 ? 1 : 0),
    ])
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  modal(
    w.title,
    '<p>' +
      esc([w.genre, labels[w.vocal] || w.vocal].join(' · ')) +
      '</p>' +
      (me.role !== 'artist'
        ? '<p>Söz · ' +
          esc(w.writer || '—') +
          '<br>Müzik · ' +
          esc(w.music || '—') +
          '<br>Yükleme · ' +
          dateTR(w.created_at) +
          '</p>' +
          (w.proof ? '<a href="/api/proof/' + w.id + '" download>Eser belgesini indir ↓</a>' : '')
        : '') +
      '<h3>Şarkı sözleri</h3><p class="lyrics">' +
      esc(w.lyrics || 'Söz eklenmemiş.') +
      '</p>' +
      (me.role === 'artist' && similar.length
        ? '<h3>Benzer besteler</h3>' +
          similar.map(([x]) => line(x.title, esc(x.genre), btn('▶ Dinle', 'listen', x.id))).join('')
        : ''),
  );
}
function extendedPanel() {
  const view = roleTab(),
    dest = $('panel');
  if (view === 'Bildirimler') {
    dest.innerHTML =
      btn('Tümünü okundu işaretle', 'seen') +
      (state.alerts.map((n) => line((n.seen ? '' : '● ') + n.body, dateTR(n.created))).join('') ||
        empty('Yeni bildirim yok.'));
    return true;
  }
  if (view === 'Performans' || view === 'Raporlar') {
    dest.innerHTML =
      chart() +
      deepStats() +
      '<h2>Eser bazında</h2>' +
      state.works
        .map((w) =>
          line(w.title, w.plays + ' dinleme · ' + w.likes + ' favori · ' + w.leads + ' talep'),
        )
        .join('');
    if (me.role === 'staff')
      dest.innerHTML +=
        '<h2>İşlem geçmişi</h2>' +
        state.history
          .map((h) =>
            line(
              {
                member: 'Üye yönetimi',
                stage: 'Görüşme',
                review: 'Eser inceleme',
                plan: 'Paket düzenleme',
                sale: 'Satış',
                broadcast: 'Duyuru',
                coupon: 'Kupon',
                expire: 'Kupon kapatma',
                secondconfirm: 'Kodlu giriş açıldı',
                secondoff: 'Kodlu giriş kapatıldı',
                secondreset: 'Kodlu giriş sıfırlandı',
                settle: 'Ödeme',
                site: 'Site içeriği',
              }[h.action] || h.action,
              dateTR(h.created),
            ),
          )
          .join('');
    return true;
  }
  if (view === 'Gelen talepler') {
    dest.innerHTML =
      state.leads.map((r) => line(r.title, dateTR(r.created_at), labels[r.stage])).join('') ||
      empty('Henüz bir talep yok.');
    return true;
  }
  if (view === 'Kampanyalar') {
    dest.innerHTML =
      '<div class="grid"><article><h3>İndirim kodu</h3>' +
      form(
        'coupon',
        field('Kod', 'code', 'text', 'required pattern="[A-Za-z0-9_]{3,24}"') +
          field('İndirim (%)', 'discount', 'number', 'min="1" max="99" required') +
          field('Son gün', 'until', 'date'),
        'Kaydet',
      ) +
      '</article><article><h3>Kuponlar</h3>' +
      state.coupons
        .map((c) =>
          line(
            c.code,
            '%' + c.discount + ' · ' + c.until_day,
            c.active ? btn('Kapat', 'expire', c.code) : 'Kapalı',
          ),
        )
        .join('') +
      '</article></div>';
    return true;
  }
  if (view === 'Site ve duyuru') {
    const s = state.site;
    dest.innerHTML =
      '<div class="grid"><article><h3>Ana sayfa</h3>' +
      form(
        'site',
        field('Başlık', 'headline', 'text', 'required maxlength="52" value="' + esc(s.headline) + '"') +
          '<label>Açıklama<textarea required maxlength="180" name="sub">' +
          esc(s.sub) +
          '</textarea></label>' +
          field('Duyuru şeridi', 'banner', 'text', 'maxlength="140" value="' + esc(s.banner) + '"'),
        'Ana sayfayı güncelle',
      ) +
      '</article><article><h3>Panel bildirimi</h3>' +
      form(
        'broadcast',
        '<label>Alıcılar' +
          select('group', ['all', 'artist', 'composer']) +
          '</label><label>Mesaj<textarea name="body" required maxlength="500"></textarea></label>',
        'Bildirimi gönder',
      ) +
      '</article></div>';
    return true;
  }
  return false;
}
labels.all = 'Tüm üyeler';
function upload(w = {}) {
  return form(
    'upload',
    (w.id
      ? hidden('id', w.id)
      : '<label>Yükleme şekli' +
        select('package', state.credit ? ['monthly', 'single'] : ['single']) +
        '</label>') +
      field('Eser adı', 'title', 'text', 'required maxlength="120" value="' + esc(w.title) + '"') +
      field('Müzik türü', 'genre', 'text', 'required maxlength="48" value="' + esc(w.genre) + '"') +
      field('Duygu', 'mood', 'text', 'maxlength="50" value="' + esc(w.mood) + '"') +
      field('Tempo (BPM)', 'bpm', 'number', 'min="1" max="400" value="' + esc(w.bpm) + '"') +
      field('Ton', 'key', 'text', 'maxlength="16" value="' + esc(w.musical_key) + '"') +
      '<label>Vokal' +
      select('vocal', ['Farketmez', ...vocals.slice(1)], w.vocal) +
      '</label>' +
      field('Söz yazarı', 'writer', 'text', 'maxlength="160" value="' + esc(w.writer) + '"') +
      field('Besteci', 'music', 'text', 'maxlength="160" value="' + esc(w.music || me.name) + '"') +
      '<label>Şarkı sözleri<textarea name="lyrics" maxlength="12000">' +
      esc(w.lyrics) +
      '</textarea></label>' +
      rangePicker('Eserin vokal aralığı', w) +
      input(
        'Satış beklentisi (₺)',
        'asking',
        w.asking ? w.asking / 100 : '',
        'number',
        'step="0.01" min="0.01"',
      ) +
      area(
        'Hak sahipleri · her satırda isim | yüzde',
        'shares',
        w.shares,
        'placeholder="Deniz | 60&#10;Ekin | 40"',
      ) +
      field('Sözleşme · PDF, 5 MB', 'contract', 'file', 'accept=".pdf"') +
      field('Enstrümantal sürüm · 32 MB', 'instrumental', 'file', 'accept=".wav,.mp3"') +
      field('Eser sahipliği belgesi · PDF, en fazla 5 MB', 'proof', 'file', 'accept=".pdf"') +
      field('Demo · MP3 veya WAV · en fazla 32 MB', 'file', 'file', 'required accept=".mp3,.wav"') +
      (state.marked ? '<small>Filigran açık · Yalnız 16 bit PCM WAV yükleyin.</small>' : '') +
      (state.localAI ? btn('Yerel modelle söz, tür ve duygu öner', 'localai') : '') +
      btn('Tempo ve ton tahmini', 'analyse') +
      (w.id ? '' : btn('Metni taslak kaydet', 'sketch')) +
      '<small>Şarkı sözlerine [00:12] biçiminde zaman ekleyebilirsin. Taslakta dosyalar saklanmaz.</small>' +
      '<label class="check"><input type="checkbox" required name="rights" value="yes">Bu eseri paylaşma yetkim var.</label>',
    'İncelemeye gönder',
  );
}
function orders(staff) {
  return (
    state.orders
      .map((o) =>
        line(
          o.title || labels[o.tier || o.code],
          esc(
            [o.email, money(o.amount), o.coupon, labels[o.state], dateTR(o.created)]
              .filter(Boolean)
              .join(' · '),
          ),
          staff && o.state === 'waiting'
            ? btn('Dekont doğrula', 'settle', o.id) + btn('İptal', 'cancel', o.id)
            : '',
        ),
      )
      .join('') || empty('Henüz ödeme talebi yok.')
  );
}
function panel() {
  renderSection();
  if (
    me.status !== 'approved' ||
    !((me.role === 'staff' && tab <= 3) || (me.role === 'composer' && tab === 0))
  )
    return;
  const rows = Array.from(
    $('panel').querySelectorAll(tab === 2 && me.role === 'staff' ? ':scope > .block' : '.line'),
  );
  if (!rows.length) return;
  $('panel').insertAdjacentHTML(
    'afterbegin',
    '<div class="tools browse"><input type="search" placeholder="Bu bölümde ara…" aria-label="Bu bölümde ara" id="lookup"><small id="total"></small></div>',
  );
  const apply = () => {
    const q = tr($('lookup').value);
    let count = 0;
    for (const row of rows) {
      const data =
        row.textContent + ' ' + (row.querySelector('select')?.selectedOptions[0]?.textContent || '');
      row.hidden = !tr(data).includes(q);
      if (!row.hidden) count++;
    }
    $('total').textContent = count + ' kayıt';
  };
  $('lookup').oninput = apply;
  apply();
}
function renderSection() {
  const content = $('panel');
  if (me.status === 'secondstep') {
    content.innerHTML =
      '<h2>Önce girişini koru</h2><p>Panelde üyelerin bilgileri ve yayımlanmamış eserler var. Bu yüzden ekip girişinde şifrenin yanında telefondan kod isteniyor. Kurulum bir kez yapılır.</p><div class="buttons">' +
      btn('Kodlu girişi kur', 'secondbox', '', '', true) +
      '</div>';
    return;
  }
  if (me.verified === 0 && ['unverified', 'pending'].includes(me.status)) {
    content.innerHTML =
      '<h2>E-postanı doğrula</h2><p>Kayıt olurken yazdığın adrese bir bağlantı gönderdik. 24 saat geçerli. Gelmediyse istenmeyen klasörüne bak.</p>' +
      (me.role === 'artist'
        ? '<p>Doğruladıktan sonra ekibimiz başvurunu inceler. Onaylandığında dinlemeye başlayabilirsin.</p>'
        : '<p>Doğruladıktan sonra beste yüklemeye başlayabilirsin.</p>') +
      '<div class="buttons">' +
      btn('Bağlantıyı yeniden gönder', 'resend', '', '', true) +
      btn('Doğruladım, yenile', 'refresh') +
      '</div>';
    return;
  }
  if (me.status !== 'approved') {
    content.innerHTML =
      '<h2>' +
      labels[me.status] +
      '</h2><p>Dinleme erişimi yalnızca onaylı sanatçı hesaplarında açılır.</p>' +
      btn('Durumu yenile', 'refresh');
    return;
  }
  const screen = workspace();
  if (screen !== null) {
    content.innerHTML = screen;
    return;
  }
  if (extendedPanel()) return;
  if (me.role === 'artist') return artistArea();
  if (me.role === 'composer') {
    if (tab === 1)
      content.innerHTML = '<p>Ekibimiz onaylamadan eserin katalogda görünmez.</p>' + upload();
    else if (tab === 2)
      content.innerHTML =
        '<p>Kalan aylık yükleme hakkı · ' +
        state.credit +
        '</p>' +
        state.passes
          .map(
            (p) =>
              '<p>' +
              p.remaining +
              ' hak · Bitiş ' +
              dateTR(new Date(p.ends_at * 1000).toISOString()) +
              '</p>',
          )
          .join('') +
        '<div class="grid">' +
        state.plans
          .map(
            (p) =>
              '<article><h3>' +
              labels[p.code] +
              '</h3><p>' +
              (p.enabled ? money(p.price_kurus) + ' · ' + p.quota + ' eser' : 'Fiyatlandırma kapalı') +
              '</p>' +
              (p.code !== 'single' && p.enabled
                ? btn('Üyelik talep et', 'order', '', p.code)
                : '<small>' +
                  (p.code === 'single'
                    ? 'Ödeme talebi onaylı eserin yanından açılır.'
                    : '30 günlük yükleme hakkı.') +
                  '</small>') +
              '</article>',
          )
          .join('') +
        '</div><h2>Ödeme talepleri</h2>' +
        orders(false);
    else
      content.innerHTML =
        state.works
          .map((w) =>
            line(
              w.title,
              esc([w.genre, labels[w.package], w.review_note].filter(Boolean).join(' · ')),
              btn('Detay', 'details', w.id) +
                btn('Arşiv', 'archive', w.id) +
                (w.status === 'published'
                  ? btn(w.boosted ? 'Öne çıktı' : 'Öne çıkar', 'boost', w.id)
                  : '') +
                (w.sold ? 'Satıldı' : labels[w.status]) +
                (w.status === 'changes'
                  ? btn('Düzelt', 'edit', w.id)
                  : w.status === 'draft'
                    ? btn('Ödeme talebi oluştur', 'order', w.id)
                    : ''),
            ),
          )
          .join('') || empty('Henüz eser yüklemedin.') + btn('İlk besteni yükle', 'tab', '1', '', true);
    return;
  }
  if (tab === 0)
    content.innerHTML =
      state.people
        .map((p) =>
          line(
            p.name,
            esc([labels[p.role], labels[p.status], p.verified ? '' : labels.unverified, p.email, p.phone]
                .filter(Boolean)
                .join(' · ')) +
              (p.profile_url
                ? ' · <a target="_blank" rel="noopener noreferrer" href="' +
                  esc(p.profile_url) +
                  '">Profili incele ↗</a>'
                : ''),
            p.status === 'approved'
              ? btn('Askıya al', 'member', p.id, 'suspended')
              : btn('Onayla', 'member', p.id, 'approved', true) +
                  btn('Reddet', 'member', p.id, 'rejected'),
          ),
        )
        .join('') || empty('Henüz başvuru yok.');
  if (tab === 1)
    content.innerHTML =
      state.works
        .map((w) =>
          line(
            w.title,
            esc(
              [
                w.priority ? 'Öncelikli' : '',
                w.name,
                w.genre,
                w.sold ? 'Satıldı' : labels[w.status],
                labels[w.package],
              ].join(' · '),
            ),
            btn('Detay', 'details', w.id) +
              btn('▶ İncele', 'listen', w.id) +
              btn('Arşiv', 'archive', w.id) +
              (w.status === 'published'
                ? btn(w.featured ? 'Seçkiden çıkar' : 'Seçkiye ekle', 'feature', w.id)
                : '') +
              (w.sold
                ? 'Satıldı'
                : w.status === 'published'
                  ? btn('Yayından kaldır', 'review', w.id, 'withdrawn')
                  : ['review', 'withdrawn'].includes(w.status)
                    ? btn('Onayla', 'review', w.id, 'published', true) +
                      btn('Düzeltme iste', 'changes', w.id)
                    : ''),
          ),
        )
        .join('') || empty('İncelenecek eser yok.');
  if (tab === 2)
    content.innerHTML =
      state.requests
        .map((r) =>
          line(
            r.title,
            'Sanatçı · ' +
              esc([r.name, r.phone, r.email].join(' · ')) +
              '<br>Besteci · ' +
              esc([r.composer, r.composer_phone, r.contact].join(' · ')) +
              '<br>' +
              esc(r.note),
            r.sold
              ? 'Satıldı'
              : (r.stage === 'agreed' ? btn('Satışı tamamla', 'sale', r.id) : '') +
                  form(
                    'stage',
                    hidden('id', r.id) +
                      select('stage', ['new', 'contacted', 'negotiating', 'agreed', 'closed'], r.stage),
                    'Durumu kaydet',
                  ),
          ),
        )
        .join('') || empty('Görüşme talebi yok.');
  if (tab === 3) content.innerHTML = orders(true);
  if (tab === 4)
    content.innerHTML =
      '<p>Fiyatları etkinleştirdiğinde manuel ödeme talepleri açılır. Otomatik tahsilat yapılmaz.</p><div class="grid">' +
      state.plans
        .map(
          (p) =>
            '<article><h3>' +
            labels[p.code] +
            '</h3>' +
            form(
              'plan',
              hidden('code', p.code) +
                field(
                  'Fiyat (₺)',
                  'price',
                  'number',
                  'step="0.01" min="0.01" required value="' +
                    (p.price_kurus ? p.price_kurus / 100 : '') +
                    '"',
                ) +
                (p.code !== 'single'
                  ? field(
                      '30 günlük kota',
                      'quota',
                      'number',
                      'min="1" max="1000" required value="' + (p.quota || '') + '"',
                    )
                  : '') +
                '<label class="check"><input type="checkbox" name="enabled" ' +
                (p.enabled ? 'checked' : '') +
                '>Talepleri aç</label>',
              'Kaydet',
            ) +
            '</article>',
        )
        .join('') +
      '</div>';
}
function render() {
  me = state.me;
  const hero = document.querySelector('.hero h1');
  hero.textContent = state.site.headline.replace(/\.$/, '');
  const dot = document.createElement('span');
  dot.textContent = '.';
  hero.append(dot);
  document.querySelector('.hero p').textContent = state.site.sub;
  $('banner').hidden = !state.site.banner;
  $('banner').textContent = state.site.banner;
  if (current && !state.works?.some((w) => w.id === current)) stop();
  desk = !!(desk && me);
  document.body.classList.toggle('inside', desk);
  if (desk && !allowed(tab)) tab = tabs[me.role].findIndex((_, i) => allowed(i));
  $('home').hidden = desk;
  $('desk').hidden = !desk;
  $('account').innerHTML = me
    ? btn(desk ? 'Ana sayfa' : 'Panelim', 'desk')
    : btn(state.setup ? 'İlk kurulum' : 'Giriş yap', 'open', 'login');
  $('genre').innerHTML =
    '<option value="">Tüm türler</option>' +
    [...new Set(state.catalog.map((w) => w.genre))]
      .map((g) => '<option>' + esc(g) + '</option>')
      .join('');
  catalog();
  picks();
  if (!desk) {
    $('desk').innerHTML = '';
    return;
  }
  $('desk').innerHTML =
    '<div class="tools"><div class="eyebrow">' +
    labels[me.role].toLocaleUpperCase('tr') +
    ' PANELİ' +
    (me.role === 'artist' && me.status === 'approved' ? '　✓ Onaylı sanatçı' : '') +
    '</div><div class="buttons">' +
    (me.role !== 'staff' && me.status === 'approved'
      ? btn('Bildirimler · ' + state.alerts.filter((x) => !x.seen).length, 'tab', '5')
      : '') +
    btn('Yenile', 'refresh') +
    (me.role === 'staff' && !state.closed && me.status === 'approved'
      ? btn('Kodlu giriş' + (me.second ? ' ✓' : ''), 'secondbox')
      : '') +
    btn('Şifre', 'password') +
    btn('Çıkış', 'logout') +
    '</div></div><h1>' +
    esc(me.name) +
    '</h1>' +
    (me.status === 'approved'
      ? summary() +
        '<div class="tabs"><div class="eyebrow">ÇALIŞMA ALANI</div>' +
        tabs[me.role]
          .map((t, i) =>
            !allowed(i)
              ? ''
              : '<button data-do="tab" data-id="' +
                i +
                '" class="' +
                (tab === i ? 'active' : '') +
                '"> ' +
                t +
                (t === 'Bildirimler' && state.alerts.some((a) => !a.seen) ? ' ●' : '') +
                '</button>',
          )
          .join('') +
        '</div>'
      : '') +
    '<div id="panel"></div>';
  const strip = document.querySelector('.tabs'),
    active = strip?.querySelector('.active');
  if (active) strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  panel();
}
async function refresh(first = false) {
  state = await api('state');
  if (first) {
    desk = !!state.me;
    if (state.me?.role === 'artist') tab = 6;
  }
  render();
}
async function send(op, b) {
  if (op === 'logincode') {
    b = { ...pendingLogin, code: b.code };
    op = 'login';
  }
  let data;
  try {
    data = await api(op, b);
  } catch (e) {
    if (op !== 'login' || e.step !== 'code' || b.code) throw e;
    pendingLogin = b;
    return modal(
      'Telefonundaki kodu yaz',
      '<p>Doğrulama uygulamasında Beste Fabrikası satırındaki kodu gir. Telefonun yanında değilse yedek kodlarından birini kullanabilirsin.</p>' +
        form('logincode', codeField.replace('Uygulamadaki 6 haneli kod', 'Kod'), 'Giriş yap'),
    );
  }
  pendingLogin = null;
  if (['secondstart', 'secondconfirm'].includes(op)) {
    if (op === 'secondconfirm') await refresh();
    return secondReply(op, data);
  }
  $('modal').close();
  if (op === 'forgot')
    return modal(
      'E-postanı kontrol et',
      '<p>' +
        esc(b.email) +
        ' adresiyle açılmış bir hesap varsa bağlantıyı gönderdik. 30 dakika geçerli. Birkaç dakika içinde gelmezse istenmeyen klasörüne de bak.</p>',
    );
  if (op === 'reset') {
    desk = false;
    stop();
    await refresh();
    return modal(
      'Şifren değişti',
      '<p>Artık yeni şifrenle giriş yapabilirsin.</p>' + btn('Giriş yap', 'open', 'login', '', true),
    );
  }
  if (['register', 'login', 'logout', 'upload'].includes(op)) {
    filters = {};
    selectedList = '';
    compare = [];
    tab = 0;
    desk = op !== 'logout';
    stop();
  }
  await refresh();
  if (op === 'login' && me?.role === 'artist' && me.status === 'approved') {
    tab = 6;
    render();
  }
  if (['review', 'sale'].includes(op)) stop();
  toast(
    {
      register: me?.verified === 0 ? 'Doğrulama e-postası gönderildi.' : 'Hesabın oluşturuldu.',
      resend: 'Doğrulama e-postası yeniden gönderildi.',
      password: 'Şifren değişti.',
      secondoff: 'Kodlu giriş kapatıldı.',
      secondreset: 'Kodlu giriş sıfırlandı. Üye yeniden kuracak.',
      login: 'Hoş geldin.',
      logout: 'Çıkış yapıldı.',
      upload: 'Eser incelemeye gönderildi.',
      request: 'Talebin ekibe ulaştı.',
      order: 'Ödeme talebi oluşturuldu. Tahsilat yapılmadı.',
    }[op] || 'Kaydedildi.',
  );
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('button,a');
  if (!el) return;
  const { do: op, open, id, value } = el.dataset;
  try {
    if (['#katalog', '#home'].includes(el.getAttribute('href'))) {
      desk = false;
      render();
      return;
    }
    if (open) return openBox(open);
    if (!op) return;
    if (op === 'briefbox') return modal('Beste arıyorum', briefForm());
    if (op === 'noteform')
      return modal(
        'Özel notum',
        form(
          'note',
          hidden('id', id) + area('Yalnızca sen görebilirsin', 'body', getWork(id).note),
          'Notu kaydet',
        ),
      );
    if (op === 'compare') {
      if (compare.includes(id)) compare = compare.filter((x) => x !== id);
      else if (compare.length < 3) compare.push(id);
      else return toast('En fazla üç eser seçebilirsin.');
      panel();
      return toast('Karşılaştırma · ' + compare.length + ' / 3');
    }
    if (op === 'resume') {
      const pos = state.progress.find((x) => x.work === id)?.position || 0;
      await listen(id);
      audio.currentTime = pos;
      return;
    }
    if (op === 'version') {
      $('modal').close();
      return await listen(id, false, value);
    }
    if (op === 'archive') return archive(getWork(id));
    if (op === 'invite')
      return modal(
        'Personel hesabı',
        form(
          'employee',
          field('Ad soyad', 'name') + email + password + select('job', roleJobs),
          'Hesabı aç',
        ),
      );
    if (op === 'expensebox')
      return modal(
        'Gider kaydı',
        form('expense', field('Açıklama', 'body') + priceField('Tutar (₺)', 'amount'), 'Kaydet'),
      );
    if (op === 'collectbox')
      return modal(
        'Satış tahsilatı',
        form(
          'collect',
          hidden('id', id) +
            priceField('Tahsil edilen tutar (₺)', 'amount') +
            input('Besteci payı (₺)', 'share', '', 'number', 'step="0.01" min="0" required'),
          'Tahsilatı kaydet',
        ),
      );
    if (op === 'holdbox')
      return modal(
        'Eser rezervasyonu',
        form(
          'reserve',
          hidden('id', id) +
            '<label>Süre (saat)' +
            select('hours', ['24', '48', '72', '168']) +
            '</label><small>Süre boyunca başka talep alınmaz.</small>',
          'Rezerve et',
        ),
      );
    if (op === 'followbox')
      return modal(
        'Görüşme günlüğü',
        form(
          'follow',
          hidden('id', id) +
            area('Ekip notu', 'body', '', 'required') +
            input('Teklif (₺)', 'amount', '', 'number', 'step="0.01" min="0.01"') +
            input('Takip günü', 'day', '', 'date'),
          'Kaydet',
        ),
      );
    if (op === 'days') {
      days = +id;
      return panel();
    }
    if (op === 'csv') return csv();
    if (op === 'print') return window.print();
    if (op === 'sketch') {
      const data = Object.fromEntries(new FormData(el.closest('form')));
      for (const k of Object.keys(data)) if (typeof data[k] !== 'string') delete data[k];
      await send('sketch', data);
      tab = 6;
      return render();
    }
    if (op === 'restore') {
      const draft = JSON.parse(state.sketches.find((x) => x.id === id).payload);
      tab = 1;
      render();
      const f = document.querySelector('form[data-op=upload]');
      for (const [k, v] of Object.entries(draft))
        if (f.elements.namedItem(k)) f.elements.namedItem(k).value = v;
      return;
    }
    if (op === 'localai') {
      const f = el.closest('form'),
        file = f.elements.file.files[0];
      if (!file) return toast('Önce kayıt seçin.');
      const data = new FormData();
      data.set('file', file);
      el.disabled = true;
      try {
        const result = await api('analyze', data);
        for (const key of ['lyrics', 'genre', 'mood'])
          if (result[key] && (!f.elements[key].value || confirm(key + ' alanı değiştirilsin mi?')))
            f.elements[key].value = result[key];
        toast('Model önerilerini kontrol edin.');
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (op === 'analyse') return await analyse(el.closest('form'));
    if (
      ['discard', 'payout', 'release', 'boost', 'route', 'moderate'].includes(op) &&
      !confirm(el.textContent + ' işlemini onaylıyor musun?')
    )
      return;

    if (op === 'close') return $('modal').close();
    if (op === 'stop') return stop();
    if (op === 'facets') return openFacets(!$('facets').classList.contains('open'));
    if (op === 'tab') {
      filters = {};
      tab = Number(id);
      const y = window.scrollY;
      render();
      // Telefonda sekmeler üstte sabit kalır; sayfa başına değil sekmenin başına dönülür.
      const narrow = matchMedia('(max-width: 1029px)').matches;
      window.scrollTo(0, narrow ? Math.min(y, $('panel').offsetTop - 70) : 0);
      return;
    }
    if (op === 'resend') return await send('resend', {});
    if (op === 'secondbox') return secondBox();
    if (op === 'secondoffbox')
      return modal(
        'Kodlu girişi kapat',
        '<p>Kapatırsan panele yalnızca şifreyle girilir.</p>' +
          form('secondoff', currentPassword + codeField, 'Kapat'),
      );
    if (op === 'secondreset') {
      if (confirm('Bu kişinin telefon kodu silinsin ve oturumu kapansın mı?')) await send(op, { id });
      return;
    }
    if (op === 'savecodes') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob(['Beste Fabrikası yedek kodları\n\n' + recoveryCodes.join('\n') + '\n'], { type: 'text/plain' }),
      );
      a.download = 'beste-fabrikasi-yedek-kodlar.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      return;
    }
    if (op === 'accountbox') return openBox('password');
    if (op === 'desk') {
      desk = !desk;
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (op === 'refresh') return await refresh();
    if (op === 'open') return openBox(id);
    if (['changes', 'request', 'password', 'settle'].includes(op)) return openBox(op, id);
    if (op === 'edit') return modal('Eserini düzelt', upload(state.works.find((w) => w.id === id)));
    if (op === 'listen') {
      $('modal').close();
      if (!desk) queue = state.works.map((w) => w.id);
      return await listen(id);
    }
    if (op === 'prev' || op === 'next') return step(op === 'prev' ? -1 : 1);
    if (op === 'clear') {
      filters = {};
      return artistArea();
    }
    if (op === 'period') {
      monthly = !monthly;
      return panel();
    }
    if (op === 'newlist')
      return modal('Yeni liste', form('newlist', field('Liste adı', 'title'), 'Liste oluştur'));
    if (op === 'add')
      return modal(
        'Listelerim',
        state.lists
          .map((l) =>
            line(
              l.title,
              l.ids.length + ' eser',
              btn(l.ids.includes(id) ? 'Çıkar' : 'Ekle', 'entry', id, l.id),
            ),
          )
          .join('') + btn('Yeni liste', 'newlist'),
      );
    if (op === 'entry') return await send('entry', { id, list: value });
    if (op === 'choose') {
      selectedList = id;
      return artistArea();
    }
    if (op === 'details') return details(id);
    if (op === 'order') {
      const p = state.plans.find((p) => p.code === (id ? 'single' : value || 'monthly'));
      return modal(
        labels[p.code],
        '<p>' +
          money(p.price_kurus) +
          ' · ' +
          p.quota +
          ' eser</p><p>Ödeme talebi oluşturulur. Otomatik tahsilat yapılmaz.</p>' +
          form(
            'order',
            hidden('tier', p.code) +
              (id ? hidden('id', id) : '') +
              field('Kupon kodu (isteğe bağlı)', 'coupon', 'text', 'maxlength="24"'),
            'Talebi kaydet',
          ),
      );
    }
    if (
      ['cancel', 'member', 'review', 'dellist', 'expire', 'sale'].includes(op) &&
      !confirm(
        op === 'sale'
          ? 'Satış kaydedilecek, eser kaldırılacak ve diğer talepler kapanacak. Onaylıyor musun?'
          : el.textContent + ' işlemini onaylıyor musun?',
      )
    )
      return;
    await send(op === 'cancel' ? 'settle' : op, { id, status: value, cancel: op === 'cancel' });
  } catch (err) {
    showError(err);
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target,
    d = new FormData(f),
    op = f.dataset.op;
  const submit = f.querySelector('button.primary');
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    await send(op, op === 'upload' ? d : Object.fromEntries(d));
  } catch (err) {
    showError(err);
  } finally {
    submit.disabled = false;
  }
});
let lastTick = 0,
  played = 0;
function savePosition() {
  if (!current || me?.role !== 'artist' || !Number.isFinite(audio.duration) || audio.duration <= 0)
    return;
  const b = {
    id: current,
    position: audio.currentTime,
    duration: audio.duration,
    elapsed: Math.min(20, played),
  };
  played = 0;
  lastTick = 0;
  if (state.progress)
    state.progress = [{ work: current, ...b }, ...state.progress.filter((x) => x.work !== current)];
  api('progress', b).catch(() => {});
}
audio.addEventListener('pause', savePosition);
audio.addEventListener('playing', () => {
  lastTick = performance.now();
});
setInterval(() => {
  if (!audio.paused && current) {
    const t = performance.now();
    if (lastTick) played += Math.min(2, (t - lastTick) / 1000);
    lastTick = t;
    if (played >= 8) savePosition();
  }
}, 1000);
window.addEventListener('pagehide', savePosition);
$('pitch').oninput = () => {
  audio.preservesPitch = false;
  audio.playbackRate = 2 ** (Number($('pitch').value) / 12);
};
function syncLyric() {
  const lines = (state.works?.find((w) => w.id === current)?.lyrics || '').split('\n');
  const row = lines
    .map((t) => t.match(/^\[(\d+):(\d+)\]\s*(.*)/))
    .filter((m) => m && Number(m[1]) * 60 + Number(m[2]) <= audio.currentTime)
    .pop();
  $('synced').textContent = row?.[3] || '';
}
function matches(w, query) {
  const q = tr(query || '');
  if (!q) return true;
  const hay = tr([w.title, w.genre, w.lyrics, w.mood, w.musical_key, w.vocal].join(' '));
  if (hay.includes(q)) return true;
  const terms = q
    .split(/\s+/)
    .filter(
      (s) =>
        !['bir', 'için', 'uygun', 'arıyorum', 'şarkı', 'beste', 've', 'vokal', 'vokale'].includes(s),
    );
  return (
    terms.length &&
    terms.every((s) =>
      ['yavaş', 'sakin'].includes(s)
        ? w.bpm && w.bpm <= 90
        : ['hızlı', 'tempolu'].includes(s)
          ? w.bpm >= 115
          : s === 'duygusal'
            ? /hüzün|duygu|dingin/.test(hay)
            : hay.includes(s),
    )
  );
}
async function analyse(f) {
  const file = f.elements.file.files[0];
  if (!file || file.size > 33554432) return toast('Önce 32 MB altında bir demo seç.');
  toast('Ses çözümleniyor…');
  const ctx = new OfflineAudioContext(1, 1, 11025);
  const buf = await ctx.decodeAudioData(await file.arrayBuffer()),
    x = buf.getChannelData(0),
    sr = buf.sampleRate;
  const len = Math.min(x.length, 60 * sr),
    energies = [],
    chroma = Array(12).fill(0);
  if (len < sr * 4) throw Error('En az 4 saniye kayıt gerekiyor.');
  let last = 0;
  for (let i = 0; i + 110 < len; i += 110) {
    let sum = 0;
    for (let j = 0; j < 110; j++) sum += x[i + j] * x[i + j];
    const n = Math.sqrt(sum);
    energies.push(Math.max(0, n - last));
    last = n;
  }
  let score = 0,
    bpm = 0;
  for (let lag = 34; lag <= 100; lag++) {
    let r = 0;
    for (let i = lag; i < energies.length; i++) r += energies[i] * energies[i - lag];
    if (r > score) {
      score = r;
      bpm = Math.round((60 * sr) / (110 * lag));
    }
  }
  for (let midi = 40; midi < 84; midi++) {
    const c = 2 * Math.cos((2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / sr);
    for (let i = 0; i + 2048 < len; i += 4096) {
      let u = 0,
        v = 0;
      for (let j = 0; j < 2048; j++) {
        const z = x[i + j] + c * u - v;
        v = u;
        u = z;
      }
      chroma[midi % 12] += Math.sqrt(Math.max(0, u * u + v * v - c * u * v));
    }
  }
  let best = 0,
    key = '';
  for (let k = 0; k < 12; k++)
    for (const third of [3, 4]) {
      const s = chroma[k] + chroma[(k + third) % 12] * 0.8 + chroma[(k + 7) % 12] * 0.8;
      if (s > best) {
        best = s;
        key = noteName(60 + k).slice(0, -1) + (third === 3 ? ' minör' : ' majör');
      }
    }
  if (!key || !bpm) throw Error('Bu kayıtta tahmin yapılamadı.');
  if (confirm('Tahmin: ' + bpm + ' BPM · ' + key + '. Forma aktarılsın mı?')) {
    f.elements.bpm.value = bpm;
    f.elements.key.value = key;
  }
}

$('q').oninput = $('genre').onchange = catalog;

// E-postadaki bağlantılar: #dogrula=… ve #sifre=… (# sonrası sunucuya ve kayıtlara hiç gitmez)
async function followLink() {
  const [, kind, token] = /^#(dogrula|sifre)=([a-f0-9]{64})$/.exec(location.hash) || [];
  if (!token) return;
  history.replaceState(null, '', location.pathname);
  if (kind === 'sifre')
    return modal(
      'Yeni şifre belirle',
      '<p>Şifren değişince bütün cihazlardaki oturumların kapanır.</p>' +
        form('reset', hidden('token', token) + password, 'Şifreyi değiştir'),
    );
  await api('verify', { token });
  await refresh(true);
  if (me) toast('E-posta adresin doğrulandı.');
  else
    modal(
      'E-posta adresin doğrulandı',
      '<p>Hesabın hazır, giriş yapabilirsin.</p>' + btn('Giriş yap', 'open', 'login', '', true),
    );
}
window.addEventListener('hashchange', () => followLink().catch(showError));
refresh(true).then(followLink).catch(showError);
