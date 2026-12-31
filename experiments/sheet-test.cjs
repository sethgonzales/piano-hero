// Every song and level: bars are full, nothing collides, and everything lands on the page.
const S=require('../app/sheet.js'),Songs=require('../app/songs.js'),assert=require('assert');
for(const s of Songs.list){const out=[];for(const l of [1,2,3]){const a=Songs.arrange(s,l),{notes,end,steps}=a,e=S.engrave(notes,end,a);assert.strictEqual(e.staves.length,l>1?2:1);
 for(const st of e.staves)for(let b=0;b<e.bars;b++){const n=st.items.filter(i=>i.beat>=b*e.bar-1e-6&&i.beat<(b+1)*e.bar-1e-6).reduce((t,i)=>t+i.beats,0);assert(Math.abs(n-e.bar)<1e-6,`${s.id} ${l} ${st.clef} bar ${b+1}: ${n}`)}
 for(const x of steps)assert.strictEqual(new Set(x.notes.map(n=>n.midi)).size,x.notes.length,`${s.id} ${l}: both hands on one key at ${x.beat}`);
 assert.strictEqual(e.staves.flatMap(x=>x.items).filter(i=>i.first).reduce((t,i)=>t+i.heads.length,0),notes.length);
 for(const[w,h]of[[1080,210],[810,280],[1080,520]]){const p=S.plan(e,w,h,1,13);for(const n of notes){const q=S.spot(e,p,n);assert(q.x>40&&q.x<w-8&&q.y>0&&q.y<p.h,`${s.id} ${w} ${JSON.stringify(q)}`)}if(w===1080&&h===210)out.push(`${steps.length} steps, ${p.per} bars a line, ${p.sp.toFixed(1)}px`)}
 if(l===3&&!s.written)out.push([...new Set(e.staves[1].items.filter(i=>i.heads).map(i=>i.heads.map(h=>h.note.label+(Math.floor(h.note.midi/12)-1)).join('-')))].join(' '))}
 console.log(s.id,s.time.join('/'),'|',out.join(' | '))}
