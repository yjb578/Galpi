const $ = id => document.getElementById(id);
const memo = $('memo');
let original = null, edited = false;
const say = message => $('status').textContent = message;
function sync(){
  $('count').textContent = memo.value.length.toLocaleString('ko-KR')+' / 50,000자';
  $('go').disabled = !memo.value.trim();
  $('reset').disabled = !memo.value && original===null;
  if(original!==null) say(original===memo.value?'결과를 직접 수정한 뒤 저장할 수 있어요.':'원본이 바뀌었습니다. 현재 결과는 이전 메모 기준입니다.');
}
memo.oninput = sync;
function replaceText(value){
  if((memo.value || original!==null) && !confirm('기존 메모와 정리 결과를 지울까요?')) return;
  original=null;
  edited=false;
  memo.value=value;
  $('blank').hidden=false;
  $('result').replaceChildren();
  $('result').hidden=$('copy').disabled=$('save').disabled=true;
  sync();
  say(value?'메모를 확인하고 정리하기를 누르세요.':'메모를 비웠습니다.');
}
$('example').onclick=()=>replaceText(`컴공과 개강 총회 준비
일단 3월 6일 오후 6시로 확정!
지민이 금요일까지 강의실 예약
신입생들끼리 어색할 수 있음
익명 질문함을 만들어 보면 어떨까?
예산은 아직 미정
종빈은 수요일까지 공지 작성
간식 제공 가능할지?
지민이 금요일까지 강의실 예약`);
$('reset').onclick=()=>replaceText('');
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];
  e.target.value='';
  if(!f)return;
  if(!/\.(txt|md)$/i.test(f.name)||f.size>200000)return say('200KB 이하의 TXT 또는 MD 파일을 선택하세요.');
  try{
    const bytes=await f.arrayBuffer();
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    catch{text=new TextDecoder('euc-kr',{fatal:true}).decode(bytes)}
    if(!text.trim()||text.length>50000||text.includes('\0'))return say('1~50,000자의 일반 텍스트를 선택하세요.');
    replaceText(text);
  }catch{say('파일을 읽을 수 없습니다. UTF-8로 저장한 뒤 다시 시도하세요.')}
};
$('go').onclick=()=>{
  if(edited&&!confirm('수정한 결과를 새 정리 내용으로 바꿀까요?'))return;
  const data=organize(memo.value);
  if(!data[0][1].length)return say('정리할 문장을 입력하세요.');
  original=memo.value;
  edited=false;
  const area=$('result');
  area.replaceChildren();
  data.forEach(([name,items],i)=>{
    const label=document.createElement('label'),field=document.createElement('textarea');
    label.textContent=name;
    label.htmlFor=field.id='group'+i;
    field.placeholder='항목 추가';
    field.value=items.map(s=>'• '+s).join('\n');
    field.rows=1;
    field.oninput=()=>{edited=true};
    area.append(label,field);
  });
  $('blank').hidden=true;
  area.hidden=$('copy').disabled=$('save').disabled=false;
  for(const field of area.querySelectorAll('textarea'))field.style.height=Math.min(340,field.scrollHeight+3)+'px';
  area.scrollTop=0;
  say('핵심 요약은 원문에서 최대 3개를 골랐어요. 분류와 요약을 각각 검토하고 수정하세요.');
  if(innerWidth<=800)area.parentElement.scrollIntoView({behavior:'smooth'});
};
function output(){
  return [...$('result').querySelectorAll('textarea')].filter(f=>f.value.trim()).map(f=>'['+f.labels[0].textContent+']\n'+f.value.trim()).join('\n\n');
}
$('copy').onclick=async()=>{
  if(!output())return say('복사할 내용이 없어요.');
  try{await navigator.clipboard.writeText(output());say('회의록을 복사했습니다.')}
  catch{say('브라우저가 복사를 차단했습니다. 저장 버튼으로 TXT 파일을 받으세요.')}
};
$('save').onclick=()=>{
  if(!output())return say('저장할 내용이 없어요.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',output()],{type:'text/plain;charset=utf-8'}));
  a.download='회의록.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
sync();
