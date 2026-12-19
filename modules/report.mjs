import { validateReleaseInput } from './compare.mjs';

const states = ['pass', 'fail', 'not_checked'];
const severity = ['high', 'medium', 'low', 'info'];
const words = {
  en: ['Launch readiness','What to fix first','All checks','Passed','Needs attention','Not checked','No failed checks. Review anything not checked.','What to do','How to verify','Review this result and decide what to change.','Reported score','This report shows only the supplied checks. Not checked does not mean passed.','No checks were supplied.'],
  ar: ['الجاهزية للإطلاق','تصلّح إيه الأول؟','كل الفحوصات','عدّى','محتاج مراجعة','ما اتفحصش','مفيش فحوصات فشلت. راجع اللي ما اتفحصش.','تعمل إيه','تتأكد إزاي','راجع النتيجة وقرّر إيه اللي محتاج يتغيّر.','الدرجة المُسجّلة','التقرير بيعكس الفحوصات اللي اتسجلت. اللي ما اتفحصش مش معناه إنه عدى.','مفيش فحوصات في التقرير.'],
};
const tones = { en: ['High','Medium','Low','Info'], ar: ['عالية','متوسطة','منخفضة','معلومة'] };
const escape = (s) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const plain = s => '<bdi>' + escape(s) + '</bdi>';
const css = '*{box-sizing:border-box}body{margin:0;background:#f8f4ee;color:#2c2521;font:1rem/1.55 system-ui,sans-serif}main{max-width:64rem;margin:auto;padding:clamp(1rem,5vw,3rem)}h1,h2,h3,p{margin:0}h1,h2{font-family:Georgia,serif}:lang(ar) h1,:lang(ar) h2{font-family:inherit}h1{font-size:clamp(2rem,6vw,4rem);line-height:1.1}h2{margin-block-end:.7rem}h3{font-size:1rem}header{background:#382d27;color:#f8f4ee;padding:clamp(1rem,4vw,2rem);border-radius:.6rem}header p{margin-top:.6rem}header strong{color:#f0b5a1}section{margin-block:1.5rem}.s{display:flex;flex-wrap:wrap;gap:.6rem;margin:1rem 0}.s div,li{padding:.7rem;border:1px solid #d6c7bc;background:#fffbf6;border-radius:.4rem;overflow-wrap:anywhere}.s dd{margin:0;font-weight:700}ol,ul{padding-inline-start:0}li+li{margin-top:.5rem}ol{list-style-position:inside}.all{list-style:none}.check{display:flex;gap:.55rem;flex-wrap:wrap;align-items:baseline}.tag{background:#eee2d7;padding:.04rem .34rem;border-radius:.2rem;font-size:.85rem;font-weight:700}p{white-space:pre-line}.all li p{margin-top:.3rem}a{color:#85382c;text-underline-offset:.15em}a:focus-visible,li:target{outline:2px solid #9b4537;outline-offset:3px}@media print{header{background:white;color:black;border:1px solid #444}header strong{color:black}li{break-inside:avoid}}';

export function renderReport(report, {locale = 'en'} = {}) {
  if (locale !== 'en' && locale !== 'ar') throw new TypeError('locale must be en or ar');
  validateReleaseInput(report);
  const t = words[locale], counts = [0,0,0];
  const {score, target, generatedAt} = report;
  if (generatedAt != null && typeof generatedAt !== 'string') throw new TypeError('invalid report date');
  const rows = report.checks.map((c, i) => {
    if ([c.summary, c.resolution, c.verify].some(x => x != null && typeof x !== 'string')) throw new TypeError('invalid check text');
    counts[states.indexOf(c.status)]++;
    return {c,i};
  });
  const priorities = rows.filter(x => x.c.status === 'fail').sort((a,b) =>
    severity.indexOf(a.c.severity ?? 'info') - severity.indexOf(b.c.severity ?? 'info')
    || Number(Boolean(b.c.resolution?.trim())) - Number(Boolean(a.c.resolution?.trim())) || a.i - b.i).slice(0,3);
  const top = priorities.map(({c,i}) => '<li><a href="#check-'+ (i+1) +'">'+ plain(c.title) +'</a><p>'+ plain(c.resolution?.trim() || t[9]) +'</p></li>').join('');
  const list = rows.map(({c,i}) => {
    const notes = [c.summary?.trim() ? '<p>'+plain(c.summary)+'</p>' : '',
      c.resolution?.trim() ? '<p><strong>'+t[7]+':</strong> '+plain(c.resolution)+'</p>' : '',
      c.verify?.trim() ? '<p><strong>'+t[8]+':</strong> '+plain(c.verify)+'</p>' : ''].join('');
    return '<li id="check-'+(i+1)+'"><div class="check"><h3>'+plain(c.title)+'</h3><span class="tag">'+t[3+states.indexOf(c.status)]+'</span>'+(c.severity?'<span class="tag">'+tones[locale][severity.indexOf(c.severity)]+'</span>':'')+'</div>'+notes+'</li>';
  }).join('');
  const num = new Intl.NumberFormat(locale==='ar'?'ar-EG':'en',{maximumFractionDigits:2});
  return '<!doctype html><html lang="'+(locale==='ar'?'ar-EG':'en')+'" dir="'+(locale==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+t[0]+'</title><style>'+css+'</style></head><body><main><header><strong dir="ltr">My POV on AI / DIY</strong><h1>'+t[0]+'</h1><p>'+t[11]+'</p>'+(score==null?'':'<p>'+t[10]+': '+plain(num.format(score)+' / '+num.format(100))+'</p>')+[target,generatedAt].filter(x=>x?.trim()).map(x=>'<p>'+plain(x)+'</p>').join('')+'</header><dl class="s">'+counts.map((n,i)=>'<div><dt>'+t[3+i]+'</dt><dd>'+num.format(n)+'</dd></div>').join('')+'</dl><section><h2>'+t[1]+'</h2>'+(top?'<ol>'+top+'</ol>':'<p>'+t[6]+'</p>')+'</section><section><h2>'+t[2]+'</h2>'+(list?'<ul class="all">'+list+'</ul>':'<p>'+t[12]+'</p>')+'</section></main></body></html>\n';
}
