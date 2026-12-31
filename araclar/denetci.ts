import type { Veri } from '../src/motor/tipler.ts';

const EN_COK_SAYI_FARKI = 0.05;
const EN_COK_FIYAT_FARKI = 0.5;

function karsilastir(ad: string, eski: Map<string, number>, yeni: Map<string, number>, g: string[]) {
  const fark = Math.abs(yeni.size - eski.size) / eski.size;
  if (fark > EN_COK_SAYI_FARKI) g.push(`${ad}: kayıt sayısı ${eski.size} iken ${yeni.size} oldu`);
  for (const [kod, e] of eski) {
    const y = yeni.get(kod);
    if (y !== undefined && e > 0 && Math.abs(y - e) / e > EN_COK_FIYAT_FARKI) g.push(`${ad} ${kod}: ${e} iken ${y} oldu`);
  }
}

/** Boş dizi dönerse yayımlanabilir. */
export function denetle(eski: Veri, yeni: Veri): string[] {
  const g: string[] = [];
  const puan = (l: { kod: string; puan: number }[]) => new Map(l.map((x) => [x.kod, x.puan]));
  karsilastir('Tahlil', puan(eski.tahliller), puan(yeni.tahliller), g);
  karsilastir('İşlem', puan(eski.ameliyatlar), puan(yeni.ameliyatlar), g);
  for (const s of ['OH2', 'OH3', 'OTM', 'VU'] as const)
    karsilastir(`Muayene ${s}`, new Map(eski.branslar.map((b) => [b.kod, b.tutar[s]])), new Map(yeni.branslar.map((b) => [b.kod, b.tutar[s]])), g);

  const yildiz = (v: Veri) => v.ameliyatlar.filter((x) => x.yildiz).length;
  if (yildiz(eski) && Math.abs(yildiz(yeni) - yildiz(eski)) / yildiz(eski) > EN_COK_SAYI_FARKI) g.push(`(*) işaretli işlem sayısı ${yildiz(eski)} iken ${yildiz(yeni)} oldu`);

  const yeniDurum = new Map(yeni.tahliller.map((t) => [t.kod, t.durum]));
  const dusen = eski.tahliller.filter((t) => t.durum === 'ayri' && yeniDurum.has(t.kod) && yeniDurum.get(t.kod) !== 'ayri');
  if (dusen.length) g.push(`Ayrıca ücretlenen ${dusen.length} tahlil artık öyle görünmüyor: ${dusen.slice(0, 5).map((t) => t.kod).join(', ')}`);
  return g;
}
