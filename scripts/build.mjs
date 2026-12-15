import {readFile,writeFile,rm,cp,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const json=async file=>JSON.parse(await readFile(file,'utf8'));
const [game,schedule,roster,games,personnel]=await Promise.all(['current-game','schedule','roster','snap-counts','personnel'].map(x=>json('data/'+x+'.json')));
const [issue,reports]=await Promise.all([json(game.preview),json(game.availability)]);
const h=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const url=value=>{const u=new URL(value);assert(u.protocol==='https:'&&!u.username&&!u.password,'HTTPS source required');return h(value)};
const link=(label,pointer)=>'<a href="'+url(pointer)+'">'+h(label)+'</a>';
const dash='–';
const units=['offense','defense'];
const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x));
const distinct=(input,label)=>assert.equal(new Set(input).size,input.length,label);
assert(validDate(game.date)&&game.kickoff.startsWith(game.date+'T')&&Number.isFinite(Date.parse(game.kickoff)));
assert(validDate(issue.published)&&issue.published<=game.date);
assert(game.opponent&&!('score' in game));
assert(schedule.length&&schedule.every(g=>Array.isArray(g.score)&&g.score.length===2&&g.score.every(n=>Number.isInteger(n)&&n>=0)&&g.score[0]!==g.score[1]),'Invalid completed game');
const wins=schedule.filter(g=>g.score[0]>g.score[1]).length, record=wins+dash+(schedule.length-wins), last=schedule.at(-1);
const result=g=>(g.score[0]>g.score[1]?'W ':'L ')+g.score.join(dash);
distinct(roster.map(p=>p.id),'duplicate roster id');
assert(roster.length>=80&&roster.every(p=>p.name&&/^(DB|DL|LB|LS|K|P|QB|RB|OL|TE|WR)$/.test(p.position)&&Number.isInteger(p.n)&&p.n>=0&&p.n<=99));
distinct(issue.players.map(x=>x.name),'duplicate watch player');
assert(issue.players.length>=4&&issue.players.every(p=>p.name&&p.position&&Number.isInteger(p.number)&&p.stats&&p.why));
assert(issue.story.join(' ').split(/\s+/).length>400&&issue.sources.length>=5);
const provenance=issue.sources.map(([label,href])=>link(label,href)).join(' · ');
const ledger={updated:issue.published,basis:'Charted team snaps differ from official statistical plays.',games,season:{plays:{},counts:{}}};
for(const unit of units){
 const rows=games.filter(g=>g.unit===unit);
 distinct(rows.map(g=>g.game),'duplicate snap game');
 assert(rows.length<=schedule.length&&rows.every((g,i)=>schedule.some(s=>s.opponent===g.game)&&(!i||schedule.findIndex(s=>s.opponent===g.game)>schedule.findIndex(s=>s.opponent===rows[i-1].game))),'Charted games do not match chronological schedule');
 ledger.season.plays[unit]=rows.reduce((a,g)=>a+g.plays,0); assert(ledger.season.plays[unit]>0);
 const sums=ledger.season.counts[unit]=Object.create(null);
 for(const row of rows){ url(row.url); assert(Number.isInteger(row.plays)&&row.plays>0);
  for(const [player,n] of Object.entries(row.counts)){assert(player&&Number.isInteger(n)&&n>=0&&n<=row.plays,'Invalid individual snap count');sums[player]=(sums[player]||0)+n;}
 }
}
assert(games.every(g=>units.includes(g.unit)),'Unknown ledger unit');
const f=issue.forecast;
const forecast=(params)=>{
 const {indiana:i,opponent:o,homeMargin:home,rawWeight:w}=params;
 assert([i.pf,i.pa,o.pf,o.pa,i.rating,o.rating,home,w].every(Number.isFinite)&&0<=w&&w<=1);
 const raw=[(i.pf+o.pa)/2,(o.pf+i.pa)/2], center=(raw[0]+raw[1])/2, diff=(i.rating-o.rating)/2;
 const anchor=[center+diff,center-diff];
 const score=raw.map((n,k)=>n*w+anchor[k]*(1-w)+(k?1:-1)*home/2);
 return {raw,anchor,score};
};
const fc=forecast(f), num=x=>x.toFixed(2), pair=x=>x.map(num).join(' / '), rounded=fc.score.map(Math.round);
const close=forecast({...f,homeMargin:2.5});
const pct=Math.round(f.rawWeight*100);
const forecastHtml='<div class="note" id="forecast"><h2>Independent score forecast</h2><strong>'+h(rounded[0]>=rounded[1]?'Indiana '+rounded[0]+', '+game.opponent+' '+rounded[1]:game.opponent+' '+rounded[1]+', Indiana '+rounded[0])+'</strong><p>Inputs, IU / '+h(game.opponent)+': points scored '+f.indiana.pf+' / '+f.opponent.pf+'; points allowed '+f.indiana.pa+' / '+f.opponent.pa+'; overall SP+ '+f.indiana.rating+' / '+f.opponent.rating+'. Cutoff: '+h(f.cutoff)+'.</p><p>Raw scoring averages own scoring and the opponent’s allowance: '+pair(fc.raw)+'. Split ratings were not independently verified, so the '+h((f.indiana.rating-f.opponent.rating).toFixed(1))+'-point neutral SP+ margin is applied around the raw matchup midpoint to get the adjusted anchor '+pair(fc.anchor)+'. Blend '+pct+'% raw with '+(100-pct)+'% anchor, then shift half the assumed '+f.homeMargin+'-point Provo home edge from IU to '+h(game.opponent)+': '+pair(fc.score)+'. At a 2.5-point edge, '+pair(close.score)+'. One possession or a different home-field assumption can change the pick; this is not a win probability or an SP+ prediction.</p></div>';
const note=(title,body)=>'<div class="note"><strong>'+h(title)+'</strong><p>'+h(body)+'</p></div>';
const heading=(title,tag)=>'<div class="section-title"><h2>'+h(title)+'</h2><small>'+h(tag)+'</small></div>';
const statusSet=new Set(['Out','Doubtful','Questionable','Probable','Available','Game Time Decision']);
const latest=reports.latest;
assert(validDate(reports.asOf)&&Array.isArray(reports.updates));
for(const report of [...reports.updates,...(latest?[latest]:[])]){
 assert(validDate(report.date)&&report.date<=game.date&&report.date>=issue.published&&report.opponent===game.opponent&&report.stage&&report.impact);
 assert(Array.isArray(report.entries)&&report.entries.every(x=>['Indiana',game.opponent].includes(x.team)&&x.name&&statusSet.has(x.status)));
 url(report.source);
}
if(latest)assert(reports.updates.at(-1)?.date===latest.date&&reports.updates.at(-1)?.stage===latest.stage,'Latest report must have its own dated update');
const availability=latest?latest.entries.map(x=>[x.team,x.position,x.number!=null?'#'+x.number:null,x.name,'·',x.status].filter(Boolean).join(' ')):[];
const injuries='<section id="injuries" class="panel" data-report-stage="'+h(latest?.stage??'unverified')+'" data-report-date="'+h(latest?.date??reports.asOf)+'">'+heading('Indiana at '+game.opponent+' · Availability',latest?.date??'Report not yet verified')+(latest?availability.map(x=>'<p class="note">'+h(x)+'</p>').join('')||'<p>Official reports verified; no listed players.</p>':'<p>'+h(reports.pending)+'</p>')+link('Official CFP availability reports',latest?.source??reports.source)+'</section>';
const updates=reports.updates.map((x,i)=>'<aside class="notice" '+(i===reports.updates.length-1?'id="latest-availability-update"':'')+'><strong>Availability Report &amp; Tactical Impact Update · '+h(x.date)+' · '+h(x.stage)+'</strong><p>'+h(x.impact)+'</p>'+link('Report source',x.source)+'</aside>').join('');
const watchHtml=issue.players.map(x=>note('#'+x.number+' '+x.name+' · '+x.position,x.stats+' '+x.why)).join('');
const preview='<section id="preview" class="panel">'+heading('Game Preview · '+game.opponent,game.round+' · '+game.dateLabel)+'<article class="matchup-story" id="original-feature"><span class="editorial-kicker">Tactical preview · '+h(issue.published)+'</span><h2>'+h(issue.title)+'</h2>'+issue.story.map(p=>'<p>'+h(p)+'</p>').join('')+'</article>'+forecastHtml+'<div class="opponent-watch"><h2 id="opponent-watch-title">'+h(game.opponent)+' Players to Watch</h2><p>Updated '+h(issue.published)+' · '+link('BYU roster',issue.sources[2][1])+' · '+link('Game notes and statistics',issue.sources[0][1])+'</p><div class="notes">'+watchHtml+'</div></div>'+updates+'<div class="sources">'+provenance+'</div></section>';
const cards=[...schedule,game].map((g,i)=>{
 const next=i===schedule.length, verdict=next?'':g.score[0]>g.score[1]?' win':' loss';
 return '<a class="game-card" href="'+url(g.url)+'"><img class="opp-logo" alt="'+h(g.opponent)+'" src="'+url(g.logo)+'"><div><h3>'+h(g.opponent)+'</h3><div class="game-sub"><span class="site-tag">'+h(next?'NEXT · '+g.venue:g.venue)+'</span> · '+h(g.detail)+'</div></div><div class="game-right"><div class="game-result'+verdict+'">'+h(next?game.timeLabel:result(g))+'</div></div></a>';
}).join('');
const rosterHtml='<div class="roster">'+roster.map(p=>'<div class="player-row" id="'+h(p.id)+'"><div class="number">'+p.n+'</div><div><div class="pname">'+link(p.name,p.bio)+'</div><div class="pmeta">'+h(p.detail)+'</div></div><div class="ppos">'+h(p.position)+'</div></div>').join('')+'</div></section>';
const unitHtml=unit=>{
 const d=personnel[unit], labels=unit[0].toUpperCase()+unit.slice(1), rows=games.filter(g=>g.unit===unit);
 const denom=ledger.season.plays[unit], latestRow=rows.at(-1);
 const depth=Object.entries(d.groups).map(([pos,names])=>'<div class="depth-card"><div class="pos">'+h(pos)+'</div><div>'+names.map(name=>{
  const person=roster.find(p=>p.name===name); assert(person,'Personnel not in roster: '+name);
  const total=ledger.season.counts[unit][name];
  return '<div>'+h('#'+person.n+' '+name)+' <span class="snap-pct" title="'+total+' of '+denom+' charted snaps">'+Math.round(100*total/denom)+'%</span> · '+(latestRow.counts[name]??0)+' vs. '+h(latestRow.game)+'</div>';
 }).join('')+'</div></div>').join('');
 const notes=map=>Object.entries(map).map(([k,v])=>note(k,v)).join('');
 return '<section id="'+unit+'" class="panel">'+heading(labels,denom+' charted snaps · '+rows.length+' games')+'<div class="notice"><strong>Last-game personnel baseline</strong><p>Usage against '+h(latestRow.game)+' on '+h(personnel.asOf)+'. This is a pregame reference, not a confirmed starting lineup or current injury designation.</p></div><div class="depth">'+depth+'</div>'+heading('Latest '+unit+' observations',h(latestRow.game))+'<div class="notes">'+d.observations.map(x=>'<div class="note">'+h(x)+'</div>').join('')+'</div>'+heading('Full-season snap ledger',rows.length+' charted games through '+latestRow.game)+'<div id="'+unit+'-snap-history" class="snap-history"><p class="stat-detail">Loading verified game-by-game participation…</p></div>'+(d.specialTeams?heading('Special teams','Through the Big Ten Championship')+'<div class="special-grid">'+notes(d.specialTeams)+'</div>':'')+heading('Season snapshot','Through '+latestRow.game)+'<div class="stats-shell">'+notes(d.stats)+'</div><p>'+link('Official game notes',personnel.source)+' · '+link('Championship participation charting',personnel.charting)+'</p></section>';
};
const meta={edition:game.key,opponent:game.opponent,date:game.date,dateLabel:game.dateLabel,record,games:schedule.length,last:last.opponent,result:result(last),nextVenue:game.venue,watch:issue.players.map(p=>p.name),availability,reportStage:latest?.stage??'unverified',reportDate:latest?.date??reports.asOf,forecast:f};
const rev=process.env.CF_PAGES_COMMIT_SHA||process.env.WORKERS_CI_COMMIT_SHA||process.env.CF_WORKERS_BUILD_COMMIT_SHA||process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert(/^[a-f0-9]{40}$/.test(rev),'Full revision is required');
const hash=async file=>createHash('sha256').update(await readFile(file)).digest('hex').slice(0,12);
const values={
 TITLE:'<title>Indiana at '+h(game.opponent)+' · IU Football Game Watch</title><meta name="game-watch-revision" content="'+rev+'">',
 BRAND:'<div class="brand"><h1>IU Football Game Watch</h1><p>Indiana at '+h(game.opponent)+' · '+h(game.dateLabel)+' · '+h(game.round)+'</p></div>',
 RECORD:'<div class="game-chip">'+record+'</div>',
 BANNER:'<div class="notice"><strong>No. '+game.indianaSeed+' Indiana ('+record+') at No. '+game.seed+' '+h(game.opponent)+' ('+h(game.opponentRecord)+')</strong><p>'+h(game.location)+' · '+h(game.dateLabel)+' · '+h(game.timeLabel)+' · '+h(game.network)+'. '+link('Official game center',game.url)+'</p></div>',
 INJURIES:injuries, PREVIEW:preview, OFFENSE:unitHtml('offense'), DEFENSE:unitHtml('defense'), ROSTER:rosterHtml,
 ROSTER_LABEL:'Indiana roster snapshot · '+h(personnel.rosterAsOf)+' · '+link('Official current roster','https://iuhoosiers.com/sports/football/roster'),
 SCHEDULE_SUMMARY:'<p>'+record+' · Big Ten champion · CFP first round at '+h(game.opponent)+'</p>',
 SCHEDULE_BODY:'<div class="schedule-list">'+cards+'</div><p class="stat-detail">'+schedule.length+' games complete · all times Eastern</p><div class="opponent-preview">'+heading('Next opponent',game.opponent+' · '+game.dateLabel+' · '+game.timeLabel)+'<p>'+h(game.location)+' · '+h(game.network)+'</p></div></section>',
 SOURCES:'<div class="sources"><a href="/archive/ucla-2026.html">UCLA championship archive · original forecast and dated reports</a></div>',
 EDITION:'<script id="edition-data" type="application/json">'+JSON.stringify(meta).replace(/</g,'\\u003c')+'</script></body>',
 ASSET_DATA:await hash('public/game-data.js'),ASSET_AUDIT:await hash('public/quality-gate.js')
};
const template=await readFile('templates/index.html','utf8');
const page=template.replace(/@@([A-Z_]+)@@/g,(_,x)=>{assert(x in values,'Unknown template slot '+x);return values[x]});
assert(!/@@[A-Z_]+@@/.test(page));
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true});
await writeFile('dist/index.html',page);
await writeFile('dist/snap-history.json',JSON.stringify(ledger,null,2)+'\n');
await writeFile('dist/edition.json',JSON.stringify({revision:rev,edition:game.key,date:game.date},null,2)+'\n');
console.log('Built',game.key,rev,'with',schedule.length,'completed games and',roster.length,'roster entries.');
