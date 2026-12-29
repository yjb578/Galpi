const $ = id => document.getElementById(id);
const memo = $('memo');
let original = null, edited = false, sourceName = '';
function show(id,message){
  $(id).textContent = message;
  $(id).hidden = !message;
}
const say = message => show('status',message);
const warn = message => show('error',message);
function sync(){
  const length=memo.value.length;
  $('count').textContent=length.toLocaleString('ko-KR')+' / 50,000자';
  $('go').disabled=!memo.value.trim() || length>50000;
  $('reset').disabled=!length && original===null && !sourceName;
  warn(length>50000?'메모가 너무 깁니다. 50,000자 이하로 나눠 주세요.':'');
  if(original!==null) say(original===memo.value?'필요한 부분을 직접 수정한 후 저장하세요.':'원본이 바뀌었어요. 다시 정리하기 전까지는 이전 결과가 저장됩니다.');
}
memo.oninput=sync;
function replaceText(value,name=''){
  if((memo.value || original!==null) && !confirm('기존 메모와 정리 결과를 지우고 바꿀까요?')) return;
  original=null;
  edited=false;
  sourceName=name;
  $('filename').textContent=name||'파일 선택';
  $('dropHint').textContent=name?' · 파일 변경':' 또는 여기에 끌어놓기';
  memo.value=value;
  $('blank').hidden=false;
  $('result').replaceChildren();
  $('result').hidden=$('copy').disabled=$('save').disabled=true;
  say('');
  sync();
}
$('example').onclick=()=>replaceText(`개강 총회는 3월 6일 오후 6시로 확정!
지민이 금요일까지 강의실 예약
신입생들끼리 어색할 수 있음
익명 질문함을 만들어 보면 어떨까?
예산은 아직 미정
종빈은 수요일까지 공지 작성
간식 제공 가능할지?
지민이 금요일까지 강의실 예약`);
$('reset').onclick=()=>replaceText('');
$('open').onclick=()=>$('file').click();
async function loadFiles(files){
  if(!files.length)return;
  if(files.length!==1)return warn('파일을 한 번에 하나씩 올려 주세요.');
  const f=files[0];
  if(!/\.(txt|md)$/i.test(f.name) || f.size>200000)return warn('200KB 이하의 TXT 또는 MD 파일을 선택하세요.');
  try{
    const bytes=new Uint8Array(await f.arrayBuffer());
    const bom=bytes[0]*256+bytes[1];
    const encoding=bom===0xfffe?'utf-16le':bom===0xfeff?'utf-16be':'utf-8';
    let text;
    try{text=new TextDecoder(encoding,{fatal:true}).decode(bytes)}
    catch{text=new TextDecoder('euc-kr',{fatal:true}).decode(bytes)}
    text=text.replace(/\r\n?/g,'\n');
    if(!text.trim()||text.length>50000||text.includes('\0'))return warn('1~50,000자의 일반 텍스트를 선택하세요.');
    replaceText(text,f.name);
  }catch{warn('파일을 읽을 수 없습니다. UTF-8로 저장한 뒤 다시 시도하세요.')}
}
$('file').onchange=e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  return loadFiles(files);
};
document.addEventListener('dragover',e=>{
  if(!Array.from(e.dataTransfer.types).includes('Files'))return;
  e.preventDefault();
  $('source').classList.add('drag');
});
document.addEventListener('dragleave',e=>{
  if(!e.relatedTarget)$('source').classList.remove('drag');
});
document.addEventListener('drop',e=>{
  $('source').classList.remove('drag');
  if(!e.dataTransfer.files.length)return;
  e.preventDefault();
  return loadFiles(e.dataTransfer.files);
});
function fit(field){
  field.style.height='auto';
  field.style.height=Math.min(340,field.scrollHeight+4)+'px';
}
$('go').onclick=()=>{
  if(edited&&!confirm('수정한 결과를 새 정리 내용으로 바꿀까요?'))return;
  const data=organize(memo.value);
  if(!data[0][1].length)return warn('정리할 문장을 입력하세요.');
  original=memo.value;
  edited=false;
  warn('');
  const area=$('result');
  area.replaceChildren();
  data.forEach(([name,items],i)=>{
    const label=document.createElement('label'),field=document.createElement('textarea');
    label.textContent=name;
    label.htmlFor=field.id='group'+i;
    field.placeholder='항목 추가';
    field.value=items.map(s=>'• '+s).join('\n');
    field.rows=1;
    field.oninput=()=>{edited=true;fit(field)};
    area.append(label,field);
  });
  $('blank').hidden=true;
  area.hidden=$('copy').disabled=$('save').disabled=false;
  for(const field of area.querySelectorAll('textarea'))fit(field);
  area.scrollTop=0;
  say('정리가 끝났어요. 각 항목을 직접 수정한 후 저장하세요.');
  if(innerWidth<=790)$('out').scrollIntoView({behavior:'smooth'});
};
function output(){
  return [...$('result').querySelectorAll('textarea')].filter(f=>f.value.trim()).map(f=>'['+f.labels[0].textContent+']\n'+f.value.trim()).join('\n\n');
}
$('copy').onclick=async()=>{
  if(!output())return say('복사할 내용이 없어요.');
  try{await navigator.clipboard.writeText(output());say('회의록을 복사했습니다.')}
  catch{say('복사가 차단됐어요. TXT 저장을 이용하세요.')}
};
$('save').onclick=()=>{
  if(!output())return say('저장할 내용이 없어요.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',output().replace(/\n/g,'\r\n')],{type:'text/plain;charset=utf-8'}));
  a.download=sourceName?sourceName.replace(/\.[^.]+$/,'')+'_정리.txt':'회의록.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
sync();
