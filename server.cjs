// Optional localhost service. Only explicit POSTs initiate analysis.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const Galpi=require('./plan.js');
function config(env=process.env){
  if(env.OLLAMA_MODEL)return {provider:'Ollama',model:env.OLLAMA_MODEL};
  if(env.OPENAI_API_KEY)return {provider:'OpenAI',key:env.OPENAI_API_KEY,model:env.OPENAI_MODEL||'gpt-5-mini'};
  return {provider:''};
}
async function analyze({text,context},cfg,send=fetch,signal){
  const input=Galpi.request(text,context);
  const local=cfg.provider==='Ollama';
  if(!cfg.provider)throw Error('모델 연결 설정을 확인하세요.');
  const body=local?{
    model:cfg.model,stream:false,messages:[{role:'system',content:Galpi.instructions},{role:'user',content:input}],
    options:{temperature:0.2,num_ctx:16384}
  }:{model:cfg.model,instructions:Galpi.instructions,input,store:false,max_output_tokens:10000};
  if(local&&Buffer.byteLength(input)>11000)throw Error('Ollama 입력은 11KB까지 지원합니다. 내용을 나눠 주세요.');
  const response=await send(local?'http://127.0.0.1:11434/api/chat':'https://api.openai.com/v1/responses',{
    method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',...(local?{}:{Authorization:'Bearer '+cfg.key})},body:JSON.stringify(body)
  });
  if(!response.ok)throw Error('모델 연결 오류 ('+response.status+'). '+(local?'Ollama 실행 상태와 모델 이름을 확인하세요.':'서버의 API 키, 사용 한도와 모델 설정을 확인하세요.'));
  const data=await response.json();
  if((!local&&data.status!=='completed')||(local&&(!data.done||data.done_reason==='length')))throw Error('응답이 완성되지 않았습니다. 분량을 줄여 주세요.');
  const plan=local?data.message?.content:data.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n');
  if(!plan?.trim())throw Error('빈 응답입니다. 메모와 모델을 확인하세요.');
  return plan.trim();
}
function createServer(cfg=config(),send=fetch){
  const html=fs.readFileSync(path.join(__dirname,'Galpi.html'));
  let busy=false;
  return http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort;
    const reply=(code,obj)=>{
      if(res.destroyed)return;
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    };
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
    if(req.headers.host!==host)return reply(403,{});
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(html);
    }
    if(req.method==='GET'&&req.url==='/api/status')return reply(200,{provider:cfg.provider});
    if(req.method!=='POST'||req.url!=='/api/plan')return reply(404,{});
    if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403,{});
    let src='';
    req.setEncoding('utf8');
    try{
      for await(const chunk of req){
        src+=chunk;
        if(src.length>330000)return reply(413,{error:'메모 용량 초과'});
      }
    }catch{return reply(400,{error:'입력을 읽지 못했습니다.'})}
    let input;
    try{input=JSON.parse(src)}catch{return reply(400,{error:'잘못된 요청입니다.'})}
    if(typeof input?.text!=='string'||!input.text.trim()||input.text.length>50000||typeof input.context!=='string'||input.context.length>2000)
      return reply(400,{error:'원문 또는 추가 조건의 길이를 확인하세요.'});
    if(busy)return reply(429,{error:'현재 처리 중입니다.'});
    busy=true;
    const ctrl=new AbortController();
    res.on('close',()=>ctrl.abort());
    try{
      const plan=await analyze(input,cfg,send,AbortSignal.any([ctrl.signal,AbortSignal.timeout(180000)]));
      reply(200,{plan});
    }catch(err){
      const safe= /^(모델 연결 오류|Ollama 입력|응답이 완성|빈 응답|모델 연결 설정)/.test(err.message);
      reply(502,{error:safe?err.message:'모델이 응답하지 않습니다. 연결과 실행 상태를 확인하세요.'});
    }finally{busy=false}
  });
}
if(require.main===module){
  const server=createServer();
  server.on('error',err=>{console.error('서버를 시작하지 못했습니다.',err.code);process.exitCode=1});
  server.listen(8741,'127.0.0.1',()=>console.log('Galpi  http://127.0.0.1:8741/  ('+(config().provider||'offline')+')\nCtrl+C to stop.'));
}
module.exports={analyze,config,createServer};
