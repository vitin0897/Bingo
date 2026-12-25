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
function makeCellCanvas(source,x,y,w,h,inset=0){
 const ix=Math.round(w*inset),iy=Math.round(h*inset),sx=x+ix,sy=y+iy,sw=Math.max(1,w-ix*2),sh=Math.max(1,h-iy*2),scale=3;
 const c=document.createElement('canvas');c.width=sw*scale;c.height=sh*scale;
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
function makeBinary(source){
 const c=document.createElement('canvas');c.width=source.width;c.height=source.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0);
 const image=ctx.getImageData(0,0,c.width,c.height),d=image.data;let hist=new Array(256).fill(0),gray=new Array(d.length/4),sum=0;
 for(let p=0,j=0;p<d.length;p+=4,j++){const g=Math.round(.299*d[p]+.587*d[p+1]+.114*d[p+2]);gray[j]=g;hist[g]++;sum+=g}
 let sumB=0,wB=0,max=-1,tBest=145,total=gray.length;
 for(let t=0;t<256;t++){wB+=hist[t];if(!wB)continue;const wF=total-wB;if(!wF)break;sumB+=t*hist[t];const between=wB*wF*Math.pow(sumB/wB-(sum-sumB)/wF,2);if(between>max){max=between;tBest=t}}
 for(let j=0;j<gray.length;j++){const v=gray[j]<tBest?0:255,p=j*4;d[p]=d[p+1]=d[p+2]=v;d[p+3]=255}ctx.putImageData(image,0,0);return c;
}
function parseResult(result){
 const raw=(result.data.text||'').replace(/[^0-9]/g,'');const n=Number.parseInt(raw,10);
 return Number.isInteger(n)&&n>=1&&n<=90?{number:n,confidence:Number(result.data.confidence)||0}:null;
}
async function recognizeCell(worker,canvas,x,y,w,h){
 // Primeira tentativa reproduz o método simples da V1, que já apresentou resultados.
 const attempts=[makeCellCanvas(canvas,x,y,w,h,0),makeCellCanvas(canvas,x,y,w,h,.07)];
 attempts.push(makeBinary(attempts[1]));
 let best=null;
 for(const attempt of attempts){
  const result=await worker.recognize(attempt),candidate=parseResult(result);
  if(candidate&&(!best||candidate.confidence>best.confidence))best=candidate;
  if(best&&best.confidence>=80)break;
 }
 return best||{number:null,confidence:0};
}
function buildScanGrid(){
 const grid=$('scanProgress');grid.innerHTML='';grid.classList.remove('hidden');
 for(let i=0;i<27;i++){const cell=document.createElement('div');cell.className='scan-cell';cell.textContent=i+1;cell.id='scan-'+i;grid.append(cell)}
}
$('recognize').onclick=async()=>{
 if(!cropper)return;const btn=$('recognize');btn.disabled=true;draft=Array(27).fill(null);scores=Array(27).fill(0);let worker;
 try{
  const canvas=cropper.getCroppedCanvas({width:1800,height:600,imageSmoothingEnabled:true,imageSmoothingQuality:'high'});
  buildScanGrid();$('status').textContent='Preparando o leitor...';
  worker=await Tesseract.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text')$('status').textContent=`Lendo a casa atual... ${Math.round(m.progress*100)}%`;}});
  for(let i=0;i<27;i++){
   const tile=$('scan-'+i);tile.classList.add('active');
   const col=i%9,row=Math.floor(i/9),x=Math.round(col*canvas.width/9),y=Math.round(row*canvas.height/3),w=Math.round(canvas.width/9),h=Math.round(canvas.height/3);
   const result=await recognizeCell(worker,canvas,x,y,w,h);draft[i]=result.number;scores[i]=result.confidence;
   tile.classList.remove('active');tile.classList.add('done');tile.textContent=result.number??'–';
   $('status').textContent=`Reconhecendo linha ${row+1}, casa ${col+1} de 9 · ${i+1}/27 concluídas`;
  }
  await worker.terminate();worker=null;cropper.destroy();cropper=null;review();show('review');
 }catch(e){console.error(e);$('status').textContent='O reconhecimento falhou. Tente novamente com uma foto mais reta e iluminada.'}
 finally{if(worker)await worker.terminate();btn.disabled=false;}
};
function review(){$('reviewGrid').innerHTML='';draft.forEach((n,i)=>{const inp=document.createElement('input');inp.className='review-cell'+(n===null?' blank':'')+(n!==null&&scores[i]<65?' uncertain':'');inp.inputMode='numeric';inp.maxLength=2;inp.value=n??'';inp.placeholder=n===null?'—':'';inp.setAttribute('aria-label',`Linha ${Math.floor(i/9)+1}, coluna ${i%9+1}`);inp.oninput=()=>{const v=inp.value.replace(/\D/g,'').slice(0,2);inp.value=v;draft[i]=v===''?null:Number(v);inp.classList.toggle('blank',v==='');inp.classList.add('uncertain')};$('reviewGrid').append(inp)})}
$('back').onclick=()=>show('crop');$('save').onclick=()=>{const nums=draft.filter(n=>n!==null);$('error').textContent='';if(nums.length!==15){$('error').textContent=`A cartela deve ter 15 números. Foram preenchidos ${nums.length}.`;return}if(nums.some(n=>!Number.isInteger(n)||n<1||n>90)||new Set(nums).size!==15){$('error').textContent='Confira os números: devem ser únicos e estar entre 1 e 90.';return}card={cells:[...draft],marked:[]};persist();render()};
$('clear').onclick=()=>{if(card.marked.length&&confirm('Deseja limpar todas as marcações?')){card.marked=[];persist();render()}};
$('new').onclick=()=>{if(confirm('Deseja cadastrar uma nova cartela? A cartela atual e todas as marcações serão perdidas.')){localStorage.removeItem(KEY);card=null;show('empty')}};
})();