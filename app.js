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
  // Bildirimler menüde görünmez, üstteki düğmeden açılır (o düğme 5. sırayı açar).
  composer: ['Eserlerim', 'Beste yükle', 'Talepler', 'Performans', 'Paket ve kazanç', 'Bildirimler'],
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
  type === 'password'
    ? '<label>' +
      label +
      '<span class="secret"><input name="' +
      name +
      '" type="password" ' +
      attrs +
      '><button type="button" data-do="reveal" aria-label="Şifreyi göster">Göster</button></span></label>'
    : '<label>' + label + '<input name="' + name + '" type="' + type + '" ' + attrs + '></label>';
// Pencerelerin altındaki yazı içi bağlantılar
const link = (text, value) =>
  '<button type="button" class="link" data-do="open" data-id="' + value + '">' + text + '</button>';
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
  '<span>Şifre <small>en az 10 karakter</small></span>',
  'password',
  'password',
  'required minlength="10" maxlength="128" autocomplete="new-password"',
);
const newPassword = password.replace('Şifre <', 'Yeni şifre <');
const email = field('E-posta', 'email', 'email', 'required autocomplete="email"');
function toast(msg) {
  $('notice').textContent = msg;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('notice').hidden = true), 4200);
}
// Giriş ve başvuru pencerelerinin yan bölmesi. Yalnızca sitenin gerçekten yaptıkları yazılır.
const sides = {
  composer: [
    'Besten emin ellerde.',
    [
      'Kaydın, tarihi ve dijital özetiyle saklanır',
      'Yalnızca onayladığımız sanatçılar dinler',
      'Talep ve görüşmeleri ekibimiz yürütür',
    ],
  ],
  artist: [
    'Sesine yakışan besteyi bul.',
    [
      'Her başvuruyu ekibimiz inceler',
      'Onaydan sonra kayıtları dinler, listelersin',
      'Talebini gönder, görüşmeyi biz yürütelim',
    ],
  ],
  login: ['Her beste sesini arar.', []],
};
// look: pencerenin görünümü (composer, artist, login: yan bölmeli; wide: geniş)
function modal(title, html, look = '') {
  const [line, points] = sides[look] || [];
  $('error').textContent = '';
  $('content').after($('error'));
  $('modal').className = look + (line ? ' split' : '');
  $('side').innerHTML = line
    ? '<strong>' + line + '</strong>' + (points.length ? '<ul><li>' + points.join('</li><li>') + '</li></ul>' : '')
    : '';
  if (line) $('side').prepend(document.querySelector('header img').cloneNode());
  $('content').innerHTML = '<h2 id="heading">' + esc(title) + '</h2>' + html;
  if (!$('modal').open) $('modal').showModal();
  $('content').parentNode.scrollTop = 0;
  // Telefonda klavye kendiliğinden açılmasın.
  if (matchMedia('(hover: hover)').matches)
    $('content').querySelector('input:not([type=hidden]), textarea')?.focus();
}
// Tarayıcının gri onay kutusu yerine sitenin kendi sorusu
function ask(question, detail, yes = 'Onayla') {
  return new Promise((done) => {
    const box = $('ask');
    box.innerHTML =
      '<h2 id="question">' +
      esc(question) +
      '</h2><p>' +
      esc(detail) +
      '</p><div class="buttons"><button type="button">Vazgeç</button><button type="button" class="primary" value="1">' +
      esc(yes) +
      '</button></div>';
    box.returnValue = '';
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (b) box.close(b.value);
    };
    box.onclose = () => done(box.returnValue === '1');
    box.showModal();
  });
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
  if (!$('modal').open) return toast(e.message);
  // Hata, gözün olduğu yerde: gönder düğmesinin hemen üstünde.
  $('content').querySelector('form > .primary')?.before($('error'));
  $('error').textContent = e.message;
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
  if (kind === 'telif') {
    // Onaylı besteci ve yetkili ekip doğrudan kendi bölümüne gider; diğerleri hizmeti okur.
    const target = me?.status === 'approved' && { composer: 'Telif kaydı', staff: 'Telif kayıtları' }[me.role];
    if (target && tabs[me.role].includes(target) && allowed(tabs[me.role].indexOf(target))) {
      desk = true;
      tab = tabs[me.role].indexOf(target);
      render();
      return scrollTo({ top: 0 });
    }
    return modal(
      'Eserini MESAM ya da MSG’ye kaydettir',
      '<p>Besteni meslek birliğine kaydettirmek telif gelirinin ilk adımı. Başvuru dosyanı Beste Fabrikası’nda birlikte hazırlıyoruz.</p>' +
        '<ol class="steps"><li><h3>Bilgilerini ve eserlerini gir</h3><p>Birliği ve üyelik durumunu seç. Eserlerin için hak sahiplerini, payları ve yayın bilgisini yaz; eser bilgileri sitedeki kaydından dolar.</p></li>' +
        '<li><h3>Telif ekibimiz kontrol etsin</h3><p>Dosyanı inceleriz, eksik varsa sana yazarız ve formları imzaya hazır hale getiririz.</p></li>' +
        '<li><h3>İmzala, birliğe gönder</h3><p>Formları ıslak imzayla sen gönderirsin. Üyelik ve kayıt kararı birliğe aittir.</p></li></ol>' +
        '<p><small>Kimlik, adres ve banka bilgilerin şifreli saklanır, yalnızca sen ve yetkili telif danışmanımız görür. Dosya kapanınca silinir. Beste Fabrikası MESAM ya da MSG’nin temsilcisi değildir.</small></p>' +
        '<div class="buttons">' +
        (me
          ? me.role === 'composer'
            ? btn('Paneline git', 'desk', '', '', true)
            : ''
          : link('Besteci kaydı', 'composer') + ' ' + link('Giriş yap', 'login')) +
        '</div>',
    );
  }
  if (kind === 'info')
    return modal(
      'Nasıl çalışır?',
      '<ol class="steps"><li><h3>Sanatçı olarak başvur</h3><p>Müzik profilini gönder, ekibimiz incelesin.</p></li><li><h3>Dinle, sesine uyanı bul</h3><p>Onaylandığında bütün besteleri dinleyebilir, türe göre arayabilir, favorilerine ekleyebilirsin.</p></li><li><h3>Talebini ilet</h3><p>Beğendiğin eser için talep gönder. Görüşmeleri Beste Fabrikası ekibi yönetir.</p></li></ol>',
    );
  if (kind === 'password')
    return modal(
      'Şifre değiştir',
      form('password', field('Mevcut şifren', 'old', 'password', 'required autocomplete="current-password"') + newPassword, 'Güncelle'),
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
        '<p class="alt">' +
        link('Girişe dön', 'login') +
        '</p>',
      'login',
    );
  if (state.setup) kind = 'staff';
  if (state.closed && kind !== 'login')
    return modal(
      'Başvurular yakında açılıyor',
      '<p>Yeni üyelik şu an alınmıyor. Hesabın varsa giriş yapabilirsin.</p>' +
        btn('Giriş yap', 'open', 'login', '', true),
      kind,
    );
  if (kind === 'login')
    return modal(
      'Giriş yap',
      form(
        'login',
        email +
          field(
            'Şifre',
            'password',
            'password',
            'required maxlength="128" autocomplete="current-password"',
          ) +
          (state.closed ? '' : '<p class="alt forgot">' + link('Şifremi unuttum', 'forgot') + '</p>'),
        'Giriş yap',
      ) +
        '<p class="alt split-top">Hesabın yok mu?<br>' +
        link('Sanatçı başvurusu', 'artist') +
        ' <span>·</span> ' +
        link('Besteci kaydı', 'composer') +
        '</p>',
      'login',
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
          '<div class="duo">' +
          field(kind === 'artist' ? 'Sahne adı' : 'Ad soyad', 'name', 'text', 'required autocomplete="name"') +
          field('Telefon', 'phone', 'tel', 'required autocomplete="tel"') +
          '</div>' +
          email +
          (kind === 'artist'
            ? field(
                'Müzik veya sosyal medya profili',
                'profile',
                'url',
                'required placeholder="https://"',
              )
            : '') +
          password +
          (kind === 'staff'
            ? ''
            : '<small class="consent">Devam ederek <a href="/politikalar.html#kosullar" target="_blank">Kullanım koşullarını</a> kabul edersin. Bilgilerini nasıl işlediğimiz <a href="/politikalar.html#kvkk" target="_blank">KVKK aydınlatma metninde</a> yazar.</small>'),
        kind === 'artist' ? 'Başvuruyu gönder' : 'Hesap oluştur',
      ) +
      (kind === 'staff' ? '' : '<p class="alt split-top">Zaten üye misin? ' + link('Giriş yap', 'login') + '</p>'),
    kind === 'staff' ? '' : kind,
  );
}
// Her bestenin kapağı bütün sitede aynıdır: önce türüne uyan, o doluysa en az kullanılan.
const art = { Pop: 0, Alternatif: 1, Arabesk: 2, Rock: 4, 'Sanat müziği': 5, 'Halk müziği': 7 };
function covers(extra = []) {
  const used = Array(8).fill(0),
    map = new Map();
  // Yayındakiler önce: bekleyen bir eser, katalogdaki kapakları kaydırmasın.
  const byTitle = (list) => [...list].sort((a, b) => a.title.localeCompare(b.title, 'tr'));
  for (const w of [...byTitle(state.catalog), ...byTitle([...(state.works || []), ...extra])]) {
    if (map.has(w.title)) continue;
    const least = Math.min(...used),
      pick = [art[w.genre], 3, 6, 0, 1, 2, 4, 5, 7].find((n) => used[n] === least);
    used[pick]++;
    map.set(w.title, pick);
  }
  return map;
}
// Raftaki tek plak. `can`: dinleyebilir; `panel`: İncele düğmesi ve ses uyumu da görünür.
const lp = (w, cover, can, panel, label = w.genre, foot = '') =>
  '<article class="lp art' +
  cover +
  (w.status === 'changes' ? ' alert' : '') +
  '">' +
  btn(
    '<span class="vinyl">' +
      (can ? '▶' : '') +
      '</span><span class="cover">' +
      (panel && fits(w) ? '<em>Sesine uygun</em>' : '') +
      esc(w.title) +
      '</span>',
    can ? 'listen' : 'open',
    can ? w.id : 'artist',
  ).replace(
    '<button',
    '<button aria-label="' + esc(w.title) + (can ? ' · Dinle' : ' · Dinleme başvurusu') + '"',
  ) +
  '<small>' +
  esc(label) +
  '</small>' +
  (panel
    ? btn('İncele', 'details', w.id).replace(
        '<button',
        '<button aria-label="' + esc(w.title) + ' · İncele"',
      )
    : '') +
  foot +
  '</article>';

// Bestenin yolculuğu: kaçıncı durakta olduğu ve besteciye tek cümlelik haber.
const stops = ['Yüklendi', 'İncelendi', 'Yayında', 'Dinlendi', 'Talep geldi'];
function journey(w) {
  if (w.sold) return [5, 'Satıldı'];
  if (w.status === 'review') return [1, 'Ekibimiz inceliyor'];
  if (w.status === 'changes') return [1, w.review_note || 'Ekibimiz düzeltme istedi'];
  if (w.status === 'draft') return [2, 'Onaylandı, ödeme bekliyor'];
  if (w.status === 'withdrawn') return [0, 'Yayından kaldırıldı'];
  const likes = w.likes ? ' · ' + w.likes + ' favori' : '';
  if (w.leads) return [5, w.leads + ' talep geldi · ' + w.plays + ' dinleme'];
  if (w.plays) return [4, w.plays + ' kez dinlendi' + likes];
  return [3, 'İlk dinlemeyi bekliyor'];
}
const stopList = (done, full, names = stops) =>
  '<ol class="stops' +
  (full ? ' full' : '') +
  '">' +
  names
    .map(
      (t, i) =>
        '<li class="' + (i < done ? 'done' : i === done ? 'now' : '') + '"><span>' + t + '</span></li>',
    )
    .join('') +
  '</ol>';
const wishStops = ['Talep geldi', 'İletişim', 'Görüşme', 'Anlaşma'];
// Gelen talepler: hangi beste, hangi aşamada, sırada ne var.
function wishes() {
  const map = covers(),
    list = [...state.leads].sort((a, b) => (a.stage === 'closed') - (b.stage === 'closed'));
  return (
    heading('Gelen talepler') +
    (list
      .map((r) => {
        const w = state.works.find((x) => x.title === r.title) || {},
          done = w.sold
            ? 4
            : { new: 1, contacted: 2, negotiating: 3, agreed: 4, closed: 0 }[r.stage],
          text = w.sold
            ? 'Bu beste satıldı. Ayrıntısı Paket ve kazanç bölümünde.'
            : {
                new: 'Talep ekibimize ulaştı. Sırada sanatçıyla iletişim var.',
                contacted: 'Ekibimiz sanatçıyla iletişim kurdu. Sırada koşulların görüşülmesi var.',
                negotiating: 'Koşullar görüşülüyor.',
                agreed: 'Anlaşma sağlandı. Sırada satışın tamamlanması var.',
                closed:
                  'Bu talep kapandı.' +
                  (w.status === 'published' ? ' Besten katalogda duruyor.' : ''),
              }[r.stage];
        return (
          '<article class="wish art' +
          (map.get(r.title) ?? 0) +
          (done ? '' : ' over') +
          '"><span class="sleeve" aria-hidden="true"></span><div><small>' +
          dateTR(r.created_at) +
          '</small><h3>' +
          esc(r.title) +
          '</h3><p>' +
          (done && done < 4 ? 'Bir sanatçı bu besteni istiyor. ' : '') +
          text +
          '</p>' +
          (done ? stopList(done, true, wishStops) : '') +
          '</div></article>'
        );
      })
      .join('') ||
      empty('Henüz talep yok. Bir sanatçı besteni istediğinde burada göreceksin, bildirim de gelir.'))
  );
}
// Performans: önce tek cümle, sonra grafik, ayrıntı isteyene.
function pulse() {
  const day = (n) => new Date(Date.now() + 10800000 - n * 86400000).toISOString().slice(0, 10),
    between = (from, to) =>
      sum(
        state.stats.filter((r) => r.day > day(from) && r.day <= day(to)),
        'n',
      ),
    week = between(7, 0),
    before = between(14, 7),
    map = covers(),
    works = state.works.filter((w) => w.listeners || w.plays || w.status === 'published'),
    top = works.sort((a, b) => b.plays - a.plays),
    most = Math.max(1, ...top.map((w) => w.plays)),
    tied = top.filter((w) => w.plays === most).length > 1;
  if (!top.length)
    return heading('Performans') + empty('Besten yayına girince dinlemelerini burada göreceksin.');
  return (
    '<section class="pulse"><h2>' +
    (week ? 'Bu hafta ' + week + ' kez dinlendin.' : 'Bu hafta henüz dinleme yok.') +
    '</h2><p>' +
    (week > before
      ? 'Önceki haftadan ' + (week - before) + ' fazla. '
      : week < before
        ? 'Önceki hafta ' + before + ' dinleme vardı. '
        : '') +
    (!tied && top[0].plays ? 'En çok dinlenen besten “' + esc(top[0].title) + '”.' : '') +
    '</p></section>' +
    chart() +
    heading('Bestelerin') +
    top
      .map(
        (w) =>
          '<details class="rank art' +
          map.get(w.title) +
          '"><summary><span class="sleeve" aria-hidden="true"></span><span><strong>' +
          esc(w.title) +
          '</strong><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="4"/><rect class="fill" width="' +
          (100 * w.plays) / most +
          '" height="4"/></svg></span><b>' +
          w.plays +
          '<small>dinleme</small></b></summary><dl><dt>Dinleyen sanatçı</dt><dd>' +
          w.listeners +
          '</dd><dt>Ortalama süre</dt><dd>' +
          Math.round(w.avgtime) +
          ' sn</dd><dt>Bestenin dinlenen kısmı</dt><dd>%' +
          Math.round(100 * w.completion) +
          '</dd><dt>Favoriye ekleyen</dt><dd>' +
          w.likes +
          '</dd><dt>Talep</dt><dd>' +
          (w.sold ? 'Satıldı' : w.leads) +
          '</dd></dl></details>',
      )
      .join('') +
    '<small>Süre ve dinlenen kısım yaklaşık değerlerdir.</small>'
  );
}
function earnings() {
  const open = state.plans.filter((p) => p.enabled);
  return (
    heading('Satılan eserlerin') +
    (state.deals
      .map((x) =>
        line(
          x.title,
          x.share == null ? 'Tahsilat bekleniyor' : tl(x.share),
          x.paid ? 'Ödendi' : 'Bekliyor',
        ),
      )
      .join('') || empty('Henüz satış yok. Bir besten satıldığında payını ve ödeme durumunu burada göreceksin.')) +
    heading('Yükleme paketleri') +
    (state.credit ? '<p>Kalan aylık yükleme hakkın: ' + state.credit + '</p>' : '') +
    state.passes
      .map(
        (p) =>
          '<p>' + p.remaining + ' hak · Bitiş ' + dateTR(new Date(p.ends_at * 1000).toISOString()) + '</p>',
      )
      .join('') +
    (open.length
      ? '<div class="grid">' +
        open
          .map(
            (p) =>
              '<article><h3>' +
              labels[p.code] +
              '</h3><p>' +
              money(p.price_kurus) +
              ' · ' +
              p.quota +
              ' eser</p>' +
              (p.code === 'single'
                ? '<small>Ödeme talebi onaylı eserin altından açılır.</small>'
                : btn('Üyelik talep et', 'order', '', p.code)) +
              '</article>',
          )
          .join('') +
        '</div>'
      : empty('Şu an açık bir paket yok.')) +
    (state.orders.length ? heading('Ödeme taleplerin') + orders(false) : '')
  );
}
const drafts = () =>
  state.sketches.length
    ? '<details class="drafts"><summary>Taslakların · ' +
      state.sketches.length +
      '</summary>' +
      state.sketches
        .map((x) =>
          line(
            JSON.parse(x.payload).title || 'İsimsiz taslak',
            dateTR(x.created),
            btn('Devam et', 'restore', x.id) + btn('Sil', 'discard', x.id),
          ),
        )
        .join('') +
      '</details>'
    : '';
function studio() {
  const order = { changes: 0, draft: 1, review: 2, published: 3, withdrawn: 4 },
    works = [...state.works].sort((a, b) => !!a.sold - !!b.sold || order[a.status] - order[b.status]),
    map = covers(),
    fix = works.find((w) => w.status === 'changes'),
    lead = state.leads.find((r) => !['closed'].includes(r.stage)),
    waiting = works.filter((w) => w.status === 'review').length,
    sketch = state.sketches[0],
    news = fix
      ? '“' + fix.title + '” için ekibimiz düzeltme istedi.'
      : lead
        ? '“' +
          lead.title +
          '” için bir sanatçıdan talep geldi. ' +
          {
            new: 'Ekibimiz ilgileniyor.',
            contacted: 'Ekibimiz iletişime geçti.',
            negotiating: 'Görüşme sürüyor.',
            agreed: 'Anlaşma sağlandı.',
          }[lead.stage]
        : waiting
          ? waiting + ' eserin incelemede. Sonuç çıkınca bildirim gelir.'
          : 'Telefonuna mırıldandığın bir kayıt bile yeter.';
  const cards = works.map((w) => {
    const [done, text] = journey(w);
    return lp(
      w,
      map.get(w.title),
      true,
      true,
      w.sold ? 'Satıldı' : labels[w.status],
      '<div class="path">' +
        stopList(done) +
        '<p>' +
        esc(text) +
        '</p>' +
        (w.status === 'changes'
          ? btn('Düzelt ve yeniden gönder', 'edit', w.id, '', true)
          : w.status === 'draft'
            ? btn('Ödeme talebi oluştur', 'order', w.id, '', true)
            : '') +
        '</div>',
    );
  });
  if (!works.length || works.length % 4)
    cards.push(
      '<article class="lp ghost">' +
        btn('<span class="cover"><i>＋</i>' + (works.length ? 'Sıradaki besten' : 'İlk besten') + '</span>', 'tab', '1') +
        '</article>',
    );
  const rows = [];
  while (cards.length) rows.push('<div class="shelf">' + cards.splice(0, 4).join('') + '</div>');
  queue = works.map((w) => w.id);
  return (
    '<section class="spot masa"><div class="eyebrow">ÇALIŞMA MASAN</div><h2>' +
    (works.length ? 'Yeni bir beste mi var?' : 'İlk besteni yükle') +
    '</h2><p>' +
    esc(news) +
    '</p><div class="buttons">' +
    btn('＋ Beste yükle', 'tab', '1', '', true) +
    (sketch
      ? btn('Taslağa dön · ' + esc(JSON.parse(sketch.payload).title || 'İsimsiz'), 'restore', sketch.id)
      : '') +
    '</div></section>' +
    heading('Eserlerin') +
    '<div class="rack">' +
    rows.join('') +
    '</div>'
  );
}

// Ana sayfadaki vitrin: mümkünse dört ayrı türden birer beste.
function picks() {
  const can = me?.role === 'artist' && me.status === 'approved',
    all = can ? state.works : state.catalog,
    first = all.filter((w, i) => all.findIndex((x) => x.genre === w.genre) === i),
    items = [...first, ...all.filter((w) => !first.includes(w))].slice(0, 4),
    map = covers();
  $('vitrin').hidden = items.length < 4;
  $('picks').innerHTML = items.map((w) => lp(w, map.get(w.title), can)).join('');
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
  rights: 'Telif danışmanı',
  open: 'Yayında',
  sent: 'Sanatçıya iletildi',
  declined: 'Uygun bulunmadı',
  priorInstrumental: 'Önceki enstrümantal',
  original: 'Ana kayıt',
  archive: 'Önceki kayıt',
  instrumental: 'Enstrümantal',
});
tabs.artist.push('Sana özel', 'Beste arıyorum', 'Karşılaştır', 'Ses profilim');
tabs.staff.push('İlan yönetimi', 'Finans', 'Ekip', 'Erişim takibi', 'Telif kayıtları');
tabs.composer.push('Telif kaydı');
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
  'registry',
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
const roleJobs = ['director', 'editor', 'sales', 'finance', 'support', 'rights'];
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
// Ana sayfadaki cümleyle seçilenler ilan formuna taşınır.
const wishKey = 'bf-ilan';
function briefBox() {
  modal('Beste arıyorum', briefForm(), 'wide');
  let w;
  try {
    w = JSON.parse(localStorage.getItem(wishKey));
  } catch {}
  if (!w) return;
  const f = $('content').querySelector('form').elements;
  for (const k of ['genre', 'mood', 'vocal', 'tempo']) f[k].value = w[k] || '';
  f.title.value = w.mood + ' ' + w.genre + ' bestesi';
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
  const map = covers();
  const shelf = (name, arr) =>
    arr.length
      ? heading(name) +
        '<div class="shelf">' +
        arr
          .slice(0, 4)
          .map((w) => lp(w, map.get(w.title), true, true))
          .join('') +
        '</div>'
      : '';
  queue = sorted.map((w) => w.id);
  return (
    '<section class="spot"><div class="eyebrow">KİŞİSEL SEÇKİ</div><h2>Bugün ne söylemek istersin?</h2><p>Ses profiline, favorilerine ve son dinlemelerine göre sıralandı.</p>' +
    '<div class="buttons">' +
    (last
      ? btn('▶ Devam et · ' + esc(getWork(last.work).title), 'resume', last.work, '', true)
      : sorted.length
        ? btn('▶ Dinle · ' + esc(sorted[0].title), 'listen', sorted[0].id, '', true)
        : '') +
    btn('Ses profilini düzenle', 'tab', '9') +
    '</div></section>' +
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
// Telif kaydı: MESAM / MSG başvuru dosyası. Sunucu kimlik ve IBAN'ı maskeli gönderir;
// ekip tam numarayı ayrı bir işlemle açar ve bu besteciye görünür.
const societies = { mesam: 'MESAM', msg: 'MSG', undecided: 'Henüz karar vermedim' };
const claimKinds = {
  membership: 'Birliğe üye değilim: üyelik ve eser bildirimi',
  works: 'Zaten üyeyim: yalnızca eser bildirimi',
};
const stages = {
  draft: 'Taslak',
  submitted: 'Ekibe gönderildi',
  review: 'İnceleniyor',
  missing: 'Eksik var',
  ready: 'İmzaya hazır',
  sent: 'Birliğe iletildi',
  done: 'Tamamlandı',
  declined: 'Sonuçlanmadı',
};
const claimRoles = {
  composer: 'Besteci',
  lyricist: 'Söz yazarı',
  adapter: 'Adaptör / şiir / çevirmen',
  arranger: 'Aranjör',
  publisher: 'Editör',
  subpublisher: 'Alt editör',
  owner: 'Mali hak sahibi',
};
const aiTools = { suno: 'Suno', udio: 'Udio', chatgpt: 'ChatGPT', gemini: 'Gemini', other: 'Diğer' };
const claimFlow = {
  submitted: ['review', 'missing', 'declined'],
  review: ['missing', 'ready', 'declined'],
  ready: ['sent', 'missing'],
  sent: ['done', 'declined'],
};
const claimLog = {
  created: 'Dosya açıldı',
  submitted: 'Ekibe gönderildi',
  forgot: 'Kişisel bilgiler silindi',
  revealed: 'kimlik ve banka bilgilerinin tamamını görüntüledi',
};
const choose = (name, pairs, current, attrs = '') =>
  '<select name="' +
  name +
  '" ' +
  attrs +
  '>' +
  Object.entries(pairs)
    .map(
      ([k, v]) =>
        '<option value="' + esc(k) + '"' + (k === current ? ' selected' : '') + '>' + esc(v) + '</option>',
    )
    .join('') +
  '</select>';
const getClaim = (id) => state.claims.find((c) => c.id === id);
const editableClaim = (c) => ['draft', 'missing'].includes(c.status);

function claimForm(c = {}) {
  const p = c.personal || {},
    kind = c.kind || 'membership';
  return form(
    'claimsave',
    (c.id ? hidden('id', c.id) : '') +
      '<label>Meslek birliği' +
      choose('society', societies, c.society || 'mesam') +
      '</label><label>Üyelik durumun' +
      choose('kind', claimKinds, kind) +
      '</label>' +
      input('Ad soyad (kimlikte yazdığı gibi)', 'p_name', p.name, 'text', 'required minlength="2" maxlength="100" autocomplete="name"') +
      '<fieldset class="claim-works"' +
      (kind === 'works' ? '' : ' hidden disabled') +
      '><legend>Üyelik</legend>' +
      input('Birlikteki üye numaran', 'p_member_no', p.member_no, 'text', 'required maxlength="30"') +
      '</fieldset><fieldset class="claim-member"' +
      (kind === 'works' ? ' hidden disabled' : '') +
      '><legend>Başvuru bilgileri</legend><div class="claim-fields">' +
      input(
        'TC kimlik numarası',
        'p_tc',
        '',
        'text',
        'inputmode="numeric" pattern="[0-9 ]{11,13}" maxlength="13" autocomplete="off" ' +
          (p.tc ? 'placeholder="' + esc(p.tc) + ' · değişmeyecekse boş bırak"' : 'required'),
      ) +
      input('Doğum tarihi', 'p_birth', p.birth, 'date', 'required') +
      input('Telefon', 'p_phone', p.phone, 'tel', 'required autocomplete="tel"') +
      area('İkamet adresi', 'p_address', p.address, 'required minlength="10" maxlength="300"') +
      input('Banka', 'p_bank', p.bank, 'text', 'required maxlength="60"') +
      input(
        'IBAN',
        'p_iban',
        '',
        'text',
        'maxlength="34" autocomplete="off" ' +
          (p.iban ? 'placeholder="' + esc(p.iban) + ' · değişmeyecekse boş bırak"' : 'required placeholder="TR"'),
      ) +
      '</div><small>Telif ödemeleri birlik tarafından bu hesaba yapılır. Numaralar şifreli saklanır, sonra ekranda yalnızca son haneleri görünür.</small></fieldset>' +
      '<label class="check"><input type="checkbox" name="consent" required>Bilgilerimin başvuru dosyamı hazırlamak için Beste Fabrikası telif ekibince işlenmesini onaylıyorum. Dosya kapanınca kimlik ve banka bilgilerim silinir.</label>',
    c.id ? 'Bilgileri kaydet' : 'Dosyayı aç',
  );
}

function holderRow(i, h = {}) {
  return (
    '<div class="holder">' +
    choose('h_role_' + i, claimRoles, h.role || (i ? 'lyricist' : 'composer'), 'aria-label="Görev"') +
    '<input name="h_name_' + i + '" aria-label="Ad soyad" placeholder="Ad soyad" maxlength="100" value="' + esc(h.name || '') + '">' +
    '<input name="h_perf_' + i + '" aria-label="Temsili pay" inputmode="decimal" placeholder="%" value="' + esc(h.perf ?? '') + '">' +
    '<input name="h_mech_' + i + '" aria-label="Mekanik pay" inputmode="decimal" placeholder="%" value="' + esc(h.mech ?? '') + '">' +
    '</div>'
  );
}

// Besteci eseri seçince sitedeki bilgilerle doldurulur; önceki beyan varsa o açılır.
function claimWorkForm(c, workId) {
  const w = getWork(workId) || {},
    saved = c.works.find((x) => x.work === workId);
  let d = saved;
  if (!d) {
    const music = (w.music || me.name).trim(),
      writer = (w.writer || '').trim();
    d = {
      title: w.title,
      genre: w.genre,
      first_line: (w.lyrics || '').split('\n').map((x) => x.replace(/^\[\d+:\d+(\.\d+)?\]\s*/, '').trim()).find(Boolean) || '',
      holders: writer
        ? [
            { role: 'composer', name: music, perf: 50, mech: 50 },
            { role: 'lyricist', name: writer, perf: 50, mech: 50 },
          ]
        : [{ role: 'composer', name: music, perf: 100, mech: 100 }],
    };
  }
  const rows = Math.max(6, (d.holders || []).length);
  return form(
    'claimwork',
    hidden('id', c.id) +
      hidden('work', workId) +
      '<div class="claim-fields">' +
      input('Eser adı', 'title', d.title, 'text', 'required maxlength="150"') +
      input('Orijinal eser adı (adapte ise)', 'original', d.original, 'text', 'maxlength="150"') +
      input('İlk satır', 'first_line', d.first_line, 'text', 'required maxlength="200"') +
      input('Müzik türü', 'genre', d.genre, 'text', 'required maxlength="60"') +
      input('Süre (dk:sn)', 'duration', d.duration, 'text', 'required pattern="[0-9]{1,2}:[0-5][0-9]" placeholder="3:45"') +
      '</div><fieldset><legend>Yayın (varsa)</legend><div class="claim-fields">' +
      input('İcracı', 'performer', d.performer, 'text', 'maxlength="150"') +
      input('Yayın yılı', 'year', d.year, 'text', 'inputmode="numeric" pattern="[0-9]{4}" maxlength="4"') +
      input('Yapımın adı', 'production', d.production, 'text', 'maxlength="150"') +
      input('Yapım kodu', 'code', d.code, 'text', 'maxlength="40"') +
      input('Yayın bağlantısı', 'link', d.link, 'url', 'maxlength="350" placeholder="https://"') +
      '</div><small>Birliğe üye olmak için en az bir eserinin dijital platformda, albümde, radyo ya da TV’de yayımlanmış olması istenir.</small></fieldset>' +
      '<fieldset><legend>Yapay zekâ</legend><label>Beste ya da sözde yapay zekâ katkısı var mı?' +
      choose('ai', { no: 'Hayır', yes: 'Evet' }, d.ai ? 'yes' : 'no') +
      '</label><div class="claim-ai"' +
      (d.ai ? '' : ' hidden') +
      '><div class="buttons">' +
      Object.entries(aiTools)
        .map(
          ([k, v]) =>
            '<label class="check"><input type="checkbox" name="ai_' + k + '"' + (d.ai_tools?.includes(k) ? ' checked' : '') + '>' + v + '</label>',
        )
        .join('') +
      '</div>' +
      input('Diğer aracın adı', 'ai_other_name', d.ai_other, 'text', 'maxlength="60"') +
      input('Yapay zekâ payı (%)', 'ai_share', d.ai_share || '', 'text', 'inputmode="decimal"') +
      '<small>Birlik, yapay zekâ katkısı varsa payın yazılmasını ister; %0 kabul edilmez.</small></div></fieldset>' +
      '<fieldset class="holders"><legend>Hak sahipleri ve paylar</legend><div class="holder head"><span>Görev</span><span>Ad soyad</span><span>Temsili %</span><span>Mekanik %</span></div>' +
      Array.from({ length: rows }, (_, i) => holderRow(i, d.holders?.[i])).join('') +
      '<small class="totals"></small></fieldset>',
    'Beyanı kaydet',
  );
}

function shareTotals(f) {
  let perf = 0,
    mech = 0;
  for (let i = 0; f.elements['h_name_' + i]; i++) {
    if (!f.elements['h_name_' + i].value.trim()) continue;
    perf += Number(f.elements['h_perf_' + i].value.replace(',', '.')) || 0;
    mech += Number(f.elements['h_mech_' + i].value.replace(',', '.')) || 0;
  }
  const r = (n) => Math.round(n * 100) / 100;
  f.querySelector('.totals').textContent =
    'Toplam temsili %' + r(perf) + ' · mekanik %' + r(mech) + (r(perf) === 100 && r(mech) === 100 ? ' ✓' : ' · ikisi de %100 olmalı');
}

const personalLines = (p) =>
  !p
    ? '<p class="empty">Kişisel bilgiler silindi.</p>'
    : p.unreadable
      ? '<p class="empty">Kişisel bilgiler okunamadı. Ekip anahtarı kontrol etmeli.</p>'
      : [
          ['Ad soyad', p.name],
          ['Üye no', p.member_no],
          ['TC kimlik', p.tc],
          ['Doğum tarihi', p.birth],
          ['Telefon', p.phone],
          ['Adres', p.address],
          ['Banka', p.bank],
          ['IBAN', p.iban],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => '<p><strong>' + k + ':</strong> ' + esc(v) + '</p>')
          .join('');

function declarationTable(d) {
  const rows = [
    ['Eser adı', d.title],
    ['Orijinal eser adı', d.original],
    ['İlk satır', d.first_line],
    ['Müzik türü', d.genre],
    ['Süre', d.duration],
    ['İcracı', d.performer],
    ['Yayın yılı', d.year],
    ['Yapımın adı', d.production],
    ['Yapım kodu', d.code],
    ['Yayın bağlantısı', d.link],
    ['Ses dosyası', 'Var (Beste Fabrikası’nda kayıtlı)'],
    [
      'Yapay zekâ katkısı',
      d.ai
        ? 'Evet · ' + d.ai_tools.map((t) => (t === 'other' ? d.ai_other || 'Diğer' : aiTools[t])).join(', ') + ' · pay %' + d.ai_share
        : 'Hayır',
    ],
  ].filter(([, v]) => v);
  return (
    '<table class="claim-table"><tbody>' +
    rows.map(([k, v]) => '<tr><th>' + k + '</th><td>' + esc(v) + '</td></tr>').join('') +
    '</tbody></table><table class="claim-table"><thead><tr><th>Görev</th><th>Ad soyad</th><th>Temsili %</th><th>Mekanik %</th></tr></thead><tbody>' +
    (d.holders || [])
      .map((h) => '<tr><td>' + claimRoles[h.role] + '</td><td>' + esc(h.name) + '</td><td>' + h.perf + '</td><td>' + h.mech + '</td></tr>')
      .join('') +
    '</tbody></table>'
  );
}

function claimPaper(c, personal = c.personal) {
  return (
    '<div class="paper"><p>' +
    esc(societies[c.society]) +
    ' · ' +
    esc(claimKinds[c.kind]) +
    ' · ' +
    stages[c.status] +
    '</p>' +
    (c.composer_name ? '<p><strong>Besteci hesabı:</strong> ' + esc(c.composer_name) + '</p>' : '') +
    '<h3>Kişisel bilgiler</h3>' +
    personalLines(personal) +
    c.works.map((d) => '<h3>Eser bildirimi · ' + esc(d.title || '') + '</h3>' + (d.unreadable ? empty('Okunamadı.') : declarationTable(d))).join('') +
    '<p><small>Bu özet ' +
    'MESAM ve MSG’nin ortak Eser Bildirim Formu’ndaki alanlara göre hazırlanmıştır. Formlar ıslak imzalı olarak birliğe gönderilir.</small></p></div>' +
    '<div class="buttons">' +
    btn('Yazdır', 'print', '', '', true) +
    '</div>'
  );
}

const claimHistory = (c) =>
  c.history
    .map(
      (h) =>
        '<li>' +
        dateTR(new Date(h.created * 1000).toISOString()) +
        ' · ' +
        (h.who === 'team' ? 'Ekip: ' : '') +
        esc(claimLog[h.action] || stages[h.action] || h.action) +
        (h.note ? ' — ' + esc(h.note) : '') +
        '</li>',
    )
    .join('');

function composerClaims() {
  const docs = [
    'İki adet vesikalık fotoğraf',
    'İkametgâh belgesi',
    'Nüfus cüzdanının ön ve arka fotokopisi',
    'Üyeliğe giriş başvuru formu, kişisel verilerin işlenmesi onay formu ve iki adet yetki belgesi (ıslak imzalı)',
    'Banka dilekçesi',
    'Her eser için Eser Bildirim Formu, söz ya da nota, varsa ses kaydı',
  ];
  return (
    heading('MESAM / MSG kaydı', btn('Yeni dosya aç', 'claimnew', '', '', true)) +
    '<article class="block claim-intro"><p>Eserlerini meslek birliğine kaydettirmen için başvuru dosyanı birlikte hazırlıyoruz. Bilgilerini ve eser beyanlarını buraya gir; telif ekibimiz kontrol eder, eksikleri yazar, formları imzaya hazır hale getirir. Formları sen imzalayıp birliğe gönderirsin. Üyelik ve kayıt kararı birliğe aittir; Beste Fabrikası MESAM ya da MSG’nin temsilcisi değildir.</p>' +
    '<p>Kimlik, adres ve banka bilgilerin şifreli saklanır. Yalnızca sen ve yetkili telif danışmanımız görür; ekip tam numaraları her açtığında dosyanın geçmişinde yazar. Dosya kapanınca kimlik ve banka bilgilerin silinir, istersen daha önce kendin silebilirsin.</p>' +
    '<details><summary>Üyelik için birliğin istediği belgeler</summary><ul><li>' +
    docs.join('</li><li>') +
    '</li></ul><small>Liste MESAM’ın sitesindeki başvuru sayfasından alındı. Belgeler ve ücretler değişebilir; birliğin güncel duyurusunu esas al.</small></details></article>' +
    (state.claims.length
      ? state.claims
          .map(
            (c) =>
              '<article class="block claim"><div class="tools"><h3>' +
              esc(societies[c.society]) +
              ' · ' +
              (c.kind === 'membership' ? 'Üyelik ve eser bildirimi' : 'Eser bildirimi') +
              '</h3><span class="stage ' +
              c.status +
              '">' +
              stages[c.status] +
              '</span></div>' +
              (c.works.length
                ? c.works
                    .map((w) =>
                      line(
                        w.title,
                        w.unreadable ? 'Beyan okunamadı.' : (w.holders || []).map((h) => esc(h.name) + ' (' + claimRoles[h.role] + ')').join(', '),
                        editableClaim(c)
                          ? btn('Düzenle', 'claimworkform', c.id, w.work) + btn('Çıkar', 'claimdrop', c.id, w.work)
                          : '',
                      ),
                    )
                    .join('')
                : empty('Henüz eser eklenmedi.')) +
              '<div class="buttons">' +
              (editableClaim(c)
                ? btn('Eser ekle', 'claimpick', c.id) +
                  btn('Bilgilerimi düzenle', 'claimedit', c.id) +
                  btn(c.status === 'missing' ? 'Düzelttim, tekrar gönder' : 'Ekibe gönder', 'claimsubmit', c.id, '', true)
                : '') +
              btn('Özet', 'claimprint', c.id) +
              (c.personal ? btn('Kişisel bilgilerimi sil', 'claimforget', c.id) : '') +
              btn('Dosyayı sil', 'claimdelete', c.id) +
              '</div><ul class="claim-log">' +
              claimHistory(c) +
              '</ul></article>',
          )
          .join('')
      : empty('Henüz dosyan yok. Yeni dosya açarak başla.'))
  );
}

function staffClaims() {
  return (
    heading('Telif kayıtları') +
    (state.claims.length
      ? state.claims
          .map(
            (c) =>
              '<article class="block claim"><div class="tools"><h3>' +
              esc(c.composer_name) +
              ' · ' +
              esc(societies[c.society]) +
              '</h3><span class="stage ' +
              c.status +
              '">' +
              stages[c.status] +
              '</span></div><p>' +
              esc(claimKinds[c.kind]) +
              ' · ' +
              esc([c.composer_email, c.composer_phone].filter(Boolean).join(' · ')) +
              ' · Güncelleme ' +
              dateTR(new Date(c.updated * 1000).toISOString()) +
              '</p><details><summary>Kişisel bilgiler (maskeli)</summary>' +
              personalLines(c.personal) +
              '</details>' +
              c.works.map((w) => line(w.title, w.unreadable ? 'Okunamadı.' : (w.holders || []).map((h) => esc(h.name) + ' %' + h.perf + '/%' + h.mech).join(', '))).join('') +
              '<div class="buttons">' +
              btn('Özet', 'claimprint', c.id) +
              (c.personal && !c.personal.unreadable ? btn('Tam kimlik ve IBAN’ı aç', 'claimreveal', c.id) : '') +
              '</div>' +
              (claimFlow[c.status]
                ? form(
                    'claimstatus',
                    hidden('id', c.id) +
                      '<label>Yeni aşama' +
                      choose('status', Object.fromEntries(claimFlow[c.status].map((s) => [s, stages[s]]))) +
                      '</label>' +
                      area('Besteciye not (eksik varsa zorunlu)', 'note', '', 'maxlength="1000"'),
                    'Aşamayı kaydet',
                  )
                : '') +
              '<ul class="claim-log">' +
              claimHistory(c) +
              '</ul></article>',
          )
          .join('')
      : empty('Gönderilmiş dosya yok.'))
  );
}

async function claimClick(op, id, value) {
  const c = id ? getClaim(id) : null;
  if (op === 'claimnew') return modal('Yeni telif kaydı dosyası', claimForm());
  if (op === 'claimedit') return modal('Başvuru bilgileri', claimForm(c));
  if (op === 'claimpick') {
    const left = state.works.filter((w) => !c.works.some((x) => x.work === w.id));
    return modal(
      'Hangi eseri ekleyelim?',
      left.length
        ? left.map((w) => line(w.title, esc(w.genre || ''), btn('Seç', 'claimworkform', c.id, w.id, true))).join('')
        : empty('Bütün eserlerin bu dosyada. Önce Beste yükle bölümünden eser ekleyebilirsin.'),
    );
  }
  if (op === 'claimworkform') {
    modal('Eser bildirimi · ' + (getWork(value)?.title || ''), claimWorkForm(c, value), 'wide');
    return shareTotals($('content').querySelector('form'));
  }
  if (op === 'claimprint') return modal('Dosya özeti', claimPaper(c), 'wide');
  if (op === 'print') return print();
  if (op === 'claimreveal') {
    if (!(await ask('Tam bilgiler açılsın mı?', 'TC kimlik ve IBAN numarasının tamamı görünür. Bu işlem dosyanın geçmişine yazılır ve besteci görür.', 'Aç')))
      return;
    const { personal } = await api('claimreveal', { id });
    await refresh();
    return modal('Dosya özeti · tam bilgiler', claimPaper(getClaim(id), personal), 'wide');
  }
  const confirm = {
    claimdrop: ['Eser dosyadan çıkarılsın mı?', 'Bu esere ait beyan silinir.'],
    claimsubmit: ['Dosya ekibe gönderilsin mi?', 'Ekip inceleme yaparken dosyayı değiştiremezsin. Eksik olursa sana yazarız.'],
    claimforget: ['Kişisel bilgilerin silinsin mi?', 'Kimlik, adres ve banka bilgilerin kalıcı olarak silinir. Dosya ekipteyse eksik aşamasına döner.'],
    claimdelete: ['Dosya tamamen silinsin mi?', 'Kişisel bilgiler, eser beyanları ve geçmiş kalıcı olarak silinir. Birliğe gönderdiğin evraklar bundan etkilenmez.'],
  }[op];
  if (!confirm || !(await ask(confirm[0], confirm[1], 'Onayla'))) return;
  await send(op, { id, work: value });
}

function workspace() {
  const name = roleTab();
  if (me.role === 'staff' && !allowed(tab)) return empty('Bu alana erişiminiz yok.');
  if (['İlan yönetimi', 'Beste arıyorum'].includes(name)) return briefs();
  if (name === 'Talepler' && me.role === 'composer') return wishes() + briefs();
  if (name === 'Telif kaydı') return composerClaims();
  if (name === 'Telif kayıtları') return staffClaims();
  if (name === 'Performans') return pulse();
  if (name === 'Paket ve kazanç') return earnings();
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
// Bestecinin yazdırabildiği kayıt belgesi: yalnızca sistemde gerçekten tutulan bilgiler.
function certificate(w) {
  return modal(
    'Eser kayıt belgesi',
    '<div class="paper"><dl>' +
      [
        ['Eser', w.title],
        ['Kaydı yükleyen', me.name],
        ['Tür', w.genre],
        ['Söz', w.writer],
        ['Beste', w.music],
        ['Belge tarihi', dateTR(new Date().toISOString())],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>')
        .join('') +
      '</dl><h3>Yüklenen dosyalar</h3>' +
      (w.versions
        .map(
          (v) =>
            '<p><b>' +
            labels[v.label] +
            '</b> · ' +
            dateTR(v.created) +
            '<br><code>SHA-256 ' +
            esc(v.digest) +
            '</code></p>',
        )
        .join('') || '<p>Bu eser için dosya kaydı bulunmuyor.</p>') +
      '<p class="fine">Beste Fabrikası’nın yükleme kayıtlarından hazırlanmıştır; resmî tescil yerine geçmez. Elindeki dosyanın SHA-256 özeti buradakiyle aynıysa, dosya yüklendiği günden beri değişmemiştir.</p></div>' +
      btn('Yazdır veya PDF kaydet', 'print', '', '', true),
    'wide',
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
const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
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
      ),
      month = months[d.getUTCMonth()];
    points.push({ n, name: monthly ? month : d.getUTCDate(), full: monthly ? month : d.getUTCDate() + ' ' + month });
  }
  const max = Math.max(1, ...points.map((p) => p.n));
  return (
    '<div class="tools"><h2>Dinlemeler</h2>' +
    btn(monthly ? 'Günlük görünüm' : 'Aylık görünüm', 'period') +
    '</div><div class="chart">' +
    points
      .map((p) => {
        const h = p.n ? 4 + (95 * p.n) / max : 1.5;
        return (
          '<div title="' +
          p.full +
          ' · ' +
          p.n +
          ' dinleme"><b>' +
          (p.n || '') +
          '</b><svg viewBox="0 0 25 100" preserveAspectRatio="none" aria-hidden="true"><rect class="' +
          (p.n ? '' : 'none') +
          '" x="1" y="' +
          (100 - h) +
          '" width="23" height="' +
          h +
          '"/></svg><small>' +
          p.name +
          '</small></div>'
        );
      })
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
    '<p class="tags"><span>' +
      [w.genre, w.mood, w.musical_key, w.bpm && w.bpm + ' BPM', labels[w.vocal] || w.vocal]
        .filter(Boolean)
        .map(esc)
        .join('</span><span>') +
      '</span></p>' +
      (me.role !== 'artist'
        ? '<dl><dt>Söz</dt><dd>' +
          esc(w.writer || '—') +
          '</dd><dt>Müzik</dt><dd>' +
          esc(w.music || '—') +
          '</dd><dt>Yükleme</dt><dd>' +
          dateTR(w.created_at) +
          '</dd></dl>' +
          (w.proof ? '<p><a href="/api/proof/' + w.id + '" download>Eser belgesini indir ↓</a></p>' : '') +
          (me.role === 'composer'
            ? stopList(journey(w)[0], true) +
              '<p class="news">' +
              esc(journey(w)[1]) +
              '</p><div class="buttons">' +
              btn('▶ Dinle', 'listen', w.id, '', true) +
              (w.status === 'published' && !w.sold
                ? btn(w.boosted ? 'Öne çıktı' : 'Öne çıkar', 'boost', w.id)
                : '') +
              btn('Kayıt belgesi', 'certificate', w.id) +
              btn('Sürümler', 'archive', w.id) +
              '</div>'
            : '')
        : btn('▶ Dinle', 'listen', w.id, '', true)) +
      '<h3>Şarkı sözleri</h3><p class="lyrics">' +
      esc(w.lyrics || 'Söz eklenmemiş.') +
      '</p>' +
      (me.role === 'artist' && similar.length
        ? '<h3>Benzer besteler</h3>' +
          similar.map(([x]) => line(x.title, esc(x.genre), btn('▶ Dinle', 'listen', x.id))).join('')
        : ''),
    'work',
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
  if (view === 'Raporlar') {
    dest.innerHTML =
      chart() +
      deepStats() +
      '<h2>Eser bazında</h2>' +
      state.works
        .map((w) =>
          line(w.title, w.plays + ' dinleme · ' + w.likes + ' favori · ' + w.leads + ' talep'),
        )
        .join('');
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
const genres = ['Pop', 'Arabesk', 'Rock', 'Halk müziği', 'Sanat müziği', 'Alternatif', 'Rap', 'Fantezi', 'Slow'],
  moods = ['Hüzünlü', 'Umutlu', 'Neşeli', 'Dingin', 'Öfkeli', 'Romantik', 'Özlem'];
const choices = (id, values) =>
  '<datalist id="' + id + '">' + values.map((v) => '<option value="' + v + '">').join('') + '</datalist>';
const uploadSteps = ['Kaydını ekle', 'Besteni anlat', 'Kontrol et, gönder'];
function upload(w = {}) {
  const step = (i, body) =>
    '<section class="step"' + (i ? ' hidden' : '') + '>' + body + '</section>';
  const extra = (title, hint, body) =>
    '<details><summary>' + title + '<small>' + hint + '</small></summary><div>' + body + '</div></details>';
  return form(
    'upload',
    '<ol class="walk">' +
      uploadSteps
        .map(
          (t, i) =>
            '<li>' +
            btn('<b>' + (i + 1) + '</b>' + t, 'step', '', String(i)).replace(
              '<button',
              '<button' + (i ? '' : ' aria-current="step"'),
            ) +
            '</li>',
        )
        .join('') +
      '</ol>' +
      step(
        0,
        (w.id ? hidden('id', w.id) : state.credit ? '' : hidden('package', 'single')) +
          '<label class="drop"><input type="file" name="file" required accept="audio/*,.mp3,.wav,.m4a"><i aria-hidden="true"></i><strong>Kaydını seç</strong><small>MP3, WAV veya telefonunun ses kaydı · en fazla 32 MB</small></label>' +
          (state.marked ? '<small>Filigran açık · Yalnız 16 bit PCM WAV yükle.</small>' : '') +
          field(
            'Eserin adı',
            'title',
            'text',
            'required maxlength="120" autocomplete="off" value="' + esc(w.title) + '"',
          ) +
          (!w.id && state.credit
            ? '<label>Yükleme şekli' + select('package', ['monthly', 'single']) + '</label>'
            : ''),
      ) +
      step(
        1,
        '<div class="duo">' +
          field(
            'Müzik türü',
            'genre',
            'text',
            'required maxlength="48" list="turler" placeholder="Pop, arabesk, rock…" value="' +
              esc(w.genre) +
              '"',
          ) +
          field(
            'Duygusu',
            'mood',
            'text',
            'maxlength="50" list="duygular" placeholder="Hüzünlü, umutlu…" value="' + esc(w.mood) + '"',
          ) +
          '</div>' +
          choices('turler', genres) +
          choices('duygular', moods) +
          '<label>Kim söylese yakışır?' +
          select('vocal', ['Farketmez', ...vocals.slice(1)], w.vocal) +
          '</label><label>Şarkı sözleri<textarea name="lyrics" maxlength="12000" placeholder="Sözleri buraya yaz. Henüz yoksa boş bırak.">' +
          esc(w.lyrics) +
          '</textarea></label>' +
          (state.localAI ? btn('Yerel modelle söz, tür ve duygu öner', 'localai') : ''),
      ) +
      step(
        2,
        '<div class="look"></div>' +
          extra(
            'Teknik bilgiler',
            'Biliyorsan ekle, bilmiyorsan geç.',
            '<div class="duo">' +
              field('Tempo (BPM)', 'bpm', 'number', 'min="1" max="400" value="' + esc(w.bpm) + '"') +
              field('Ton', 'key', 'text', 'maxlength="16" value="' + esc(w.musical_key) + '"') +
              '</div>' +
              btn('Tempo ve tonu kayıttan tahmin et', 'analyse') +
              rangePicker('Eserin vokal aralığı', w),
          ) +
          extra(
            'Söz, müzik ve hak sahipleri',
            'Başkasıyla birlikte yazdıysan doldur.',
            '<div class="duo">' +
              field('Söz yazarı', 'writer', 'text', 'maxlength="160" value="' + esc(w.writer) + '"') +
              field('Besteci', 'music', 'text', 'maxlength="160" value="' + esc(w.music || me.name) + '"') +
              '</div>' +
              area(
                'Hak sahipleri · her satırda isim | yüzde',
                'shares',
                w.shares,
                'placeholder="Deniz | 60&#10;Ekin | 40"',
              ) +
              input(
                'Satış beklentisi (₺)',
                'asking',
                w.asking ? w.asking / 100 : '',
                'number',
                'step="0.01" min="0.01"',
              ),
          ) +
          extra(
            'Belgeler ve ek kayıt',
            'Varsa ekle. Belgeler PDF, en fazla 5 MB.',
            field('Eser sahipliği belgesi', 'proof', 'file', 'accept=".pdf"') +
              field('Sözleşme', 'contract', 'file', 'accept=".pdf"') +
              field('Enstrümantal sürüm · MP3 veya WAV, 32 MB', 'instrumental', 'file', 'accept=".wav,.mp3"'),
          ) +
          '<label class="check"><input type="checkbox" required name="rights" value="yes">Bu eseri paylaşma yetkim var.</label>' +
          '<small>Ekibimiz onaylamadan eserin katalogda görünmez.</small>',
      ) +
      '<div class="turn">' +
      btn('Geri', 'step', '', 'back').replace('<button', '<button hidden') +
      btn('Devam', 'step', '', 'next', true) +
      (w.id ? '' : btn('Taslak kaydet', 'sketch')) +
      '</div>',
    'İncelemeye gönder',
  ).replace('<button class="primary">', '<button class="primary" hidden disabled>');
}
// Adımlar arası geçiş: ileri giderken aradaki zorunlu alanlar doluysa geçilir.
function goStep(f, to) {
  const steps = [...f.querySelectorAll('.step')],
    now = steps.findIndex((x) => !x.hidden);
  let n = to === 'next' ? now + 1 : to === 'back' ? now - 1 : Number(to),
    bad;
  for (let i = now; i < n && !bad; i++) {
    bad = [...steps[i].querySelectorAll('input,select,textarea')].find((x) => !x.validity.valid);
    if (bad) n = i;
  }
  steps.forEach((x, i) => (x.hidden = i !== n));
  f.querySelectorAll('.walk button').forEach((b, i) => {
    b.classList.toggle('done', i < n);
    if (i === n) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  const [back, next] = f.querySelectorAll('.turn [data-do=step]'),
    send = f.querySelector(':scope > .primary'),
    last = n === steps.length - 1;
  back.hidden = !n;
  next.hidden = last;
  send.hidden = !last;
  send.disabled = !last;
  if (last) {
    const w = { id: '', title: f.elements.title.value, genre: f.elements.genre.value };
    const old = getWork(f.elements.id?.value)?.title;
    f.querySelector('.look').innerHTML =
      '<div class="shelf">' +
      lp(w, covers([w]).get(w.title), false, false).replace('<button', '<button disabled tabindex="-1"') +
      '</div><p><strong>' +
      (old ? 'Yenilenen eserin hazır.' : 'Rafta böyle duracak.') +
      '</strong><span>' +
      esc(f.querySelector('.drop strong').textContent) +
      '</span></p>';
  }
  if (bad) return bad.reportValidity();
  if (n !== now) {
    if ($('modal').open) $('modal').scrollTop = 0;
    else if (f.getBoundingClientRect().top < 0) f.scrollIntoView({ block: 'start' });
  }
}
// Telefonların ses kaydı (M4A vb.) tarayıcıda WAV'a çevrilir; sunucu yalnız MP3 ve WAV alır.
async function toWav(file) {
  const ctx = new AudioContext();
  let sound;
  try {
    sound = await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    ctx.close();
  }
  const rate = sound.duration > 360 ? 24000 : 44100,
    off = new OfflineAudioContext(1, Math.ceil(sound.duration * rate), rate),
    src = off.createBufferSource();
  src.buffer = sound;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0),
    view = new DataView(new ArrayBuffer(44 + pcm.length * 2)),
    text = (at, t) => [...t].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++)
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new File([view], file.name.replace(/\.[^.]+$/, '') + '.wav', { type: 'audio/wav' });
}
// Telif kaydı formlarında üyelik durumu ve yapay zekâ seçimi ilgili alanları açar; pay toplamı canlı hesaplanır.
document.addEventListener('change', (e) => {
  const el = e.target,
    f = el.form;
  if (f?.dataset.op === 'claimsave' && el.name === 'kind')
    for (const [cls, show] of [['.claim-member', el.value === 'membership'], ['.claim-works', el.value === 'works']]) {
      const box = f.querySelector(cls);
      box.hidden = box.disabled = !show;
    }
  if (f?.dataset.op === 'claimwork' && el.name === 'ai') f.querySelector('.claim-ai').hidden = el.value !== 'yes';
});
document.addEventListener('input', (e) => {
  const f = e.target.form;
  if (f?.dataset.op === 'claimwork' && /^h_/.test(e.target.name)) shareTotals(f);
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (!el.matches('.drop input')) return;
  const box = el.closest('.drop'),
    say = (a, b) => {
      box.querySelector('strong').textContent = a;
      box.querySelector('small').textContent = b;
    },
    reject = (why) => {
      el.value = '';
      box.classList.remove('ok');
      say('Başka bir kayıt seç', why);
    };
  let file = el.files[0];
  if (!file) return reject('MP3, WAV veya telefonunun ses kaydı · en fazla 32 MB');
  const name = file.name;
  if (!/\.(mp3|wav)$/i.test(name)) {
    say('Kaydın hazırlanıyor…', name);
    el.setCustomValidity('Kaydın hazırlanıyor, birkaç saniye bekle.');
    try {
      file = await toWav(file);
    } catch {
      return reject('Bu dosya açılamadı. MP3, WAV veya telefonunun ses kaydını seç.');
    } finally {
      el.setCustomValidity('');
    }
    const box2 = new DataTransfer();
    box2.items.add(file);
    el.files = box2.files;
  }
  if (file.size > 32 * 1024 * 1024) return reject('Bu kayıt 32 MB sınırını aşıyor.');
  box.classList.add('ok');
  say(name, 'Kaydın hazır · Değiştirmek için dokun');
});
// Kapalı bir bölümde hatalı alan kalırsa bölüm açılır ki uyarı görünsün.
document.addEventListener('invalid', (e) => e.target.closest('details')?.setAttribute('open', ''), true);
document.addEventListener('keydown', (e) => {
  const f = e.target.closest?.('form[data-op=upload]');
  if (e.key !== 'Enter' || !f || !e.target.matches('input') || f.querySelector(':scope > .primary').hidden === false)
    return;
  e.preventDefault();
  goStep(f, 'next');
});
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
    $('panel').querySelectorAll(
      me.role === 'composer'
        ? '.lp:not(.ghost)'
        : tab === 2 && me.role === 'staff'
          ? ':scope > .block'
          : '.line',
    ),
  );
  // Az eserde arama kutusu kalabalık yapar.
  if (!rows.length || (me.role === 'composer' && rows.length < 9)) return;
  (me.role === 'composer' ? $('panel').querySelector('.rack') : $('panel')).insertAdjacentHTML(
    me.role === 'composer' ? 'beforebegin' : 'afterbegin',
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
    if (tab === 1) content.innerHTML = heading('Beste yükle') + drafts() + upload();
    else content.innerHTML = studio();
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
// Başlıktaki beste kelimesi bestecinin el yazısıyla, ses kelimesi sanatçının rengiyle yazılır.
function headline(text) {
  const hero = document.querySelector('.hero h1');
  if (hero.dataset.yazi === text) return;
  hero.dataset.yazi = text;
  const spot = hero.querySelector('.projektor');
  const dot = document.createElement('span');
  dot.textContent = '.';
  hero.replaceChildren(
    ...text.split(/(\s+)/).map((w) => {
      const look = /^beste/i.test(w) ? 'kalem' : /^ses/i.test(w) ? 'ses' : '';
      if (!look) return w;
      const em = document.createElement('em');
      em.className = look;
      if (look === 'ses') em.append(spot || '', Object.assign(document.createElement('b'), { textContent: w }));
      else em.textContent = w;
      return em;
    }),
    dot,
  );
}
// "Beste nasıl şarkıya dönüşür" ekrana gelince bir kez canlanır.
const story = document.querySelector('.story');
if (story && 'IntersectionObserver' in window) {
  story.classList.add('bekle');
  const eye = new IntersectionObserver(
    ([x]) => {
      if (!x.isIntersecting) return;
      eye.disconnect();
      story.classList.remove('bekle');
    },
    { rootMargin: '0px 0px -30% 0px' },
  );
  eye.observe(story.querySelector('.scenes'));
}
// "Dinlerken karar ver" bölümündeki örnek masa: ton, ses aralığı, karşılaştırma.
document.querySelector('.deck')?.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
  const { pane, tone, voice } = b.dataset;
  if (pane) document.querySelectorAll('.pane').forEach((x, i) => (x.hidden = i !== Number(pane)));
  if (tone) {
    const n = Number(tone);
    $('tone').textContent = ['Sol', 'La♭', 'La', 'Si♭', 'Si', 'Do', 'Do♯'][n + 3] + ' minör';
    $('pace').textContent = Math.round(88 * 2 ** (n / 12)) + ' BPM';
  }
  if (voice) {
    const [low, high] = voice.split('-').map(Number),
      name = b.textContent,
      // Beyaz tuşun klavyedeki yeri; aralıkların uçları hep beyaz tuş.
      at = (m) => (Math.floor(m / 12 - 3) * 7 + [0, 0, 1, 0, 2, 3, 0, 4, 0, 5, 0, 6][m % 12]) * 20,
      bar = document.querySelector('.piyano .sen');
    bar.setAttribute('x', at(low));
    bar.setAttribute('width', at(high) + 19 - at(low));
    for (const x of document.querySelectorAll('[data-nota]')) {
      const m = Number(x.dataset.nota),
        mine = m >= low && m <= high;
      x.classList.toggle('in', mine);
      x.classList.toggle('out', !mine && m >= 55 && m <= 71); // örnek beste: Sol3 – Si4
    }
    $('mine').textContent = name + ': ' + noteName(low) + ' – ' + noteName(high);
    const why = high < 71 ? 'En tiz notaları' : low > 55 ? 'En pes notaları' : '';
    $('fit').textContent = name + (why ? ' aralığını aşıyor' : ' sesine uyuyor');
    $('why').textContent = why
      ? why + ' aralığının dışında, pembe görünüyor. Önerilerinde öne alınmaz.'
      : 'Bestenin bütün notaları aralığının içinde. Önerilerinde öne çıkar.';
  }
});
// Sayfa açılınca "beste" bir kez kalemle yazılır. Her harfin maskesi kalemin izlediği yoldur;
// bitince çizim kaldırılır, geriye düz yazı kalır.
async function handwrite() {
  const em = document.querySelector('.kalem.bekle');
  if (!em) return;
  const done = () => {
    em.querySelector('svg')?.remove();
    em.classList.remove('bekle');
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const e = 'M42 86C52 85 62 76 61 71C60 66 48 72 42 82C36 92 36 101 44 100C52 99 62 91 68 82';
  // [harf, yazıdaki yeri, yolun kayması, yol, başlangıç, süre]
  const strokes = [
    ['b', 0, 0, 'M35 49C26 52 14 78 7 94C2 104 14 104 24 94C33 85 38 73 33 72C27 71 18 79 12 86', 0, 0.6],
    ['e', 30.2, -2, e, 0.62, 0.45],
    ['s', 53.4, -4, 'M88 77C91 71 86 69 80 70C70 72 62 81 71 84C76 85 87 82 84 90C81 96 72 101 63 104', 1.1, 0.45],
    ['t', 83.2, -6, 'M119 49C108 62 98 84 96 93C94 102 102 103 108 97C113 93 117 88 121 83', 1.6, 0.4],
    ['t', 83.2, -6, 'M96 67.500L125 63.500', 2.05, 0.15],
    ['e', 103.7, 71.5, e, 2.25, 0.45],
  ];
  try {
    await document.fonts.load('400 40px Ephesis', 'beste');
    if (!document.fonts.check('400 40px Ephesis', 'beste')) return done();
  } catch {
    return done();
  }
  em.insertAdjacentHTML(
    'afterbegin',
    '<svg viewBox="0 0 100 100" aria-hidden="true"><defs>' +
      strokes
        .map(
          ([, , shift, d], i) =>
            `<mask id="iz${i}" maskUnits="userSpaceOnUse" x="-10" y="35" width="165" height="85"><path pathLength="1" transform="translate(${shift} 0)" d="${d}"/></mask>`,
        )
        .join('') +
      '</defs>' +
      strokes.map(([letter, x], i) => `<text x="${x}" y="100" mask="url(#iz${i})">${letter}</text>`).join('') +
      '</svg>',
  );
  const paths = [...em.querySelectorAll('mask path')].map((p, i) =>
    p.animate([{ strokeDashoffset: 1.03 }, { strokeDashoffset: 0 }], {
      delay: 450 + strokes[i][4] * 1000,
      duration: strokes[i][5] * 1000,
      easing: 'ease-in-out',
      fill: 'both',
    }),
  );
  await Promise.all(paths.map((p) => p.finished)).catch(() => {});
  done();
}
// Beste yazılınca sahne ışığı "sesini"nin üstünde yanar, sondaki nokta kayıt ışığı gibi yanıp söner.
function sing() {
  const em = document.querySelector('.ses.bekle');
  if (!em) return;
  em.classList.remove('bekle');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  em.classList.add('yan');
  document.querySelector('.hero h1 span').classList.add('kayit');
}
handwrite().then(sing);
function render() {
  me = state.me;
  headline(state.site.headline.replace(/\.$/, ''));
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
      ? (me.role === 'composer' && tab ? '' : summary()) +
        '<div class="tabs"><div class="eyebrow">ÇALIŞMA ALANI</div>' +
        tabs[me.role]
          .map((t, i) =>
            !allowed(i) || (me.role === 'composer' && t === 'Bildirimler')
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
async function dropDraft(f) {
  const id = f.dataset.draft;
  if (!id) return;
  await api('discard', { id });
  state.sketches = state.sketches.filter((x) => x.id !== id);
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
      claimsave: 'Dosya kaydedildi. Şimdi eserlerini ekle.',
      claimwork: 'Eser beyanı kaydedildi.',
      claimsubmit: 'Dosya telif ekibine gönderildi.',
      claimforget: 'Kişisel bilgilerin silindi.',
      claimdelete: 'Dosya silindi.',
      claimstatus: 'Aşama kaydedildi, besteciye bildirildi.',
    }[op] || 'Kaydedildi.',
  );
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('button,a');
  if (!el) return;
  const { do: op, open, id, value } = el.dataset;
  try {
    if (['#guven', '#home', '#sorular'].includes(el.getAttribute('href'))) {
      desk = false;
      render();
      return;
    }
    if (open) return openBox(open);
    if (!op) return;
    if (op === 'top') return scrollTo({ top: 0 });
    if (op === 'briefbox') return briefBox();
    if (op.startsWith('claim') || op === 'print') return await claimClick(op, id, value);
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
    if (op === 'certificate') return certificate(getWork(id));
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
    if (op === 'step') return goStep(el.closest('form'), value);
    if (op === 'sketch') {
      const f = el.closest('form'),
        data = Object.fromEntries(new FormData(f));
      for (const k of Object.keys(data)) if (typeof data[k] !== 'string') delete data[k];
      await send('sketch', data);
      // Devam edilen taslak yenisiyle değişir, ikizi kalmaz.
      await dropDraft(f);
      tab = 0;
      return render();
    }
    if (op === 'restore') {
      const draft = JSON.parse(state.sketches.find((x) => x.id === id).payload);
      tab = 1;
      render();
      const f = document.querySelector('form[data-op=upload]');
      f.dataset.draft = id;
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
          if (result[key] && (!f.elements[key].value || (await ask('Alan değiştirilsin mi?', 'Öneri, ' + ({ lyrics: 'söz', genre: 'tür', mood: 'duygu' })[key] + ' alanındaki yazının yerine geçer.', 'Değiştir'))))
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
      !(await ask(el.textContent, 'Bu işlemi onaylıyor musun?'))
    )
      return;

    if (op === 'close') return $('modal').close();
    if (op === 'reveal') {
      const input = el.previousElementSibling,
        show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      el.textContent = show ? 'Gizle' : 'Göster';
      el.setAttribute('aria-label', show ? 'Şifreyi gizle' : 'Şifreyi göster');
      return;
    }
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
      if (await ask('Kodlu giriş sıfırlansın mı?', 'Bu kişinin telefon kodu silinir ve oturumu kapanır.', 'Sıfırla')) await send(op, { id });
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
    if (op === 'edit') return modal('Eserini düzelt', upload(state.works.find((w) => w.id === id)), 'wide');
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
        '<p class="price">' +
          money(p.price_kurus) +
          ' <small>' +
          p.quota +
          ' eser</small></p><p>Ödeme talebi oluşturulur. Otomatik tahsilat yapılmaz.</p>' +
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
      !(await ask(
        el.textContent,
        op === 'sale'
          ? 'Satış kaydedilecek, eser kaldırılacak ve diğer talepler kapanacak.'
          : 'Bu işlemi onaylıyor musun?',
      ))
    )
      return;
    await send(op === 'cancel' ? 'settle' : op, { id, status: value, cancel: op === 'cancel' });
  } catch (err) {
    showError(err);
  }
});
// İlan cümlesi: büyük yazı seçimi izler, açılan pencere küçük kalır.
document.querySelectorAll('.pick select').forEach((s) =>
  s.addEventListener('change', () => (s.previousElementSibling.textContent = s.selectedOptions[0].text)),
);
// Yukarı düğmesi, sayfanın ilk ekranı geçilince görünür.
new IntersectionObserver(([e]) => ($('up').hidden = e.isIntersecting)).observe($('crest'));
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target,
    d = new FormData(f),
    op = f.dataset.op;
  if (op === 'wishing') {
    localStorage.setItem(wishKey, JSON.stringify(Object.fromEntries(d)));
    if (me?.role !== 'artist' || me.status !== 'approved') return openBox('artist');
    desk = true;
    tab = tabs.artist.indexOf('Beste arıyorum');
    render();
    return briefBox();
  }
  const submit = f.querySelector(':scope > .primary');
  if (submit.disabled) return;
  submit.disabled = true;
  submit.classList.add('busy');
  try {
    await send(op, op === 'upload' ? d : Object.fromEntries(d));
    if (op === 'upload') await dropDraft(f);
    if (op === 'brief') localStorage.removeItem(wishKey);
  } catch (err) {
    showError(err);
  } finally {
    submit.disabled = false;
    submit.classList.remove('busy');
  }
});
// Dışına tıklayınca kapanır; yarım kalan form kaybolmasın diye formlu pencereler kapanmaz.
$('modal').addEventListener('click', (e) => {
  if (e.target === $('modal') && !$('content').querySelector('form')) $('modal').close();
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
  if (await ask('Forma aktarılsın mı?', 'Tahmin: ' + bpm + ' BPM · ' + key, 'Aktar')) {
    f.elements.bpm.value = bpm;
    f.elements.key.value = key;
  }
}

// E-postadaki bağlantılar: #dogrula=… ve #sifre=… (# sonrası sunucuya ve kayıtlara hiç gitmez)
async function followLink() {
  const [, kind, token] = /^#(dogrula|sifre)=([a-f0-9]{64})$/.exec(location.hash) || [];
  if (!token) return;
  history.replaceState(null, '', location.pathname);
  if (kind === 'sifre')
    return modal(
      'Yeni şifre belirle',
      '<p>Şifren değişince bütün cihazlardaki oturumların kapanır.</p>' +
        form('reset', hidden('token', token) + newPassword, 'Şifreyi değiştir'),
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
