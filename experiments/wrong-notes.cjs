// A pretend learner makes one mistake in every step. Counts how many mistakes the app wrongly accepts. Usage: node wrong-notes.cjs <samples folder> iowa ode 2
const fs=require('fs'),[,,P,pack,id,level]=process.argv,A=__dirname+'/../app',ort=require(A+'/vendor/ort.wasm.min.js'),table=require(A+'/tables.js'),Matcher=require(A+'/matcher.js'),Songs=require(A+'/songs.js');require(P+'/synth.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths='file://'+A+'/vendor/';let seed=+(process.argv[6]||7);const R=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
(async()=>{const by=n=>new Uint8Array(table(n).buffer),s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(A+'/models/notes.onnx')),{executionProviders:['wasm'],externalData:[{path:'long',data:by(4096)},{path:'quick',data:by(512)}]});
 const st={state0:new ort.Tensor('float32',new Float32Array(3840),[1,3840])};[2,0,1,4,0,1,8,1,2].forEach((n,i)=>st['state'+(i+1)]=new ort.Tensor('float32',new Float32Array(80*n*88),[1,80,n,88]));
 const b=fs.readFileSync(`${P}/models/${pack}.pcm`),syn=new Synth();syn.bank(JSON.parse(fs.readFileSync(`${P}/models/${pack}.json`)),new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
 const step=async()=>{const x=new Float32Array(256);syn.fill(x);for(let i=0;i<256;i++)x[i]+=(R()-.5)*.002;const f={pcm:new ort.Tensor('float32',x,[1,256])};for(const n of s.inputNames)if(n!=='pcm')f[n]=st[n];const o=await s.run(f);for(const n of s.outputNames)if(n.startsWith('next'))st['state'+n.slice(4)]=o[n];return [o.sure.data,o.sounding.data,o.guess.data]};
 const song=Songs.list.find(x=>x.id===id),{steps}=Songs.arrange(song,+level),m=new Matcher();let again=0,early=0,stuck=0,wrong=0,ms=[];
 for(let i=0;i<20;i++)m.hear(...await step());
 let tried=0,passed=0,big=0,bigPassed=0,gone=0,gonePassed=0;
 for(const x of steps){const want=x.notes.map(n=>n.midi),lost=want[Math.floor(R()*want.length)],play=new Set(want);play.delete(lost);const omit=want.length>1&&R()<.33;if(!omit){let y;do{y=lost+(1+Math.floor(R()*2))*(R()<.5?1:-1)}while(want.includes(y));play.add(y)}
  m.expect(want);for(const k of play)syn.on({midi:k,cents:R()*10-5,gain:.3+R()*.5});let ok=false;for(let f=0;f<45;f++)ok=m.hear(...await step()).done||ok;for(const k of play)syn.off(k);for(let f=0;f<15;f++)m.hear(...await step());
  if(omit){gone++;gonePassed+=ok}else if(want.length>2){big++;bigPassed+=ok}else{tried++;passed+=ok}}
 console.log(JSON.stringify({pack,id,level,small:[passed,tried],big:[bigPassed,big],missing:[gonePassed,gone]}))})().catch(e=>{console.error(e);process.exit(1)});
