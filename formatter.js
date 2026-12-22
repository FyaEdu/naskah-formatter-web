// Formatter naskah buku (.docx) ke gaya siap cetak/ISBN.
// Jalan di browser (index.html) dan di Node (uji). Dipanggil: formatNaskah(arrayBuffer, opsi, {JSZip, DOMParser, XMLSerializer})
(function (root) {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const FONT = 'Times New Roman';
  const PAGE_W = 8789, PAGE_H = 13041, MARGIN = 1134;      // 15,5 x 23 cm, margin 2 cm (twip)
  const TEXT_TW = PAGE_W - 2 * MARGIN;                       // lebar area teks (twip)
  const TEXT_EMU = Math.round(TEXT_TW * 635);                 // dalam EMU (1 twip = 635 EMU)

  const KATA_TUGAS = new Set(('di ke dari dan yang untuk pada dengan atau dalam bagi oleh terhadap sebagai serta tentang tetapi namun ' +
    'akan antara karena kepada daripada hingga sampai sejak melalui menuju per si sang para adalah ialah yaitu yakni bahwa agar supaya ' +
    'jika bila apabila ketika demi tanpa secara menurut atas guna maupun pun lah kah tah ' +
    'a an the of and or in on at to for with by from as via vs').split(' '));
  const AKRONIM = new Set(('WHO FAO UNICEF FIP BPOM OTC HIV AIDS TB TBC PTM IMT UMKM KUR ISO SOP DNA RNA BPJS JKN RI UU PP NKRI DKI ' +
    'COVID-19 COVID SARS ASI KB KIA ICU IGD RS RSUD PUSKESMAS APBN APBD BUMN BUMDES OJK BI BRI BNI LPS IPO ROI NPV IRR BEP BCR ' +
    'ESG SDGS SDG GDP PDB PDRB IT TIK AI IOT GPS ATM QRIS PPN PPH NPWP CSR HAM KUHP UMR UMP HPP POM APD K3 PHBS CTPS DBD ISPA ' +
    'PKK RT RW SMA SMK SMP SD PAUD TK PT CV UD MOU HKI ISBN WTO ASEAN APEC IMF OECD UN USA UK EU HBM').split(' '));
  const FRONTBACK = /^(kata pengantar|prakata|daftar isi|daftar tabel|daftar gambar|daftar lampiran|daftar pustaka|daftar referensi|referensi|glosarium|indeks|lampiran|profil penulis|biodata penulis|tentang penulis|sinopsis|ucapan terima kasih)$/i;
  const DP_HEAD = /^(daftar pustaka|daftar referensi|referensi|rujukan|bibliografi)$/i;

  // Istilah asing: kamus + pola akhiran bahasa Inggris. Kata yang juga baku dalam KBBI tidak dimasukkan.
  const KAMUS = new Set(('skill skills self care health literacy screening feedback online offline website software hardware smart follow up ' +
    'cash flow return cost benefit value chain supply stakeholder stakeholders startup market marketing brand branding platform mobile banking ' +
    'fintech e-commerce risk farm farming food safety security green finance financing break even point payback period net present rate ratio ' +
    'evidence based evidence-based guideline guidelines drug drugs pharmacist pharmacy patient patients counseling counselling adherence ' +
    'compliance self-medication over counter prescription well-being wellbeing outcome outcomes output input inputs mindset framework ' +
    'stunting monitoring tracking reporting forecasting budgeting planning scheduling hedging leasing factoring crowdfunding insurance ' +
    'trade-off tradeoff bottleneck benchmark benchmarking cluster upstream downstream off-farm on-farm cold storage packaging labeling ' +
    'labelling traceability blockchain dashboard chatbot e-wallet wallet mobile e-learning learning workshop coaching mentoring ' +
    'leadership teamwork reward punishment owner owners holding joint venture working capital equity asset assets liability liabilities ' +
    'profit loss gain margin markup mark-up retail retailer wholesale wholesaler buyer seller trader traders broker tool tools toolkit ' +
    'checklist check list review peer peer-reviewed reviewer update upgrade download upload user users interface login password ' +
    'cloud computing machine deep artificial intelligence sensor sensors drone drones precision agriculture ' +
    'smart farming hydroponic hydroponics aquaponic aquaponics greenhouse feedlot shelf life best practice practices good governance ' +
    'public private partnership awareness engagement empowerment advocacy outreach community-based home visit visits follow-up ' +
    'medication review reconciliation pharmaceutical counselling dispensing compounding storage handling disposal recall ' +
    'first aid emergency triage referral point-of-care point-of-sale walk-in drive-thru layout display signage leaflet booklet poster ' +
    'brochure flyer handout podcast webinar influencer hoax hoaks fake news viral trending content creator caption hashtag ' +
    'lifestyle healthy unhealthy fitness workout diet junk fast food snack snacks smoking quit vaping vape cut-off cutoff ' +
    'gold operating procedure procedures sharing overview insight insights trend trends issue issues gap gaps ' +
    'cohort randomized trial trials meta-analysis systematic scoping narrative randomised ' +
    'cross-sectional').split(' '));
  const FRASA = ['in vitro', 'in vivo', 'et al', 'vice versa', 'de facto', 'de jure', 'ad hoc', 'per se', 'status quo', 'bona fide', 'big data', 'case control', 'break even point', 'over the counter', 'value added'];
  const POLA = /(tion|tions|sion|sions|ness|ment|ments|ship|ships|ity|ities|ance|ances|ence|ences|ful|less|ous|ive|ives|ly|ism|ist|ists|ware|work)$|th|ph|ck|sh|ee|ou|q|[^aiueo]y$|x/;
  const NON_ASING = new Set(('data program model media status area total global normal standar bank internet digital formal final sosial ' +
    'virtual manual visual video audio radio foto poster input output margin platform sensor kanker sering penting asing masing kering kucing anjing kambing pusing miring bening ' +
    'genting puding kuning hening runcing bersaing saing banding dinding guling keliling giling pening cacing sinting berunding tunggu ' +
    'syukur syarat masyarakat musyawarah syariah kaos showroom rasio kualitas kuantitas ekuitas aset dll dkk dsb tsb yth wib wita wit ' +
    'lansia apoteker apotek obat koperasi kooperatif koordinasi zoologi warga waktu wajib wilayah wujud wawasan wewenang wisata ' +
    'wirausaha wacana wakil warung wanita wahana wujud wahyu weton ekosistem ekspor ekstra eksternal eksklusif tekstil ' +
    'teks konteks indeks kompleks refleks sintaks taksi maksimal minimal oksigen toksik toksin').split(' '));

  function isForeignWord(w, opt) {
    const lw = w.toLowerCase().replace(/[’']/g, "'");
    if (opt.kecuali.has(lw)) return false;
    if (opt.tambahan.has(lw)) return true;
    if (NON_ASING.has(lw)) return false;
    if (KAMUS.has(lw)) return true;
    if (lw.includes('-') && lw.split('-').some(x => KAMUS.has(x) || x.length > 3 && !NON_ASING.has(x) && POLA.test(x))) return true;
    if (NON_ASING.has(lw) || lw.length < 4) return false;
    if (/[^a-z'-]/.test(lw)) return false;
    return POLA.test(lw);
  }

  // Kembalikan potongan [{t, asing}] untuk satu string; frasa asing digabung (termasuk kata sambung Inggris di antaranya).
  function splitForeign(text, opt, bolehKapital) {
    const re = /[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]*/g;
    const toks = []; let m;
    while ((m = re.exec(text))) {
      const w = m[0].replace(/-+$/, '');
      const prev = text[m.index - 1];
      const kapital = /^[A-Z]/.test(w) && !bolehKapital;
      const allCaps = w.length > 1 && w === w.toUpperCase();
      let asing = !kapital && !allCaps && prev !== '@' && prev !== '/' && isForeignWord(w, opt);
      toks.push({ s: m.index, e: m.index + w.length, w, asing });
    }
    {
      for (const f of FRASA.concat(opt.tambahanFrasa)) {
        const rx = new RegExp('\\b' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '\\b', 'gi');
        let mm; while ((mm = rx.exec(text))) for (const t of toks) if (t.s >= mm.index && t.e <= mm.index + mm[0].length) t.asing = true;
      }
    }
    const SAMBUNG = new Set(['of', 'and', 'the', 'in', 'for', 'to', 'on', 'with', 'a', 'an', 'at', 'by', 'or', 'be', 'is']);
    for (let i = 1; i < toks.length - 1; i++)
      if (!toks[i].asing && SAMBUNG.has(toks[i].w.toLowerCase()) && toks[i - 1].asing && toks[i + 1].asing) toks[i].asing = 'j';
    // gabung rentang
    const spans = [];
    for (let i = 0; i < toks.length; i++) {
      if (!toks[i].asing) continue;
      let j = i; while (j + 1 < toks.length && toks[j + 1].asing && /^[\s-]*$/.test(text.slice(toks[j].e, toks[j + 1].s))) j++;
      spans.push([toks[i].s, toks[j].e, text.slice(toks[i].s, toks[j].e)]); i = j;
    }
    return spans;
  }

  function titleCase(text, keepCaps) {
    const allUpper = text === text.toUpperCase();
    let first = true;
    return text.replace(/[^\s]+/g, tok => {
      const out = tok.split('-').map((part, pi) => {
        const m = part.match(/^([^A-Za-zÀ-ÿ0-9]*)([A-Za-zÀ-ÿ0-9’'./]+)(.*)$/);
        if (!m) return part;
        let [, pre, w, post] = m;
        const bare = w.replace(/[.,:;]+$/, '');
        const lw = bare.toLowerCase();
        const isFirst = first && pi === 0;
        let res;
        if (/\d/.test(w) || AKRONIM.has(bare.toUpperCase()) && (allUpper || bare === bare.toUpperCase())) res = AKRONIM.has(bare.toUpperCase()) ? w.toUpperCase() : w;
        else if (!allUpper && /[A-Z]/.test(w.slice(1)) && w !== w.toUpperCase()) res = w;          // eHealth, mHealth
        else if (!allUpper && w.length > 1 && w === w.toUpperCase() && keepCaps) res = w;         // akronim yang ditulis kapital
        else if (/^[ivxlc]+$/i.test(bare) && bare.length > 1 && allUpper) res = w.toUpperCase();  // angka Romawi
        else if (!isFirst && pi === 0 && KATA_TUGAS.has(lw) && !/[:]$/.test(pre)) res = w.toLowerCase();
        else res = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        return pre + res + post;
      }).join('-');
      if (/[A-Za-z0-9]/.test(tok)) first = /[:]$/.test(tok);    // setelah titik dua, kata berikutnya kapital lagi
      return out;
    });
  }

  function formatNaskah(buf, opsi, lib) {
    const opt = {
      gabungPustaka: opsi.gabungPustaka !== false,
      tambahan: new Set((opsi.tambahan || []).filter(s => !/\s/.test(s)).map(s => s.toLowerCase())),
      tambahanFrasa: (opsi.tambahan || []).filter(s => /\s/.test(s)),
      kecuali: new Set((opsi.kecuali || []).map(s => s.toLowerCase())),
    };
    const lap = { bab: [], subbab: 0, anak: 0, gambar: 0, tabel: 0, asing: new Map(), peringatan: [] };
    return lib.JSZip.loadAsync(buf).then(async zip => {
      const parse = s => new lib.DOMParser().parseFromString(s, 'application/xml');
      const ser = d => new lib.XMLSerializer().serializeToString(d);
      const doc = parse(await zip.file('word/document.xml').async('string'));
      const sty = parse(await zip.file('word/styles.xml').async('string'));
      const el = (name, attrs) => { const e = doc.createElementNS(W, 'w:' + name); for (const k in attrs || {}) e.setAttributeNS(W, 'w:' + k, String(attrs[k])); return e; };
      const kids = (n, name) => { const r = []; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (!name || c.localName === name && c.namespaceURI === W)) r.push(c); return r; };
      const kid = (n, name) => kids(n, name)[0];
      const all = (n, name, ns) => Array.from(n.getElementsByTagNameNS(ns || W, name));
      const attr = (n, name) => n && n.getAttributeNS(W, name);

      // ---------- styles.xml ----------
      const styleById = {}, styleIdByName = {};
      for (const s of all(sty, 'style')) { const id = attr(s, 'styleId'); const nm = attr(kid(s, 'name'), 'val') || ''; styleById[id] = nm.toLowerCase(); styleIdByName[nm.toLowerCase()] = id; }
      const sel = (n, name) => { let c = kid(n, name); if (!c) { c = n.ownerDocument.createElementNS(W, 'w:' + name); n.appendChild(c); } return c; };
      const set = (n, attrs) => { for (const k in attrs) n.setAttributeNS(W, 'w:' + k, String(attrs[k])); };
      function fixFonts(rPr) {
        if (!rPr) return;
        const f = kid(rPr, 'rFonts') || (() => { const x = rPr.ownerDocument.createElementNS(W, 'w:rFonts'); rPr.insertBefore(x, rPr.firstChild); return x; })();
        for (const a of ['asciiTheme', 'hAnsiTheme', 'eastAsiaTheme', 'cstheme']) f.removeAttributeNS(W, a);
        set(f, { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT });
        for (const c of kids(rPr, 'color')) { c.removeAttributeNS(W, 'themeColor'); c.removeAttributeNS(W, 'themeShade'); c.removeAttributeNS(W, 'themeTint'); set(c, { val: '000000' }); }
        for (const h of kids(rPr, 'highlight')) rPr.removeChild(h);
      }
      for (const r of all(sty, 'rPr')) fixFonts(r);
      const dd = all(sty, 'rPrDefault')[0]; if (dd) { fixFonts(sel(dd, 'rPr')); }
      // Susun ulang anak pPr/rPr agar urutan skema Word terjaga
      const PPR_ORDER = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];
      const RPR_ORDER = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
      const order = (n, ord) => { const ks = kids(n); ks.sort((a, b) => { const ia = ord.indexOf(a.localName), ib = ord.indexOf(b.localName); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }); for (const k of ks) n.appendChild(k); };
      function setPPr(pPr, o) {
        const d = pPr.ownerDocument;
        const put = (name, attrs) => { for (const x of kids(pPr, name)) pPr.removeChild(x); if (attrs) { const e = d.createElementNS(W, 'w:' + name); set(e, attrs); pPr.appendChild(e); } };
        if ('spacing' in o) put('spacing', o.spacing);
        if ('ind' in o) put('ind', o.ind);
        if ('jc' in o) put('jc', o.jc ? { val: o.jc } : null);
        if ('outline' in o) put('outlineLvl', o.outline == null ? null : { val: o.outline });
        if ('keepNext' in o) put('keepNext', o.keepNext ? {} : null);
        if ('pbb' in o) put('pageBreakBefore', o.pbb ? {} : null);
        order(pPr, PPR_ORDER);
      }
      function setRPr(rPr, o) {
        const d = rPr.ownerDocument;
        const put = (name, attrs) => { for (const x of kids(rPr, name)) rPr.removeChild(x); if (attrs) { const e = d.createElementNS(W, 'w:' + name); set(e, attrs); rPr.appendChild(e); } };
        if ('sz' in o) { put('sz', o.sz ? { val: o.sz } : null); put('szCs', o.sz ? { val: o.sz } : null); }
        if ('b' in o) { put('b', o.b ? {} : (o.b === false ? { val: 0 } : null)); put('bCs', o.b ? {} : (o.b === false ? { val: 0 } : null)); }
        if ('i' in o) { put('i', o.i ? {} : (o.i === false ? { val: 0 } : null)); put('iCs', o.i ? {} : (o.i === false ? { val: 0 } : null)); }
        if (o.color) put('color', { val: '000000' });
        fixFonts(rPr); order(rPr, RPR_ORDER);
      }
      function styleFor(name, fallbackId, basedOn) {
        let id = styleIdByName[name];
        if (!id) {
          id = fallbackId; const s = sty.createElementNS(W, 'w:style'); set(s, { type: 'paragraph', styleId: id });
          const n = sty.createElementNS(W, 'w:name'); set(n, { val: name }); s.appendChild(n);
          if (basedOn) { const b = sty.createElementNS(W, 'w:basedOn'); set(b, { val: basedOn }); s.appendChild(b); }
          const q = sty.createElementNS(W, 'w:qFormat'); s.appendChild(q);
          sty.documentElement.appendChild(s); styleIdByName[name] = id; styleById[id] = name;
        }
        return all(sty, 'style').find(s => attr(s, 'styleId') === id);
      }
      const normalId = attr(all(sty, 'style').find(s => attr(s, 'type') === 'paragraph' && attr(s, 'default') === '1') || styleFor('normal', 'Normal'), 'styleId');
      const sNormal = all(sty, 'style').find(s => attr(s, 'styleId') === normalId);
      setPPr(sel(sNormal, 'pPr'), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { firstLine: 720 }, jc: 'both' });
      setRPr(sel(sNormal, 'rPr'), { sz: 24, color: 1 });
      order(sNormal, ['name', 'aliases', 'basedOn', 'next', 'link', 'autoRedefine', 'hidden', 'uiPriority', 'semiHidden', 'unhideWhenUsed', 'qFormat', 'locked', 'personal', 'rsid', 'pPr', 'rPr', 'tblPr', 'trPr', 'tcPr', 'tblStylePr']);
      const sH1 = styleFor('heading 1', 'Heading1', normalId), sH2 = styleFor('heading 2', 'Heading2', normalId);
      const h1Id = attr(sH1, 'styleId'), h2Id = attr(sH2, 'styleId');
      for (const [s, sz, jc, lvl] of [[sH1, 48, 'center', 0], [sH2, 32, 'both', 1]]) {
        setPPr(sel(s, 'pPr'), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { firstLine: 0, left: 0 }, jc, outline: lvl, keepNext: true });
        setRPr(sel(s, 'rPr'), { sz, b: true, i: false, color: 1 });
        order(s, ['name', 'aliases', 'basedOn', 'next', 'link', 'autoRedefine', 'hidden', 'uiPriority', 'semiHidden', 'unhideWhenUsed', 'qFormat', 'locked', 'personal', 'rsid', 'pPr', 'rPr', 'tblPr', 'trPr', 'tcPr', 'tblStylePr']);
      }

      // ---------- ukuran kertas & margin di semua section ----------
      for (const sp of all(doc, 'sectPr')) {
        const sz = sel(sp, 'pgSz'); const land = attr(sz, 'orient') === 'landscape';
        set(sz, land ? { w: PAGE_H, h: PAGE_W } : { w: PAGE_W, h: PAGE_H });
        set(sel(sp, 'pgMar'), { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN });
        order(sp, ['headerReference', 'footerReference', 'footnotePr', 'endnotePr', 'type', 'pgSz', 'pgMar', 'paperSrc', 'pgBorders', 'lnNumType', 'pgNumType', 'cols', 'formProt', 'vAlign', 'noEndnote', 'titlePg', 'textDirection', 'bidi', 'rtlGutter', 'docGrid', 'printerSettings', 'sectPrChange']);
      }

      // ---------- bantu paragraf ----------
      const body = all(doc, 'body')[0];
      const pText = p => all(p, 't').map(t => t.textContent).join('');
      const pStyle = p => { const pp = kid(p, 'pPr'); return pp && kid(pp, 'pStyle') ? attr(kid(pp, 'pStyle'), 'val') : normalId; };
      const pStyleName = p => styleById[pStyle(p)] || '';
      const pPr = p => { let x = kid(p, 'pPr'); if (!x) { x = el('pPr'); p.insertBefore(x, p.firstChild); } return x; };
      const setStyle = (p, id) => { const pp = pPr(p); for (const x of kids(pp, 'pStyle')) pp.removeChild(x); if (id && id !== normalId) { const s = el('pStyle', { val: id }); pp.insertBefore(s, pp.firstChild); } };
      const hasDrawing = p => all(p, 'drawing').length > 0 || all(p, 'pict').length > 0 || all(p, 'object').length > 0;
      const hasMath = p => all(p, 'oMath', 'http://schemas.openxmlformats.org/officeDocument/2006/math').length > 0;
      const isBold = p => { const r = all(p, 'r').find(r => all(r, 't').some(t => t.textContent.trim())); const rp = r && kid(r, 'rPr'); const b = rp && kid(rp, 'b'); return !!b && attr(b, 'val') !== '0' && attr(b, 'val') !== 'false'; };
      const jcOf = p => { const pp = kid(p, 'pPr'); const j = pp && kid(pp, 'jc'); return j ? attr(j, 'val') : null; };
      const isPageBreakOnly = p => !pText(p).trim() && all(p, 'br').some(b => attr(b, 'type') === 'page') && !hasDrawing(p) && !all(p, 'sectPr').length;
      function setText(p, text, rOpt) {
        // ganti semua run dengan satu run berisi text; bookmark & pPr dipertahankan
        const tpl = all(p, 'r').find(r => all(r, 't').length);
        const rPr = tpl && kid(tpl, 'rPr') ? tpl && kid(tpl, 'rPr').cloneNode(true) : el('rPr');
        for (const c of kids(p)) if (['r', 'hyperlink', 'ins', 'del', 'smartTag', 'fldSimple', 'proofErr'].includes(c.localName)) p.removeChild(c);
        const r = el('r'); r.appendChild(rPr); const t = el('t'); t.setAttribute('xml:space', 'preserve'); t.appendChild(doc.createTextNode(text)); r.appendChild(t);
        const bmEnd = kids(p, 'bookmarkEnd')[0]; p.insertBefore(r, bmEnd || null);
        setRPr(rPr, rOpt);
      }
      function fixRuns(p, rOpt) { for (const r of all(p, 'r')) setRPr(kid(r, 'rPr') || r.insertBefore(el('rPr'), r.firstChild), rOpt); }
      // *teks* (markdown) -> miring
      function markdownItalic(p) {
        for (const r of all(p, 'r')) {
          const ts = kids(r, 't'); if (ts.length !== 1) continue;
          const s = ts[0].textContent; if (!/\*[^*\s][^*]*\*/.test(s)) continue;
          splitRun(r, s, Array.from(s.matchAll(/\*([^*\s][^*]*)\*/g)).map(m => [m.index, m.index + m[0].length, m[1]]), true);
        }
      }
      function splitRun(r, s, spans, stripStars) {
        const rPr = kid(r, 'rPr'); const parent = r.parentNode; let pos = 0;
        const mk = (txt, it) => { if (!txt) return; const nr = el('r'); const rp = rPr ? rPr.cloneNode(true) : el('rPr'); nr.appendChild(rp); if (it) setRPr(rp, { i: true }); const t = el('t'); t.setAttribute('xml:space', 'preserve'); t.appendChild(doc.createTextNode(txt)); nr.appendChild(t); parent.insertBefore(nr, r); };
        for (const [a, b, inner] of spans) { mk(s.slice(pos, a), false); mk(stripStars ? inner : s.slice(a, b), true); pos = b; }
        mk(s.slice(pos), false); parent.removeChild(r);
      }
      function italicForeign(p, bolehKapital) {
        for (const r of all(p, 'r')) {
          const ts = kids(r, 't'); if (ts.length !== 1) continue;
          const rp = kid(r, 'rPr'); const iEl = rp && kid(rp, 'i'); if (iEl && attr(iEl, 'val') !== '0' && attr(iEl, 'val') !== 'false') continue;
          const s = ts[0].textContent;
          const spans = splitForeign(s.replace(/https?:\/\/\S+|\S+@\S+/g, m => ' '.repeat(m.length)), opt, bolehKapital).map(([a, b]) => [a, b, s.slice(a, b)]);
          if (!spans.length) continue;
          for (const sp of spans) { const k = sp[2].toLowerCase(); lap.asing.set(k, (lap.asing.get(k) || 0) + 1); }
          splitRun(r, s, spans, false);
        }
      }

      // ---------- tentukan mulai isi (heading 1 pertama) ----------
      const top = kids(body).filter(n => n.localName !== 'sectPr');
      const isH1like = p => p.localName === 'p' && (/^(heading 1|title|judul)$/.test(pStyleName(p)) || /^bab\s+([0-9]+|[ivxlc]+)\b/i.test(pText(p).trim()));
      const startIdx = top.findIndex(isH1like);
      if (startIdx < 0) lap.peringatan.push('Tidak ditemukan judul bab / Heading 1. Hanya ukuran kertas dan gaya dasar yang diubah.');
      const isi = startIdx < 0 ? [] : top.slice(startIdx);

      // ---------- klasifikasi & tulis ulang ----------
      let bab = 0, sub = 0, anak = 0, babPakaiHuruf = false, diPustaka = false, setelahBab = 0;
      const pustaka = []; const hapus = []; let babEl = null;
      const rxPrefix = /^\s*(?:(?:[A-Z]|[IVX]+|\d+(?:\.\d+)*)[.)]|\d+(?:\.\d+)+)\s+/;
      for (let i = 0; i < isi.length; i++) {
        const n = isi[i];
        if (n.localName === 'sdt') { diPustaka = false; continue; }     // daftar isi otomatis dibiarkan
        if (n.localName === 'tbl') { if (!diPustaka) formatTable(n); continue; }
        if (n.localName !== 'p') continue;
        const text = pText(n).trim(); const sname = pStyleName(n);
        if (/^toc /.test(sname)) continue;
        const isHeadStyle = /^(heading [1-9]|title|subtitle|judul)/.test(sname);

        // --- bab ---
        const mBab = text.match(/^bab\s+([0-9]+|[ivxlc]+)\b\s*[.:\-–—]?\s*(.*)$/i);
        if (mBab || (/^(heading 1|title)$/.test(sname) && text && !FRONTBACK.test(text) && !rxPrefix.test(text) && !DP_HEAD.test(text))) {
          let judul = mBab ? mBab[2] : text;
          if (mBab && !judul) {                    // "BAB 6" lalu judul di paragraf berikutnya
            const nx = isi[i + 1];
            if (nx && nx.localName === 'p' && pText(nx).trim() && !rxPrefix.test(pText(nx).trim())) { judul = pText(nx).trim(); hapus.push(nx); i++; }
          }
          bab++; sub = 0; anak = 0; diPustaka = false; setelahBab = 2; babEl = n;
          babPakaiHuruf = false;
          for (let k = i + 1; k < isi.length && k < i + 200; k++) { const q = isi[k]; if (q.localName !== 'p') continue; const qt = pText(q).trim(); if (/^bab\s/i.test(qt)) break; if (/^heading/.test(pStyleName(q)) && /^[A-Z][.)]\s/.test(qt)) { babPakaiHuruf = true; break; } if (/^heading/.test(pStyleName(q)) && /^\d+\.\d+\s/.test(qt)) break; }
          const jd = titleCase(judul.replace(/\s+/g, ' '), judul !== judul.toUpperCase());
          setStyle(n, h1Id); setPPr(pPr(n), { ind: null, jc: null, spacing: null, pbb: true, outline: null });
          setText(n, 'Bab ' + bab + ': ' + jd, { sz: null, b: null, i: null, color: 1 });
          lap.bab.push('Bab ' + bab + ': ' + jd);
          italicForeign(n, true);
          continue;
        }
        // --- judul depan/belakang (KATA PENGANTAR, DAFTAR PUSTAKA, ...) ---
        if (FRONTBACK.test(text) && (isHeadStyle || isBold(n) || text === text.toUpperCase())) {
          if (DP_HEAD.test(text) && bab > 0) {          // daftar pustaka per bab
            diPustaka = true;
            if (opt.gabungPustaka) { hapus.push(n); continue; }
            setStyle(n, h2Id); setPPr(pPr(n), { ind: null, jc: null, spacing: null, outline: null });
            setText(n, 'Daftar Pustaka', { sz: null, b: null, i: null, color: 1 }); continue;
          }
          diPustaka = false;
          setStyle(n, h1Id); setPPr(pPr(n), { ind: null, jc: null, spacing: null, pbb: true, outline: null });
          setText(n, text.toUpperCase(), { sz: null, b: null, i: null, color: 1 });
          if (/^daftar isi$/i.test(text)) { const nx = isi[i + 1]; if (!nx || nx.localName === 'p' && isH1like(nx)) n.parentNode.insertBefore(tocPara(), nx || null); }
          continue;
        }
        // --- isi daftar pustaka ---
        if (diPustaka) {
          if (!text) { if (opt.gabungPustaka) hapus.push(n); continue; }
          markdownItalic(n);
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { left: 720, hanging: 720 }, jc: 'both', outline: null });
          fixRuns(n, { sz: null, color: 1 });
          if (opt.gabungPustaka) { pustaka.push(n); hapus.push(n); }
          continue;
        }
        if (bab === 0) {             // kata pengantar / daftar isi: hanya rapikan paragraf
          if (!text) continue;
          const jc = jcOf(n);
          setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: jc === 'right' || jc === 'center' ? { firstLine: 0 } : null, jc: jc === 'right' || jc === 'center' ? jc : null, outline: null });
          setStyle(n, null); fixRuns(n, { sz: null, color: 1 }); markdownItalic(n); italicForeign(n, false);
          continue;
        }
        // --- subbab & anak subbab ---
        const pendek = text.length > 0 && text.length < 160 && !/[.;:]$/.test(text.replace(/\s+$/, ''));
        const m3 = text.match(/^(\d+)\.(\d+)\.(\d+)\.?\s+(.+)$/);
        const m2 = text.match(/^(\d+)\.(\d+)\.?\s+(.+)$/);
        const mHuruf = text.match(/^([A-Z])[.)]\s+(.+)$/);
        const mAngka = text.match(/^(\d+)[.)]\s+(.+)$/);
        let level = 0, judul = text;
        if (m3 && pendek && (isHeadStyle || isBold(n) || /no spacing/.test(sname))) { level = 3; judul = m3[4]; }
        else if (m2 && pendek && (isHeadStyle || isBold(n))) { level = 2; judul = m2[3]; }
        else if (/^(heading [1-9])$/.test(sname) && text) {
          const lv = +sname.slice(-1);
          if (mHuruf) { level = 2; judul = mHuruf[2]; }
          else if (mAngka) { level = babPakaiHuruf || lv >= 3 ? 3 : 2; judul = mAngka[2]; }
          else level = lv <= 2 ? 2 : 3;
        }
        if (level === 2) {
          sub++; anak = 0;
          const jd = titleCase(judul.replace(/\s+/g, ' '), judul !== judul.toUpperCase());
          setStyle(n, h2Id); setPPr(pPr(n), { ind: null, jc: null, spacing: null, outline: null, pbb: false });
          setText(n, bab + '.' + sub + ' ' + jd, { sz: null, b: null, i: null, color: 1 });
          italicForeign(n, true); lap.subbab++; setelahBab = 0; continue;
        }
        if (level === 3) {
          if (sub === 0) sub = 1;
          anak++;
          const jd = titleCase(judul.replace(/\s+/g, ' '), judul !== judul.toUpperCase());
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { firstLine: 0, left: 0 }, jc: 'both', outline: null, keepNext: true });
          const np = kid(pPr(n), 'numPr'); if (np) pPr(n).removeChild(np);
          setText(n, bab + '.' + sub + '.' + anak + ' ' + jd, { sz: 24, b: true, i: false, color: 1 });
          italicForeign(n, true); lap.anak++; setelahBab = 0; continue;
        }
        // --- keterangan gambar / tabel / sumber ---
        const mCap = text.match(/^(gambar|tabel|grafik|diagram|bagan)\s+\d+(\.\d+)*/i);
        if (mCap || /^sumber\s*:/i.test(text)) {
          if (mCap) { if (/^tabel/i.test(text)) lap.tabel++; else lap.gambar++; const num = text.match(/\d+/)[0]; if (+num !== bab) lap.peringatan.push(`"${text.slice(0, 50)}…" ada di Bab ${bab}; nomornya belum mengikuti bab.`); }
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { firstLine: 0, left: 0 }, jc: 'center', outline: null, keepNext: !!mCap && /^tabel/i.test(text) });
          const mJ = mCap && text.match(/^(\S+\s+[\d.]+\.?\s+)(.*?)(\.?\s*(sumber\s*:.*)?)$/i);
          if (mJ && !all(n, 'drawing').length) setText(n, mJ[1] + titleCase(mJ[2], true) + mJ[3], { sz: 20, b: true, i: false, color: 1 });
          else fixRuns(n, { sz: 20, b: !!mCap, color: 1 });
          markdownItalic(n); italicForeign(n, !!mCap); continue;
        }
        // --- paragraf dengan gambar / rumus ---
        if (hasDrawing(n) || (hasMath(n) && !text.replace(/\s/g, ''))) {
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 240, lineRule: 'auto' }, ind: { firstLine: 0, left: 0 }, jc: 'center', outline: null, keepNext: true });
          for (const d of all(n, 'drawing')) fitDrawing(d);
          continue;
        }
        if (!text) {               // paragraf kosong: buang yang berderet, buang page break manual sebelum bab
          const prev = n.previousSibling && n.previousSibling.nodeType === 1 ? n.previousSibling : null;
          const nx = isi[i + 1];
          if (isPageBreakOnly(n) && nx && nx.localName === 'p' && (isH1like(nx) || FRONTBACK.test(pText(nx).trim()))) { hapus.push(n); continue; }
          if (prev && prev.localName === 'p' && !pText(prev).trim() && !hasDrawing(prev) && !all(n, 'sectPr').length && !all(n, 'br').length) { hapus.push(n); continue; }
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, outline: null });
          continue;
        }
        // --- nama penulis bab (bunga rampai): paragraf pendek rata tengah tepat setelah judul bab ---
        if (setelahBab > 0 && jcOf(n) === 'center' && text.length < 150) {
          setStyle(n, null); setPPr(pPr(n), { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, ind: { firstLine: 0, left: 0 }, jc: 'center', outline: null });
          fixRuns(n, { sz: null, color: 1 }); setelahBab--; continue;
        }
        setelahBab = 0;
        // --- paragraf isi biasa ---
        const pp = pPr(n); const isList = !!kid(pp, 'numPr');
        const jc = jcOf(n);
        if (/^heading|title|subtitle/.test(sname)) setStyle(n, null);
        else if (!isList && /no spacing|list paragraph|body text|normal \(web\)|default/.test(sname)) setStyle(n, null);
        const keepJc = jc === 'right' || jc === 'center';
        const o = { spacing: { before: 0, after: 0, line: 360, lineRule: 'auto' }, jc: keepJc ? jc : 'both', outline: null };
        if (!isList) o.ind = keepJc ? { firstLine: 0 } : { firstLine: 720 };   // daftar bernomor: indentasi dari penomoran
        setPPr(pp, o);
        fixRuns(n, { sz: null, color: 1 });
        markdownItalic(n); italicForeign(n, false);
      }
      for (const n of hapus) if (n.parentNode) n.parentNode.removeChild(n);

      // ---------- daftar pustaka gabungan di akhir ----------
      if (opt.gabungPustaka && pustaka.length) {
        const seen = new Set();
        const unik = pustaka.filter(p => { const k = pText(p).replace(/\s+/g, ' ').trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
        unik.sort((a, b) => pText(a).trim().localeCompare(pText(b).trim(), 'id', { sensitivity: 'base' }));
        // cek label tahun ganda (mis. 2024b dipakai untuk dua sumber berbeda)
        const lbl = new Map();
        for (const p of unik) { const t = pText(p); const m = t.match(/^(.{2,80}?)\.?\s*\((\d{4}[a-z])\)/); if (m) { const k = m[1].trim() + ' ' + m[2]; if (lbl.has(k)) lap.peringatan.push(`Label "${k}" dipakai lebih dari satu sumber di daftar pustaka gabungan; perlu dicek.`); lbl.set(k, 1); } }
        const ref = kids(body).find(n => n.localName === 'p' && /^(profil penulis|biodata penulis|tentang penulis|glosarium|indeks|lampiran)$/i.test(pText(n).trim()))
          || kids(body, 'sectPr')[0] || null;
        const h = el('p'); body.insertBefore(h, ref); setStyle(h, h1Id); setPPr(pPr(h), { pbb: true }); setText(h, 'DAFTAR PUSTAKA', { color: 1 });
        for (const p of unik) body.insertBefore(p, ref);
        lap.pustaka = unik.length; lap.pustakaDuplikat = pustaka.length - unik.length;
      }

      if (all(doc, 'instrText').some(t => /\bTOC\b/.test(t.textContent))) {
        const sf = zip.file('word/settings.xml');
        if (sf) { const s = parse(await sf.async('string')); const se = s.documentElement; if (!all(s, 'updateFields').length) { const u = s.createElementNS(W, 'w:updateFields'); u.setAttributeNS(W, 'w:val', 'true'); const z = all(s, 'zoom')[0]; se.insertBefore(u, z ? z.nextSibling : se.firstChild); } zip.file('word/settings.xml', ser(s)); }
      }

      zip.file('word/document.xml', ser(doc));
      zip.file('word/styles.xml', ser(sty));
      const out = await zip.generateAsync({ type: lib.outType || 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      lap.asing = Array.from(lap.asing.entries()).sort((a, b) => b[1] - a[1]);
      lap.peringatan = Array.from(new Set(lap.peringatan));
      return { out, lap };

      // ---------- helper yang butuh closure ----------
      function tocPara() {
        const p = el('p'); setPPr(pPr(p), { ind: { firstLine: 0 } });
        const r = (child) => { const x = el('r'); x.appendChild(child); return x; };
        p.appendChild(r(el('fldChar', { fldCharType: 'begin', dirty: 'true' })));
        const it = el('instrText'); it.setAttribute('xml:space', 'preserve'); it.appendChild(doc.createTextNode(' TOC \\o "1-2" \\h \\z \\u ')); p.appendChild(r(it));
        p.appendChild(r(el('fldChar', { fldCharType: 'separate' })));
        const t = el('t'); t.appendChild(doc.createTextNode('Daftar isi akan muncul saat dokumen dibuka (pilih "Ya"/"Yes" untuk memperbarui).')); p.appendChild(r(t));
        p.appendChild(r(el('fldChar', { fldCharType: 'end' })));
        return p;
      }
      function fitDrawing(d) {
        let host = all(d, 'anchor', WP)[0];
        if (host && all(host, 'pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture').length) {   // gambar mengambang -> sebaris
          const inl = doc.createElementNS(WP, 'wp:inline'); for (const a of ['distT', 'distB', 'distL', 'distR']) inl.setAttribute(a, '0');
          for (const c of kids(host).filter(c => ['extent', 'effectExtent', 'docPr', 'cNvGraphicFramePr', 'graphic'].includes(c.localName))) inl.appendChild(c);
          d.replaceChild(inl, host); host = inl;
        }
        host = host || all(d, 'inline', WP)[0]; if (!host) return;
        const ext = all(host, 'extent', WP)[0]; if (!ext) return;
        const cx = +ext.getAttribute('cx'), cy = +ext.getAttribute('cy');
        if (cx > TEXT_EMU) {
          const f = TEXT_EMU / cx; ext.setAttribute('cx', Math.round(cx * f)); ext.setAttribute('cy', Math.round(cy * f));
          for (const e of all(host, 'ext', A)) if (e.parentNode.localName === 'xfrm') { e.setAttribute('cx', Math.round(+e.getAttribute('cx') * f)); e.setAttribute('cy', Math.round(+e.getAttribute('cy') * f)); }
        }
      }
      function formatTable(t) {
        const tblPr = kid(t, 'tblPr') || t.insertBefore(el('tblPr'), t.firstChild);
        for (const x of kids(tblPr, 'tblInd')) tblPr.removeChild(x);
        for (const x of kids(tblPr, 'tblpPr')) tblPr.removeChild(x);            // tabel mengambang -> sebaris
        for (const x of kids(tblPr, 'jc')) tblPr.removeChild(x);
        const jc = el('jc', { val: 'center' }); tblPr.appendChild(jc);
        order(tblPr, ['tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize', 'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription']);
        const grid = kid(t, 'tblGrid'); const cols = grid ? kids(grid, 'gridCol') : [];
        const sum = cols.reduce((s, c) => s + (+attr(c, 'w') || 0), 0);
        const tw = kid(tblPr, 'tblW'); const twType = tw && attr(tw, 'type');
        if (sum > TEXT_TW || (twType === 'dxa' && +attr(tw, 'w') > TEXT_TW)) {
          const f = TEXT_TW / Math.max(sum, +attr(tw, 'w') || 0);
          for (const c of cols) set(c, { w: Math.floor(+attr(c, 'w') * f) });
          for (const w of all(t, 'tcW')) if (attr(w, 'type') === 'dxa') set(w, { w: Math.floor(+attr(w, 'w') * f) });
          if (tw && twType === 'dxa') set(tw, { w: TEXT_TW });
        }
        for (const p of all(t, 'p')) {
          setPPr(pPr(p), { spacing: { before: 0, after: 0, line: 240, lineRule: 'auto' }, ind: { firstLine: 0 }, jc: jcOf(p) === 'center' || jcOf(p) === 'right' ? jcOf(p) : 'left', outline: null });
          const sn = pStyleName(p); if (/^heading|title/.test(sn)) setStyle(p, null);
          fixRuns(p, { sz: hasMath(p) ? null : 20, color: 1 }); markdownItalic(p); italicForeign(p, false);
        }
        for (const d of all(t, 'drawing')) fitDrawing(d);
      }
    });
  }

  root.formatNaskah = formatNaskah;
  root.titleCaseID = titleCase;
  root.splitForeign = splitForeign;
})(typeof window !== 'undefined' ? window : globalThis);
