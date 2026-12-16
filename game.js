const tiers=[
 ["Plankton",10,"#82909d"],["Too Clever",15,"#d9a52c"],["Schooler",30,"#51b9a7"],
 ["Rare",60,"#27b8ed"],["Deep Cut",85,"#9864dc"],["One in a Krillion",100,"#e9bd36"],["Invalid / Missed",0,"#dc4551"]
];
const $=id=>document.getElementById(id);
let questions=[],idx=0,score=0,results=[],seconds=30,timer=null,busy=false;
tiers.forEach(([name,pts,color])=>{const el=document.createElement("div");el.className="rarity";el.innerHTML=`<span class="dot" style="background:${color}"></span><span>${name}</span><b>${pts} pts</b>`;$("rarityGrid").append(el)});
$("file").addEventListener("change",()=>{$("filename").textContent=$("file").files[0]?.name||"Supported: TXT, Markdown, CSV, PDF, DOCX · 8 MB max"});
function show(id){["setup","loading","game","results"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
$("generate").onclick=async()=>{
 const f=$("file").files[0];$("setupError").textContent="";
 if(!f){$("setupError").textContent="Choose your notes file first.";return}
 const fd=new FormData();fd.append("notes",f);fd.append("count",$("count").value);
 show("loading");
 try{
  const res=await fetch("/api/generate",{method:"POST",body:fd});const data=await res.json();
  if(!res.ok)throw new Error(data.error||"Question generation failed.");
  questions=data.questions;idx=0;score=0;results=[];startQuestion();show("game");
 }catch(e){show("setup");$("setupError").textContent=e.message+" Check that the server and AI key are configured."}
};
function startQuestion(){
 clearInterval(timer);busy=false;
 if(idx>=questions.length){finish();return}
 seconds=30;$("qProgress").textContent=`QUESTION ${idx+1} / ${questions.length}`;
 $("score").textContent=score;$("progressBar").style.width=(idx/questions.length*100)+"%";
 const q=questions[idx];$("question").textContent=q.question;
 $("rarityTag").textContent=`${q.rarity.toUpperCase()} · ${q.points} PTS`;
 $("rarityTag").style.color=tiers.find(t=>t[0]===q.rarity)?.[2]||"#fff";
 $("rarityTag").style.borderColor=$("rarityTag").style.color;
 $("answer").value="";$("answer").disabled=false;$("submit").disabled=false;$("gameError").textContent="";
 updateTimer();$("answer").focus();
 timer=setInterval(()=>{seconds--;updateTimer();if(seconds<=0){clearInterval(timer);submitAnswer("",true)}},1000);
}
function updateTimer(){$("timer").textContent=seconds;$("timerBar").style.width=(seconds/30*100)+"%";$("timerBar").style.background=seconds<=8?"#dc4551":"#36b7c9"}
$("answerForm").addEventListener("submit",e=>{e.preventDefault();if(!busy)submitAnswer($("answer").value.trim(),false)});
async function submitAnswer(given,timeout){
 if(busy)return;busy=true;clearInterval(timer);$("answer").disabled=true;$("submit").disabled=true;
 const q=questions[idx];let correct=false;
 if(given&&!timeout){
  try{
   const res=await fetch("/api/check",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q.question,answer:q.answer,accepted_answers:q.accepted_answers,given})});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Answer check failed.");correct=!!data.correct;
  }catch(e){$("gameError").textContent="Could not check that answer: "+e.message;busy=false;$("answer").disabled=false;$("submit").disabled=false;return}
 }
 const earned=correct?q.points:0;score+=earned;
 results.push({question:q.question,answer:q.answer,rarity:q.rarity,points:q.points,given,correct,timeout,earned});
 $("score").textContent=score;idx++;
 setTimeout(startQuestion,250);
}
function finish(){
 show("results");$("finalScore").textContent=score;
 const max=questions.reduce((n,q)=>n+q.points,0);
 $("summary").textContent=`You earned ${score} points out of ${max} possible across ${questions.length} questions.`;
 $("review").replaceChildren();
 results.forEach((r,i)=>{
  const el=document.createElement("article");el.className="reviewitem";
  const color=tiers.find(t=>t[0]===r.rarity)?.[2]||"#fff";
  const badge=document.createElement("span");badge.className="badge";badge.style.background=color+"22";badge.style.color=color;badge.textContent=`${r.rarity} · ${r.points} PTS`;
  const q=document.createElement("div");q.className="reviewq";q.textContent=`${i+1}. ${r.question}`;
  const yours=document.createElement("div");yours.className="answerline";yours.textContent="Your answer: "+(r.given||"No answer");
  const correct=document.createElement("div");correct.className="answerline";correct.textContent="Correct answer: "+r.answer;
  const status=document.createElement("div");status.className=r.correct?"correct":"missed";status.style.fontWeight="800";status.style.fontSize="12px";status.style.marginTop="7px";status.textContent=r.correct?`✓ Correct · +${r.earned} points`:r.timeout?"TIME OUT · 0 points":"INCORRECT · 0 points";
  el.append(badge,q,yours,correct,status);$("review").append(el);
 });
}
$("again").onclick=()=>{show("setup");$("file").value="";$("filename").textContent="Supported: TXT, Markdown, CSV, PDF, DOCX · 8 MB max";$("setupError").textContent=""};
