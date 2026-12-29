const test=require('node:test');
const assert=require('node:assert/strict');
const {parse,build,handoff}=require('../plan.js');
const {analyze,createServer,config}=require('../server.cjs');
test('복합 문제 번호, 빠진 번호, 줄 번호 없는 후속 설명',()=>{
  const raw='실습 프로젝트\n문제 1-1 : 주차 성공 기준은 어떻게 정할까?\n문제 2-2: 루프 폐쇄\n편미분\n추가/\n입자 필터';
  const result=build(raw);
  assert.equal(parse(raw).tasks[1].rows.length,2);
  assert.doesNotMatch(result,/문제 2-1/);
  assert.match(result,/문제 2-2[\s\S]*야코비안/);
  assert.match(result,/검증 제안/);
  assert.match(result,/입자 필터/);
  assert.doesNotMatch(result,/\[L\d+\]/);
  assert.ok(handoff(result,raw,true).includes(raw));
});
test('다른 도메인과 부정 조건, 제목과 한 줄 여러 작업',()=>{
  const result=build('독서 모임 앱\n기능 2: 제목 검색 / 기능 3: 로그인 제외\n기능 4: 파일 업로드');
  assert.match(result,/기능 2 · 검색/);
  assert.match(result,/기능 4 · 파일 입력/);
  assert.doesNotMatch(result,/인증 성공|주차/);
  assert.match(result,/로그인 제외/);
});
test('오프라인 입력에 HTML이 있어도 데이터로 전달',()=>{
  const raw='<img onerror=alert(1)>';
  assert.ok(build(raw).includes(raw));
});
test('OpenAI 응답 조립과 불완전 응답 처리',async()=>{
  const input={text:'가\n나',context:'테스트'};
  const cfg=config({OPENAI_API_KEY:'mock'});
  const plan=await analyze(input,cfg,async(url,req)=>{
    const body=JSON.parse(req.body);
    assert.equal(body.store,false);
    assert.match(body.input,/가\n나/);
    return Response.json({status:'completed',output:[{type:'reasoning'},{type:'message',content:[{type:'output_text',text:'# 계획'}]}]});
  });
  assert.equal(plan,'# 계획');
  await assert.rejects(analyze(input,cfg,async()=>Response.json({status:'incomplete'})),/완성/);
});
test('로컬 API는 다른 출처를 거부하고, Ollama에 외부 API 키를 보내지 않는다',async t=>{
  let calls=0;
  const server=createServer(config({OLLAMA_MODEL:'mock',OPENAI_API_KEY:'other'}),async(url,req)=>{
    calls++;assert.equal(req.headers.Authorization,undefined);assert.match(url,/127\.0\.0\.1/);
    return Response.json({done:true,message:{content:'실행 명세'}});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  assert.match(await (await fetch(base)).text(),/<title>갈피/);
  const post=origin=>fetch(base+'/api/plan',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({text:'수업',context:''})});
  assert.equal((await post('https://example.org')).status,403);
  assert.equal(calls,0);
  assert.equal((await (await post(base)).json()).plan,'실행 명세');
  assert.equal(calls,1);
});

test('명시 조건이 상충하면 최종 범위 확인을 요청한다',()=>{
  assert.match(build('로그인 필수 구현\n로그인 제외'),/최종 범위/);
});
test('수치 기준을 일반적인 문장으로 덮어쓰지 않는다',()=>{
  assert.match(build('문제 4: 주차 성공 기준을 0.25m로 정할지 논의'),/0\.25m/);
});
