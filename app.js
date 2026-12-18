'use strict';
const $ = id => document.getElementById(id);
const selected = new Set();
const models = {baseline: [], fair: []};
let bundle, results, ready = false, generation = 0;
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function setStatus(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}
function normalize(text) {return text.normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g, '');}
const typeLabels={1:'자연관광지',2:'역사·유적·종교',3:'문화시설',4:'거리·시장·쇼핑',5:'레저·스포츠',6:'테마시설',7:'산책로·둘레길',8:'축제·행사',13:'체험 관광지'};
const typeName=item=>typeLabels[item.type_code]||item.type_name;
const examples=[...document.querySelectorAll('[data-places]')];
const initialNames=['불국사','해운대해수욕장','설악산','첨성대','오죽헌','광안리해수욕장','대릉원','경포호','속초해수욕장','경주월드','석굴암'];
const views=['experience','evaluation','about'];
const siteTitle = document.title;
function showPage(){
  const hash=location.hash.slice(1);
  if(hash==='content'){$('content').focus();return;}
  const view=views.includes(hash)?hash:hash==='credits'?'about':'experience';
  for(const id of views) $(id).hidden=id!==view;
  for(const link of document.querySelectorAll('nav a')){
    if(link.hash==='#'+view)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.title = view === 'experience' ? siteTitle : $(view).querySelector('h1').textContent + ' | ' + siteTitle;
  closeChoices();
  if(hash==='credits'){
    $('credits').open=true;
    $('credits').scrollIntoView({block:'center'});
  }else window.scrollTo(0,0);
}
function closeChoices(){
  $('choices').hidden=true;
  $('browse').setAttribute('aria-expanded','false');
  $('browse').textContent='목록 보기';
}
function searchPlaces(){
  if(!ready)return;
  const query=normalize($('search').value),type=$('type-filter').value;
  const score=item=>{
    const name=normalize(item.name);
    if(query)return name===query?0:name.startsWith(query)?1:2;
    const i=initialNames.indexOf(item.name);
    return i<0?initialNames.length:i;
  };
  const matches=bundle.catalogue.filter(item=>(!type||String(item.type_code)===type)&&normalize(item.name).includes(query))
    .sort((a,b)=>score(a)-score(b)||a.name.localeCompare(b.name,'ko')||a.index-b.index);
  $('match-count').textContent=(query||type?'검색 결과 ':'전체 관광지 ')+count(matches.length)+'곳';
  $('choices').hidden=false;
  $('browse').setAttribute('aria-expanded','true');
  $('browse').textContent='목록 닫기';
  const list=$('search-results');
  list.replaceChildren();
  list.scrollTop=0;
  let shown=0;
  function more(){
    const next=matches.slice(shown,shown+40);
    for(const item of next){
      const chosen=selected.has(item.index);
      const button=el('button',undefined,'place-option');
      button.type='button';
      button.disabled=chosen;
      button.setAttribute('aria-label',item.name+(chosen?' 선택됨':' 선택'));
      button.append(el('strong',item.name),el('small',typeName(item)),el('span',chosen?'선택됨':'+','add'));
      button.addEventListener('click',()=>{
        selected.add(item.index);
        clearSearch();
        updateSelected();
        $('search').focus({preventScroll:true});
      });
      list.append(button);
    }
    shown+=next.length;
    if(shown<matches.length){
      const button=el('button','더 보기 ('+shown+' / '+count(matches.length)+')','more');
      button.type='button';
      button.onclick=()=>{
        const last=button.previousElementSibling;
        button.remove();more();last.nextElementSibling?.focus({preventScroll:true});
      };
      list.append(button);
    }
  }
  more();
  if(!matches.length)list.append(el('p','검색 결과가 없습니다. 관광지 이름이나 유형을 바꿔 보세요.','empty'));
}
function clearSearch(){
  closeChoices();
  $('search').value='';
  $('type-filter').value='';
}
function updateSelected(){
  generation++;
  $('selection').hidden=!selected.size;
  $('selected-count').textContent='선택 '+count(selected.size)+'곳';
  const list=$('selected-places');
  list.replaceChildren();
  for(const index of selected){
    const item=bundle.catalogue[index],chip=el('button',undefined,'chip');
    chip.type='button';
    chip.setAttribute('aria-label',item.name+' 선택 취소');
    chip.append(el('span',item.name),el('span','×'));
    chip.onclick=()=>{selected.delete(index);updateSelected();$('search').focus({preventScroll:true});};
    list.append(chip);
  }
  $('rankings').hidden=true;
  $('rank-body').replaceChildren();
  $('examples').hidden=!!selected.size;
  $('recommend').disabled=!ready||!selected.size;
  $('recommend').textContent='추천 비교하기';
  setStatus('');
}
function showRankings(before,after){
  const body=$('rank-body');
  body.replaceChildren();
  const typeCounts=new Map();
  const overlap=after.filter(index=>before.includes(index)).length;
  $('comparison-note').textContent=after.length?'공통 '+overlap+'곳 · 새로 진입 '+(after.length-overlap)+'곳':'추천할 수 있는 장소가 남아 있지 않습니다.';
  for(let rank=0;rank<before.length;rank++){
    const row=el('tr'),pos=el('th',String(rank+1));
    pos.scope='row';row.append(pos);
    [before[rank],after[rank]].forEach((index,arm)=>{
      const item=bundle.catalogue[index],cell=el('td'),info=el('div',undefined,'rec');
      const name=el('span');
      name.append(el('strong',item.name),el('small',typeName(item)));
      info.append(name);
      if(arm){
        const old=before.indexOf(index),change=old-rank;
        const label=old<0?'신규':change>0?'+'+change:change<0?'−'+Math.abs(change):'–';
        const delta=el('span',label,'movement '+(old<0?'new':change>0?'up':change<0?'down':'flat'));
        delta.title=old<0?'상위 10곳에 새로 진입':change?'기본 추천 '+(old+1)+'위':'순위 유지';
        delta.setAttribute('aria-label',delta.title);
        info.append(delta);
      }
      const totals=typeCounts.get(typeName(item))||[0,0];
      totals[arm]++;typeCounts.set(typeName(item),totals);
      cell.append(info);row.append(cell);
    });
    body.append(row);
  }
  $('type-body').replaceChildren();
  for(const [name,[a,b]] of typeCounts)$('type-body').append(tableRow(name,a+'곳',b+'곳'));
  $('rankings').hidden=false;
  $('rankings').querySelector('details').open=false;
}
async function recommend(){
  if(!ready||!selected.size)return;
  clearSearch();
  const version=++generation,input=[...selected];
  $('recommend').disabled=true;
  setStatus('추천 순위를 계산하고 있습니다.');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  if(version!==generation)return;
  try{
    const ranking=arm=>TravelInference.topK(TravelInference.scoreEnsemble(models[arm],input),input,10);
    showRankings(ranking('baseline'),ranking('fair'));
    setStatus('');
    if(!$('experience').hidden){
      $('comparison-title').focus({preventScroll:true});
      const top=$('selection').getBoundingClientRect().top;
      if(top>window.innerHeight*.42||top<0)$('selection').scrollIntoView({block:'start'});
    }
  }catch(error){setStatus(error.message||'추천 순위를 계산하지 못했습니다.',true);}
  finally{$('recommend').disabled=!selected.size;}
}
function number(value,digits=4){return Number.isFinite(value)?value.toFixed(digits):'산출 불가';}
function count(value){return Number.isFinite(value)?value.toLocaleString('ko-KR'):'확인 중';}
function tableRow(label,a,b){const row=el('tr');row.append(el('th',label),el('td',a),el('td',b));row.firstChild.scope='row';return row;}
function matchedArms(arms){
  if(!arms?.baseline||!arms?.fair)return false;
  for(const key of ['assigned','evaluated','F','M'])if(arms.baseline.counts?.[key]!==arms.fair.counts?.[key])throw Error('두 모델의 평가 대상이 일치하지 않습니다.');
  return true;
}
function clearEvaluation(message){
  $('metric-rows').replaceChildren();
  $('evaluation-cohort').textContent=message;
  $('evaluation-caveat').textContent='';
  $('details-table').replaceChildren();
}
function seedDescription(seeds){return seeds?.length?'모델별 '+seeds.length+'회 학습':'학습 횟수 미확인';}
function renderCV(support){
  const cv=results.cross_validation,tbody=$('cv-ratios');tbody.replaceChildren();
  const rows=[...cv.folds.map(f=>({label:`구간 ${f.fold+1}`,fold:f.fold,ratios:f.ratios?.[support],people:f.support_sizes?.[support]?.baseline?.counts?.evaluated})),{label:'평균',ratios:cv.mean_ratios?.[support],mean:true}];
  for(const value of rows){
    const row=el('tr',undefined,value.mean?'mean-row':String(value.fold)===$('eval-fold').value?'selected-fold':'');
    row.append(el('th',value.label));row.firstChild.scope='row';
    for(const key of ['NDCG@10','Recall@10','DEE@10'])row.append(el('td',number(value.ratios?.[key],3)));
    row.append(el('td',value.mean?'—':`${count(value.people)}명`));tbody.append(row);
  }
  $('cv-note').textContent=seedDescription(cv.ensemble_seeds)+'. 각 구간에서 기본 모델 값을 1로 두었습니다. DEE는 1 미만, NDCG와 Recall은 1 초과일 때 개선된 것입니다. 구간별 후보와 관광지 그룹이 달라 각 구간의 비율을 동일한 비중으로 평균했습니다.';
}
function renderEvaluation(){
  if(!results)return;
  const stage=$('eval-stage').value,support=$('eval-support').value,cvMode=stage==='cross_validation';
  $('fold-label').hidden=!cvMode;
  $('cv-summary').hidden=!cvMode;
  const data=results[stage];
  let block=data;
  let title='추천 성능과 편중';
  if(cvMode){
    if(!data?.folds?.length){clearEvaluation('교차검증 자료가 없습니다.');return;}
    renderCV(support);
    block=data.folds.find(f=>String(f.fold)===$('eval-fold').value)||data.folds[0];
    title='교차검증 '+(block.fold+1)+'구간';
    $('evaluation-provenance').textContent='학습 여행자를 다섯 구간으로 나눠 한 구간씩 평가했습니다. 구간 간 학습 자료는 일부 겹치며 결과는 모델 선택에 사용했습니다.';
  }else if(stage==='exploratory_followup_test'){
    $('evaluation-provenance').textContent='이전에 결과를 확인한 평가 자료를 다시 사용했습니다. 이번 모델 선택에는 쓰지 않았지만 새로운 독립 시험으로 볼 수 없습니다.';
  }else{
    $('evaluation-provenance').textContent='설정을 조정하고 모델을 선택할 때 사용한 자료입니다.';
  }
  $('evaluation-detail-title').textContent=title;
  const arms=block?.support_sizes?.[support];
  if(!matchedArms(arms)){clearEvaluation('이 조건의 비교 자료가 없습니다.');return;}
  const base=arms.baseline,fair=arms.fair,rows=$('metric-rows');
  rows.replaceChildren();
  const c=base.counts;
  $('evaluation-cohort').textContent='전체 '+count(c.assigned)+'명 중 '+count(c.evaluated)+'명 평가 (여성 '+count(c.F)+'명, 남성 '+count(c.M)+'명)';
  $('evaluation-cohort').append(el('span',seedDescription(block.ensemble_seeds),'repeats'));
  for(const [key,label,digits] of [['NDCG@10','순위 적합도',4],['Recall@10','만족한 장소를 찾은 비율',4],['DEE@10','추천 편중',6]]){
    const down=key==='DEE@10';
    const [a,b]=[base,fair].map(model=>down?model.dee:model.utility?.[key]);
    const row=tableRow(label,number(a,digits),number(b,digits));
    row.firstChild.append(el('small',key+' · '+(down?'낮을수록 좋음':'높을수록 좋음')));
    const valid=Number.isFinite(a)&&Number.isFinite(b);
    const delta=valid&&a!==0?(b-a)/Math.abs(a)*100:null;
    const display=valid&&a===b?'변화 없음':delta===null?'산출 불가':(delta>0?'+':'−')+Math.abs(delta).toFixed(1)+'%';
    row.append(el('td',display,delta===0||delta===null?'':(down?b<a:b>a)?'gain':'loss'));
    rows.append(row);
  }
  const l1a=base.type_exposure_l1,l1b=fair.type_exposure_l1;
  $('evaluation-caveat').textContent='유형별 성별 노출 격차는 기본 추천 '+number(l1a)+', 조정 후 '+number(l1b)+'입니다. 추천 편중(DEE)과는 다르게 변할 수 있습니다.';
  const tbody=$('details-table');tbody.replaceChildren();
  for(const gender of['F','M'])for(const key of['NDCG@10','Recall@10'])tbody.append(tableRow(`${gender==='F'?'여성':'남성'} ${key}`,number(base.gender_means?.[gender]?.[key]),number(fair.gender_means?.[gender]?.[key])));
  tbody.append(tableRow('관광지 유형별 성별 노출 격차',number(l1a),number(l1b)));
  const genderGap=arm=>{const f=arm.gender_means?.F?.['Recall@10'],m=arm.gender_means?.M?.['Recall@10'];return Number.isFinite(f)&&Number.isFinite(m)?Math.abs(f-m):null;};
  tbody.append(tableRow('성별 Recall@10 차이',number(genderGap(base)),number(genderGap(fair))));
  tbody.append(tableRow('추천에 등장한 장소의 비율',number(base.catalogue_coverage),number(fair.catalogue_coverage)));
}
function safeRenderEvaluation(){try{renderEvaluation();}catch(error){clearEvaluation(error.message||'평가 자료를 표시하지 못했습니다.');}}
function validateResults(value){
  const qualification=value?.qualification;
  if(qualification?.status!=='exploratory_demo_candidate'||qualification.original_policy_passed!==false||
     JSON.stringify(qualification.failed_criteria)!==JSON.stringify(['primary_bootstrap_q95'])||
     qualification.cv_gates_passed!==true||qualification.point_estimate_gates_passed!==true||qualification.seed_requirement_passed!==true)
    throw Error('탐색적 후보의 기준 미통과 내역을 확인할 수 없습니다.');
  if(!Number.isFinite(qualification.bootstrap?.q95_change)||qualification.bootstrap.q95_change<0)
    throw Error('통계적 불확실성 내역과 후보 구분이 일치하지 않습니다.');
  if(value?.schema_version!==2||!value.selection_sha256||!value.development_validation?.support_sizes)throw Error('새 비교 결과의 자료 형식을 확인할 수 없습니다.');
  for(const key of['development_validation','cross_validation'])if(value[key]?.used_for_selection!==true||value[key]?.independent_confirmation!==false)throw Error('모델 선택 자료의 구분을 확인할 수 없습니다.');
  const test=value.exploratory_followup_test;
  if(test&&(test.used_for_selection!==false||test.previously_inspected!==true||test.independent_confirmation!==false))throw Error('후속 평가 자료의 구분을 확인할 수 없습니다.');
  return value;
}
function validateBundleAgainstResults(){
  if(!bundle||!results)return;
  if(results.selection_sha256!==bundle.selection_sha256)throw Error('모델과 평가 결과의 버전이 다릅니다.');
  if(bundle.selection_type!=='exploratory_demo_candidate'||bundle.original_policy_passed!==false)throw Error('모델의 탐색적 시연 상태를 확인할 수 없습니다.');
  for(const arm of['baseline','fair']){
    const seeds=bundle.arms[arm].members.map(member=>member.seed);
    if(JSON.stringify(seeds)!==JSON.stringify(results.ensemble_seeds)||seeds.length!==results.models_per_arm[arm])throw Error('모델과 평가 결과의 학습 반복 구성이 다릅니다.');
  }
}
function showDataSummary(){
  const c=results.counts,s=results.split,p=results.development_validation.support_sizes['1'].baseline.counts;
  const bootstrap=results.qualification.bootstrap,interval=bootstrap.paired_change_percentile_95_interval;
  $('qualification-note').textContent='주요 검증 조건(1곳 입력, '+count(p.evaluated)+'명)에서 추천 편중은 감소했습니다. 다만 감소 폭의 불확실성이 커서 사전에 정한 통계 기준을 충족하지 못했습니다. 다른 여행자에게도 같은 효과가 나타날지는 추가 검증이 필요합니다.';
  $('qualification-detail').textContent='모델 선택 후 동일한 검증 여행자를 성별로 나누어 '+count(bootstrap.repetitions)+'회 복원 추출했습니다. DEE 변화량(조정 후 값에서 기본값을 뺀 차이)의 95% 구간은 '+interval.map(v=>number(v,6)).join(' ~ ')+'입니다. 단측 95% 상한은 '+number(bootstrap.q95_change,6)+'으로, 기준인 0 미만에 들지 못했습니다. 이 방법은 여러 설정 중 하나를 고르는 과정에서 생긴 편향을 보정하지 않습니다.';
  $('data-counts').textContent='실제 학습에 사용한 자료는 여행자 '+count(c.active_training_users)+'명의 선호 기록 '+count(c.training_positive_pairs)+'건입니다. 추천 대상은 관광지 '+count(c.items)+'곳입니다.';
  $('split-note').textContent='여행자를 학습용 '+count(s.train)+'명, 검증용 '+count(s.validation)+'명, 평가용 '+count(s.test)+'명으로 나눴습니다. 교차검증은 학습용 여행자만 대상으로 했습니다.';
  $('ensemble-note').textContent='각 모델은 '+count(results.ensemble_seeds.length)+'번씩 학습한 뒤 추천 점수를 평균했습니다.';
  $('coverage-note').textContent='입력할 만한 방문 기록과 이후 만족한 장소가 모두 있는 여행자만 평가했습니다. 예를 들어 검증 자료에서 한 곳을 입력하는 조건을 충족한 사람은 '+count(p.assigned)+'명 중 '+count(p.evaluated)+'명입니다.';
}
async function loadResults(){
  try{
    const response=await fetch('./results.json');if(!response.ok)throw Error('비교 결과가 아직 연결되지 않았습니다. 수치를 임의로 표시하지 않습니다.');
    const candidate=validateResults(await response.json());results=candidate;
    validateBundleAgainstResults();
    const select=$('eval-fold');select.replaceChildren();
    for(const fold of results.cross_validation?.folds||[]){const option=el('option',`구간 ${fold.fold+1}`);option.value=fold.fold;select.append(option);}
    showDataSummary();safeRenderEvaluation();renderGroups();
  }catch(error){results=undefined;ready=false;$('recommend').disabled=true;clearEvaluation(error.message);}
}
function renderGroups(){
  if(!results||!bundle)return;
  const node=$('group-description');
  node.replaceChildren();
  for(const group of [0,1]){
    const names=results.groups.type_statistics.filter(x=>x.item_group===group).map(x=>typeLabels[x.type_code]).join(', ');
    const line=el('p');
    line.append(el('strong',group?'B그룹　':'A그룹　'),names);
    node.append(line);
  }
  node.append(el('p','학습 자료에서 만족도가 4점 이상인 방문을 성별로 나눠 유형별 비중을 구했습니다. 남성 쪽에서 비중이 더 큰 유형은 A, 여성 쪽에서 더 큰 유형은 B로 묶었습니다. 관측된 차이를 고정적인 취향으로 해석할 수는 없습니다. 교차검증은 구간마다 분류를 다시 계산했습니다.'));
}
async function loadModels(){
  try{
    const response=await fetch('./bundle.json');if(!response.ok)throw Error('추천 모델이 아직 연결되지 않았습니다.');
    bundle=await response.json();if(bundle.schema_version!==1||!bundle.catalogue?.length)throw Error('모델 자료 형식을 확인할 수 없어요.');
    validateBundleAgainstResults();
    if(!results)throw Error('같은 버전의 비교 결과가 연결되어야 추천을 시작할 수 있습니다.');
    for(const arm of ['baseline','fair'])if(!bundle.arms?.[arm]?.members?.length)throw Error('모델 목록을 확인할 수 없습니다.');
    const members=['baseline','fair'].flatMap(arm=>bundle.arms[arm].members.map(member=>({arm,member})));
    const total=members.reduce((n,row)=>n+row.member.byte_length,0);let loaded=0;
    // Keep member ordering identical to the frozen evaluator.
    for(const {arm,member} of members){
      const response=await fetch(member.weights_file);if(!response.ok)throw Error('모델을 불러오지 못했습니다. 새로고침해 주세요.');
      const bytes=await response.arrayBuffer();if(!globalThis.crypto?.subtle)throw Error('HTTPS 또는 localhost에서 열어 주세요.');
      const digest=await crypto.subtle.digest('SHA-256',bytes),hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
      if(hash!==member.sha256)throw Error('모델 파일 검증에 실패했습니다. 새로고침해 주세요.');
      models[arm].push(TravelInference.attach(member,bytes));loaded+=bytes.byteLength;
      $('load-progress').value=100*loaded/total;setStatus(`추천 모델을 불러오는 중 ${Math.round(100*loaded/total)}%`);
    }
    const types=new Map(bundle.catalogue.map(item=>[item.type_code,typeName(item)]));
    [...types].sort((a,b)=>a[0]-b[0]).forEach(([code,name])=>{const option=el('option',name);option.value=code;$('type-filter').append(option);});
    for(const button of examples){
      const entries=button.dataset.places.split('|').map(name=>bundle.catalogue.find(item=>item.name===name));
      if(!entries.every(Boolean)){button.hidden=true;continue;}
      button.disabled=false;
      button.addEventListener('click',()=>{
        selected.clear();
        entries.forEach(item=>selected.add(item.index));
        updateSelected();
        recommend();
      });
    }
    ready=true;
    for(const id of ['search','type-filter','browse'])$(id).disabled=false;
    $('search').placeholder=count(bundle.catalogue.length)+'곳 중 이름 검색';
    $('load-progress').hidden=true;
    updateSelected();
    renderGroups();
  }catch(error){$('load-progress').hidden=true;setStatus(error.message||'추천 모델을 불러오지 못했습니다.',true);}
}
$('search').addEventListener('input',searchPlaces);
$('search').addEventListener('click',searchPlaces);
$('browse').onclick=()=>{$('choices').hidden?searchPlaces():closeChoices();};
$('close-search').onclick=()=>{closeChoices();$('search').focus({preventScroll:true});};
$('type-filter').addEventListener('change',searchPlaces);
$('picker').addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'){
    event.preventDefault();closeChoices();$('search').focus();return;
  }
  if(event.target===$('search')&&event.key==='Enter'){
    event.preventDefault();
    if($('choices').hidden)searchPlaces();
    else $('search-results').querySelector('button:not(:disabled)')?.click();
    return;
  }
  if(!['ArrowUp','ArrowDown'].includes(event.key)||event.target===$('type-filter'))return;
  event.preventDefault();
  if($('choices').hidden)searchPlaces();
  const options=[...$('search-results').querySelectorAll('button:not(:disabled)')];
  const index=options.indexOf(event.target)+(event.key==='ArrowDown'?1:-1);
  if(index<0)$('search').focus();else options[index]?.focus();
});
for(const evt of ['pointerdown','focusin'])document.addEventListener(evt,event=>{if(!$('picker').contains(event.target))closeChoices();});
$('clear').addEventListener('click',()=>{selected.clear();clearSearch();updateSelected();$('search').focus({preventScroll:true});});
$('recommend').addEventListener('click',recommend);
for(const id of ['eval-support','eval-stage','eval-fold'])$(id).addEventListener('change',safeRenderEvaluation);
window.addEventListener('hashchange',showPage);
async function initialize(){
  showPage();
  await loadResults();
  if(results)await loadModels();
  else{$('load-progress').hidden=true;setStatus('평가 자료를 불러오지 못했습니다. 새로고침해 주세요.',true);}
}
initialize();
