const $ = id => document.getElementById(id);
const memo = $('memo');
let original = null, edited = false, sourceName = '', originalContext = '', active='view', provider='', pending=null, engine='';
const isProject=()=>$('mode').value==='project';
const isSummary=()=>$('mode').value==='summary';
let summaryResult=false;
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
  $('personal').disabled=!isSummary();
  $('aiOptions').hidden=$('context').hidden=!isProject();
  $('summarySettings').hidden=!isSummary();
  $('ask').disabled=$('go').disabled;
  $('ai').disabled=$('go').disabled&&!pending;
  if(original!==null) say(original===memo.value&&originalContext===$('context').value?'필요한 부분을 직접 수정한 후 저장하세요.':'원본이 바뀌었어요. 다시 정리하기 전까지는 이전 결과가 저장됩니다.');
}
memo.oninput=sync;
$('context').oninput=sync;
$('mode').onchange=sync;
$('depth').onchange=()=>{
  if(isSummary()&&summaryResult&&original===memo.value&&!edited)$('go').onclick();
  else if(edited)say('수정한 내용을 유지했어요. 분량을 바꾸려면 정리하기를 다시 누르세요.');
};
function replaceText(value,name=''){
  if((memo.value || original!==null) && !confirm('기존 메모와 정리 결과를 지우고 바꿀까요?')) return;
  currentRecord=null;$('feedbackBar').hidden=true;
  original=null;
  edited=false;
  pending?.abort();
  sourceName=name;
  $('context').value='';
  $('brief').hidden=$('actions').hidden=$('tools').hidden=true;
  $('editor').value=$('full').value='';
  $('include').checked=true;
  $('preview').replaceChildren();
  $('filename').textContent=name||'파일 선택';
  $('dropHint').textContent=name?' · 파일 변경':' 또는 여기에 끌어놓기';
  memo.value=value;
  $('blank').hidden=false;
  $('result').replaceChildren();
  $('result').hidden=$('copy').disabled=$('save').disabled=true;
  say('');
  sync();
}
const sampleProject=`학과 자료실 프로젝트
개발 언어는 자유롭게 선택 가능
기능 1: 파일 업로드, 파일 형식은 PDF로 제한
기능 2: 제목 검색과 학기별 필터링 지원
기능 3: 다운로드
로그인은 이번 버전에서 제외
발표 자료와 소스 코드 제출`;
const sampleSummary=`개강총회 준비 회의
총회 일정은 3월 6일로 확정.
강의실 대여 때문에 일정 조정 필요
총회 일정은 3월 9일로 최종 변경.
지민은 금요일까지 강의실 예약
간식 예산 150,000원 확정
간식 메뉴는 아직 미정
지민은 금요일까지 강의실 예약
신입생 익명 질문함은 어떨까?`;
$('example').onclick=()=>replaceText(isSummary()?sampleSummary:isProject()?sampleProject:`개강 총회는 3월 6일로 확정
금요일까지 강의실 예약
익명 질문함은 어떨까?
예산은 미정`);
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

function meeting(){
  summaryResult=false;
  const data=organize(memo.value);
  if(!data[0][1].length)return warn('정리할 문장을 입력하세요.');
  original=memo.value;
  originalContext=$('context').value;
  $('brief').hidden=$('actions').hidden=$('tools').hidden=true;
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
  remember('meeting','간단 회의록');
  say('정리가 끝났어요. 각 항목을 직접 수정한 후 저장하세요.');
  if(innerWidth<=790)$('out').scrollIntoView({behavior:'smooth'});
};
function meetingText(){
  return [...$('result').querySelectorAll('textarea')].filter(f=>f.value.trim()).map(f=>'['+f.labels[0].textContent+']\n'+f.value.trim()).join('\n\n');
}

function render(){
  const area=$('preview');

  area.replaceChildren();
  for(const line of $('editor').value.split(/\r?\n/)){
    if(!line.trim())continue;
    const el=document.createElement(line.startsWith('# ')?'h3':/^#{2,6} /.test(line)?'h4':'p');
    let body=line.replace(/^#{1,6}\s+|^[-*]\s+/,'').replace(/\*\*/g,'');
    const tag=body.match(/^([^·]{1,10}) · /);
    if(tag){
      const badge=document.createElement('em');
      badge.textContent=tag[1];
      badge.className=/제안/.test(tag[1])?'suggest':/필요|자유|가정|허용|가능/.test(tag[1])?'pending':'';
      el.append(badge);
      body=body.slice(tag[0].length);
    }
    const part=document.createElement('span');
    part.textContent=body;
    el.append(part);
    area.append(el);
  }
  area.scrollTop=0;
}
function aiText(){
  return Galpi.handoff($('editor').value,original,$('include').checked);
}
function selectTab(id){
  active=id;
  for(const k of ['view','edit','prompt'])$(k).setAttribute('aria-pressed',String(k===id));
  $('preview').hidden=id!=='view';
  $('editor').hidden=id!=='edit';
  $('promptView').hidden=id!=='prompt';
  if(id==='view')render();
  if(id==='prompt')$('full').value=aiText();
  say(engine+' · '+(id==='prompt'?'원문 포함 여부를 확인하고 복사해 개발 AI에 붙여넣으세요.':id==='view'?'필요한 부분을 편집하고 평가해 보세요.':'수정한 내용이 복사와 저장에 반영됩니다.'));
}
for(const id of ['view','edit','prompt'])$(id).onclick=()=>selectTab(id);
$('editor').oninput=()=>{edited=true};
$('include').onchange=()=>{$('full').value=aiText()};
function display(text,name,summary=false){
  summaryResult=summary;
  $('view').textContent=summary?'요약·정리':'실행 계획';
  $('prompt').hidden=summary;
  original=memo.value;
  originalContext=$('context').value;
  edited=false;
  engine=name;
  $('blank').hidden=$('result').hidden=true;
  $('brief').hidden=$('actions').hidden=$('tools').hidden=$('save').disabled=$('copy').disabled=false;
  $('actions').hidden=summary;
  $('editor').value=text;
  warn('');
  selectTab('view');
  remember(summary?'summary':'project',name);
  if(innerWidth<=790)$('out').scrollIntoView({behavior:'smooth'});
}
function allowReplace(){
  return !edited||confirm('수정한 결과를 새 정리 내용으로 바꿀까요?');
}
$('go').onclick=()=>{
  if(!allowReplace())return;
  pending?.abort();
  if(isSummary()){
    const level=$('depth').value||'normal';
    const preference=$('personal').checked?GalpiHistory.preferences(book.rows,memo.value,level,MemoSummary.words):{};
    const text=preference.exact||MemoSummary.summarize(memo.value,level,preference);
    if(!text)return warn('요약할 문장을 입력하세요.');
    display(text,preference.exact?'저장한 수정본':preference.adapted?'맞춤 요약':'메모 요약',true);
    return;
  }
  if(!isProject())return meeting();
  display(Galpi.build(memo.value,$('context').value),'기본 정리');
};
function output(){
  if(!$('result').hidden)return meetingText();
  return active==='prompt'?aiText():$('editor').value.trim();
}
function ready(){
  if(!$('brief').hidden&&!$('editor').value.trim()){say('정리 결과가 비어 있어요.');return false}
  return (original===memo.value&&$('context').value===originalContext)||confirm('원본이나 조건이 변경되었습니다. 이전 결과를 그대로 내보낼까요?');
}
async function copyText(text,forInput=false){
  const notify=forInput?msg=>{$('aiNote').textContent=msg}:say;
  if(!text.trim())return notify('복사할 내용이 없습니다.');
  try{
    await navigator.clipboard.writeText(text);
    notify(forInput?'분석 요청과 원문을 복사했어요. ChatGPT에 붙여넣으세요.':'복사했습니다.');
  }catch{
    const helper=document.createElement('textarea');
    helper.value=text;
    document.body.append(helper);
    helper.select();
    let copied=false;
    try{copied=document.execCommand('copy')}catch{}
    helper.remove();
    if(copied)notify('복사했습니다.');
    else{download(text,'복사할_내용.txt');notify('복사가 차단되어 TXT 파일로 내보냈어요.')}
  }
}
function download(text,name){
  if(!text.trim())return say('저장할 내용이 없어요.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',text.replace(/\r?\n/g,'\r\n')],{type:'text/plain;charset=utf-8'}));
  a.download=name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function fileName(ext){
  const name=sourceName?sourceName.replace(/\.[^.]+$/,'')+'_':'';
  if(!$('result').hidden)return name+(name?'정리':'회의록')+ext;
  if(summaryResult)return name+'메모요약'+ext;
  return name+(active==='prompt'?'AI_지시서':'실행계획')+ext;
}
$('copy').onclick=()=>{if(ready())return copyText(output())};
$('save').onclick=()=>{if(ready())download(output(),fileName('.txt'))};
$('md').onclick=()=>{if(ready())download(output(),fileName('.md'))};
$('toAI').onclick=()=>{if(ready()){selectTab('prompt');return copyText(aiText())}};
$('toFile').onclick=()=>{if(ready()){selectTab('prompt');download(aiText(),fileName('.md'))}};
$('ask').onclick=()=>copyText(Galpi.instructions+'\n\n'+Galpi.request(memo.value,$('context').value),true);
async function detect(){
  if(typeof location==='undefined'||location.hostname!=='127.0.0.1'||location.protocol!=='http:')return;
  try{
    const res=await fetch('/api/status');
    if(!res.ok)return;
    const info=await res.json();
    if(!info.provider){
      $('aiNote').textContent='AI 서버 설정이 없습니다. 외부 AI용 분석 요청을 복사해 ChatGPT에 붙여넣거나 README의 서버 설정을 확인하세요.';
      return;
    }
    provider=info.provider;
    $('ai').hidden=false;
    $('privacy').textContent='심층 정리 연결 · '+provider;
    $('aiNote').textContent='기본 정리는 기기 안에서만 동작합니다. AI로 심층 정리를 선택하면 원문과 조건을 '+provider+'에 보냅니다. 외부 AI용 복사에도 원문이 포함됩니다.';
  }catch{}
}
$('ai').onclick=async()=>{
  if(pending){pending.abort();return}
  if(!provider)return;
  if(!confirm('원문과 추가 조건을 '+provider+'에 전송할까요? 외부 서비스 이용 시 요금이 발생할 수 있어요.'))return;
  const text=memo.value,context=$('context').value;
  const ctrl=pending=new AbortController();
  $('ai').textContent='심층 정리 취소';
  warn('');
  try{
    const response=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({text,context})});
    const result=await response.json();
    if(ctrl.signal.aborted)return;
    if(!response.ok||!result.plan)throw Error(result.error||'응답을 확인하지 못했습니다.');
    if(memo.value!==text||context!==$('context').value||!isProject())return warn('입력이 변경되어 이전 응답을 적용하지 않았습니다.');
    if(edited&&!allowReplace())return;
    display(result.plan.replace(/[ \t]*\[L\d+(?:[-–, ]+L?\d+)*\]/gi,''),provider+' 심층 정리');
  }catch(err){
    if(!ctrl.signal.aborted)warn('심층 정리 실패 · '+err.message+' 기본 정리나 외부 AI용 복사를 사용할 수 있어요.');
  }finally{
    pending=null;
    $('ai').textContent='AI로 심층 정리';
    $('ai').disabled=$('go').disabled;
  }
};

const local=(()=>{try{return localStorage}catch{return null}})();
const book=GalpiHistory.store(local);
let currentRecord=null, reviewRecord=null, score=0,baseline='',reviewingCurrent=false;
const vault=$('vault');
const scoreButtons=Array.from({length:5},(_,i)=>$('point'+(i+1)));
function pref(id){
  try{$(id).checked=local?.getItem('galpi.'+id)!=='off'}catch{$(id).checked=true}
  $(id).onchange=()=>{
    try{local.setItem('galpi.'+id,$(id).checked?'on':'off')}
    catch{$('vaultNote').textContent='이 설정은 현재 탭에만 적용됩니다.'}
  };
}
pref('personal');pref('autoKeep');
if(book.blocked){
  $('autoKeep').checked=false;
  $('autoKeep').disabled=true;
  $('vaultNote').textContent='보관함을 사용할 수 없습니다. 브라우저 저장 권한을 확인해 주세요.';
}
const currentResult=()=>!$('result').hidden?meetingText():$('editor').value.trim();
const when=r=>new Date(r.created).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'short'});
function countRecords(){
  $('historyCount').textContent=String(book.rows.length);
  if(!currentRecord)return;
  const r=book.rows.find(row=>row.id===currentRecord.id);
  $('recordState').textContent=r?'보관됨 · '+(r.rating?r.rating+'점':'미평가'):'보관하지 않은 결과';
  $('reviewBtn').textContent=r?(r.rating?'평가 수정':'결과 평가하기'):'보관하고 평가하기';
}
function remember(mode,name){
  $('feedbackBar').hidden=false;
  const result=currentResult();
  if(!result){$('feedbackBar').hidden=true;return}
  currentRecord=GalpiHistory.make({mode,input:original,context:mode==='project'?originalContext:'',
    depth:mode==='summary'?$('depth').value||'normal':'',engine:name,result});
  countRecords();
  if(!$('autoKeep').checked)return;
  try{book.save(currentRecord);countRecords()}
  catch(err){$('recordState').textContent=err.message}
}
function records(){
  const term=$('query').value.trim().toLowerCase();
  const filter=$('filterScore').value||'all';
  const selected=book.rows.filter(r=>(filter==='all'||String(r.rating)===filter)&&
    (!term||[r.input,r.context,r.comment,r.correction,r.result].some(s=>s.toLowerCase().includes(term))));
  const rated=book.rows.filter(r=>r.rating);
  $('stats').textContent='총 '+book.rows.length+'건 · 미평가 '+(book.rows.length-rated.length)+'건'+
    (rated.length?' · 평균 '+(rated.reduce((s,r)=>s+r.rating,0)/rated.length).toFixed(1)+'점':'');
  $('backup').disabled=$('clearVault').disabled=!book.rows.length;
  $('exportRated').disabled=!rated.length;
  const area=$('items');
  area.replaceChildren();
  if(!selected.length){
    const msg=document.createElement('p');
    msg.textContent=book.blocked?'저장소에 접근할 수 없습니다.':book.rows.length?'일치하는 기록이 없어요.':'메모를 정리하면 원문과 첫 결과가 여기에 쌓여요.';
    area.append(msg);
  }
  for(const r of selected){
    const btn=document.createElement('button');
    for(const [type,value] of [['b',r.input.trim().split('\n')[0].slice(0,80)],['small',when(r)+' · '+GalpiHistory.modes[r.mode]],['span',r.rating?'★ '+r.rating:'미평가']]){
      const el=document.createElement(type);el.textContent=value;btn.append(el);
    }
    btn.onclick=()=>openReview(r,false);
    area.append(btn);
  }
}
const notifyBook=msg=>$('vaultStatus').textContent=msg;
function listRecords(message=''){
  reviewRecord=null;
  $('vaultHeading').textContent='피드백 보관함';
  $('review').hidden=true;$('records').hidden=false;
  countRecords();records();notifyBook(message);
  if(!vault.open)vault.showModal();
  vault.scrollTop=0;
}
function setScore(n){
  score=n;
  scoreButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i+1===score)));
}
scoreButtons.forEach((button,i)=>button.onclick=()=>setScore(score===i+1?0:i+1));
const formState=()=>JSON.stringify([score,$('intent').value,$('ideal').value,$('preferredFocus').value,$('preferredTone').value]);
function safeExit(){return !reviewRecord||baseline===formState()||confirm('저장하지 않은 피드백을 버릴까요?')}
function openReview(r,fromResult){
  reviewRecord=r;
  reviewingCurrent=fromResult;
  $('records').hidden=true;$('review').hidden=false;
  $('vaultHeading').textContent='결과 평가';
  $('recordDate').textContent=when(r)+' · '+GalpiHistory.modes[r.mode];
  $('recordRaw').textContent=r.input+(r.context?'\n\n추가 조건\n'+r.context:'');
  $('recordOutput').textContent=r.result;
  $('deleteOne').hidden=!book.rows.some(item=>item.id===r.id);
  setScore(r.rating);$('intent').value=r.comment;
  $('preferredTone').value=r.tone;$('preferredFocus').value=r.focus;
  $('preferredTone').disabled=$('preferredFocus').disabled=r.mode!=='summary';
  $('learnHint').textContent=r.mode==='summary'?'점수는 겹치는 단어의 우선순위에 영향을 줍니다. 선택한 말투와 중요 항목도 다음 요약에 반영됩니다. 수정본은 같은 원문과 분량에서만 다시 사용합니다. 의견은 분석용으로 보관합니다.':'이 방식에서는 점수와 의견, 수정본을 기록만 합니다. 자동 반영은 메모 요약에서 지원합니다.';
  $('ideal').value=fromResult&&edited&&currentResult()!==r.result?currentResult():r.correction;
  baseline=formState();notifyBook('');
  if(!vault.open)vault.showModal();
  vault.scrollTop=0;
}
$('reviewBtn').onclick=()=>{if(currentRecord)openReview(currentRecord,true)};
$('historyBtn').onclick=()=>listRecords();
$('closeVault').onclick=()=>{if(safeExit())vault.close()};
vault.oncancel=e=>{if(!safeExit())e.preventDefault()};
$('backList').onclick=()=>{if(safeExit())listRecords()};
$('query').oninput=records;$('filterScore').onchange=records;
$('commitReview').onclick=()=>{
  const next={...reviewRecord,rating:score,tone:$('preferredTone').value,focus:$('preferredFocus').value,
    comment:$('intent').value.trim(),correction:$('ideal').value.trim(),updated:new Date().toISOString()};
  try{
    book.save(next);
    if(currentRecord?.id===next.id)currentRecord=next;
    countRecords();
    if(reviewingCurrent){reviewRecord=null;vault.close();say('보관함에 저장했습니다.')}
    else listRecords('피드백을 저장했습니다.');
  }catch(err){notifyBook(err.message)}
};
$('deleteOne').onclick=()=>{
  if(!confirm('이 메모와 결과, 피드백을 보관함에서 삭제할까요?'))return;
  try{
    book.remove(reviewRecord.id);
    if(currentRecord?.id===reviewRecord.id){currentRecord=null;$('feedbackBar').hidden=true}
    listRecords('기록을 삭제했습니다.');
  }catch(err){notifyBook(err.message)}
};
$('clearVault').onclick=()=>{
  if(!confirm('검색 결과와 관계없이 보관함의 전체 '+book.rows.length+'건을 삭제할까요? 백업이 없으면 복구할 수 없습니다.'))return;
  try{book.clear();currentRecord=null;$('feedbackBar').hidden=true;listRecords('기록을 모두 삭제했습니다.')}
  catch(err){notifyBook(err.message)}
};
$('backup').onclick=()=>download(book.backup(),'Galpi-backup.json');
$('exportRated').onclick=()=>download(book.rated(),'Galpi-ratings.jsonl');
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(file.size>16000000)return notifyBook('16MB 이하의 갈피 백업 파일을 선택해 주세요.');
  try{
    const imported=GalpiHistory.unpack(await file.text());
    if(!confirm(imported.length+'건을 불러올까요? 같은 ID는 최근에 수정한 기록만 남깁니다.'))return;
    book.merge(imported);
    if(currentRecord)currentRecord=book.rows.find(r=>r.id===currentRecord.id)||currentRecord;
    listRecords('기록을 불러왔습니다.');
  }catch(err){notifyBook(err instanceof SyntaxError?'올바른 JSON 백업을 선택하세요.':err.message)}
};
countRecords();

sync();
detect();
