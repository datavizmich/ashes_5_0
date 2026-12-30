import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {RETENTION_LAUNCH_DATE, debateForDate, readQuestionAnswer, utcToday, QUESTION_ANSWER_KEY} from '../site/shared/retention.js';
import {ARCHIVE_QUESTIONS, ARCHIVE_SCHEDULE, questionForDate} from '../functions/_lib/daily-question.js';
import {onRequestGet as getDailyQuestion, onRequestPost as postDailyGuess} from '../functions/api/daily-question.js';
import {debateSnapshot, onRequestPost, onRequestGet} from '../functions/api/selection-debate.js';
function database() {
 const sql = new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../migrations/0006_selection_debate.sql', import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../migrations/0007_daily_question_answers.sql', import.meta.url),'utf8'));
 return {sql, prepare(query) {return {bind(...values) {
  return {query, values, async all() {return {results:sql.prepare(query).all(...values)};}};
 }};}, async batch(statements) {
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
test('the question endpoint only serves the current UTC question', async () => {
 const response = await getDailyQuestion({request: new Request('http://localhost/api/daily-question?date=2026-12-19')});
 const {date, question, answer} = await response.json();
 assert.equal(response.headers.get('cache-control'), 'no-store');
 assert.equal(date, utcToday());
 assert.equal(question.id, questionForDate(date).id);
 assert.equal(question.options.length, 3);
 assert.equal(question.audit_note, undefined);
 assert.equal(question.correct, undefined);
 assert.equal(question.detail, undefined);
 assert.equal(question.url, undefined);
 assert.equal(answer, null);
});
test('a saved guess is restored only for the same question and UTC date', () => {
 const id = ARCHIVE_SCHEDULE[0];
 const date = RETENTION_LAUNCH_DATE;
 const storage = {getItem: key => JSON.stringify(key === QUESTION_ANSWER_KEY
  ? {id, date, choice: 2}
  : {[id]: {date, choice: 0}})};
 assert.equal(readQuestionAnswer(storage, id, date).choice, 2);
 assert.equal(readQuestionAnswer(storage, id, '2027-07-06'), null);
 const skipped = {getItem: () => JSON.stringify({id, date, choice: null})};
 assert.equal(readQuestionAnswer(skipped, id, date), null);
 const legacy = {getItem: key => key === QUESTION_ANSWER_KEY ? null : JSON.stringify({[id]: {date, choice: 0}})};
 assert.equal(readQuestionAnswer(legacy, id, date).choice, 0);
 assert.equal(readQuestionAnswer({getItem: () => '{'}, id, date), null);
});

test('question guesses unlock the tally once per browser and survive a reload', async t => {
 const DB = database();
 t.after(() => DB.sql.close());
 const date = utcToday();
 const question = questionForDate(date);
 const url = 'http://localhost/api/daily-question';
 const browserA = 'visitor-question-a';
 const get = participantId => getDailyQuestion({
  env: {DB}, request: new Request(`${url}?participantId=${participantId}`),
 });
 const post = (participantId, choice, patch = {}, origin = 'http://localhost') => postDailyGuess({
  env: {DB}, request: new Request(url, {
   method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin},
   body: JSON.stringify({date, questionId: question.id, participantId, choice, ...patch}),
  }),
 });

 const fresh = await (await get(browserA)).json();
 assert.equal(fresh.answer, null);
 assert.equal(fresh.question.correct, undefined);
 assert.equal((await post(browserA, null)).status, 400);
 assert.equal((await post(browserA, '0')).status, 400);
 assert.equal((await post(browserA, 0, {date: '2000-01-01'})).status, 409);
 assert.equal((await post(browserA, 0, {questionId: 'stale'})).status, 409);
 assert.equal((await post(browserA, 0, {}, 'https://other.example')).status, 403);

 const first = await (await post(browserA, 0)).json();
 assert.equal(first.question.correct, question.correct);
 assert.equal(first.question.detail, question.detail);
 assert.deepEqual(first.answer, {choice: 0, total: 1, percentages: [100, 0, 0]});
 assert.deepEqual((await (await post(browserA, 2)).json()).answer, first.answer);

 await Promise.all([post('visitor-question-b', 1), post('visitor-question-c', 2)]);
 const refreshed = await (await get(browserA)).json();
 assert.deepEqual(refreshed.answer, {choice: 0, total: 3, percentages: [34, 33, 33]});
 assert.doesNotMatch(JSON.stringify(refreshed), /visitor-question/);
 const another = await (await get('visitor-question-d')).json();
 assert.equal(another.answer, null);
 assert.equal(another.question.correct, undefined);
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
