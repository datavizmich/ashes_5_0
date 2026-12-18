import { ARCHIVE_QUESTIONS, utcToday, questionForDate, debateForDate, readDiscoveries } from "../shared/retention.js";

export function initRetention({root, participantId, track = () => {}}) {
  if (!root?.querySelector(".retention-grid")) return;
  const el = id => root.querySelector(`#${id}`);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const legends = ARCHIVE_QUESTIONS;
  let storage;
  try { storage = window.localStorage; } catch {}
  let state = {discoveries: readDiscoveries(storage)};
  let date = utcToday(), archiveId = null, archivePage = 0;
  let snapshot = null, loading = false, error = "", requestId = 0;
  const save = () => {try {storage.setItem("ashes50.archive.v1", JSON.stringify(state.discoveries));} catch {}}
  const dailyLegend = () => questionForDate(date);
  const currentLegend = () => legends.find(q => q.id === archiveId) ?? dailyLegend();
  const dailyDebate = () => debateForDate(date);
function renderDiscovery(){
 const l=currentLegend(), seen=state.discoveries[l.id], revealed=!!seen, isDaily=l.id===dailyLegend().id;
 el("discovery-title").textContent=isDaily?"Today’s cricket question":"Cricket archive question";
 el("discover-content").innerHTML=`
  <div class="mystery-panel"><div class="mystery-icon" aria-hidden="true"><div><div class="q ${revealed&&String(l.stat ?? "").length>4?"long-stat":""}">${revealed?(String(l.stat ?? "").length<=8?esc(l.stat):"✓"):"?"}</div><div class="mini">${revealed?"REVEALED":"QUESTION"}</div></div></div><div><div class="era">${esc(l.era)} · ${esc(l.difficulty.toUpperCase())}</div><h3>${esc(revealed?l.options[l.correct]:l.title)}</h3><p>${esc(l.clue)}</p></div></div>
  <div class="choice-list" aria-label="Cricket question options">${l.options.map((o,i)=>`<button class="choice ${revealed&&i===l.correct?"correct":""} ${revealed&&seen.choice===i?"picked":""} ${revealed&&seen.choice===i&&i!==l.correct?"incorrect":""}" data-choice="${i}" ${revealed?"disabled":""}><span class="letter">${revealed&&i===l.correct?"✓":String.fromCharCode(65+i)}</span><span>${esc(o)}</span></button>`).join("")}</div>
  ${revealed?`<div class="feedback" role="status"><strong>${seen.choice===null?"Answer":seen.choice===l.correct?"Correct!":"Answer"} · ${esc(l.options[l.correct])}</strong>${esc(l.detail)} <a href="${esc(l.url)}" target="_blank" rel="noopener">Read the source</a></div>`:`<button class="text-btn reveal-button" id="reveal-skip">Reveal without guessing</button>`}
  ${isDaily?"":`<button id="return-discovery" class="text-btn archive-back">Return to today's question</button>`}
 `;
 el("archive-count").textContent=legends.filter(q=>state.discoveries[q.id]).length+" of "+legends.length+" discovered";
 el("discover-content").querySelectorAll("[data-choice]").forEach(b=>b.addEventListener("click",()=>reveal(Number(b.dataset.choice))));
 el("reveal-skip")?.addEventListener("click",()=>reveal(null));
 el("return-discovery")?.addEventListener("click",()=>{archiveId=null;renderDiscovery();el("discovery-title").focus({preventScroll:true})});
 renderArchive();
}
const PAGE_SIZE=12;
function renderArchive(){
 const topic=el("archive-topic").value, difficulty=el("archive-difficulty").value,status=el("archive-status").value;
 const filtered=legends.filter(x=>(topic==="all"||x.era.startsWith(topic))&&(difficulty==="all"||x.difficulty===difficulty)&&(status==="all"||(status==="seen"?!!state.discoveries[x.id]:!state.discoveries[x.id])));
 const lastPage=Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1);
 archivePage=Math.min(archivePage,lastPage);
 const start=archivePage*PAGE_SIZE, page=filtered.slice(start,start+PAGE_SIZE), l=currentLegend();
 el("archive-results").innerHTML=page.length?`<div class="archive-items">${page.map(x=>`<button data-archive="${esc(x.id)}" class="${x.id===l.id?"current":""}" aria-pressed="${x.id===l.id}">${esc(x.title)}<span class="archive-status">${esc(x.era)} · ${esc(x.difficulty)}${state.discoveries[x.id]?" · ✓ Discovered":""}${x.id===dailyLegend().id?" · Today":""}</span></button>`).join("")}</div>`:'<p class="archive-empty muted">No questions match these filters.</p>';
 el("archive-range").textContent=filtered.length?`${start+1}–${Math.min(start+PAGE_SIZE,filtered.length)} of ${filtered.length} questions`:"0 questions";
 el("archive-prev").disabled=archivePage===0;el("archive-next").disabled=archivePage===lastPage;
 el("archive-results").querySelectorAll("[data-archive]").forEach(b=>b.addEventListener("click",()=>{
  archiveId=b.dataset.archive;renderDiscovery();el("discovery").scrollIntoView({block:"start"});el("discovery-title").focus({preventScroll:true});
 }));
}
function reveal(choice){
 if(rollover())return;
 const l=currentLegend();
 if(state.discoveries[l.id])return;
 state.discoveries[l.id]={choice,date};save();track("cricket_question_answered",{question_id:l.id,mode:archiveId?"archive":"daily",action:choice===null?"reveal":"choice",choice,correct:choice===l.correct});renderDiscovery();
 el("discover-content").querySelector(".feedback")?.setAttribute("tabindex","-1");el("discover-content").querySelector(".feedback")?.focus({preventScroll:true});
}

  function renderDebate() {
    const d = snapshot?.debate ?? dailyDebate();
    const selected = snapshot?.choice, hasVote = selected === 0 || selected === 1;
    el("debate-content").innerHTML = `<p class="debate-question">${esc(d.question)}</p>
      <div class="debate-grid">${d.choices.map((a, i) => `<article class="candidate ${selected === i ? "selected" : ""}">
        <div class="candidate-title"><span class="initial" aria-hidden="true">${esc(a.name.split(" ").slice(0,2).map(x => x[0]).join(""))}</span><div><h3>${esc(a.name)}</h3><p>${esc(a.country_role)}</p></div></div>
        <button data-vote="${i}" aria-pressed="${selected === i}" aria-label="${selected === i ? "Your pick: " : "Pick "}${esc(a.name)}" ${loading || !snapshot ? "disabled" : ""}>${selected === i ? "✓ Your pick" : hasVote ? "Change pick" : "Pick player"}</button>
        ${hasVote ? `<div class="candidate-results"><div class="votestats"><span>Community picks</span><strong>${snapshot.percentages[i]}%</strong></div><div class="vote-bar" aria-hidden="true"><div style="width:${snapshot.percentages[i]}%"></div></div></div>` : ""}
      </article>`).join("")}</div>
      <p role="status">${error ? esc(error) : loading ? (snapshot ? "Saving your pick…" : "Loading today’s debate…") : hasVote ? `${snapshot.total} community ${snapshot.total === 1 ? "vote" : "votes"} today` : "Choose a player to see today’s community votes."}</p>
      ${error ? '<button class="text-btn" id="debate-retry">Refresh debate</button>' : ""}`;
    el("vote-note").textContent = "One community vote per person each day.";
    el("debate-content").querySelectorAll("[data-vote]").forEach(button => button.onclick = () => vote(Number(button.dataset.vote)));
    el("debate-retry")?.addEventListener("click", () => loadDebate());
  }

  async function loadDebate(choice) {
    if (loading) return;
    const currentRequest = ++requestId;
    const previous = snapshot?.choice;
    loading = true; error = "";
    if (choice === undefined) {
      el("debate-content").setAttribute("aria-busy", "true");
    }
    renderDebate();
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("Voting took too long. Refresh to check whether your pick was saved.")); }, 12000);
      });
      const response = await Promise.race([fetch(choice === undefined ? `/api/selection-debate?participantId=${encodeURIComponent(participantId)}` : "/api/selection-debate", {
        method: choice === undefined ? "GET" : "POST", cache: "no-store", signal: controller.signal,
        ...(choice === undefined ? {} : {headers: {"Content-Type": "application/json"}, body: JSON.stringify({date, debateId: dailyDebate().id, participantId, choice})}),
      }), timeout]);
      const body = await response.json();
      if (!response.ok || !body?.ok) throw new Error(body?.error ?? "Could not load community votes.");
      if (!body.debate?.choices || body.debate.choices.length !== 2 || body.debate.id !== debateForDate(body.date).id || ![null, 0, 1].includes(body.choice)
        || body.choice !== null && (!Array.isArray(body.percentages) || body.percentages.length !== 2 || !body.percentages.every(n => Number.isFinite(n) && n >= 0 && n <= 100) || !Number.isInteger(body.total) || body.total < 0)) {
        throw new Error("Could not read community votes. Please refresh the debate.");
      }
      if (currentRequest !== requestId) return;
      if (date !== body.date) { date = body.date; renderDiscovery(); }
      snapshot = body;
      if (choice !== undefined && previous !== body.choice) track(previous === 0 || previous === 1 ? "selection_debate_changed" : "selection_debate_voted", {debate_id: body.debate.id, choice: body.choice});
    } catch (failure) {
      if (currentRequest !== requestId) return;
      error = failure.message === "Failed to fetch" ? "Community voting is temporarily unavailable. Please try again." : failure.message;
    } finally {
      clearTimeout(timer);
      if (currentRequest === requestId) {
        loading = false;
        el("debate-content").removeAttribute("aria-busy");
        renderDebate();
        if (choice !== undefined) el("debate-content").querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
      }
    }
  }
  function vote(choice) {
    if (rollover() || snapshot?.choice === choice || loading) return;
    void loadDebate(choice);
  }
  function rollover() {
    const today = utcToday();
    if (date === today) return false;
    date = today; snapshot = null; error = ""; loading = false; requestId++;
    renderDiscovery(); void loadDebate();
    return true;
  }
  function closeArchive() {
    el("archive-list").hidden = true;
    el("archive-toggle").setAttribute("aria-expanded", "false");
    el("archive-toggle").textContent = "Explore the archive";
    el("archive-toggle").focus();
  }
  el("archive-toggle").onclick = () => {
    if (!el("archive-list").hidden) return closeArchive();
    el("archive-list").hidden = false;
    el("archive-toggle").setAttribute("aria-expanded", "true");
    el("archive-toggle").textContent = "Hide archive";
    track("archive_opened"); renderArchive();
    el("archive-heading").focus({preventScroll: true});
    el("archive-list").scrollIntoView({block: "start"});
  };
  el("archive-close").onclick = closeArchive;
  for (const id of ["archive-topic", "archive-difficulty", "archive-status"]) el(id).onchange = () => {archivePage = 0; renderArchive();};
  for (const [id, offset] of [["archive-prev", -1], ["archive-next", 1]]) el(id).onclick = () => {
    archivePage += offset; renderArchive(); el("archive-heading").focus({preventScroll: true});
    el("archive-list").scrollIntoView({block: "start"});
  };
  window.addEventListener("focus", () => {if (!rollover()) void loadDebate();});
  document.addEventListener("visibilitychange", () => {if (document.visibilityState === "visible") rollover();});
  window.addEventListener("storage", event => {
    if (event.key === "ashes50.archive.v1") {state.discoveries = readDiscoveries(storage); renderDiscovery();}
  });
  setInterval(() => {if (document.visibilityState === "visible") rollover();}, 30000);
  renderDiscovery(); void loadDebate();
  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        track(entry.target.id === "discovery" ? "cricket_archive_seen" : "selection_debate_seen", entry.target.id === "discovery" ? {question_id: dailyLegend().id} : {debate_id: dailyDebate().id});
        observer.unobserve(entry.target);
      }
    }, {threshold: 0.25});
    observer.observe(el("discovery")); observer.observe(el("debate"));
  }
}
