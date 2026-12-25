(()=>{
const KEY='minha-cartela-bingo-v2', $=id=>document.getElementById(id);
let cropper=null,draft=[],scores=[],card=null;
const views=['empty','crop','review','game'];
function show(v){views.forEach(x=>$(x).classList.toggle('hidden',x!==v))}
function persist(){localStorage.setItem(KEY,JSON.stringify(card))}
function render(){show('game');$('board').innerHTML='';card.cells.forEach((n,i)=>{const b=document.createElement('button');b.type='button';b.className='cell'+(n===null?' blank':'')+(card.marked.includes(i)?' marked':'');b.textContent=n??'';b.disabled=n===null;b.setAttribute('aria-label',n===null?'Casa vazia':`Número ${n}`);b.onclick=()=>{const s=new Set(card.marked);s.has(i)?s.delete(i):s.add(i);card.marked=[...s];persist();render()};$('board').append(b)});$('counter').textContent=`${card.marked.length} de 15 números marcados`;$('bingo').classList.toggle('hidden',card.marked.length!==15)}
try{card=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}if(card?.cells?.length===27)render();else show('empty');
function load(file){if(!file)return;if(!file.type.startsWith('image/'))return alert('Selecione uma imagem.');$('photo').src=URL.createObjectURL(file);show('crop');$('photo').onload=()=>{cropper?.destroy();cropper=new Cropper($('photo'),{aspectRatio:3,viewMode:1,autoCropArea:.9,background:false,movable:true,zoomable:true})}}
$('camera').onchange=e=>load(e.target.files[0]);$('gallery').onchange=e=>load(e.target.files[0]);$('cancel').onclick=()=>{cropper?.destroy();cropper=null;show('empty')};
function makeVariants(source,x,y,w,h){
 const scale=4,padX=Math.round(w*.09),padY=Math.round(h*.09),sx=x+padX,sy=y+padY,sw=w-2*padX,sh=h-2*padY;
 const base=document.createElement('canvas');base.width=Math.max(1,sw*scale);base.height=Math.max(1,sh*scale);
 const ctx=base.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(source,sx,sy,sw,sh,0,0,base.width,base.height);
 const img=ctx.getImageData(0,0,base.width,base.height),d=img.data;let white=0,gray=[];
 for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];gray.push(g);if(d[i]>165&&d[i+1]>165&&d[i+2]>165)white++}
 const whiteRatio=white/(d.length/4);let hist=new Array(256).fill(0);gray.forEach(v=>hist[Math.round(v)]++);
 const total=gray.length,sum=gray.reduce((a,b)=>a+b,0);let sumB=0,wB=0,max=-1,threshold=150;
 for(let t=0;t<256;t++){wB+=hist[t];if(!wB)continue;const wF=total-wB;if(!wF)break;sumB+=t*hist[t];const between=wB*wF*Math.pow(sumB/wB-(sum-sumB)/wF,2);if(between>max){max=between;threshold=t}}
 const binary=document.createElement('canvas');binary.width=base.width;binary.height=base.height;const bctx=binary.getContext('2d');const out=bctx.createImageData(base.width,base.height);
 for(let i=0;i<gray.length;i++){const v=gray[i]<threshold?0:255,j=i*4;out.data[j]=out.data[j+1]=out.data[j+2]=v;out.data[j+3]=255}bctx.putImageData(out,0,0);
 return {whiteRatio,variants:[base,binary]};
}
async function readCell(worker,source,x,y,w,h){
 const prep=makeVariants(source,x,y,w,h);if(prep.whiteRatio<.10)return {number:null,confidence:0};
 let best={number:null,confidence:0};
 for(let p=0;p<prep.variants.length;p++){
  await worker.setParameters({tessedit_pageseg_mode:'8',tessedit_char_whitelist:'0123456789',user_defined_dpi:'300'});
  const result=await worker.recognize(prep.variants[p]);
  const text=(result.data.text.match(/\d+/g)||[]).join('');const number=Number.parseInt(text,10);const confidence=Number(result.data.confidence)||0;
  if(Number.isInteger(number)&&number>=1&&number<=90&&confidence>=best.confidence)best={number,confidence};
 }
 return best;
}
$('recognize').onclick=async()=>{
 if(!cropper)return;const btn=$('recognize');btn.disabled=true;draft=Array(27).fill(null);scores=Array(27).fill(0);let worker;
 try{
  const canvas=cropper.getCroppedCanvas({width:2700,height:900,imageSmoothingEnabled:true,imageSmoothingQuality:'high'});
  $('status').textContent='Carregando reconhecimento...';worker=await Tesseract.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text')$('status').textContent=`Reconhecendo... ${Math.round(m.progress*100)}%`;}});
  for(let i=0;i<27;i++){
   const col=i%9,row=Math.floor(i/9),x=Math.round(col*canvas.width/9),y=Math.round(row*canvas.height/3),w=Math.round(canvas.width/9),h=Math.round(canvas.height/3);
   const result=await readCell(worker,canvas,x,y,w,h);draft[i]=result.number;scores[i]=result.confidence;
   $('status').textContent=`Analisando casa ${i+1} de 27...`;
  }
  cropper.destroy();cropper=null;review();show('review');
 }catch(e){console.error(e);$('status').textContent='Não foi possível concluir a leitura. Tente uma foto mais reta e iluminada.'}
 finally{if(worker)await worker.terminate();btn.disabled=false;}
};
function review(){$('reviewGrid').innerHTML='';draft.forEach((n,i)=>{const inp=document.createElement('input');inp.className='review-cell'+(n===null?' blank':'')+(n!==null&&scores[i]<65?' uncertain':'');inp.inputMode='numeric';inp.maxLength=2;inp.value=n??'';inp.placeholder=n===null?'—':'';inp.setAttribute('aria-label',`Linha ${Math.floor(i/9)+1}, coluna ${i%9+1}`);inp.oninput=()=>{const v=inp.value.replace(/\D/g,'').slice(0,2);inp.value=v;draft[i]=v===''?null:Number(v);inp.classList.toggle('blank',v==='');inp.classList.add('uncertain')};$('reviewGrid').append(inp)})}
$('back').onclick=()=>show('crop');$('save').onclick=()=>{const nums=draft.filter(n=>n!==null);$('error').textContent='';if(nums.length!==15){$('error').textContent=`A cartela deve ter 15 números. Foram preenchidos ${nums.length}.`;return}if(nums.some(n=>!Number.isInteger(n)||n<1||n>90)||new Set(nums).size!==15){$('error').textContent='Confira os números: devem ser únicos e estar entre 1 e 90.';return}card={cells:[...draft],marked:[]};persist();render()};
$('clear').onclick=()=>{if(card.marked.length&&confirm('Deseja limpar todas as marcações?')){card.marked=[];persist();render()}};
$('new').onclick=()=>{if(confirm('Deseja cadastrar uma nova cartela? A cartela atual e todas as marcações serão perdidas.')){localStorage.removeItem(KEY);card=null;show('empty')}};
})();