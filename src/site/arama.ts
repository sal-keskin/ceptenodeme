const HARF: Record<string, string> = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };

export function sade(metin: string): string {
  return metin
    .toLocaleLowerCase('tr')
    .replace(/[ığüşöçâîû]/g, (h) => HARF[h])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Eş anlamlılar önce, sözcük başı eşleşmeleri sonra. Sözcük ortası eşleşmez. */
export function ara<T extends { kod: string; ad: string }>(
  sorgu: string,
  liste: T[],
  esAnlamlilar: Record<string, string[]>,
  enCok = 20,
): T[] {
  const q = sade(sorgu);
  if (q.length < 2) return [];
  const once = new Set(
    Object.entries(esAnlamlilar).filter(([ad]) => sade(ad).startsWith(q)).flatMap(([, kodlar]) => kodlar),
  );
  const parcalar = q.split(' ');
  const uyan = (x: T) => {
    const sozcukler = sade(x.ad).split(' ');
    return parcalar.every((p) => sozcukler.some((s) => s.startsWith(p)));
  };
  const bas = liste.filter((x) => once.has(x.kod));
  const son = liste.filter((x) => !once.has(x.kod) && uyan(x)).sort((a, b) => a.ad.length - b.ad.length);
  return [...bas, ...son].slice(0, enCok);
}
