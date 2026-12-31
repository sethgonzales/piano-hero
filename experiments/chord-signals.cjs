// Plays song steps, half of them with one note wrong or missing, and records every signal the model gives.
// node chord-signals.cjs <samples folder> pack song level out.json
const fs=require('fs'),[,,P,pack,id,level,out]=process.argv,A=__dirname+'/../app',ort=require(A+'/vendor/ort.wasm.min.js'),table=require(A+'/tables.js'),Songs=require(A+'/songs.js');require(P+'/synth.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths='file://'+A+'/vendor/';let seed=[...id+level+pack].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7);const R=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
(async()=>{const by=n=>new Uint8Array(table(n).buffer),s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(A+'/models/notes.onnx')),{executionProviders:['wasm'],externalData:[{path:'long',data:by(4096)},{path:'quick',data:by(512)}]});
 const st={state0:new ort.Tensor('float32',new Float32Array(3840),[1,3840])};[2,0,1,4,0,1,8,1,2].forEach((n,i)=>st['state'+(i+1)]=new ort.Tensor('float32',new Float32Array(80*n*88),[1,80,n,88]));
 const b=fs.readFileSync(`${P}/models/${pack}.pcm`),syn=new Synth();syn.bank(JSON.parse(fs.readFileSync(`${P}/models/${pack}.json`)),new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
 const step=async()=>{const x=new Float32Array(256);syn.fill(x);for(let i=0;i<256;i++)x[i]+=(R()-.5)*.002;const f={pcm:new ort.Tensor('float32',x,[1,256])};for(const n of s.inputNames)if(n!=='pcm')f[n]=st[n];const o=await s.run(f);for(const n of s.outputNames)if(n.startsWith('next'))st['state'+n.slice(4)]=o[n];return o};
 const song=Songs.list.find(x=>x.id===id),{steps}=Songs.arrange(song,+level),rows=[];let sounding=new Float32Array(88),down=new Map();
 for(let i=0;i<20;i++)await step();
 for(let i=0;i<steps.length;i++){const want=steps[i].notes.map(n=>n.midi),beat=steps[i].beat,play=new Set(want),bad=R()<.5;let kind='right',lost=null;
  if(bad){lost=want[Math.floor(R()*want.length)];play.delete(lost);kind=['missing','semitone','tone'][want.length>1?Math.floor(R()*3):1+Math.floor(R()*2)];if(kind!=='missing'){const x=lost+(kind==='tone'?2:1)*(R()<.5?1:-1);if(want.includes(x))kind='missing';else play.add(x)}}
  for(const[m,e]of down)if(e<=beat+1e-6){syn.off(m);down.delete(m)}
  for(const m of play){const n=steps[i].notes.find(x=>x.midi===m);syn.off(m);syn.on({midi:m,cents:R()*10-5,gain:(.3+R()*.5)});down.set(m,beat+(n?n.beats:.5))}
  const before=Array.from(sounding),sure=[],guess=[],snd=[],gap=Math.max(20,Math.min(60,Math.round(((steps[i+1]?.beat??beat+1)-beat)*60/song.bpm/.75*62.5)));
  for(let f=0;f<gap;f++){const o=await step();sounding=o.sounding.data;if(f<25){sure.push(o.sure.data);guess.push(o.guess.data);snd.push(o.sounding.data)}}
  const mx=a=>k=>Math.max(...a.map(v=>v[k])),q=(f,k)=>+f(k).toFixed(3),S=mx(sure),G=mx(guess),N=mx(snd.slice(5));
  rows.push({kind,want,right:steps[i].notes.filter(n=>n.hand==='right').map(n=>n.midi),play:[...play],n:want.map(m=>[q(S,m-21),q(G,m-21),q(N,m-21),+before[m-21].toFixed(3)]),extra:Array.from({length:88},(_,k)=>[k+21,q(S,k)]).filter(([m,v])=>v>.4&&!want.includes(m))})}
 fs.writeFileSync(out,JSON.stringify(rows))})().catch(e=>{console.error(e);process.exit(1)});
