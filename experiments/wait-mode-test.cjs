// Would "wait for the right notes" work? Plays note groups on a sampled piano into the note model.
const fs=require('fs'),path=require('path'),P=process.argv[2],pack=process.argv[3],size=+process.argv[4],N=+process.argv[5];
const ort=require(P+'/vendor/ort.wasm.min.js');require(P+'/synth.js');const table=require(P+'/tables.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths='file://'+P+'/vendor/';
let seed=size*7919+1;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},ri=(a,b)=>a+Math.floor(R()*(b-a+1));
(async()=>{
 const by=n=>new Uint8Array(table(n).buffer);
 const s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(P+'/models/release.onnx')),{executionProviders:['wasm'],externalData:[{path:'long',data:by(4096)},{path:'quick',data:by(512)}]});
 const st={state0:new ort.Tensor('float32',new Float32Array(3840),[1,3840])};[2,0,1,4,0,1,8,1,2].forEach((n,i)=>st['state'+(i+1)]=new ort.Tensor('float32',new Float32Array(80*n*88),[1,80,n,88]));
 const syn=new Synth(),b=fs.readFileSync(`${P}/models/${pack}.pcm`);syn.bank(JSON.parse(fs.readFileSync(`${P}/models/${pack}.json`)),new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
 const T=[.1,.2,.3,.5],r={pack,size,right:0,wrong:0,blindExact:0,pass:T.map(()=>0),falsePass:T.map(()=>0),byKind:{}};let prev=[],ms=[];
 for(let t=0;t<N;t++){
  const lo=ri(43,72),want=new Set([lo]);while(want.size<size)want.add(lo+ri(1,size>2?14:12));
  const played=new Set(want),bad=t%2;let kind='';
  if(bad){const w=[...want],x=w[ri(0,w.length-1)];kind=['semitone','whole tone','octave','missing'][ri(0,size>1?3:2)];played.delete(x);
   if(kind!=='missing'){const d={semitone:1,'whole tone':2,octave:12}[kind]*(R()<.5?1:-1);if(want.has(x+d)){kind='missing'}else played.add(x+d)}
   if(!played.size){played.add(x+1);kind='semitone'}}
  prev.forEach(m=>syn.off(m));prev=[...played];const g=.25+R()*.6;for(const m of played)syn.on({midi:m,cents:R()*16-8,gain:g*(.8+R()*.4)});
  const top=new Float32Array(88);
  for(let f=0;f<40;f++){const pcm=new Float32Array(256);syn.fill(pcm);for(let i=0;i<256;i++)pcm[i]+=(R()-.5)*.002;
   const feed={pcm:new ort.Tensor('float32',pcm,[1,256])};for(const n of s.inputNames)if(n!=='pcm')feed[n]=st[n];
   const t0=performance.now(),o=await s.run(feed);ms.push(performance.now()-t0);for(const n of s.outputNames)if(n.startsWith('next'))st['state'+n.slice(4)]=o[n];
   if(f>=1&&f<18)for(let k=0;k<88;k++)top[k]=Math.max(top[k],o.sure.data[k]);}
  if(bad){r.wrong++;const q=r.byKind[kind]??=[0,0,0,0,0];q[4]++;T.forEach((h,i)=>{if([...want].every(m=>top[m-21]>h)){r.falsePass[i]++;q[i]++}})}
  else{r.right++;T.forEach((h,i)=>r.pass[i]+=[...want].every(m=>top[m-21]>h));let ok=true;for(let k=0;k<88;k++)if((top[k]>.5)!==want.has(k+21))ok=false;r.blindExact+=ok}
 }
 ms.sort((a,b)=>a-b);r.thresholds=T;r.stepMs=+ms[ms.length>>1].toFixed(2);console.log(JSON.stringify(r));
})().catch(e=>{console.error(e);process.exit(1)});
