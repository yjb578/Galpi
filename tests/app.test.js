const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup(html,localStorage) {
  const events = {}, dom = {}, downloads = {};
  function element(){
    return {setAttribute(k,v){this[k]=v},value:'',children:[],style:{},classList:{remove(){},add(){}},
      replaceChildren(){this.children=[]},
      append(label,field){if(field)field.labels=[label];this.children.push(field||label)},
      querySelectorAll(){return this.children},
      showModal(){this.open=true},close(){this.open=false},click(){downloads.name=this.download},remove(){}};
  }
  for(const [,id] of html.matchAll(/id="(.*?)"/g))dom[id]=element();
  const document={getElementById:id=>dom[id],createElement:element,
    addEventListener:(k,fn)=>events[k]=fn,body:{append(){}}};
  const ctx=vm.createContext({document,localStorage,innerWidth:1300,confirm:()=>true,Blob,TextDecoder,
    setTimeout(){},URL:{createObjectURL(blob){downloads.blob=blob;return 'blob:test'}}});
  for(const [,src,code] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g))
    vm.runInContext(src?fs.readFileSync(path.join(__dirname,'..',src),'utf8'):code,ctx);
  return {dom,events,downloads};
}
const html=fs.readFileSync(process.env.GALPI_HTML || path.join(__dirname,'../index.html'),'utf8');
test('직접 입력, 정리, 수정, TXT 내용 검증',async()=>{
  const {dom,downloads}=setup(html);
  dom.mode.value="meeting";
  dom.memo.value='예산 미정\n3월 6일 확정';
  dom.memo.oninput();
  dom.go.onclick();
  assert.match(dom.result.children[1].value,/3월 6일/);
  dom.result.children[4].value='예산 검토 요청';
  dom.save.onclick();
  assert.equal(downloads.name,'회의록.txt');
  assert.match(await downloads.blob.text(),/예산 검토 요청/);
});
test('메모장 파일 선택과 끌어놓기, 오류 시 원본 유지',async()=>{
  const {dom,events,downloads}=setup(html);
  dom.mode.value="meeting";
  const file=new File(['금요일까지 공지 작성\r\n장소 확정'],'학생회.txt');
  await dom.file.onchange({target:{files:[file]}});
  assert.equal(dom.memo.value,'금요일까지 공지 작성\n장소 확정');
  dom.go.onclick();
  dom.save.onclick();
  assert.equal(downloads.name,'학생회_정리.txt');
  assert.match(await downloads.blob.text(),/\[할 일\]\r\n• 금요일까지 공지 작성/);
  const drop=f=>events.drop({preventDefault(){},dataTransfer:{files:[f]}});
  await drop(new File([Buffer.from('\ufeff일정 확정','utf16le')],'일정.txt'));
  assert.equal(dom.memo.value,'일정 확정');
  await drop(new File([Buffer.from([0xc8,0xb8,0xc0,0xc7])],'구형.txt'));
  assert.equal(dom.memo.value,'회의');
  await drop(new File(['error'],'wrong.pdf'));
  assert.equal(dom.error.hidden,false);
  assert.equal(dom.memo.value,'회의');
});

test('실행 계획 편집 후 AI용 MD 저장, 대조용 원문 제외',async()=>{
  const {dom,downloads}=setup(html);
  dom.mode.value='project';
  dom.memo.value='기능 2: 제목 검색\n원문에만 있는 줄';
  dom.context.value='Python';
  dom.include.checked=true;
  dom.memo.oninput();
  dom.go.onclick();
  assert.match(dom.editor.value,/검색과 필터/);
  assert.match(dom.editor.value,/Python/);
  dom.edit.onclick();
  dom.editor.value='# 수정된 실행 계획';
  dom.editor.oninput();
  dom.prompt.onclick();
  assert.match(dom.full.value,/원문에만 있는 줄/);
  dom.include.checked=false;
  dom.include.onchange();
  dom.toFile.onclick();
  const content=await downloads.blob.text();
  assert.equal(downloads.name,'AI_지시서.md');
  assert.match(content,/수정된 실행 계획/);
  assert.doesNotMatch(content,/원문에만 있는 줄/);
  dom.reset.onclick();
  assert.equal(dom.save.disabled,true);
});

test('메모 요약은 AI 전송과 실행 지시서 없이 편집·저장된다',async()=>{
  const {dom,downloads}=setup(html);
  dom.mode.value='summary';
  dom.depth.value='normal';
  dom.memo.value='행사 회의\n행사 일정은 3월 1일 확정\n행사 일정은 3월 2일로 변경\n간식은 아직 미정';
  dom.memo.oninput();
  dom.go.onclick();
  assert.equal(dom.actions.hidden,true);
  assert.equal(dom.prompt.hidden,true);
  assert.equal(dom.aiOptions.hidden,true);
  assert.match(dom.editor.value,/## 핵심 요약/);
  assert.doesNotMatch(dom.editor.value,/구현 제안|검증 제안|작업 명세/);
  dom.depth.value='short';dom.depth.onchange();
  assert.doesNotMatch(dom.editor.value,/3월 1일/);
  dom.edit.onclick();
  dom.editor.value+=' 검토함';
  dom.editor.oninput();
  dom.save.onclick();
  assert.equal(downloads.name,'메모요약.txt');
  assert.match(await downloads.blob.text(),/검토함/);
  dom.mode.value='project';dom.mode.onchange();
  dom.go.onclick();
  assert.equal(dom.prompt.hidden,false);
});

test('브라우저 재시작, 사후 채점, 수정본 반영과 해제, 데이터 내보내기',async()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const run=dom=>{
    dom.mode.value='summary';dom.depth.value='normal';
    dom.memo.value='회의록\n금요일까지 자료 공유\n예산은 미정';
    dom.memo.oninput();dom.go.onclick();
  };
  const {dom,downloads}=setup(html,storage);
  run(dom);
  assert.equal(dom.historyCount.textContent,'1');
  assert.doesNotMatch(dom.editor.value,/\[L\d+\]|원문 근거/);
  const first=dom.editor.value;
  const reopened=setup(html,storage);
  const ui=reopened.dom;
  ui.historyBtn.onclick();
  assert.equal(ui.items.children.length,1);
  ui.items.children[0].onclick();
  assert.equal(ui.recordOutput.textContent,first);
  ui.point2.onclick();ui.intent.value='기한이 중요함';ui.ideal.value='금요일까지 자료 공유하기';
  ui.preferredTone.value='brief';ui.preferredFocus.value='할 일';ui.commitReview.onclick();
  ui.exportRated.onclick();
  assert.equal(reopened.downloads.name,'Galpi-ratings.jsonl');
  const saved=JSON.parse(await reopened.downloads.blob.text());
  assert.equal(saved.rating,2);assert.equal(saved.comment,'기한이 중요함');
  assert.equal(saved.input,dom.memo.value);
  assert.equal(saved.result,first);
  ui.backup.onclick();
  const backup=reopened.downloads.blob;
  ui.closeVault.onclick();
  ui.autoKeep.checked=false;
  run(ui);assert.equal(ui.editor.value,saved.correction);
  ui.personal.checked=false;
  run(ui);assert.equal(ui.editor.value,first);
  assert.equal(ui.historyCount.textContent,'1');
  ui.historyBtn.onclick();ui.clearVault.onclick();
  assert.equal(ui.historyCount.textContent,'0');
  await ui.importFile.onchange({target:{files:[backup]}});
  assert.equal(ui.historyCount.textContent,'1');
  ui.items.children[0].onclick();ui.deleteOne.onclick();
  assert.equal(ui.historyCount.textContent,'0');
});
