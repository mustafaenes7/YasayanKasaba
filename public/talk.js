// Konuşmalar: cümleler kasabanın gerçek durumundan kurulur. DOM'a dokunmaz.
import {
  rnd, int, pick, chance, clamp, has, kin, ek, byId, shop, isAdult, full, relOf, relMut, relationsOf, ownerOf, workersOf, shopName,
  changeRel, report, remember, fire, openShop, wedding, startLove, canLove, mePerson, KINDS, SEASONS, seasonOf, isMarketDay,
} from './sim.js';

const TURNS = 3;
export const SHOP_PRICE = 160, TAKEOVER_PRICE = 220;

// ---------- Kim konuşabilir ----------
export function talkBlock(w, p) {
  const me = mePerson(w);
  if (!me) return 'Önce kasabaya taşınmalısın.';
  if (p === me) return 'Kendi kendine konuşmak için erken.';
  if (w.player.talked[p.id] === w.day) return `${ek(p.name, 'le')} bugün konuştun.`;
  if (p.role !== 'bekci' && (w.clock > 22.5 || w.clock < 7)) return 'Şu an uyuyor. Sabahı bekle.';
  if (w.player.energy < 1) return 'Bugünlük hamlen bitti. Yarın yenileri gelir.';
  return null;
}

// ---------- Hatıralar ----------
const deedsOf = (w, id) => w.player.deeds[id] ?? [];
function deed(w, p, k, x) {
  const list = (w.player.deeds[p.id] ??= []);
  list.push(x ? { k, d: w.day, x } : { k, d: w.day });
  if (list.length > 8) list.shift();
}
const RECALL = {
  borc: ['Zor günümde yanımdaydın, unutmadım.', 'Verdiğin borcu her gün düşünüyorum.'],
  hediye: ['Verdiğin hediye hâlâ masamda duruyor.', 'Hediyeni gören herkes kimden diye sordu.'],
  ara: ['Aramızı düzelttiğin günden beri daha rahat uyuyorum.'],
  teselli: ['Geçen gün beni dinlemen iyi geldi.', 'Sen dinleyince derdim yarıya indi.'],
  is: ['Bana iş bulduğun günü unutmam.'],
  goz: ['Dükkânıma göz diktiğini unuttum sanma.', 'Hâlâ dükkânımın camından içeri bakıyor musun?'],
  alay: ['Benimle alay ettiğini unutmadım.', 'Geçen seferki lafın hâlâ içimde.'],
  hakaret: ['Bana söylediklerinden sonra yüzüme bakabiliyorsun demek.', 'O gün ettiğin lafları tek tek hatırlıyorum.'],
  ihbar: ['Bekçiye kimin gittiğini biliyorum.'],
  sir: ['Sırrımı sakladığın için sana borçluyum.'],
  red: ['Sana kalbimi açmıştın. Kolay olmadı, biliyorum.'],
  ode: ['Borcuna sadık çıktın, takdir ettim.'],
};

// ---------- Ses tonu ----------
const TICS = {
  kavgaci: ['Var mı itirazı olan?', 'Lafımı da kesme.', 'Sinirlendirme beni.'],
  sakin: ['Neyse, su akar yolunu bulur.', 'Acele etmeye gerek yok.', 'Her şeyin bir zamanı var.'],
  sakaci: ['Ağlanacak hâlimize gülüyoruz işte.', 'Bunu bir kenara yaz, fıkra olur.', 'Ciddiyim, yani neredeyse.'],
  dedikoducu: ['Benden duymuş olma.', 'Aramızda kalsın ama herkes biliyor.', 'Dahası da var da neyse.'],
  alingan: ['Sen de beni anlamıyorsun zaten.', 'Kimse sormuyor ki beni.', 'Yanlış anlama, alındım yani.'],
  hirsli: ['Ama ben bununla yetinmem.', 'Bu kasaba bana dar.', 'Bir gün hepsi benden bahsedecek.'],
  cimri: ['Konuşmak bedava, neyse ki.', 'Boşa harcanan her lira içimi yakıyor.'],
  comert: ['Bir çay içer misin? Benden.', 'Paylaşınca çoğalıyor, bilirsin.'],
  romantik: ['Hayat biraz da şiirdir.', 'Gün batımını izledin mi bugün?'],
  maceraci: ['Bir gün o nehrin sonunu bulacağım.', 'Bavulum hep hazır durur.'],
  caliskan: ['İşim var, kısa keselim.', 'Sabahın beşinden beri ayaktayım.'],
  tembel: ['Oturarak konuşsak olur mu?', 'Yoruldum, sadece anlatırken bile.'],
};
function say(w, c, text) {
  const p = byId(w, c.who);
  if (isAdult(p) && !c.tic && chance(w, 0.4)) { c.tic = true; text += ' ' + pick(w, TICS[pick(w, p.traits)]); }
  c.log.push({ by: 'npc', t: text });
}
const note = (c, t) => c.log.push({ by: 'note', t });

// ---------- Selam ----------
function greeting(w, p, me) {
  const r = relOf(w, me.id, p.id), v = r.v, h = w.clock;
  const hi = h < 11 ? 'Günaydın' : h < 18 ? 'Selam' : 'İyi akşamlar';
  const old = deedsOf(w, p.id).filter(d => !d.r && w.day - d.d >= 2 && RECALL[d.k]);
  if (old.length && chance(w, 0.6)) { const d = pick(w, old); d.r = 1; return pick(w, RECALL[d.k]); }
  if (r.s === 'es') return pick(w, ['Geldin mi canım? Ben de seni düşünüyordum.', 'Eve gelirken ekmek aldın mı? Neyse, önce otur bakalım.', 'Yüzünü görünce günüm düzeliyor.']);
  if (r.s === 'sevgili') return pick(w, [`${hi} canım. Gözüm yoldaydı.`, 'Bütün gün seni görür müyüm diye dolandım.', 'Tam da adını sayıklıyordum.']);
  if (w.day - w.player.since < 6 && Math.abs(v) < 12) return pick(w, [`${hi}. Sen şu otobüsle gelen değil misin?`, `${hi}. Yeni geldin galiba, seni meydanda gördüm.`, `Demek yeni komşumuz sensin. Ben ${p.name}.`]);
  if (v > 65) return pick(w, [`Ooo ${me.name}! Gel, gel, otur şöyle.`, `${me.name}! Ben de sana geliyordum.`, 'Bak kim gelmiş! Çayı koyuyorum.']);
  if (v > 25) return pick(w, [`${hi} ${me.name}, nasıl gidiyor?`, `${hi}! İyi ki uğradın.`, `Hoş geldin ${me.name}.`]);
  if (v > -20) return pick(w, [`${hi}.`, `${hi}. Bir şey mi lazımdı?`, `${hi} komşu.`, 'Buyur, dinliyorum.']);
  if (v > -55) return pick(w, ['Ne istiyorsun?', 'Yine mi sen?', 'Çabuk söyle, işim var.']);
  return pick(w, ['Seninle konuşacak bir şeyim yok. Ama madem geldin, söyle.', 'Cesaretine hayranım, karşıma çıkabiliyorsun.', 'Bir adım daha yaklaşma. Oradan söyle.']);
}

// ---------- Yardımcılar ----------
const vacancy = (w, s) => s.open && !KINDS[s.kind].public && ownerOf(w, s.kind) && s.cash > 50 && workersOf(w, s.kind).length < KINDS[s.kind].max - 1;
// Oyuncu için biraz daha esnek: dolu kadroya bir kişi daha sığar
const wouldHire = (w, s) => s.open && !KINDS[s.kind].public && s.cash > 20 && workersOf(w, s.kind).length < KINDS[s.kind].max;
const rival = (w, p) => relationsOf(w, p.id).filter(r => r.v < -25 && r.other.id !== w.me && isAdult(r.other) && !r.s.startsWith('e')).pop();
const crushOf = (w, p) => !p.partner && relationsOf(w, p.id).find(r => r.v > 28 && r.other.id !== w.me && !r.other.partner && canLove(p, r.other));
const pay = (from, to, sum) => { from.money -= sum; to.money += sum; };
const cheer = (p, n) => { p.mood = clamp(p.mood + n, 0, 100); };

function reconcile(w, me, p, e) {
  const ok = chance(w, clamp(0.4 + (relOf(w, me.id, p.id).v + relOf(w, me.id, e.id).v) / 260 + (has(me, 'sakin') ? 0.12 : 0) - (has(p, 'kavgaci') ? 0.12 : 0), 0.08, 0.9));
  if (!ok) { changeRel(w, me, p, -5); return false; }
  Object.assign(relMut(w, p.id, e.id), { v: 14, s: '' });
  changeRel(w, me, p, 12); changeRel(w, me, e, 12);
  deed(w, p, 'ara'); deed(w, e, 'ara');
  report(w, Math.floor(w.clock), 6, 'barisma', `${p.name} ile ${e.name} barıştı`, `${me.name} ikisini aynı sofraya oturttu. Kasaba derin bir nefes aldı.`, [p, e, me], `${me.name}, ${p.name} ile ${ek(e.name, 'i')} barıştırdı`);
  return true;
}
function hire(w, p, kind) {
  p.job = kind; p.boss = false; p.role = null; p.idle = 0;
  report(w, Math.floor(w.clock), 3, 'is', `${full(p)} iş buldu`, `${ek(p.name, 'in')} yeni adresi ${shopName(w, kind)}.`, [p]);
}

// ---------- Açılış konuları ----------
// Her konu: ağırlık, söz ve cevap seçenekleri. go() karşı tarafın cevabını döndürür.
const opt = (t, go, x = {}) => ({ t, go, ...x });

function topics(w, p, me) {
  const out = [], v = relOf(w, me.id, p.id).v, add = (n, text, ...opts) => out.push({ n, text, opts });
  const warm = v > -25;

  // Eski hesaplar
  const owed = deedsOf(w, p.id).find(d => d.k === 'borc' && d.x);
  if (owed && p.money > owed.x + 90) add(60, `Dur, önce şunu al: ${owed.x} lira borcum vardı sana.`,
    opt('"Sağ ol, zamanında oldu."', () => { pay(p, me, owed.x); owed.x = 0; changeRel(w, me, p, 5); return pick(w, ['Borç yiğidin kamçısıdır. Asıl ben sağ ol diyeyim.', 'Ohh, sırtımdan yük kalktı.']); }),
    opt('"Boş ver, sende kalsın."', () => { owed.x = 0; changeRel(w, me, p, 16); cheer(p, 10); return pick(w, ['Ciddi misin? Bunu ömrüm oldukça unutmam.', 'Senin gibisi kalmadı bu dünyada.']); }));
  const debt = deedsOf(w, p.id).find(d => d.k === 'aldin' && d.x && w.day - d.d > 5);
  if (debt) add(70, pick(w, [`Lafı uzatmayayım. Benden aldığın ${debt.x} lira ne oldu?`, `Hani şu ${debt.x} lira vardı ya, hatırladın mı?`]),
    opt('"İşte paran, teşekkür ederim."', () => { pay(me, p, debt.x); debt.x = 0; deed(w, p, 'ode'); changeRel(w, me, p, 10); return pick(w, ['Söz verdin, tuttun. Kapım sana hep açık.', 'Helal olsun. Herkes senin gibi değil.']); }, { cost: debt.x }),
    opt('"Biraz daha zaman ver."', () => { debt.d = w.day; changeRel(w, me, p, -7); return pick(w, ['Zaman, zaman… Peki, ama defterime yazıyorum.', 'Son bir kez daha. Son.']); }),
    opt('"Ne parası?"', () => { debt.x = 0; deed(w, p, 'hakaret'); changeRel(w, me, p, -34); return pick(w, ['Demek öyle! Bütün kasaba duyacak bunu.', 'Yazıklar olsun sana. Yazıklar olsun!']); }));

  // Zarardaki dükkân
  const own = p.boss && shop(w, p.job);
  if (own && own.red > 2 && warm) add(40, pick(w, [`${KINDS[p.job].label} her gün zarar yazıyor. Geceleri deftere bakıp bakıp yatamıyorum.`, `Kasada ${own.cash < 0 ? 'para değil borç' : 'üç beş kuruş'} var. Böyle giderse kepengi indireceğim.`, 'Dükkânı kapatırsam ben ne yaparım, onu düşünüyorum.']),
    opt('"Şu parayı al, dükkânı ayakta tut."', () => { me.money -= 80; own.cash += 80; own.red = Math.max(0, own.red - 5); deed(w, p, 'borc', 80); changeRel(w, me, p, 20); cheer(p, 14); return pick(w, ['Ben… ne diyeceğimi bilemiyorum. Kuruşu kuruşuna geri vereceğim.', 'Sen bana dükkânımı geri verdin. Bunu unutmam.']); }, { cost: 80 }),
    opt('"Dayan, bu günler de geçer."', () => { deed(w, p, 'teselli'); changeRel(w, me, p, 6); cheer(p, 5); return pick(w, ['İnşallah. Dinlediğin için sağ ol.', 'Belki de haklısın. Bir hafta daha dişimi sıkayım.']); }),
    opt('"Dükkânı bana satmayı düşünür müsün?"', () => takeover(w, p, me), { cost: TAKEOVER_PRICE, charge: false }));

  // İşsizlik
  if (isAdult(p) && !p.job && warm) {
    const s = w.shops.find(q => vacancy(w, q) && relOf(w, p.id, ownerOf(w, q.kind).id).v > -40);
    add(24, pick(w, [`${p.idle > 3 ? `${p.idle} gündür işsizim.` : 'İşsiz kaldım.'} Sabahları kalkacak bir sebep arıyorum.`, 'Bütün kapıları çaldım. "Haber veririz" diyorlar, o haber gelmiyor.', 'Meydandaki güvercinlerle ahbap oldum, işsizlik böyle bir şey.']),
      ...(s ? [opt(`"${shopName(w, s.kind)} eleman arıyor, seni götüreyim."`, () => {
        const o = ownerOf(w, s.kind);
        if (!chance(w, 0.6 + relOf(w, me.id, o.id).v / 200)) return `Gittik ama ${o.name} "şimdilik düşünmüyorum" dedi. Yine de sağ ol.`;
        hire(w, p, s.kind); deed(w, p, 'is'); changeRel(w, me, p, 22); cheer(p, 18); return `${o.name} hemen "yarın başla" dedi! Sana bir yemek borcum var.`;
      })] : []),
      opt('"Bir yolunu bulursun, sen güçlüsün."', () => { deed(w, p, 'teselli'); changeRel(w, me, p, 5); cheer(p, 5); return pick(w, ['Bunu duymaya ihtiyacım varmış.', 'Laf karın doyurmuyor ama iyi geldi.']); }),
      opt('"Al şunu, bu hafta idare et."', () => { pay(me, p, 40); deed(w, p, 'borc', 40); changeRel(w, me, p, 14); cheer(p, 9); return pick(w, ['İlk maaşımla geri ödeyeceğim, söz.', 'Yerin dibine girdim ama alıyorum. Sağ ol.']); }, { cost: 40 }));
  }

  // Parasızlık
  if (isAdult(p) && p.job && p.money < 50 && warm) add(20, pick(w, ['Ayın sonunu getiremiyorum, ay zaten yeni başladı.', `Cebimde ${Math.max(1, Math.round(p.money))} lira var. Sayması kolay oluyor bari.`]),
    opt('"Al, lazım olur."', () => { pay(me, p, 50); deed(w, p, 'borc', 50); changeRel(w, me, p, 15); cheer(p, 9); return pick(w, ['Allah razı olsun. Yazdım bunu bir kenara.', 'Hiç beklemezdim. Geri ödeyeceğim.']); }, { cost: 50 }),
    opt('"Hepimiz aynı gemideyiz."', () => { changeRel(w, me, p, 4); return pick(w, ['Gemi su alıyor ama yalnız değiliz en azından.', 'Doğru. Bir tek ben değilim yani.']); }),
    opt('"Harcamayı bilmiyorsun demek ki."', () => { deed(w, p, 'alay'); changeRel(w, me, p, -12); cheer(p, -6); return pick(w, ['Akıl vermek kolay tabii.', 'Sorduğuma pişman oldum.']); }));

  // Hırsızın itirafı
  const sin = p.mem.find(m => m.t.startsWith('Kimse bilmiyor'));
  if (sin && v > 45) add(50, 'Sana bir şey söyleyeceğim ama yemin et. O kasadan eksilen para var ya… Bendim. Aç kalmıştım.',
    opt('"Sırrın bende kalır."', () => { sin.t = 'O geceyi bir tek sana anlattı'; deed(w, p, 'sir'); changeRel(w, me, p, 24); cheer(p, 15); return 'İçimde taş gibiydi. Sen iyi bir dostsun.'; }),
    opt('"Gidip sahibine geri vermelisin."', () => { sin.t = 'Çaldığı paranın pişmanlığını yaşıyor'; const ok = chance(w, 0.5); changeRel(w, me, p, ok ? 8 : -8); cheer(p, ok ? 8 : -8); return ok ? 'Haklısın. Kapısının altından atacağım, kimse görmeden.' : 'Kolay mı sanıyorsun? Keşke söylemeseydim.'; }),
    opt('"Bunu bekçiye söylemek zorundayım."', () => { sin.t = 'Hırsızlığı ortaya çıktı'; deed(w, p, 'ihbar'); changeRel(w, me, p, -70); cheer(p, -25); report(w, Math.floor(w.clock), 8, 'hirsizlik', `Soygunun faili bulundu: ${full(p)}`, `İhbarı ${ek(me.name, 'in')} yaptığı konuşuluyor. ${p.name} tek kelime etmedi.`, [p, me], `${p.name} ihbar edildi`); return 'Sana güvenmiştim. Defol git gözümün önünden!'; }));

  // Husumet
  const foe = isAdult(p) && rival(w, p);
  if (foe && warm) {
    const e = foe.other;
    add(26, pick(w, [`Şu ${e.name} yok mu, görünce tansiyonum çıkıyor.`, `${ek(e.name, 'le')} aynı sokaktan geçmemek için yolumu uzatıyorum.`, `${e.name} dün yine selam vermedi. Ben mi vereceğim? Asla.`, `${ek(e.name, 'in')} adını yanımda anma, günüm bozuluyor.`]),
      opt(`"Aranızı düzeltmeme izin ver."`, () => (reconcile(w, me, p, e) ? pick(w, [`İnanamıyorum. ${e.name} elimi sıktı. Sen ne yaptın öyle?`, `Oturduk konuştuk. Meğer ${e.name} de sıkılmış bu işten.`]) : pick(w, [`Denedin, sağ ol. Ama ${e.name} önce özür dileyecek.`, 'Bu iş seni de beni de aşar. Bırak.']))),
      opt(`"Haklısın, ${e.name} çekilmez biri."`, () => { changeRel(w, me, p, 12); changeRel(w, p, e, -8); if (chance(w, 0.4)) { changeRel(w, me, e, -16); overheard(`Söylediğin ${ek(e.name, 'in')} kulağına gitti.`); } return pick(w, ['Sonunda beni anlayan biri!', 'Gördün mü? Herkes biliyor da susuyor.']); }),
      opt('"Beni karıştırma."', () => { changeRel(w, me, p, -3); return pick(w, ['Peki, tarafsız kal bakalım. Nereye kadar?', 'Tamam tamam, sustum.']); }));
  }

  // Aşk
  const love = isAdult(p) && warm && v > 0 && crushOf(w, p);
  if (love) {
    const c = love.other;
    add(24, pick(w, [`${c.name} hakkında ne düşünüyorsun? Öylesine soruyorum canım.`, `${c.name} bugün bana gülümsedi. Ya da güneş gözüne geldi, emin değilim.`, `Sence ${c.name} papatya sever mi?`]),
      opt('"Git konuş, belli ki o da istiyor."', () => { changeRel(w, p, c, 14); changeRel(w, me, p, 9); cheer(p, 10); return pick(w, ['Diyorsun? Peki. Yarın. Yarın kesin.', 'Elim ayağım titriyor ama deneyeceğim.']); }),
      opt('"Acele etme, önce emin ol."', () => { changeRel(w, me, p, 3); return pick(w, ['Mantıklı. Sıkıcı ama mantıklı.', 'Aklım seni dinliyor, kalbim dinlemiyor.']); }),
      opt(`"${c.name} sana bakmaz."`, () => { deed(w, p, 'alay'); changeRel(w, me, p, -14); changeRel(w, p, c, -10); cheer(p, -10); return pick(w, ['Bu kadar açık söylemen gerekmezdi.', 'Doğru. Kim baksın bana.']); }));
  }

  // Son günlerde başından geçen
  const n = [...w.news].reverse().find(x => x.p.includes(p.id) && w.day - x.d <= 6 && x.w > 2 && AFTER[x.k] && !(x.k === 'yeni' && w.day - x.d > 4));
  if (n && isAdult(p)) {
    const other = n.p.filter(id => id !== p.id).map(id => byId(w, id)).find(Boolean);
    const lead = n.p[0] === p.id;
    const text = AFTER[n.k](w, p, other, lead, me);
    if (text) add(30, text, ...reactions(w, p, me, BAD.has(n.k)));
  }

  // Sıradan sohbet
  if (!isAdult(p)) {
    add(20, pick(w, ['Öğretmen çok ödev verdi. Sen büyüksün, yapsana benim yerime.', 'Büyüyünce dondurmacı olacağım. Hem satar hem yerim.', 'Nehirde kocaman bir balık gördüm! Bu kadardı! Yok, bu kadar!', 'Çan kulesine çıkmak yasakmış. Peki merdiveni neden var?']),
      opt('"Anlat bakalım, dinliyorum."', () => { changeRel(w, me, p, 8); cheer(p, 8); return pick(w, ['Sen diğer büyükler gibi değilsin!', 'Sonra var ya, sonra… Unuttum. Ama güzeldi.']); }),
      opt('"Al, kendine şeker al."', () => { me.money -= 5; changeRel(w, me, p, 12); cheer(p, 12); return 'Oley! Kimseye söylemem, yoksa hepsi ister!'; }, { cost: 5 }),
      opt('"Önce ödevini bitir."', () => { changeRel(w, me, p, -4); return 'Of ya, sen de annem gibisin.'; }));
  } else {
    const best = relationsOf(w, p.id).find(r => r.s === 'dost' && r.other.id !== me.id)?.other;
    if (best) add(8, pick(w, [`Bu kasabada bir tek ${ek(best.name, 'e')} güvenirim.`, `${best.name} olmasa çoktan bavulumu toplamıştım.`]), ...reactions(w, p, me, false));
    if (p.mood < 36 && warm) add(26, pick(w, ['Bugünlerde içimden hiçbir şey gelmiyor.', 'Bazen otobüs saatlerine bakıyorum. Öylesine.', 'Geceleri tavana bakıp sabahı bekliyorum.']), ...reactions(w, p, me, true));
    const sky = { gunesli: ['Şu havaya bak, insan çalışmaya utanır.', 'Güneş çıkınca herkes birbirine selam veriyor, fark ettin mi?'], bulutlu: ['Hava kapalı, dizlerim yağmur diyor.'], yagmurlu: ['Yağmur güzel de, çatı akıtmasa daha güzel.', 'Şemsiyemi üçüncü kez kaybettim.'], karli: ['Kar yağınca kasaba ne kadar sessizleşiyor.', 'Odun yetişecek mi bu kışa, onu düşünüyorum.'], firtina: ['Bu rüzgârda dışarı çıktığına göre ya cesursun ya deli.'] }[w.weather];
    add(9, isMarketDay(w.day) ? pick(w, ['Pazarı gezdin mi? Domatesler ateş pahası.', 'Pazar günleri kasaba kendine geliyor.']) : pick(w, sky), ...reactions(w, p, me, false));
    add(6, pick(w, [`${SEASONS[seasonOf(w.day)]} bana hep gençliğimi hatırlatır.`, p.job ? 'İş güç işte. Aynı tas, aynı hamam.' : 'Boş durmak da yoruyormuş insanı.', 'Dün gece tuhaf bir rüya gördüm. Kasabada kimse yoktu, bir tek çeşme akıyordu.']), ...reactions(w, p, me, false));
  }
  return out;
}

let pendingNote = null; // seçeneğin yan etkisi; choose() konuşmaya not olarak ekler
const overheard = t => { pendingNote = t; };

const BAD = new Set(['kavga', 'iflas', 'isten', 'hirsizlik', 'dedikodu', 'hastalik', 'firtina', 'aksilik', 'ayrilik', 'bosanma', 'dusmanlik', 'soguma']);
const AFTER = {
  kavga: (w, p, o, lead, me) => o && (o === me ? null : pick(w, [`${ek(o.name, 'le')} kavgamızı duymuşsundur. O başlattı.`, `${o.name} haddini aştı. Ben de sustum mu? Susmadım.`])),
  iflas: (w, p, o, lead) => (lead ? 'Kepengi indirdiğim an var ya… O sesi hâlâ duyuyorum.' : 'Dükkân kapandı, biz de açıkta kaldık.'),
  isten: (w, p, o, lead) => (lead ? pick(w, ['Beni kapının önüne koydular. Yıllardır oradaydım.', 'İşten çıkarıldım. Daha evdekilere söylemedim.']) : 'Birini işten çıkarmak kolay mı sanıyorlar? Bütün gece uyumadım.'),
  hirsizlik: (w, p, o, lead) => (lead && p.mem.some(m => m.t.includes('yakalandı')) ? 'Herkes bana hırsız gözüyle bakıyor. Haklılar da.' : p.role === 'bekci' ? 'Hırsızı enseledim ama içim rahat değil. Adam açtı.' : 'Dükkânıma girmişler. Artık gözüm hep kapıda.'),
  dedikodu: (w, p, o, lead) => (lead ? 'Hakkımda konuşulanları duydun mu? Hepsi yalan. Yani, çoğu.' : null),
  hastalik: () => 'Yeni kalktım yataktan. Çorbayı bırakan sen miydin?',
  firtina: () => 'Çatının yarısı uçtu. Yıldızları seyrediyorum, romantik oldu biraz.',
  aksilik: () => 'Bir aksilik bir aksiliği çekiyor. Masrafı görsen ağlarsın.',
  ayrilik: (w, p, o) => (o ? `${ek(o.name, 'le')} bitti. İyiyim. İyiyim dedim ya.` : null),
  bosanma: () => 'Ev çok sessiz. İnsan kavgayı bile özlüyormuş.',
  dusmanlik: (w, p, o, lead, me) => (o && o !== me ? `${ek(o.name, 'le')} aramızdaki defter kapandı. Temelli.` : null),
  soguma: (w, p, o) => (o ? `${ek(o.name, 'le')} eskiden ne güzel anlaşırdık.` : null),
  barisma: (w, p, o) => (o ? 'Barışmak kavga etmekten zormuş ama değdi.' : null),
  dugun: w => pick(w, ['Evlilik güzel şey. Çorapların yerini hâlâ öğrenemedim.', 'Düğünden beri ayaklarım yere basmıyor.']),
  ask: (w, p, o) => (o ? `${o.name} yok mu, insanın içini ısıtıyor.` : null),
  dostluk: (w, p, o, l, me) => (o && o !== me ? `${ek(o.name, 'le')} kırk yıllık dost gibi olduk.` : null),
  define: () => 'Bahçeden para çıktı diye herkes kazma küreğe sarılmış, gülüyorum.',
  yarisma: () => 'Tavlada kasaba şampiyonuyum, haberin olsun. İmza ister misin?',
  acilis: () => 'Dükkânı yeni açtım, elim ayağıma dolaşıyor. Ama benim, düşünsene!',
  basari: () => 'İşler açıldı, maşallah de. Nazar değmesin.',
  gorev: () => 'Yeni görev, yeni dert. Ama gurur da veriyor insana.',
  is: (w, p, o, lead) => (lead ? 'Yeni işe başladım. Akşam yorgun ama mutlu yatıyorum.' : null),
  yeni: (w, p) => (p.mem[0]?.t.includes('taşındı') ? 'Ben de yeniyim sayılır. Burada herkes herkesi tanıyor, tuhaf geliyor.' : null),
  yardim: (w, p, o, lead) => (o ? 'Kasabada hâlâ iyi insanlar var, bunu gördüm.' : null),
};

function reactions(w, p, me, bad) {
  if (bad) return [
    opt('"Seni anlıyorum, anlat."', () => { deed(w, p, 'teselli'); changeRel(w, me, p, has(p, 'alingan') ? 10 : 7); cheer(p, 8); return pick(w, ['Dinleyen olunca insan hafifliyor.', 'Kimse sormamıştı. Sağ ol.', 'Anlatacak çok şey var da, bu kadarı bile iyi geldi.']); }),
    opt('"Takma kafana, gül geç."', () => { const ok = has(p, 'sakaci') || has(p, 'sakin') || chance(w, 0.45); changeRel(w, me, p, ok ? 6 : -5); cheer(p, ok ? 6 : -3); return ok ? pick(w, ['Ha ha! Haklısın, ağlasam ne olacak.', 'Güldürdün beni, uzun zaman olmuştu.']) : pick(w, ['Gülünecek bir şey göremiyorum.', 'Senin başına gelse gülemezdin.']); }),
    opt('"Biraz da sen kendin ettin."', () => { const ok = has(p, 'sakin') && chance(w, 0.5); if (!ok) deed(w, p, 'alay'); changeRel(w, me, p, ok ? 4 : -13); return ok ? 'Acı ama doğru. Dürüstlüğünü sevdim.' : pick(w, ['Bir de senden azar işitecektim, o eksikti.', 'Sana anlatanda kabahat.']); }),
  ];
  return [
    opt('"Ne güzel, keyfin yerinde olsun."', () => { changeRel(w, me, p, 5); cheer(p, 4); return pick(w, ['Eksik olma, senin de.', 'Güzel insansın vesselam.', 'Darısı başına.']); }),
    opt('Bir şaka patlat', () => { const ok = !has(p, 'alingan') && chance(w, has(me, 'sakaci') ? 0.85 : 0.6); changeRel(w, me, p, ok ? 8 : -6); cheer(p, ok ? 8 : -3); return ok ? pick(w, ['Ha ha ha! Bunu kahvehanede anlatacağım!', 'Karnıma ağrı girdi, dur!', 'Senden hiç beklemezdim bunu!']) : pick(w, ['Hı. Komik.', 'Anlamadım. Bana mı güldün sen?']); }),
    opt('Başını sallayıp dinle', () => { changeRel(w, me, p, 3); return pick(w, ['İyi dinleyicisin, onu fark ettim.', 'Neyse, çok konuştum yine.']); }),
  ];
}

// ---------- Dükkân devri ----------
function takeover(w, p, me) {
  const s = shop(w, p.job), v = relOf(w, me.id, p.id).v;
  if (me.job === p.job && me.boss) return 'Zaten senin ya!';
  if (!chance(w, clamp(0.3 + s.red * 0.05 + v / 200 - (has(p, 'hirsli') ? 0.2 : 0), 0.05, 0.9))) {
    deed(w, p, 'goz'); changeRel(w, me, p, -9);
    return pick(w, ['Bu dükkân benim alın terim! Bir daha ağzına alma.', 'Ha, demek onun için geldin. Anlaşıldı.']);
  }
  if (me.boss) return 'Satardım da, bir dükkânın var zaten. İkisine birden yetişemezsin.';
  const kind = p.job, slot = workersOf(w, kind).length < KINDS[kind].max - 1;
  pay(me, p, TAKEOVER_PRICE);
  if (me.job) fire(w, me);
  fire(w, p);
  const cash = Math.max(60, s.cash);
  openShop(w, s, me, `${full(p)} yılların dükkânını ${ek(me.name, 'e')} devretti. Tabelayı birlikte değiştirdiler.`);
  s.cash = cash;
  if (slot && v > 10) { p.job = kind; changeRel(w, me, p, 8); return 'Anahtar sende artık. Beni de yanında çalıştırırsan gözüm arkada kalmaz.'; }
  return 'Al anahtarı. Ona iyi bak, olur mu?';
}

export function buyVacant(w, kind) {
  const me = mePerson(w), s = shop(w, kind);
  if (!me || s.open || me.boss || me.money < SHOP_PRICE || w.player.energy < 2) return false;
  w.player.energy -= 2; me.money -= SHOP_PRICE;
  openShop(w, s, me, `${full(me)} bavulundaki son parayı bu dükkâna yatırdı. Kasabalı merakla kapıda bekliyor.`);
  return true;
}
// Günlük iş: işi olmayan da para kazanabilsin
const GIGS = [['İskelede balık kasası taşıdın', 'Elbisen üç gün balık kokacak.'], ['Tarlada çapa yaptın', 'Belin tutuldu ama hava güzeldi.'], ['Birinin çatısını onardın', 'Yukarıdan bütün kasaba görünüyordu.'], ['Pazar tezgâhı kurdun', 'İki limon hediye ettiler.'], ['Kahvehanenin bulaşığını yıkadın', 'Kulağına üç dedikodu geldi, üçü de eski.'], ['Okulun bahçesini süpürdün', 'Çocuklar arkandan yine yaprak döktü.']];
export function gig(w) {
  const me = mePerson(w);
  if (!me || w.player.energy < 1) return null;
  w.player.energy--;
  const sum = int(w, 16, 26) + (has(me, 'caliskan') ? 6 : 0), [t, extra] = pick(w, GIGS);
  me.money += sum;
  return `${t}, ${sum} lira kazandın. ${extra}`;
}
export function quitJob(w) {
  const me = mePerson(w);
  if (!me?.job || me.boss) return false;
  const o = ownerOf(w, me.job);
  fire(w, me); remember(w, me, 'İşinden ayrıldı');
  if (o) changeRel(w, me, o, -6);
  return true;
}

// ---------- Genel seçenekler ----------
function menu(w, c, p, me) {
  const r = relOf(w, me.id, p.id), v = r.v, list = [], add = (n, id, o) => { if (!c.used.has(id)) list.push({ n: n + rnd(w) * 3, id, ...o }); };

  if (isAdult(p)) {
    add(5, 'haber', opt('"Kasabada ne var ne yok?"', () => gossip(w, p, me)));
    const known = relationsOf(w, p.id).filter(x => x.other.id !== me.id && Math.abs(x.v) > 18);
    if (known.length) { const k = pick(w, known); add(4, 'fikir', opt(`"${k.other.name} hakkında ne düşünürsün?"`, () => opinion(w, p, k))); }
    add(3, 'nasil', opt('"Sen nasılsın, gerçekten?"', () => { changeRel(w, me, p, 4); return howAreYou(w, p); }));

    if (r.s === 'sevgili') {
      if (v > 72 && w.day - r.d > 6) add(12, 'evlen', opt('"Benimle evlenir misin?"', () => {
        if (chance(w, clamp((v - 45) / 45 + (has(p, 'romantik') ? 0.2 : 0), 0.2, 0.95))) { wedding(w, me, p); return 'Evet! Evet, bin kere evet! Hemen davulcuya haber ver!'; }
        changeRel(w, me, p, -8); return 'Seni seviyorum ama… Biraz daha zamana ihtiyacım var.';
      }));
      add(7, 'sevgi', opt('"Seninle olmak bana iyi geliyor."', () => { changeRel(w, me, p, 9); cheer(p, 9); cheer(me, 5); return pick(w, ['Aynı şeyi ben söyleyecektim.', 'Bunu her gün duymak isterim.']); }));
      add(1, 'ayril', opt('"Bence ayrılmalıyız."', () => split(w, me, p)));
    } else if (r.s === 'es') {
      add(7, 'sevgi', opt('"İyi ki seninle evlenmişim."', () => { changeRel(w, me, p, 8); cheer(p, 9); cheer(me, 5); return pick(w, ['Bugün bulaşık senden o zaman.', 'Ben de her sabah onu düşünüyorum.']); }));
    } else if (!me.partner && !p.partner && canLove(me, p)) {
      if (v > 55) add(9, 'acil', opt('Duygularını itiraf et', () => {
        if (chance(w, clamp((v - 30) / 55 + (has(p, 'romantik') ? 0.15 : 0), 0.15, 0.95))) { startLove(w, me, p); return pick(w, ['Ben de bunu söylemeni bekliyordum. Kaç gündür!', 'Sonunda! Kasabada bir tek sen fark etmemiştin.']); }
        deed(w, p, 'red'); changeRel(w, me, p, -14); cheer(me, -12); return pick(w, ['Sen benim için çok iyi bir dostsun… Lütfen bozmayalım.', 'Ah. Ben… öyle düşünmemiştim hiç.']);
      }));
      else if (v > 8) add(5, 'flort', opt('"Bugün çok hoş görünüyorsun."', () => { const ok = chance(w, 0.5 + v / 120 + (has(p, 'romantik') ? 0.2 : 0)); changeRel(w, me, p, ok ? 11 : -8); return ok ? pick(w, ['Ay, sen de! Yani… teşekkür ederim.', 'Yüzüm mü kızardı? Güneştendir.']) : pick(w, ['Lafı değiştirelim istersen.', 'Bunu herkese söylüyorsundur.']); }));
    }

    if (me.money >= 25) add(3, 'hediye', opt('Küçük bir hediye ver', () => { me.money -= 25; deed(w, p, 'hediye'); changeRel(w, me, p, has(p, 'cimri') ? 15 : 11); cheer(p, 9); return pick(w, ['Bana mı? Ne zahmet ettin!', 'Bunu nereden bildin? Tam istediğim şey.', 'Kimse bana hediye almazdı.']); }, { cost: 25 }));
    if (v > 25 && p.money > 150 && me.money < 90 && !deedsOf(w, p.id).some(d => d.k === 'aldin' && d.x)) add(6, 'borc', opt('"Bana biraz borç verebilir misin?"', () => {
      if (!chance(w, 0.35 + v / 130 - (has(p, 'cimri') ? 0.5 : 0) + (has(p, 'comert') ? 0.3 : 0))) { changeRel(w, me, p, -4); return has(p, 'cimri') ? 'Borç mu? Ayağım kaydı, gitmem lazım.' : 'Keşke verebilsem, ben de sıkışığım.'; }
      const x = int(w, 4, 8) * 10; pay(p, me, x); deed(w, p, 'aldin', x); return `Al şu ${x} lirayı. Ama unutma, geri isterim.`;
    }));
    const s = p.boss && shop(w, p.job);
    if (s && !me.boss && me.job !== p.job && wouldHire(w, s)) add(8, 'is', opt('"Yanında çalışabilir miyim?"', () => {
      if (!chance(w, 0.5 + v / 90 + (has(me, 'caliskan') ? 0.2 : has(me, 'tembel') ? -0.2 : 0))) { changeRel(w, me, p, -2); return pick(w, ['Seni daha yeni tanıyorum, bir düşüneyim.', 'Şimdilik kendi yağımla kavruluyorum.']); }
      if (me.job) fire(w, me);
      hire(w, me, p.job); changeRel(w, me, p, 6); return pick(w, ['Yarın sabah erkenden gel. Geç kalana çay yok.', 'Anlaştık! Önlüğün arkada asılı.']);
    }));
    if (s && !me.boss && me.money >= TAKEOVER_PRICE && v > 20) add(2, 'devir', opt('"Dükkânını bana devreder misin?"', () => takeover(w, p, me), { cost: TAKEOVER_PRICE, charge: false }));
    add(v < -20 ? 6 : 1, 'hakaret', opt(v < -20 ? 'Ağzına geleni söyle' : 'Damarına bas', () => insult(w, p, me)));
    if (v < -12) add(8, 'ozur', opt('"Aramızdaki soğukluk için üzgünüm."', () => { const ok = chance(w, has(p, 'kavgaci') || has(p, 'alingan') ? 0.45 : 0.7); changeRel(w, me, p, ok ? 18 : 2); return ok ? pick(w, ['Bunu söylemen kolay olmamıştır. Peki, yeni bir sayfa.', 'Ben de fazla uzattım galiba.']) : pick(w, ['Lafla olmuyor o işler.', 'Göreceğiz bakalım.']); }));
  } else {
    add(5, 'okul', opt('"Okul nasıl gidiyor?"', () => { changeRel(w, me, p, 4); return pick(w, ['Teneffüsler çok güzel. Dersler… teneffüsler çok güzel.', 'Dün tahtaya kalktım, hepsini bildim! Birini bildim.']); }));
    add(5, 'casus', opt('"Büyükler ne konuşuyor?"', () => gossip(w, p, me)));
  }
  return list.sort((a, b) => b.n - a.n).slice(0, 4);
}

function insult(w, p, me) {
  deed(w, p, 'hakaret'); changeRel(w, me, p, -26); cheer(p, -8);
  if (has(p, 'kavgaci') || chance(w, 0.3)) {
    w.stats.fights++; cheer(me, -5);
    report(w, Math.floor(w.clock), 5, 'kavga', `${me.name} ile ${p.name} birbirine girdi`, `Lafı ilk ${ek(me.name, 'in')} attığı söyleniyor. ${pick(w, ['Araya girenlerin de gömleği yırtıldı.', 'Bekçi zor ayırdı.'])}`, [me, p], `${me.name} ve ${p.name} kavga etti`);
    return pick(w, ['Sen kime ne dediğini sanıyorsun?! Gel buraya!', 'İşte bu son damlaydı!']);
  }
  return pick(w, ['Bunu yanına bırakmam.', 'Senden de bu beklenirdi zaten.', 'Ağzından çıkanı kulağın duysun.']);
}
function split(w, me, p) {
  me.partner = p.partner = null;
  Object.assign(relMut(w, me.id, p.id), { s: '', v: -12 });
  cheer(me, -10); cheer(p, -22);
  report(w, Math.floor(w.clock), 5, 'ayrilik', `${me.name} ile ${ek(p.name, 'in')} yolları ayrıldı`, 'Köprüde son bir kez konuştukları görüldü.', [me, p], `${me.name} ve ${p.name} ayrıldı`);
  return pick(w, ['Demek buraya kadarmış. Hoşça kal.', 'Bunu gözlerimin içine bakarak söyledin ya, helal olsun.']);
}

function howAreYou(w, p) {
  const m = p.mood;
  if (m > 72) return pick(w, ['Vallahi çok iyiyim. Şaşırtıcı ama iyiyim!', p.partner ? `${byId(w, p.partner)?.name ?? 'O'} yanımda, keyfim yerinde. Daha ne isteyeyim?` : 'Sabah kalkarken türkü söylüyorum, o derece.']);
  if (m > 48) return pick(w, ['Yuvarlanıp gidiyoruz işte.', 'Ne iyi ne kötü. Yaşıyoruz.', p.money > 300 ? 'Kenarda üç beş kuruş var, rahatım.' : 'Paramız olsa daha iyi olurdu tabii.']);
  return pick(w, ['Sorma. Sahiden sorma.', !p.job ? 'İş yok, para yok, uyku da yok.' : 'Yorgunum. Uykuyla geçmeyen cinsinden.', 'Gülümsüyorsam bil ki âdet yerini bulsun diye.']);
}
function opinion(w, p, { other: o, v, s }) {
  if (s === 'es') return pick(w, [`${o.name} benim evim. Horlasa da.`, v < 10 ? 'Evliyiz işte. Başka ne diyeyim?' : 'İyi ki o var.']);
  if (s === 'sevgili') return `${o.name} mi? Sesimin tonu değişti, fark ettin değil mi?`;
  if (v > 55) return pick(w, [`${o.name} candır, can. Laf söyletmem.`, `${ek(o.name, 'e')} kapımın anahtarını veririm, o kadar.`]);
  if (v > 18) return pick(w, [`İyi insandır ${o.name}. ${has(o, 'cimri') ? 'Hesap gelince lavaboya gider, o ayrı.' : has(o, 'dedikoducu') ? 'Yalnız yanında çok konuşma.' : has(o, 'kavgaci') ? 'Parlar ama çabuk söner.' : 'Zararı dokunmaz kimseye.'}`, `Severim ${ek(o.name, 'i')}. Neden sordun?`]);
  if (v > -50) return pick(w, [`${o.name} ile yıldızımız barışmadı.`, `${ek(o.name, 'i')} mi soruyorsun? Uzak dursun, başka ihsan istemem.`]);
  return pick(w, [`${o.name} yüzünden bu kasabadan soğudum.`, `${ek(o.name, 'le')} aynı mezarlığa bile girmem.`]);
}
// Kasabadan gerçek bir bilgi verir
function gossip(w, p, me) {
  const out = [], not = x => x && x.id !== me.id && x.id !== p.id;
  for (const s of w.shops) { const o = ownerOf(w, s.kind); if (s.open && s.red > 2 && not(o)) out.push(`${shopName(w, s.kind)} batıyormuş. ${o.name} belli etmiyor ama gözünün altı mosmor.`); if (vacancy(w, s) && s.cash > 120 && not(o)) out.push(`${shopName(w, s.kind)} için eleman arıyorlarmış, haberin olsun.`); if (!s.open) out.push(`${KINDS[s.kind].label} boş duruyor. Cesareti olan alır, parayı bulur.`); }
  for (const [k, r] of Object.entries(w.rel)) {
    const [a, b] = k.split('-').map(id => byId(w, Number(id)));
    if (!not(a) || !not(b) || !isAdult(a) || !isAdult(b) || kin(a, b)) continue;
    if (!r.s && r.v > 34 && !a.partner && !b.partner && canLove(a, b)) out.push(`${a.name} ile ${b.name} arasında bir şeyler var. Bakışlardan belli.`);
    if (r.v < -40) out.push(`${a.name} ile ${ek(b.name, 'i')} aynı masaya oturtma, masa uçar.`);
  }
  for (const x of w.people) if (not(x) && isAdult(x) && x.low > 10) out.push(`${x.name} iyi değil bu aralar. Gidecek diye korkuyorum.`);
  const about = w.people.filter(x => not(x) && isAdult(x)).map(x => ({ x, v: relOf(w, me.id, x.id).v })).filter(q => Math.abs(q.v) > 25);
  if (about.length) { const q = pick(w, about); out.push(q.v > 0 ? `${q.x.name} geçen gün seni övüyordu.` : `${q.x.name} arkandan pek iyi konuşmuyor, bilesin.`); }
  return out.length ? pick(w, out) : pick(w, ['Vallahi bu aralar yaprak kımıldamıyor.', 'Şaşılacak şey, kimse kimseyle kavgalı değil.']);
}

// ---------- Konuşmanın akışı ----------
export function startTalk(w, id) {
  const p = byId(w, id), me = mePerson(w);
  if (!p || talkBlock(w, p)) return null;
  pendingNote = null;
  w.player.energy--; w.player.talked[id] = w.day;
  w.player.near = { id, d: w.day, t: w.clock + 0.9 };
  const c = { who: id, turn: 0, log: [], options: [], used: new Set(), over: false, tic: false };
  say(w, c, greeting(w, p, me));
  const v = relOf(w, me.id, id).v;
  const list = topics(w, p, me);
  if (v < -55 || !list.length) c.options = finish(w, c, menu(w, c, p, me));
  else {
    let roll = rnd(w) * list.reduce((t, x) => t + x.n, 0);
    const topic = list.find(x => (roll -= x.n) < 0) ?? list[0];
    say(w, c, topic.text);
    c.options = finish(w, c, topic.opts);
  }
  return c;
}
function finish(w, c, opts) { return [...opts, { id: 'bye', t: c.turn ? '"Görüşürüz."' : '"Sonra konuşuruz."', bye: true }]; }

export const canPick = (w, o) => !o.cost || mePerson(w).money >= o.cost;

export function choose(w, c, i) {
  const o = c.options[i], p = byId(w, c.who), me = mePerson(w);
  if (c.over || !o || !p || !canPick(w, o)) return c;
  pendingNote = null;
  c.log.push(o.t.startsWith('"') ? { by: 'me', t: o.t.slice(1, -1) } : { by: 'act', t: o.t });
  if (o.id) c.used.add(o.id);
  if (o.bye) {
    c.log.push({ by: 'npc', t: relOf(w, me.id, p.id).v > -20 ? pick(w, ['Görüşürüz, yine uğra.', 'Kendine iyi bak.', 'Hadi selametle.']) : pick(w, ['Güle güle. Acele etme sakın.', 'Hıh.']) });
    return end(c);
  }
  const before = relOf(w, me.id, p.id).v;
  const reply = o.go();
  c.turn++;
  say(w, c, reply);
  const diff = relOf(w, me.id, p.id).v - before;
  if (pendingNote) note(c, pendingNote);
  if (Math.abs(diff) >= 3) note(c, diff >= 12 ? `${p.name} bunu unutmayacak` : diff > 0 ? `${ek(p.name, 'in')} hoşuna gitti` : diff > -10 ? `${p.name} bozuldu` : `${p.name} sana çok kızdı`);
  if (c.turn >= TURNS || o.id === 'hakaret' || o.id === 'ayril' || diff <= -30) return end(c);
  c.options = finish(w, c, menu(w, c, p, me));
  return c;
}
function end(c) { c.over = true; c.options = []; return c; }

// ---------- Kulak misafirliği ----------
export function eavesdropBlock(w) {
  if (!w.me) return 'Önce kasabaya taşınmalısın.';
  return w.player.energy < 1 ? 'Bugünlük hamlen bitti.' : null;
}
export function eavesdrop(w, idA, idB) {
  let a = byId(w, idA), b = byId(w, idB);
  const me = mePerson(w);
  if (!a || !b || eavesdropBlock(w)) return null;
  w.player.energy--;
  w.player.near = { id: idA, d: w.day, t: w.clock + 0.6 };
  const wary = [a, b].find(p => relOf(w, me.id, p.id).v < -25);
  if (wary && chance(w, 0.75)) return { a: idA, b: idB, lines: [[wary.id, 'Şşt. Sus, bize bakıyor.'], [wary === a ? idB : idA, 'Hava da ne güzel bugün, değil mi?']], hushed: true };
  if (!isAdult(a) || !isAdult(b)) { if (isAdult(a)) [a, b] = [b, a]; return { a: idA, b: idB, lines: [[a.id, 'Sence ay bizi takip ediyor mu?'], [b.id, isAdult(b) ? 'Ödevini yapmazsan evet.' : 'Beni takip ediyor. Seni etmiyor.'], [a.id, 'Hiç adil değil!']] }; }

  const r = relOf(w, a.id, b.id), L = [], A = (...t) => t.forEach((x, i) => L.push([i % 2 ? b.id : a.id, x]));
  const others = w.people.filter(p => p !== a && p !== b && p !== me && isAdult(p));
  const owner = [a, b].find(p => p.boss && shop(w, p.job).red > 2);
  const aboutMe = relOf(w, me.id, a.id).v, meKnown = Math.abs(aboutMe) > 22 && !kin(me, a);
  const foe = relationsOf(w, a.id).filter(x => x.v < -28 && x.other !== b && x.other !== me).pop()?.other;
  const pairs = [];
  if (r.s === 'es') pairs.push(() => A('Akşama ne pişirsek?', 'Dün de sen sormuştun bunu.', r.v > 30 ? 'O zaman yine mercimek. Seninle güzel oluyor.' : 'Her gün aynı şey. Yoruldum artık.', r.v > 30 ? 'Mercimekse mercimek.' : 'Ben de çok dinlendim sanki.'));
  if (r.s === 'sevgili') pairs.push(() => A('Sence bizi gören oldu mu?', 'Bütün kasaba gördü.', 'Peki ne yapacağız?', 'Bir tur daha atalım, görmeyen kalmasın.'));
  if (r.v < -20) pairs.push(() => A('Yolumdan çekil.', 'Yol babanın mı?', 'Bir gün bu işin hesabı görülür.', 'Gününü saatini söyle, geleyim.'), () => A('Bana hâlâ bir özür borçlusun.', 'Asıl sen bana borçlusun.', 'Ölürüm de dilemem.', 'O zaman böyle devam.'));
  if (!r.s && r.v > 28 && !a.partner && !b.partner && canLove(a, b)) pairs.push(() => A('Bu akşam nehir kenarına gidecektim…', 'Tek başına mı?', 'Bilmem. Belki de değil.', 'Ben de… oralarda olurum belki.'));
  if (owner) { const o = owner, q = o === a ? b : a; pairs.push(() => L.push([q.id, 'Dükkân nasıl, toparladın mı?'], [o.id, 'Sana doğruyu söyleyeyim mi? Batıyorum.'], [q.id, 'Kimseye söyledin mi?'], [o.id, 'Bir tek sana. Aramızda kalsın.'])); }
  if (foe) pairs.push(() => A(`${ek(foe.name, 'i')} gördün mü bugün?`, 'Gördüm, meydandaydı.', 'O oradaysa ben yokum.', relOf(w, b.id, foe.id).v < 0 ? 'Vallahi ben de hiç haz etmiyorum.' : 'Uzatma artık, küçük yer burası.'));
  if (meKnown) pairs.push(() => (aboutMe > 0
    ? A(`${ek(me.name, 'i')} nasıl buluyorsun?`, 'Yeni geldi ama ısındık çabucak.', 'Bana iyiliği dokundu, laf söyletmem.', 'Tamam canım, kötü bir şey demedim ki.')
    : A(`Şu ${me.name} var ya…`, 'Ne olmuş?', 'Gözüm hiç tutmuyor onu. Bir hesabı var gibi.', relOf(w, me.id, b.id).v > 20 ? 'Bence yanılıyorsun, bana iyi davrandı.' : 'Ben de aynısını düşünüyordum.')));
  const poor = others.find(p => p.low > 8), rich = [...others].sort((x, y) => y.money - x.money)[0];
  if (poor) pairs.push(() => A(`${ek(poor.name, 'e')} ne oldu, yüzü hiç gülmüyor?`, 'Otobüs saatlerini soruyormuş.', 'Gidecek mi diyorsun?', 'Biri gidip konuşsa belki kalır.'));
  if (rich) pairs.push(() => A(`${ek(rich.name, 'in')} parası varmış diyorlar.`, 'Kaç lira?', `${Math.round(rich.money / 50) * 50} lira kadar.`, has(rich, 'cimri') ? 'Bir çay ısmarladığını görmedim ama.' : 'Helalinden olsun, çalıştı kazandı.'));
  pairs.push(() => A('Dün gece nehirde yine o ışığı gördüm.', 'Ay ışığıdır.', 'Ay yoktu ki.', 'O zaman ben duymamış olayım.'));
  pick(w, pairs)();
  return { a: idA, b: idB, lines: L };
}
