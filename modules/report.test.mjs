import test from 'node:test';
import assert from 'node:assert/strict';
import { renderReport } from './report.mjs';
const check=(id,status,severity,resolution)=>({id,title:id,status,severity,resolution});
const dto=(...checks)=>({schemaVersion:1,checks});
test('ranks failures while preserving other details',()=>{
 const result=renderReport(dto(check('low','fail','low'),check('unchecked','not_checked'),check('high','fail','high','Fix first'),check('passed','pass'),check('medium','fail','medium'),check('info','fail','info')));
 const top=result.split('<ol>')[1].split('</ol>')[0];
 assert.deepEqual([...top.matchAll(/href="#check-(\d+)"/g)].map(m=>+m[1]),[3,5,1]);
 assert.match(result,/Passed<\/dt><dd>1/);assert.match(result,/Not checked<\/dt><dd>1/);assert.match(result,/id="check-6"/);
});
test('shows only escaped, expected text and no network dependency',()=>{
 const result=renderReport({...dto({id:'x',title:'<em> &',status:'fail',ignored:'private-extra'}),target:'<target>'});
 assert.match(result,/&lt;em&gt; &amp;/);assert.match(result,/&lt;target&gt;/);
 assert.doesNotMatch(result,/<em>|<script|private-extra|https?:\/\//);assert.match(result,/default-src &#39;none&#39;/);
});
test('supports RTL Arabic, zero score and empty reports',()=>{
 const result=renderReport({...dto(),score:0},{locale:'ar'});
 assert.match(result,/lang="ar-EG" dir="rtl"/);assert.match(result,/٠ \/ ١٠٠/);assert.match(result,/مفيش فحوصات في التقرير/);
});
test('rejects unknown DTOs, duplicate IDs, states and languages',()=>{
 assert.throws(()=>renderReport({schemaVersion:2,checks:[]}));
 assert.throws(()=>renderReport(dto(check('x','pass'),check('x','fail'))));
 assert.throws(()=>renderReport(dto(check('x','invalid'))));
 assert.throws(()=>renderReport(dto(),{locale:'other'}));
});
