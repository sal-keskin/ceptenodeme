// Yer imi olarak çalışır: SGK'nın hesaplama ekranında, adresin sonundaki seçimleri forma girer.
// Yalnız SGK sayfasının kendi formunu kullanır; başka bir yere bilgi göndermez.
(async () => {
  const secim = new URLSearchParams(location.hash.slice(1)).get('ilave');
  if (location.host !== 'gss.sgk.gov.tr' || !secim) {
    alert('Önce hesaplama sayfasındaki "SGK ekranını aç" düğmesine basın, sonra açılan SGK sayfasında bu yer imine tıklayın.');
    return;
  }
  const [tur, tedavi, brans, kodlar] = secim.split('~');
  const adres = '/SaglikHizmetSunuculari/pages/ilaveUcretHesaplama.faces';
  const not = document.createElement('div');
  not.setAttribute('role', 'status');
  not.style.cssText = 'position:fixed;inset:0 0 auto;z-index:99999;padding:16px;background:#0062c3;color:#fff;font:600 17px sans-serif;text-align:center';
  document.body.append(not);

  const al = async (govde) => {
    const y = await fetch(adres, govde ? { method: 'POST', body: govde } : {});
    if (!y.ok) throw new Error('HTTP ' + y.status);
    return new DOMParser().parseFromString(await y.text(), 'text/html');
  };
  const alanlar = (d, ek) => {
    const p = new URLSearchParams();
    for (const e of d.querySelectorAll('form input, form select')) if (e.name && !['submit', 'image', 'button'].includes(e.type)) p.set(e.name, e.value);
    p.set('form1:cmbTesisTuru', tur);
    p.set('form1:cmbilaveUcret2', '200');
    p.set('form1:cmbtedaviTuru', tedavi);
    if (brans) p.set('form1:bransMenu', brans);
    for (const [a, b] of Object.entries(ek)) p.set('form1:' + a, b);
    return p;
  };

  try {
    not.textContent = 'Seçimleriniz SGK ekranına giriliyor…';
    let d = await al();
    // SGK önceki seçimleri oturumda tutar; önce onlar kaldırılır.
    for (let n = 0; n < 60; n++) {
      const sil = d.querySelector('input[name^="form1:tableExSecilenIslemler:"][name$=":button2"]');
      if (!sil) break;
      const ad = sil.name.slice(6);
      d = await al(alanlar(d, { [ad + '.x']: '5', [ad + '.y']: '5' }));
    }
    const liste = kodlar ? kodlar.split(',') : [];
    const yok = [];
    for (const [i, kod] of liste.entries()) {
      not.textContent = `Seçimleriniz SGK ekranına giriliyor… ${i + 1}/${liste.length}`;
      d = await al(alanlar(d, { btnIslemBul: 'x' }));
      d = await al(alanlar(d, { txtSutMalzemeKodu: kod, sutMalzemeKoduAra: 'Ara' }));
      const satir = d.querySelector('input[name$=":rowSelect1__hidden_sel"]');
      if (!satir) { yok.push(kod); continue; }
      d = await al(alanlar(d, { [satir.name.slice(6)]: 'true', button1: 'x' }));
    }
    if (yok.length) alert('SGK ekranında bulunmayan işlem kodları atlandı: ' + yok.join(', '));
    const f = document.createElement('form');
    f.method = 'post';
    f.action = adres;
    for (const [a, b] of alanlar(d, { btnTesisAra: 'Hesapla' })) {
      const g = document.createElement('input');
      g.type = 'hidden';
      g.name = a;
      g.value = b;
      f.append(g);
    }
    document.body.append(f);
    f.submit();
  } catch (h) {
    not.style.background = '#b3261e';
    not.textContent = 'SGK ekranı doldurulamadı. Sayfayı yenileyip yeniden deneyin. (' + h.message + ')';
  }
})();
