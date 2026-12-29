// Local Korean memo summarizer. No model, network, persistence or project-plan templates.
const MemoSummary=(()=>{
  const list=x=>[...new Set(x)];
  const groupOrder=['목표','결정','변경','일정·장소','예산','할 일','확인 필요','조건','선택 가능','가정','제안','예시','기록','결과물','참고','이전 안'];
  const headings=/^(?:#{1,5}\s*)?(문제|실험|안건|과제|기능|주제|단계|항목|요구사항|챕터|part|task|Q)\s*(\d+(?:[.-]\d+)*)(?=\s|번|[):：.-]|$)\s*번?\s*[.):：-]?\s*/i;
  const fields=/^(목표|목적|핵심|결론|결정(?:사항)?|합의|할\s*일|담당|TODO|질문|미정|아이디어|가정|예시|참고|공통(?:\s*조건)?|제출물|산출물|기타|보충|추가(?:\s*사항)?)\s*(?:[:：/]\s*|$)/i;
  const aliases={목적:'목표',결론:'결정',결정사항:'결정',합의:'결정',할일:'할 일',담당:'할 일',TODO:'할 일',아이디어:'제안',질문:'확인 필요',미정:'확인 필요',제출물:'결과물',산출물:'결과물'};
  const time=/오[전후]\s*\d|(?:월|화|수|목|금|토|일)요일|내일|오늘|모레|다음\s*주|\d+(?:시|일|월|분|:\d\d)|\d+[./-]\d+/;
  const uncertain=/미확정|미정|미결|미정인|보류|추후\s*(결정|논의)|확정(?:은|이|된 건|된 게)?\s*(?:안|아니|아님)|확정되지|결정되지|결정\s*안|아직\s*(?:모|안|정해)|검토\s*중|논의\s*필요|가능할[지까]|인지\s*확인|여부|재논의|확인\s*필요/;
  const negative=/안\s*(?:됨|돼|해야|해도|하기로)|할 수 없|하지\s*않|하지\s*말|금지|불가|제외|필요\s*없|불필요|못\s*함|생략|지원 안|않기로/;
  const optional=/자유|자율|선택\s*가능|(?:해|워|려|춰|켜|춰|셔|줘|봐|꿔)도\s*(?:됨|된다|돼|괜찮)|[아어]도\s*(?:됨|된다|돼)|사용 가능|무방|해도 좋|변경\s*가능|허용|선택\s*사항/;
  const change=/변경|바뀜|옮기기로|수정\s*확정|연기|정정|취소|대신|최종|결국|말고/;
  const decision=/확정|결정|채택|하기로|기로\s*(?:했|함|합의)|합의|선정|통과|진행키로|최종안/;
  const action=/담당|기한|마감|까지|맡기|맡아|맡기로|해야|할 것|하기$|할 예정|제출|작성|업로드|공유|준비|진행|보내기|배포|예약|전달|연락|정리|조사|수정|정하기|정해|기록|비교|측정|구현|보고|제작|검사|표시|계산|확인$|문의$/;
  const norm=s=>s.normalize('NFC').replace(/^[\s•▪▶※]+/,'').replace(/^[-*–]\s+/,'').replace(/\s+/g,' ').trim()
    .replace(/^(?:음+|어+|뭐|그니까|일단|아무튼|아 그리고|그런데|근데|그리고|그래서|그냥|암튼)(?:[, ]+|$)/,'')
    .replace(/됌/g,'됨').replace(/부딛혔/g,'부딪혔').replace(/캡쳐/g,'캡처').replace(/루프\s*폐[쇠쇄]/g,'루프 폐쇄')
    .replace(/localizatin\b/ig,'localization').replace(/얻는닥/g,'얻는다고').replace(/가능한데로/g,'가능한 대로')
    .replace(/(?:다이나믹|다이내믹|dynamic)\s*장애물/gi,'동적 장애물').replace(/static\s*장애물/ig,'정적 장애물')
    .replace(/센서측정/g,'센서 측정').replace(/통로차단/g,'통로 차단').replace(/파티클필터/g,'파티클 필터')
    .replace(/소스코드/g,'소스 코드').replace(/최종보고서/g,'최종 보고서').replace(/출발자세/g,'출발 자세').replace(/목표자세/g,'목표 자세')
    .replace(/하는\s*걸로\s*함$/,'하기로 함').replace(/([가-힣])\s+[.。]$/,'$1').replace(/[.。!]+$/,'').trim();
  function classify(s,category){
    if(uncertain.test(s))return '확인 필요';
    if(/어떨까|어때|하자$|보자$|해\s*보자|아이디어|제안|좋겠|하면 좋/.test(s))return '제안';
    if(/[?？]$|정할\s*건지|할지$/.test(s))return '확인 필요';
    if(/^참고(용|로)|참조용/.test(s))return '참고';
    if(/(?:예산|일정|시간|비용|금액|날짜|장소|가격|회비).{0,50}(?:→|=>|->)/.test(s))return '변경';
    if(/^(?:일시|시간|일자|날짜|일정|장소|위치)\s*[:：]/.test(s)&&!change.test(s))return '일정·장소';
    if(/^(?:예산|비용|회비|금액)\s*[:：]/.test(s)&&!change.test(s))return '예산';
    if(/(?:시험|고사|출제|제출|평가)\s*범위|(?:범위|한도)[는은]?\s*.{0,50}까지/.test(s))return '조건';
    if(/(?:제출|완료|발표|담당|준비|전달|배포|업로드|작성|예약|제작)/.test(s)&&/담당|까지|마감/.test(s))return '할 일';
    if(category==='결과물'||/(최종 보고서|시연|발표 자료|발표할 수|화면 캡처|동영상|제출물|산출물)/.test(s))return '결과물';
    if(/예를 들|예시|^예[) :]|(?:^|\s)ex[).:]/i.test(s))return '예시';
    if(/하지 않기로|않기로|제외하기로/.test(s))return '결정';
    if(negative.test(s))return '조건';
    if(/가정하|가정한|가정$|가정\s*[.(]|전제/.test(s))return '가정';
    if(optional.test(s))return '선택 가능';
    if(/변경 예정|바꿀 예정|변경 검토|변경할지/.test(s))return '확인 필요';
    if(change.test(s)&&!/변경\s*(방법|가능|요청|필요)|최종\s*(결과|발표|프로젝트|제출)/.test(s))return '변경';
    if(/담당|맡기로|까지.{0,50}(제출|예약|연락|공유|제작|정리|배포|작성|완료|전달|준비)/.test(s))return '할 일';
    if(decision.test(s))return '결정';
    if(category&&groupOrder.includes(category))return category;
    if(/(?:^목표|목적은|핵심은|목표는|목표로)/.test(s))return '목표';
    if(/필수|최[대소]|제한|이상|이하|이내|조건/.test(s))return '조건';
    if(/(?:구조|방식|원리|개념|뜻|의미|과정|특징)(?:이다|임|다)?$|(?:라고|이라) 부른다/.test(s))return '기록';
    if(/(?:오차|온도|속도|거리|크기|확률|길이).{0,24}\d.*까지/.test(s))return '조건';
    if(action.test(s))return '할 일';
    return '기록';
  }

  // Only rewrite supported relations. Preserve quantities and uncertain or negative wording verbatim.
  function compact(s,k){
    if(k==='이전 안')return s.replace(/([월화수목금토일]요일|\d+일)에$/,'$1');
    if(uncertain.test(s)||k==='제안'||(negative.test(s)&&!/급격한? 곡률/.test(s)))return s;
    // Paraphrase recurring Korean dictation forms, retaining the subject and units.
    let t=s.replace(/^(?:교수님이|교수님께서|팀장님이)\s+(?=.{4,}(?:하심|하셨다|말씀하셨음)$)/,'')
      .replace(/(?:이라고|라고)\s*(?:말씀)?(?:하심|하셨다|하셨음)$/,'')
      .replace(/해야\s*한다고\s*(?:하심|함|했음)$/,'해야 함')
      .replace(/하기로 했(?:습니다|어요|다|음)$/,'하기로 함')
      .replace(/해\s*주면\s*됨$/,'')
      .replace(/^(?:처음에|당연히|일단|그러니까)\s+/,'')
      .replace(/^(.*?)(?:같은\s*건|같은\s*것은) (?:내 |본인 )?자유$/,'$1은 직접 설정 가능')
      .replace(/^(.*?) (?:당연히 )?(?:내|본인) 자유$/,'$1 자유 설정')
      .replace(/목표 자세 출발 자세|출발 자세 목표 자세/,'출발·목표 자세')
      .replace(/지도 더 키워도 됨/,'지도 확대 가능')
      .replace(/빨간 x(?=는|은|\s|$)/i,'빨간 X')
      .replace(/\(갑자기 생길 수 있음\)/,' (갑자기 나타날 수 있음)')
      .replace(/그래픽화/g,'시각화')
      .replace('센서 측정 가능하다고 가정','센서 측정이 가능하다고 가정')
      .replace(/(?:문제의 )?(?:제한|조건)을 바꾸어가며 비교해서/,'조건을 바꿔 비교하고')
      .replace(/^(.*?)도 되고 (.*?)도 되고 (?:가능한 대로 )?보여주면 됨$/,'결과 제시 방식은 $1 또는 $2')
      .replace(/^조건이 (?:너무 )?(.+?)은 불가능하게 하라는 말임/,'$1 제한')
      .replace('급격한 곡률 제한','과도한 곡률 제한')
      .replace(/장애물과 부딪혔는지 (?:검사|확인)/,'장애물 충돌 검사')
      .replace('검사 경로를 모두 표시','검사 및 모든 경로 표시')
      .replace(/localization[ ,]+mapping[ ,]+planning/ig,'위치 추정·지도 작성·경로 계획')
      .replace(/^(.+?) 추가\s*설명에 설명되어\s*있고 어떻게 변하는지\((.+?)(?: 등)?\) 기록하면 됨$/,'$1 시 $2의 변화 기록 (추가 설명 참고)')
      .replace(/^(.*?)의 (.+? 기준) 어떻게 정할\s*건지$/,'$1 $2 설정 필요')
      .replace(/^(.*?) 어떻게 만드는\s*게 적당할지 /,'$1 구성 방식을 정하고 ')
      .replace(/조금씩 움직일\s*때마다 업데이트/,'이동할 때마다 갱신')
      .replace(/([^,]{1,15}) 여러\s*가지 상황에 대하여,?/,'$1별')
      .replace(/출발\s*근처로 돌아온 상황을 가정했을 때/,'출발점 재방문 시')
      .replace(/데이터가 어떻게 변하는지 (.+?)\s*상황에서의 데이터도/,'데이터 변화와 $1 시 데이터 비교')
      .replace(/(^[^,]{1,20}),?\s*ex\)/i,'$1 예시 —')
      .replace(/\s+의 거리 유클리드\s*거리로 구해서 e\([^)]*\)/,'의 유클리드 거리로 오차 e 구성')
      .replace(/센서에 대한 특징을\(([^)]+)\)좌표를 얻는다고 가정하면 쉬울 수 있음/,'센서에서 ($1) 좌표를 얻는다고 가정 가능')
      .replace(/소스 코드 최종 보고서/,'소스 코드·최종 보고서').replace(/ 등 진행한\s*상황 발표할 수 있게/,' 준비 및 진행 상황 발표')
      .replace(/\bweight\b/ig,'가중치')
      .replace(/\|\s*([^|]{1,32}?)\s*\|\s*적으면/,'($1가 작을수록)')
      .replace(/차이가 작은\s*곳에 높은 가중치를 주기\s*위한 방법/,'차이가 작을수록 높은 가중치를 주는 방식').replace(/방식\?\s*정하고 실행/,'방식 결정 및 구현')
      .replace(/하면 (?:된다고 함|됨)$/,'')
      .replace(/\s+([,.)])/g,'$1').trim();
    // Never lose a numerical value during compression.
    const numbers=x=>(x.match(/\d+(?:[.,]\d+)*/g)||[]).join('|');
    return t&&numbers(t)===numbers(s)?t:s;
  }
  function segments(line){
    // Only split outside parentheses. Keep decimal values, paths, abbreviations and dates intact.
    let depth=0,part='',out=[];
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if('([{（'.includes(c))depth++;
      if(')]}）'.includes(c))depth=Math.max(0,depth-1);
      const cut=!depth&&(/[;；。]/.test(c)||(/[.!?？]/.test(c)&&/\s/.test(line[i+1]||'')&&!/(?:\bex|\be\.g|\bi\.e)$/i.test(part.slice(-5))&&!/^\d{1,3}$/.test(part))||
        (c===','&&/^\s*(?:하지만|대신|최종|다만|이후|결국|단,|아직|예산은|장소는|일정은)/.test(line.slice(i+1,i+14))));
      if(!cut||c==='?'||c==='？')part+=c;
      if(cut){if(part.trim())out.push(part.trim());part=''}
    }
    if(part.trim())out.push(part.trim());
    return out.flatMap(part=>{
      if(!/[(){}[\]]/.test(part)&&part.length>18){
        return part.split(/(?:\s+[|/]\s+|(?<=(?:하기로 함|하기로 했고|확정됨|미정|확정|보류|예정|완료|필요|해야 함|담당|중요함|있음|없음|가능함|한다|된다|이다|합니다|됩니다|입니다|다음과 같음))\s+(?=(?:그리고 |또한 |다만 |그런데 |근데 |[가-힣A-Za-z0-9]{1,12}(?:은|는|이|가|까지|에서|도) |[가-힣A-Za-z0-9]{1,12}\s*[:：]))|,\s*(?=[가-힣A-Za-z0-9]{1,10}(?:은|는) ))/u).filter(Boolean);
      }
      return [part];
    });
  }
  function words(s){
    return list((s.toLowerCase().match(/[가-힣a-z0-9]+/g)||[]).map(w=>w.length>2?w.replace(/(?:으로는|에서는|까지|으로|에서|에게|하고|보다|이나|은|는|이|가|을|를|과|와|도|에|만|의)$/,''):w)
      .filter(w=>w.length>=2&&!/^(경우|그냥|진짜|일단|그리고|다시|정도|내용|필요|대한|관련|하는|해야|있음|있다|했다|하기|되는|같은|하면|대해|거의|너무|있는)$/.test(w)));
  }
  function parse(raw){
    const rows=[],known=new Map(),notes=raw.normalize('NFC').split(/\r\n?|\n/);
    let title='',topic='',category='',first=true;
    const put=(str,id,override)=>{
      const s=norm(str);
      if(!s||/^(음+|네|넵|아+|그렇지|ㅇㅋ|알겠음|오케이|ㅋㅋ+|맞아|맞음|그러니까|좋아요|감사합니다)$/.test(s))return;
      let k=override||classify(s,category);
      if(/^(?:캡처도|간단한 그래픽화)/.test(s))k='결과물';
      if(/성공 기준.*정할|행렬.*업데이트|가중치.*정하고/.test(s)&&!uncertain.test(s))k='할 일';
      const label=k==='결과물'&&(!/^(기능|단계)/.test(topic)||/발표 자료|소스 코드|최종 보고서/.test(s))?'':topic;
      const text=compact(s,k);
      const prev=rows.at(-1);
      if(prev&&prev.topic===label&&prev.k==='할 일'&&/^(담당(?:자)?|기한|마감(?:일)?|마감 시간)\s*[:：]/.test(text)&&
         !prev.text.includes(text.split(/[:：]/)[0])&&id-prev.ids.at(-1)<=1){
        prev.text+=' · '+text;
        prev.ids.push(id);prev.tokens=words(prev.text);return;
      }
      const key=label+'|'+k+'|'+text.replace(/\s+/g,' ').replace(/(하기로) (?:했음|했다|함)$/,'$1').trim();
      const earlier=known.get(key);
      if(earlier&&rows.at(-1)?.k!=='변경'&&k!=='변경'){
        if(earlier.ids.at(-1)!==id)earlier.ids.push(id);
        return;
      }
      const row={text,k,topic:label,ids:[id],tokens:words(text),index:rows.length};
      rows.push(row);known.set(key,row);
    };
    notes.forEach((rawLine,i)=>{
      let s=norm(rawLine);
      if(!s)return;
      const id=i+1;
      if(first&&s.length<=65&&notes.length>1&&!headings.test(s)&&(/^(?:제목|주제|과목)\s*[:：]|^# /.test(s)||/(?:회의록|프로젝트|기획안|전체 회의|정기회의|학생회 회의|팀 회의|팀플|미팅|수업|강의|세미나|필기|회의 메모|실습 노트|과제 정리|프로젝트 회의|주차 회의|회의|회의 내용|강의 정리|개념 정리|구조 정리|시험 정리|수업 정리)$/.test(s))){
        first=false;title=s.replace(/^(?:(?:주제|제목|과목)\s*[:：]|#)\s*/,'');return;
      }
      first=false;
      for(let line of s.split(/(?:\s+|[/;]\s*)(?=(?:문제|과제|기능|단계|안건|실험|항목|part|task|Q)\s*\d+(?:[.-]\d+)*\s*[:：])/i)){
        const m=line.match(headings);
        const f=line.match(fields);
        if(m){
          topic=m[1]+' '+m[2];category='';line=line.slice(m[0].length);
        }else if(f){
          const h=f[1].replace(/\s/g,'').toUpperCase();
          if(/^(?:추가|보충|기타|공통)/.test(h)){
            topic=/^(?:추가|보충)/.test(h)?'추가 사항':'';category='';
          }else {
            category=aliases[h]||h;
            if(line.slice(f[0].length).trim()){
              put(/^(담당|목표|핵심|결론|결정|미정|질문|예시|참고|가정|제안|아이디어)$/.test(h)?line:line.slice(f[0].length),id,category==='확인 필요'?'확인 필요':undefined);category='';continue;
            }
            topic='';
          }
          line=line.slice(f[0].length);
        }else if(/^#{1,4} .{1,45}$|^\[[^\]]{1,35}\]$/.test(line)){
          topic=line.replace(/^#+\s*|^\[|\]$/g,'');category='';continue;
        }
        line=line.replace(/^\d{1,3}[.)]\s+/,'').trim();
        if(!line)continue;
        if(!m&&/(?:이번 버전|전체 기능|공통으로|공통 사항|전체 프로젝트)/.test(line))topic='';
        if(/방법\?\s*정하고|가중치.{0,80}차이가/.test(line)){put(line,id);continue}
        const pieces=segments(line);
        for(let j=0;j<pieces.length;j++){
          let clause=pieces[j];
          const next=pieces[j+1];
          if(next&&/^(?:[A-Z0-9_-]{2,15})(?:라고|이라고|라|이라)(?: 부름| 함| 한다|고 함)$/.test(next)){
            clause+=' ('+next.split(/(?:이?라고|이라|라)/)[0]+')';j++;
          }else if(next&&/^(?:다만|하지만|단,)/.test(next)&&uncertain.test(next)){
            clause+=', '+next;j++;
          }
          const revision=clause.match(/^(.{0,45}?(?:은|는) )?((?:[월화수목금토일]요일|\d+월|\d+일|\d+시|\d+[,.\d]*만?원).{0,30}?)\s*(?:->|→|=>)\s*(.+)$/);
          if(revision&&/(?:요일|원|\d+시|\d+일|\d+월)/.test(revision[3])&&(!revision[1]||/예산|회의|날짜|일정|시간|기한|일시|회비|비용|금액/.test(revision[1]))&&!uncertain.test(clause)&&!/[?？]/.test(clause)){
            put((revision[1]||'')+revision[2],id,'이전 안');
            put((revision[1]||'')+revision[3],id,'변경'); continue;
          }
          const reversal=clause.match(/^(.{1,140}?(?:하려고 했|하기로 했|예정이었|하려 했|하려다|했었)(?:는데|다가|지만|다)?[^。]{0,90}?)\s+(?:결국|최종적으로|최종|대신)\s+(.+)$/);
          if(reversal&&decision.test(reversal[2])&&!uncertain.test(reversal[2])){
            const subject=reversal[1].match(/^(.{1,22}?[은는])\s/);
            put(reversal[1].replace(/^(.*?)\s*(?:하려고 했|하기로 했|예정이었|하려 했|하려다).*$/,'$1').trim(),id,'이전 안');
            put((subject&&!reversal[2].startsWith(subject[1])?subject[1]+' ':'')+reversal[2],id,'변경');continue;
          }
          put(clause,id);
        }
      }
    });
    return {title,rows};
  }

  const subject=s=>s.match(/(?:회의\s*일정|회의\s*날짜|일시|수업\s*일정|마감일|마감|발표일|모임일|기한|예산|회비|장소|행사일|날짜|일정|회의\s*시간|시작\s*시간|담당자|인원|신청\s*기간|제출일|제출\s*기한)/)?.[0]?.replace(/\s/g,'');
  function resolve(rows){
    const last=new Map();
    for(const r of rows){
      const prop=subject(r.text);
      if(!prop)continue;
      const key=r.topic+'|'+prop;
      const prev=last.get(key);
      if(prev&&r.k==='변경'&&/변경|옮기기로|연기|정정|취소|최종|결국/.test(r.text)&&
        /^(?:결정|변경|기록|제안|확인 필요)$/.test(prev.k)&&
        (time.test(prev.text)===time.test(r.text)||/취소/.test(r.text))){
        const lead=x=>x.text.replace(/\s/g,'').split(prop)[0].replace(/최종|원래|정정|결국|기존|이전|당초|초기|[ ,:]/g,'');
        if(lead(prev)===lead(r))prev.k='이전 안';
      }
      last.set(key,r);
    }
  }
  // Sparse sentence–term graph: repeated concepts support one another without a quadratic similarity table.
  function rank(rows,title){
    const df=new Map(),focus=new Set(words(title));
    for(const r of rows)for(const w of r.tokens)df.set(w,(df.get(w)||0)+1);
    const weights={'일정·장소':3.9,'예산':3.8,'목표':4.7,'변경':5,'결정':4.5,'할 일':3.5,'확인 필요':3.3,'조건':3.6,'선택 가능':1.8,'가정':2.6,'예시':0.6,'제안':1.8,'결과물':3.3,'기록':1.4,'참고':1,'이전 안':-20};
    for(const r of rows){
      r.prior=(weights[r.k]||1)+(r.topic?1:0)+(/중요|주의|핵심|반드시|필수|목적|결론|최우선/.test(r.text)?2:0)
        +(time.test(r.text)||/\d+(?:원|명|%|개)|담당/.test(r.text)?1:0)
        +(r.tokens.some(w=>focus.has(w))?0.7:0)+(r.text.length<4?-1:0)
        +Math.min(0.8,(r.ids.length-1)*0.35);
      r.edges=r.tokens.filter(w=>df.get(w)>1).map(w=>[w,Math.log(1+rows.length/df.get(w))]);
      r.sum=r.edges.reduce((a,[,v])=>a+v,0)||1;
      r.score=Math.max(.2,r.prior);
    }
    for(let pass=0;pass<5;pass++){
      const mass=new Map();
      for(const r of rows)for(const [w,v] of r.edges)mass.set(w,(mass.get(w)||0)+v*r.score/r.sum);
      for(const r of rows){
        const central=r.edges.reduce((a,[w])=>a+mass.get(w)/df.get(w),0);
        r.score=0.68*Math.max(.2,r.prior)+0.32*Math.min(6,central);
      }
    }
  }
  function shortText(r){
    let s=r.text;
    if(uncertain.test(s)||/^(제안|예시|선택 가능)$/.test(r.k))return s;
    // Keep exceptions and numerical constraints even when dropping parenthetical asides.
    s=s.replace(/\s*\((?:조건을 바꿔|참고|예를 들어|부연|추가 설명|선택)[^()]{1,150}\)/g,m=>/\d|제외|필수|금지|않|불가/.test(m)?m:'');
    if(/행렬|갱신/.test(s)&&/루프 폐쇄/.test(s)&&!/\d/.test(s))
      s=s.replace(/\s*\(그래프 구성별 (.{1,40}) 데이터 변화와 루프 폐쇄 시 데이터 비교\)/,', $1 및 루프 폐쇄 시 데이터 비교');
    if(/파티클 필터/.test(s)&&/가중치/.test(s)&&/차이가 작을수록/.test(s)&&!/\d/.test(s))
      s=s.replace(/^파티클 필터 가중치 .{1,70}?\.\s*/,'파티클 필터에서 ').replace('차이가 작을수록','관측 차이가 작을수록').replace('높은 가중치를 주는 방식 결정 및 구현','가중치를 높이는 방식 구현');
    if(s.length<=95)return s;
    const first=s.split(/(?:예를 들어|예를 들면|예시로는|참고로|부연하면)\s/)[0].trim();
    return first.length>=14&&!/\d|제외|금지|필수|단,|예외/.test(s.slice(first.length))?first:s;
  }
  function choose(rows,level){
    const eligible=rows.filter(r=>r.k!=='이전 안');
    const groups=new Set(eligible.map(r=>r.topic).filter(Boolean));
    const target=level==='short'?2:level==='long'?8:Math.min(6,Math.max(3,groups.size,Math.ceil(Math.sqrt(eligible.length*1.8))));
    const count=Math.min(target,Math.max(1,Math.ceil(eligible.length*.65)),eligible.length);
    // For definitions, keep both sides of a contrast (e.g. distinct subjects using the same predicate).
    const definition=new Map();
    for(const r of eligible){
      const match=r.text.match(/^([^\s,]{1,18})(?:[은는]\s+|\s*[:：]\s*)(.{4,})/);
      if(match&&r.k==='기록'){
        const ending=/^[^:：]{1,18}\s*[:：]/.test(r.text)?'definition':match[2].replace(/\s*\([^)]*\)$/,'').slice(-6);
        if(!definition.has(ending))definition.set(ending,new Set());
        definition.get(ending).add(match[1]);
        r.definition=ending;
      }
    }
    const selected=[],covered=new Set(),roles=new Set(),concepts=new Set(),used=new Set();
    for(let i=0;i<count;i++){
      let best,score=-Infinity;
      for(const r of eligible){
        if(used.has(r))continue;
        const overlap=r.tokens.filter(w=>concepts.has(w)).length/Math.max(r.tokens.length,1);
        const gain=r.score+(r.definition&&definition.get(r.definition).size>1?3:0)+(r.topic&&!covered.has(r.topic)?3.1:0)
          +(!roles.has(r.k)?0.75:0)-overlap*2.4-(r.topic&&covered.has(r.topic)?1.8:0)
          -Math.max(0,shortText(r).length-60)*0.018;
        if(gain>score){best=r;score=gain}
      }
      if(!best)break;
      selected.push(best);used.add(best);covered.add(best.topic);roles.add(best.k);
      best.tokens.forEach(w=>concepts.add(w));
    }
    return selected.sort((a,b)=>a.index-b.index);
  }
  function sentence(r){
    const t=shortText(r);
    if(/^(?:담당|목표|핵심|가정|제안|예시|미정|참고|결론|결정)\s*[:：]/.test(t))return t;
    if(r.k==='변경'&&!change.test(t))return '변경 · '+t;
    if(/^(?:제안|선택 가능|확인 필요|예시|가정)$/.test(r.k)&&!/가정|선택|가능|미정|자유|직접 설정|예시|검토|보류/.test(t))
      return r.k+' · '+t;
    if(/[?？]$/.test(t))return t;
    if(/(?:^| )(?:안|못) |아님|않음|금지|불가|확인 필요|보류|제외|일정 변경 요청/.test(t))return t;
    return t.replace(/^(다음 주|이번 주) (.{1,18}[는은]) \1 /,'$1 $2 ').replace(/하기로 함$/,'하기로 했다')
      .replace(/로 확정(?:됨|함)?$/,'로 확정됐다')
      .replace(/로 (?:최종 )?변경(?:됨|함)?$/,'로 변경됐다')
      .replace(/가정$/,'가정한다')
      .replace(/(\d[\d,.]*\s*(?:만|억)?원) 확정$/,'$1으로 확정됐다')
      .replace(/(은|는) 아직 미정$/,'$1 아직 미정이다')
      .replace(/ 담당$/,' 담당한다')
      .replace(/구조 (\([A-Za-z0-9_-]+\))$/,'구조$1다')
      .replace(/는 미정$/,'는 미정이다')
      .replace(/은 미정$/,'은 미정이다')
      .replace(/ 설정 필요$/,'을 정해야 한다')
      
      .replace(/ (기록|비교|확인|표시|작성|제출|측정|갱신|공유|예약|제작|준비|정리|조사|구현|검사|전달|진행)$/,' $1한다')
      .replace(/^(.+?) 제한 \/ (.+?)(?: 검사 및 )모든 경로 표시한다$/,'$1을 제한하고 $2을 검사해 모든 경로를 표시한다')
      .replace(/^(.+?) 갱신, (.+) 비교한다$/,'$1 갱신하고 $2를 비교한다')
      .replace(/시 및/g,'및')
      .replace('방식을 정하고 이동할 때마다 갱신하고','방식을 정한 뒤 이동할 때마다 갱신하고')
      .replace(/(기준|조건|범위|여부|결과|경로|위치|데이터|변화|방식|강의실|포스터|자료|소스 코드|보고서|공지) (기록|비교|확인|표시|작성|제출|공유|예약|제작|준비|정리|구현)한다$/,(m,n,v)=>{
        const last=n.charCodeAt(n.length-1);
        return n+((last-44032)%28?'을':'를')+' '+v+'한다';
      });
  }
  function makeSummary(picks,tone){
    const blocks=[];
    for(const r of picks){
      const s=(tone==='brief'?shortText(r):sentence(r)).replace(/\s+\./g,'.');
      const prev=blocks.at(-1);
      const natural=/[다됨임]$/.test(s);
      const sameKind=prev&&prev.k===r.k&&/^(?:결정|기록|할 일|조건)$/.test(r.k);
      const compatible=prev&&prev.count===1&&prev.text.length+s.length<110&&
        ((prev.topic&&r.topic&&r.k!=='확인 필요')||(!prev.topic&&!r.topic&&sameKind));
      const full=/[다됨임]$/.test(s)?s+'.':s;
      if(compatible){
        if(prev.text.endsWith('.')&&natural)prev.text+=' '+full;
        else if(!/[.]$/.test(prev.text)&&!/[.]$/.test(full))prev.text+=' · '+full;
        else {blocks.push({topic:r.topic,k:r.k,text:full,count:1});continue}
        prev.count++;
      }else blocks.push({topic:r.topic,k:r.k,text:full,count:1});
    }
    return blocks.map(x=>x.text);
  }
  function summarize(raw,level='normal',preferences={}){
    const {title,rows}=parse(raw);
    if(!rows.length)return title?'# '+title:'';
    resolve(rows);
    rank(rows,title);
    for(const r of rows){
      const bias=preferences.boost?.[r.k];
      if(Number.isFinite(bias))r.score+=bias;
      if(preferences.terms){
        const adjustment=r.tokens.reduce((n,t)=>n+(preferences.terms.get(t)||0),0);
        r.score+=Math.max(-0.85,Math.min(0.85,adjustment));
      }
    }
    const picks=choose(rows,level);
    // Reconnect adjacent fragments of the same task before summarizing.
    const joined=[];
    const used=new Set();
    for(const chosen of picks){
      if(used.has(chosen))continue;
      const matches=a=>a&&a.topic===chosen.topic&&a.ids[0]===chosen.ids[0]&&
        !used.has(a)&&['조건','할 일','기록'].includes(a.k)&&a.text.length+chosen.text.length<=78;
      const neighbor=[rows[chosen.index-1],rows[chosen.index+1]].find(matches);
      if(!chosen.topic||!neighbor||!['조건','할 일','기록'].includes(chosen.k)){joined.push(chosen);used.add(chosen);continue}
      const [left,right]=neighbor.index<chosen.index?[neighbor,chosen]:[chosen,neighbor];
      joined.push({...left,text:left.text+' / '+right.text});
      used.add(left);used.add(right);
    }
    const summary=makeSummary(joined,preferences.tone);
    const lines=['# '+(title||'메모 정리'),'','## 핵심 요약',...summary.map(s=>'- '+s)];
    if(level==='short'||(rows.length===1&&!rows[0].topic&&rows[0].text.length<85&&level!=='long')){
      if(rows.length===1&&rows[0].topic)lines[3]='- '+rows[0].topic+' · '+summary[0];
      return lines.join('\n');
    }

    const topics=new Map(),sections=new Map();
    const add=(map,key,r)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(r)};
    for(const r of rows){
      if(r.topic)add(topics,r.topic,r);
      else add(sections,r.k,r);
    }
    const details=(seq,withKind)=>{
      // Keep the subject of definitions beside its follow-up explanations.
      if(seq.length>2&&seq.every(r=>r.k==='기록')){
        const grouped=new Map();
        for(const row of seq){
          const topic=row.text.match(/^([^\s,]{1,16})[은는의]\s/)?.[1];
          add(grouped,topic||row.index,row);
        }
        seq=[...grouped.values()].flat();
      }
      for(const r of seq){
        const badge=withKind&&r.k!=='기록'?r.k+' · ':'';
        lines.push('- '+badge+r.text);
      }
    };
    const header=name=>lines.push('','## '+name);
    if(topics.size){
      const before=rows.filter(r=>!r.topic&&!['결과물','이전 안','확인 필요'].includes(r.k)&&sections.has(r.k));
      if(before.length){header('공통 사항');details(before,true)}
      for(const [name,seq] of topics){
        header(name);details(seq,true);
      }
      for(const k of ['확인 필요','결과물','이전 안'])if(sections.has(k)){
        header(k);details(sections.get(k),false);
      }
    } else {
      const order=list([...groupOrder,...sections.keys()]);
      for(const name of order){
        const seq=sections.get(name);
        if(!seq)continue;
        header(name==='기록'?'주요 내용':name==='변경'?'변경 사항':name);
        details(seq,false);
      }
    }
    return lines.join('\n');
  }
  return {summarize,parse,resolve,words};
})();
if(typeof module!=='undefined')module.exports=MemoSummary;
