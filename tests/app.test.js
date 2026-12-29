const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup(html) {
  const events = {}, dom = {}, downloads = {};
  function element(){
    return {setAttribute(k,v){this[k]=v},value:'',children:[],style:{},classList:{remove(){},add(){}},
      replaceChildren(){this.children=[]},
      append(label,field){if(field)field.labels=[label];this.children.push(field||label)},
      querySelectorAll(){return this.children},
      click(){downloads.name=this.download},remove(){}};
  }
  for(const [,id] of html.matchAll(/id="(.*?)"/g))dom[id]=element();
  const document={getElementById:id=>dom[id],createElement:element,
    addEventListener:(k,fn)=>events[k]=fn,body:{append(){}}};
  const ctx=vm.createContext({document,innerWidth:1300,confirm:()=>true,Blob,TextDecoder,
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
