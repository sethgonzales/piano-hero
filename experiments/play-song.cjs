// A pretend learner plays whole songs on a sampled piano through the app's own model and matcher. If the app
// has not moved on after 1.2 s, the learner plays the step again. Usage: node play-song.cjs <samples folder> iowa ode 2
const fs=require('fs'),[,,P,pack,id,level]=process.argv,A=__dirname+'/../app',ort=require(A+'/vendor/ort.wasm.min.js'),table=require(A+'/tables.js'),Matcher=require(A+'/matcher.js'),Songs=require(A+'/songs.js');require(P+'/synth.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths='file://'+A+'/vendor/';let seed=+(process.argv[6]||7);const R=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
(async()=>{const by=n=>new Uint8Array(table(n).buffer),s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(A+'/models/notes.onnx')),{executionProviders:['wasm'],externalData:[{path:'long',data:by(4096)},{path:'quick',data:by(512)}]});
 const st={state0:new ort.Tensor('float32',new Float32Array(3840),[1,3840])};[2,0,1,4,0,1,8,1,2].forEach((n,i)=>st['state'+(i+1)]=new ort.Tensor('float32',new Float32Array(80*n*88),[1,80,n,88]));
 const b=fs.readFileSync(`${P}/models/${pack}.pcm`),syn=new Synth();syn.bank(JSON.parse(fs.readFileSync(`${P}/models/${pack}.json`)),new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
 const step=async()=>{const x=new Float32Array(256);syn.fill(x);for(let i=0;i<256;i++)x[i]+=(R()-.5)*.002;const f={pcm:new ort.Tensor('float32',x,[1,256])};for(const n of s.inputNames)if(n!=='pcm')f[n]=st[n];const o=await s.run(f);for(const n of s.outputNames)if(n.startsWith('next'))st['state'+n.slice(4)]=o[n];return [o.sure.data,o.sounding.data,o.guess.data]};
 const song=Songs.list.find(x=>x.id===id),{steps}=Songs.arrange(song,+level),m=new Matcher();let again=0,early=0,stuck=0,wrong=0,ms=[];
 for(let i=0;i<20;i++)m.hear(...await step());
 for(let i=0;i<steps.length;i++){const want=steps[i].notes.map(n=>n.midi);m.expect(want);const gap=Math.round(((steps[i+1]?.beat??steps[i].beat+1)-steps[i].beat)*60/song.bpm*62.5);let done=false,tries=0;
  // hold still for 5 steps first: anything accepted here was the previous note, not a new strike
  for(let f=0;f<5;f++){const r=m.hear(...await step());if(r.hits.length)early++;done=done||r.done}
  while(tries<4){if(tries++)again++;want.forEach(k=>{syn.off(k);syn.on({midi:k,cents:R()*10-5,gain:.3+R()*.5})});const wait=done?gap:Math.max(gap,75);
   for(let f=0;f<Math.max(8,(done?gap:wait)-5);f++){const r=m.hear(...await step());wrong+=r.wrong.length;if(r.done&&!done){done=true;ms.push(f*16)}if(done&&f>=gap-5)break}if(done)break}
  if(!done)stuck++;want.forEach(k=>syn.off(k))}
 ms.sort((a,b)=>a-b);console.log(`${pack} ${id} level ${level}: ${steps.length} steps, played again ${again}, stuck ${stuck}, accepted without a strike ${early}, false "wrong note" hints ${wrong}, median answer ${ms[ms.length>>1]} ms`)})().catch(e=>{console.error(e);process.exit(1)});
