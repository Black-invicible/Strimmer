import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Award, CheckCircle2, Gamepad2, RotateCcw, Trophy } from "lucide-react";
import "./GamesPage.css";

const QUESTIONS = [
{q:"Who built the ark?",a:["Moses","Noah","Abraham","David"],correct:1,ref:"Genesis 6"},
{q:"What is the first book of the Bible?",a:["Exodus","Psalms","Genesis","Matthew"],correct:2,ref:"Genesis 1"},
{q:"Who defeated Goliath?",a:["Saul","Jonathan","David","Solomon"],correct:2,ref:"1 Samuel 17"},
{q:"Where was Jesus born?",a:["Nazareth","Bethlehem","Jerusalem","Capernaum"],correct:1,ref:"Matthew 2:1"},
{q:"How many disciples did Jesus choose?",a:["10","11","12","13"],correct:2,ref:"Luke 6:13"},
{q:"Who was swallowed by a great fish?",a:["Jonah","Job","Peter","Elijah"],correct:0,ref:"Jonah 1:17"},
{q:"What did God create on the first day?",a:["Animals","Light","The sun","People"],correct:1,ref:"Genesis 1:3–5"},
{q:"Which disciple denied Jesus three times?",a:["John","Thomas","Peter","Andrew"],correct:2,ref:"Luke 22:54–62"},
{q:"What is the last book of the Bible?",a:["Jude","Revelation","Acts","Malachi"],correct:1,ref:"Revelation 1:1"},
{q:"Who received the Ten Commandments?",a:["Aaron","Joshua","Moses","Isaiah"],correct:2,ref:"Exodus 20"}
];

export function GamesPage() {
 const [index,setIndex]=useState(0); const [answers,setAnswers]=useState<number[]>([]); const [finished,setFinished]=useState(false);
 const score=answers.reduce((total,answer,i)=>total+(answer===QUESTIONS[i].correct?1:0),0);
 function choose(answer:number){if(answers[index]!==undefined)return;const next=[...answers,answer];setAnswers(next);if(next.length===QUESTIONS.length)setFinished(true);else setIndex(index+1);}
 function restart(){setIndex(0);setAnswers([]);setFinished(false);}
 return <main className="games-page"><header><Link to="/features"><ArrowLeft size={17}/> All features</Link><div className="games-brand"><Gamepad2 size={24}/><span>STRIMMER GAMES</span></div><h1>Play. Learn. Grow.</h1><p>Fun experiences built into Strimmer.</p></header><section className="games-card"><div className="games-card-icon"><Award size={25}/></div><span className="games-kicker">KNOWLEDGE CHALLENGE</span><h2>Strimmer Bible Quiz</h2><p>Test your Bible knowledge, learn Scripture and track your score.</p><div className="games-stats"><span><Trophy size={15}/> 10 questions</span><span>Old & New Testament</span></div>{!finished?<><div className="games-progress"><span style={{width:((index)/QUESTIONS.length*100)+"%"}}/></div><div className="games-question-count">QUESTION {index+1} OF {QUESTIONS.length}</div><h3>{QUESTIONS[index].q}</h3><div className="games-answers">{QUESTIONS[index].a.map((answer,i)=><button type="button" key={answer} className={answers[index]===i?"chosen":""} onClick={()=>choose(i)}>{String.fromCharCode(65+i)}. {answer}</button>)}</div>{answers[index]!==undefined&&<p className="games-feedback"><CheckCircle2 size={16}/>{answers[index]===QUESTIONS[index].correct?"Correct!":"Not quite."} Read {QUESTIONS[index].ref}.</p>}</>:<div className="games-result"><Trophy size={42}/><h2>{score} / {QUESTIONS.length}</h2><p>{score>=8?"Excellent Bible knowledge!":score>=5?"Good work. Keep reading and growing.":"Keep learning. Every chapter is a new opportunity."}</p><button type="button" onClick={restart}><RotateCcw size={16}/> Play again</button></div>}</section><Link className="games-bible-link" to="/bible"><BookOpenTextIcon/> Open Strimmer Bible</Link></main>;
}
function BookOpenTextIcon(){return <Award size={16}/>;}
