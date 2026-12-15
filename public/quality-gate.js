/* IU Game Watch publication QA. Run in a real browser with ?audit=1; fails visibly and in console. */
(async function(){
  if(!new URLSearchParams(location.search).has('audit')) return;
  const errors=[], checks=[];
  const check=(name,ok,detail='')=>{checks.push({name,ok,detail});if(!ok)errors.push(name+(detail?': '+detail:''));};
  if (document.readyState==='loading') await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));
  if (!document.querySelector('#defense .snap-matrix')) await new Promise(r=>{document.addEventListener('ledger-ready',r,{once:true});setTimeout(r,12000)});
  const cfg=JSON.parse(document.getElementById('edition-data').textContent);
  const all=q=>[...document.querySelectorAll(q)];
  const value=q=>document.querySelector(q)?.textContent.trim() || '';
  const tabs=all('a.tab');
  check('Six distinct navigation targets',tabs.length===6 && new Set(tabs.map(a=>a.hash)).size===6 && tabs.every(a=>document.querySelector(a.hash)?.classList.contains('panel')));
  check('Current opponent and date', value('.brand p').includes(cfg.opponent)&&value('.brand p').includes(cfg.dateLabel));
  check('Preview and metadata match issue',value('#preview h2').includes(cfg.opponent)&&document.title.includes(cfg.opponent));
  const results=all('.game-result'),past=results.slice(0,-1);
  check('Completed game count',past.length===cfg.games);
  check('Result chips',past.every(r=>r.classList.contains(r.textContent.startsWith('W')?'win':'loss')));
  const nextGame=results.at(-1)?.closest('.game-card');
  check('Upcoming game matches schedule',!!nextGame && nextGame.textContent.includes(cfg.nextVenue || 'NEUTRAL') && nextGame.textContent.includes(cfg.nextOpponent || cfg.opponent) && nextGame.textContent.includes(cfg.nextDateLabel || cfg.dateLabel) && value('#schedule .opponent-preview').includes(cfg.nextOpponent || cfg.opponent) && !results.at(-1).matches('.win,.loss'));
  check('Record',value('.game-chip')===cfg.record && past.filter(r=>r.classList.contains('win')).length+'–'+past.filter(r=>r.classList.contains('loss')).length===cfg.record);
  check('Last final',past.at(-1).textContent===cfg.result && past.at(-1).closest('.game-card').textContent.includes(cfg.last));
  const roster=all('.player-row');
  check('Roster fields and bio targets',roster.length>=80 && roster.every(r=>/^\d+$/.test(r.querySelector('.number')?.textContent)&&r.querySelector('.pname a[href]')&&/^(DB|DL|LB|LS|K|P|QB|RB|OL|TE|WR)$/.test(r.querySelector('.ppos')?.textContent)));
  check('Roster cards are siblings',roster.every(r=>!r.querySelector('.player-row')));
  const ids=all('[id]').map(e=>e.id);check('Unique IDs',new Set(ids).size===ids.length);
  const names=all('.opponent-watch .note strong');check('Current watchlist only',value('#opponent-watch-title').includes(cfg.opponent)&&names.length>=4&&names.length===cfg.watch.length&&cfg.watch.every(n=>names.some(e=>e.textContent.includes(n))));
  const reports=q=>all(q+' .note').map(e=>e.textContent);
  check('Latest report matches current display',JSON.stringify(reports('#injuries'))===JSON.stringify(cfg.availability));
  if(cfg.edition){
    check('Report date and source',document.querySelector('#injuries')?.dataset.reportStage===cfg.reportStage && document.querySelector('#injuries')?.dataset.reportDate===cfg.reportDate && !!document.querySelector('#injuries a[href]'));
    check('Report is verified or clearly marked unavailable',cfg.reportStage==='unverified'?cfg.availability.length===0&&value('#injuries').includes('not yet been verified'):!!document.querySelector('#latest-availability-update a[href]'));
    check('Availability updates preserve the original article',!document.querySelector('#original-feature #latest-availability-update'));
    const {indiana:i,opponent:o,homeMargin:home,rawWeight:w}=cfg.forecast;
    const a=(i.pf+o.pa)/2,b=(o.pf+i.pa)/2,c=(a+b)/2,d=(i.rating-o.rating)/2;
    const score=[w*a+(1-w)*(c+d)-home/2,w*b+(1-w)*(c-d)+home/2];
    check('Forecast reproduces both totals',score.every(n=>value('#forecast').includes(n.toFixed(2))));
    check('Revision marker',/^[a-f0-9]{40}$/.test(document.querySelector('meta[name=game-watch-revision]')?.content));
  }else{
    check('Initial report preserved in historical update',JSON.stringify(reports('#availability-impact-update'))===JSON.stringify(cfg.initialAvailability));
    check('Latest report provenance and separate update', !!document.querySelector('#latest-availability-update a[href]') && !document.querySelector('#original-feature #latest-availability-update'));
    check('Dated separate impact update',value('#availability-impact-update').includes('Dec. 2') && !document.querySelector('#original-feature #availability-impact-update'));
    check('Forecast reproduces both totals',[[32,17,33.5,12.9],[29.2,13.8,29.7,10.6]].every(([a,b,c,d])=>value('#forecast').includes((.6*(a+b)/2+.4*(c+d)/2).toFixed(2))));
  }
  check('Original tactical feature',value('#original-feature').split(/\s+/).length>400);
  check('No legacy weekly scripts',!document.querySelector('script[src*="weekly-update"],script[src*="week3-update"]'));
  try {
    const ledger=await (await fetch(document.body.dataset.ledger || '/snap-history.json')).json();
    for(const unit of ['offense','defense']){
      const games=ledger.games.filter(g=>g.unit===unit), denominator=games.reduce((sum,g)=>sum+g.plays,0);
      const cols=all('#'+unit+' .snap-matrix thead a');
      check(unit+' game sources and denominator',games.length===(cfg.ledgerGames ?? cfg.games) && games.at(-1).game===(cfg.ledgerLast ?? cfg.last) && cols.length===games.length && cols.every((c,i)=>c.href===games[i].url) && denominator===ledger.season.plays[unit]);
      const rows=all('#'+unit+' .snap-matrix tbody tr');
      check(unit+' player counts and displayed shares',rows.length===Object.keys(ledger.season.counts[unit]).length && rows.every(row=>{
        const cells=[...row.cells].map(c=>c.textContent),name=cells[0];
        const n=games.reduce((sum,g)=>sum+(g.counts[name]||0),0);
        return games.every((g,i)=>cells[i+1]===String(g.counts[name]??'–')) && n===ledger.season.counts[unit][name] && +cells.at(-2)===n && cells.at(-1)===Math.round(100*n/denominator)+'%';
      }));
    }
  } catch(error){check('Snap ledger loads',false,String(error))}
  const bad=errors.length;
  const panel=document.createElement('pre');panel.id='site-audit-results';panel.style.cssText='position:relative;z-index:9999;white-space:pre-wrap;background:'+(bad?'#fff1f1':'#efffee')+';color:#111;padding:20px;margin:20px;border:3px solid '+(bad?'#b00020':'#16753a');
  panel.textContent=(bad?'AUDIT FAILED':'AUDIT PASSED')+' — '+checks.length+' checks, '+bad+' failures\n'+checks.map(c=>(c.ok?'PASS':'FAIL')+' '+c.name+(c.detail?' ('+c.detail+')':'')).join('\n');
  document.body.prepend(panel);window.__siteAudit={ok:bad===0,errors,checks};if(bad)console.error('IU SITE AUDIT FAILED',errors);else console.info('IU SITE AUDIT PASSED',checks.length);
})();