import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ARCHIVE_QUESTIONS, ARCHIVE_SCHEDULE, RETENTION_LAUNCH_DATE, questionForDate, debateForDate, readDiscoveries, utcToday} from '../site/shared/retention.js';
import {debateSnapshot, onRequestPost, onRequestGet} from '../functions/api/selection-debate.js';
function database() {
 const sql = new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../migrations/0006_selection_debate.sql', import.meta.url),'utf8'));
 return {sql, prepare(query) {return {bind(...values) {return {query, values};}};}, async batch(statements) {
  sql.exec('BEGIN');
  try { const results=statements.map(s=>({results:sql.prepare(s.query).all(...s.values)})); sql.exec('COMMIT');return results; }
  catch(e){sql.exec('ROLLBACK');throw e;}
 }};
}
test('200 immutable slots, authored choices and UTC boundary',()=>{
 assert.equal(ARCHIVE_QUESTIONS.length,200);assert.equal(new Set(ARCHIVE_SCHEDULE).size,200);
 const ids=[];for(let i=0;i<200;i++)ids.push(questionForDate(new Date(Date.UTC(2026,11,18+i)).toISOString().slice(0,10)).id);
 assert.deepEqual(ids,ARCHIVE_SCHEDULE);
 for(const q of ARCHIVE_QUESTIONS){assert.equal(new Set(q.options).size,3);assert.ok(q.correct>=0&&q.correct<3);assert.match(q.url,/^https:\/\//);}
 assert.equal(questionForDate('2026-12-17').id,ARCHIVE_SCHEDULE.at(-1));
 assert.throws(()=>questionForDate('2026-02-30'));
 assert.equal(questionForDate(new Date('2026-12-19T00:30:00+01:00').toISOString().slice(0,10)).id,ARCHIVE_SCHEDULE[0]);
});
test('discoveries retain zero-index choices and reveal state; malformed storage recovers',()=>{
 const entries={[ARCHIVE_SCHEDULE[0]]:{choice:0,date:'2026-12-18'},[ARCHIVE_SCHEDULE[1]]:{choice:null,date:'2026-12-18'},unknown:{choice:0,date:'2026-12-18'}};
 assert.equal(Object.keys(readDiscoveries({getItem:()=>JSON.stringify(entries)})).length,2);
 assert.deepEqual(readDiscoveries({getItem:()=>'{'}),{});
});
test('the debate rotates through 50 distinct matchups before repeating and preserves the first six days', () => {
 const launch = Date.parse(RETENTION_LAUNCH_DATE);
 const debateOnDay = offset => debateForDate(new Date(launch + offset * 86_400_000).toISOString().slice(0, 10));
 const debates = Array.from({length: 50}, (_, offset) => debateOnDay(offset));
 const ids = debates.map(debate => debate.id);
 assert.deepEqual(ids.slice(0, 6), ['spin', 'pace', 'keeper', 'allround', 'batter', 'odi']);
 assert.equal(new Set(ids).size, 50);
 assert.equal(debateOnDay(50).id, ids[0]);

 const pairings = debates.map(({question, choices}) => {
  assert.ok(question.trim());
  assert.equal(choices.length, 2);
  assert.notEqual(choices[0].name, choices[1].name);
  for (const {name, country_role} of choices) {
   assert.ok(name.trim());
   assert.match(country_role, /^[A-Z]{2,3} · .+$/);
  }
  return choices.map(choice => choice.name).sort().join(' / ');
 });
 assert.equal(new Set(pairings).size, 50);
});
test('real SQL votes are idempotent, changes replace choices, concurrent voters aggregate without identity disclosure',async()=>{
 const db=database(),date=utcToday(),debate=debateForDate(date);
 assert.deepEqual(await debateSnapshot(db,date,debate,'visitor-one'),{ok:true,date,debate,choice:null});
 let r=await debateSnapshot(db,date,debate,'visitor-one',0);assert.deepEqual(r.counts,[1,0]);assert.deepEqual(r.percentages,[100,0]);
 await debateSnapshot(db,date,debate,'visitor-one',0);
 r=await debateSnapshot(db,date,debate,'visitor-one',1);assert.deepEqual(r.counts,[0,1]);
 await Promise.all(Array.from({length:12},(_,i)=>debateSnapshot(db,date,debate,`visitor-${i}`,i%2)));
 r=await debateSnapshot(db,date,debate,'visitor-one');assert.deepEqual(r.counts,[6,7]);assert.equal(r.percentages[0]+r.percentages[1],100);
 assert.ok(!JSON.stringify(r).includes('visitor-'));db.sql.close();
});
test('API rejects stale dates, mismatched prompts, invalid choices and cross-origin writes; DB failures are honest',async()=>{
 const date=utcToday(),debate=debateForDate(date);
 for(const patch of [{date:'2000-01-01'},{debateId:'bogus'},{choice:2},{choice:'0'},{participantId:'!'}]){
 const r=await onRequestPost({env:{},request:new Request('http://localhost/api/selection-debate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date,debateId:debate.id,choice:0,participantId:'visitor-valid-123',...patch})})});assert.equal(r.status,400);
 }
 const cross=await onRequestPost({env:{},request:new Request('http://localhost/api/selection-debate',{method:'POST',headers:{Origin:'https://other.example'}})});assert.equal(cross.status,403);
 const failed=await onRequestGet({env:{},request:new Request('http://localhost/api/selection-debate?participantId=visitor-valid-123')});assert.equal(failed.status,503);assert.match((await failed.json()).error,/unavailable/);
});
