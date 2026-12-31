# Yaşayan Kasaba

Sen bakmasan da yaşayan 28 kişilik bir kasaba. Gerçek 1 saat, kasabada 1 gün.
Uygulama kapalıyken geçen süre bir sonraki açılışta hesaplanır, bu yüzden sunucu gerekmez.

- `public/sim.js`: simülasyon motoru. Ekrandan bağımsız, tohumlu rastgelelik; Node'da da çalışır.
- `public/map.js`: canvas harita. `public/ui.js`: ekranlar ve kayıt.
- `npm test`: motor testleri. `node test/denge.mjs 3`: 12 kasabanın 3 yıllık denge raporu.

`public` içinde bir dosya değişince yayından önce `node tools/surum.mjs` çalıştırılmalı; testler unutulursa uyarır.
Kayıt biçimini bozan değişikliklerde `sim.js` içindeki `VERSION` artırılmalı ve eski kayıt dönüştürülmeli.

Yayın: Render, New > Blueprint ile bu repo. Sonraki her push otomatik yayınlanır.

## Oyuncu ve konuşmalar

- `public/talk.js`: konuşma, kulak misafirliği, günlük iş ve dükkân devri. Cümleler kişinin parası, morali, ilişkileri ve hatıralarından kurulur; internet gerekmez.
- Oyuncu `w.me` (kişi kimliği) ve `w.player` (hamle, talimat, karşılıklı hatıralar) alanlarında durur. Oyuncusuz eski kayıtlar olduğu gibi açılır.
- `node tools/surum.mjs`: `public` içinde bir şey değişince, yayından önce çalıştırılır; telefonlardaki sürümü yeniler.
- `node test/denge-oyuncu.mjs`: rastgele ve iyi niyetli oyuncularla denge raporu.
