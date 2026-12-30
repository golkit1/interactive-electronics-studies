// The homework exercises on the big system. Every view = one patch: modules, cables, knobs, model, scope lanes, texts.
{
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),TAU=2*Math.PI;
const E=s=>s.replace(/`([^`]+)`/g,'<span class="en">$1</span>');       // `x` = left-to-right English

// ---------- PEG model ----------
const factor=i=>i>=0?i+1:1/(1-i),divName=i=>i===0?'=':i>0?'x'+(i+1):'/'+(1-i);
const CVDIV=7/5;                                          // assumption: 5V moves Div from "=" to x8; the full range is 10V (manual p.1, p.9)
function curveRF(c){if(Math.abs(c)<=4)return[c/4,c/4];return c<0?[-1,-1+(-4-c)/2]:[1,1-(c-4)/2]}
function shape(x,r){if(!r)return x;const y=r<0?x*x*x*x:1-Math.pow(1-x,4),a=Math.abs(r);return(1-a)*x+a*y}
let P={};
// c = 'r' | 'b'. st: 0 rest, 1 rise, 2 fall
function chan(c){return{st:0,ph:0,lvl:0,rf:[0,0],n:0,idx:0,T:1,sk:0,
  go(){this.st=1;this.rf=curveRF(P[c+'Cu']);this.n++},
  step(dt,cvDiv=0,cvSk=0,gate=0){
    this.idx=clamp(Math.round(P[c+'D']+cvDiv*CVDIV),-7,7);this.T=P[c+'P']/factor(this.idx);this.sk=clamp(P[c+'Sk']+cvSk/10,0,1);
    if(this.st===0&&(P[c+'Cy']||gate))this.go();
    if(this.st===1){this.ph+=dt/Math.max(1e-5,this.T*(1-this.sk));if(this.ph>=1){this.ph=1;this.st=2;this.rf=curveRF(P[c+'Cu'])}}
    else if(this.st===2){this.ph-=dt/Math.max(2e-4,this.T*this.sk);if(this.ph<=0){this.ph=0;this.st=0;if(P[c+'Cy']||gate)this.go()}}
    this.lvl=this.st?shape(this.ph,this.rf[this.st-1]):0},
  env(){return(10*this.lvl-(P[c+'Bi']?5:0))*P[c+'Sc']},   // ENV out, volts
  eor(){return this.st===2?1:0},eof(){return this.st===2?0:1}}}

// ---------- the other modules ----------
const hz=v=>27.5*Math.pow(2,v*8),un=f=>Math.log2(f/27.5)/8; // Z3000 Frequency knob, 27.5 Hz .. 7 kHz
const vca=(volts,g=1,q=1)=>{const c=clamp(volts/5*g,0,1);return q*c+(1-q)*(Math.exp(5*c)-1)/(Math.exp(5)-1)};
const wave=(p,w)=>{p-=Math.floor(p);return w==='sine'?Math.sin(TAU*p):w==='tri'?(p<.25?4*p:p<.75?2-4*p:4*p-4):1-2*p};
const fold=(x,f,inj)=>Math.sin(Math.PI/2*((1+6*f)*x+2.4*inj));
const smooth=ms=>{let y=0;return(x,dt)=>y+=(x-y)*(1-Math.exp(-dt/(ms/1000)))};
const FMAX=1.5;                                           // assumption: Linear FM with the knob at max swings the pitch by 1.5 x the frequency
function voice(){return{p:0,step(dt,f){this.p=(this.p+Math.max(0,f)*dt)%1;return this.p}}}

// ---------- formats and knobs ----------
const pct=v=>Math.round(v*100)+'%',secs=t=>t<1?Math.round(t*1000)+' ms':t.toFixed(2)+' s';
const cur=v=>{v=Math.round(v);return v===0?'Linear':v===-4?'Expo':v===4?'Log':v<-4?'Expo rise':v>4?'Log rise':v<0?'→ Expo':'→ Log'};
const resp=v=>v>.98?'Linear':v<.02?'Expo':'Expo '+pct(1-v),volt=v=>(v>0?'+':'')+(v*10).toFixed(1)+' V',hzF=v=>{const f=hz(v);return f<1000?Math.round(f)+' Hz':(f/1000).toFixed(2)+' kHz'};
// key: [label, min, max, format, integer step, panel position]
const K={
 rD:['Div/Mult',-7,7,v=>divName(Math.round(v)),1,[100,318]],rSk:['Skew',0,1,pct,0,[286,454]],rCu:['Curve',-8,8,cur,1,[318,646]],rSc:['Scale',-1,1,volt,0,[100,512]],
 bD:['Div/Mult',-7,7,v=>divName(Math.round(v)),1,[761,318]],bSk:['Skew',0,1,pct,0,[576,454]],bCu:['Curve',-8,8,cur,1,[545,646]],bSc:['Scale',-1,1,volt,0,[763,512]],
 f1:['Frequency',0,1,hzF],f2:['Frequency',0,1,hzF],fm:['FM',0,1,pct],fm2:['FM',0,1,pct],
 g1:['ch1 Gain',0,1,pct],q1:['ch1 Response',0,1,resp],g2:['ch2 Gain',0,1,pct],q2:['ch2 Response',0,1,resp],g3:['ch3 Gain',0,1,pct],
 s1:['red Scale',0,2,v=>'×'+v.toFixed(2)],s2:['yellow Scale',0,2,v=>'×'+v.toFixed(2)],
 fo:['Fold',0,1,pct],inj:['Inject',-1,1,v=>(v>0?'+':'')+pct(v)],fa:['Fold Atten',0,1,pct],
 clk:['Speed',0,1,v=>wHz(v).toFixed(1)+' Hz'],ego:['Ego / Id',0,1,pct],jit:['Speed CV',0,1,pct]};
const wHz=v=>.5*Math.pow(2,v*6);
for(let i=0;i<8;i++){K['A'+i]=['A'+(i+1),0,5,v=>v.toFixed(1)+'V'];K['B'+i]=['B'+(i+1),0,5,v=>v.toFixed(1)+'V']}
const BASE={rP:1,rD:0,rSk:.97,rCu:0,rSc:1,rCy:0,rBi:0,bP:1,bD:0,bSk:.97,bCu:0,bSc:1,bCy:0,bBi:0,g1:1,q1:1,g2:1,q2:1,g3:1,f1:un(220),f2:un(220),w1:'sine',fm:0};

// ---------- panel jacks ----------
const PJ={rQ:[290,220,'red QNT in'],rA:[360,322,'red Async in'],bQ:[570,220,'blue QNT in'],bA:[500,322,'blue Async in'],
 rE:[141,745,'red ENV out'],bE:[717,745,'blue ENV out'],r5:[81,842,'red +5V ENV out'],b5:[781,842,'blue +5V ENV out'],rEOR:[205,842,'red EOR out'],rEOF:[330,842,'red EOF out'],bEOF:[530,842,'blue EOF out'],
 OR:[430,898,'OR out'],rDiv:[81,950,'red Div CV in'],rSkC:[205,950,'red Skew CV in'],bDiv:[781,950,'blue Div CV in'],bSkC:[655,950,'blue Skew CV in']};
const COL={g:'#1fae4a',y:'#f2b705',o:'#ff7a1a',v:'#6c5fd6',p:'#ff4fa0',t:'#12b5a5',b:'#3d8fd1',k:'#8a8d92',r:'#e2553a'};
// module: [id, title, picture, inputs {jack:label}, outputs]
const Z=(id,n,i,o)=>[id,'Z3000'+n,'img/z3000.jpg',i,o],MIX=['mix','Main mixer','',{i:'in'},{}],SER=['ser','Serge sequencer','img/serge_seq.jpg',{},{aep:'AEP'}];
const VE=n=>{const i={},o={};for(let c=1;c<=n;c++){i['i'+c]='ch'+c+' in';i['c'+c]='ch'+c+' CV';o['o'+c]='ch'+c+' out'}return['ve','Veils','img/veils.jpg',i,o]};
const FO=['fo','Fold Processor','',{i:'IN 1',cv:'Fold CV'},{o:'OUT'}],SUM=['s','Frap Tools 321','',{a:'red in',b:'yellow in'},{o:'Sum out'}];
const WOG=(i,o)=>['w','Wogglebug','',i,o];
const cR=(...k)=>({h:'PEG red',c:'red',k:k.length?k:['rD','rSk','rCu','rSc'],s:['rP','rCy','rBi']}),cB=(...k)=>({h:'PEG blue',c:'blue',k:k.length?k:['bD','bSk','bCu','bSc'],s:['bP','bCy','bBi']});
const card=(h,k,s)=>({h,k,s});
const LR=(l,k='r',o)=>({l,k,c:'#ff7a5c',f:1,ov:o}),LB=(l,k='b',o)=>({l,k,c:'#6fc3f5',f:1,ov:o}),LO=(l,k='o',o={})=>({l,k,c:'#7cf5ad',f:1,...o});
const SIM='`Div CV` ו־`Skew CV`: לפי המדריך `10V` מכסים את כל הטווח של הכפתור, וזה מה שהדף מניח.';

// ---------- the views ----------
const subModel=()=>{const a=voice(),b=voice();return{a,b,trig(){},
  step(dt){a.step(dt,hz(P.f1));b.step(dt,hz(P.f2));const y=P.s1*(P.n1?-1:1)*wave(a.p,P.wa)+P.s2*(P.n2?-1:1)*this.B(a.p,b.p);return clamp(y*.22,-1,1)},
  B:(pa,pb)=>P.src==='z2'?wave(pb,'sine'):wave(pa,P.src),snap(){return{}}}};
const srcName={sine:'Sine',tri:'Triangle',saw:'Saw'};
const V={
sub1:{name:'באודיו',ex:'נסו לחסר סיגנל אחד מסיגנל אחר, באודיו וגם בקונטרול. נסו להפוך את תפקידי המחסר והמחוסר. נסו לחסר שתי תצורות גל שונות של אותו סיגנל. מה קיבלתן?',
 idea:'את החיסור עושה ה־`Frap Tools 321`: הופכים בו את הפאזה של סיגנל אחד, ומחברים. ה־`PEG` לא משתתף.',
 peg:0,run:1,wave:1,def:{f1:un(220),f2:un(221.2),s1:1,s2:1,n1:0,n2:1,wa:'sine',src:'z2'},make:subModel,
 mods:()=>P.src==='z2'?[Z('z1',' 1',{},{o:srcName[P.wa]}),Z('z2',' 2',{},{o:'Sine'}),SUM,MIX]:[Z('z1','',{},{o:srcName[P.wa],o2:srcName[P.src]+' '}),SUM,MIX],
 cab:()=>[['z1.o','s.a','r'],[P.src==='z2'?'z2.o':'z1.o2','s.b','y'],['s.o','mix.i','v']],
 cards:()=>[card('Frap Tools 321',['s1','s2'],['n1','n2']),card('Z3000 1',['f1']),...(P.src==='z2'?[card('Z3000 2',['f2'])]:[])],
 presets:[['סיגנל פחות עצמו',{wa:'sine',src:'sine',s1:1,s2:1}],['כמעט אותו תדר',{wa:'sine',src:'z2',f1:un(220),f2:un(221.2),s1:1,s2:1}],['שני תדרים',{wa:'sine',src:'z2',f1:un(220),f2:un(330),s1:1,s2:1}],['משולש פחות סינוס',{wa:'tri',src:'sine',s1:1,s2:.81}],['מסור פחות משולש',{wa:'saw',src:'tri',s1:1,s2:1}],['⇄ להחליף תפקידים',()=>{const a=P.n1;P.n1=P.n2;P.n2=a}]],
 read:[['החישוב',()=>(P.n1?'−':'')+'A '+(P.n2?'−':'+')+' B'],['הפרש התדרים',()=>P.src==='z2'?Math.abs(hz(P.f1)-hz(P.f2)).toFixed(1)+' Hz':'0 Hz']],
 how:['ה־`321` מחבר את שלושת הערוצים שלו ליציאת ה־`Sum`. מתג הפאזה הופך ערוץ אחד, ולכן `A + (−B) = A − B`.','סיגנל פחות עצמו הוא שקט.','שני תדרים כמעט זהים נותנים פעימות, בקצב ההפרש ביניהם.','שתי צורות גל של אותו `Z3000`: היסוד נמחק, ונשאר רק ההבדל בין הצורות.','כשמחליפים תפקידים הגל מתהפך, והאוזן לא שומעת הבדל.'],
 tr:['סובבו לאט את ה־`Scale` הצהוב בזמן "משולש פחות סינוס", וחפשו את הנקודה שבה הצליל הכי דק.','קרבו את שני התדרים עד שהפעימות נעשות איטיות מאוד.'],
 asm:'במתגי ה־`Offset` של ה־`321` צריך לוודא שאין מתח נוסף. "משולש פחות סינוס" מניח ששתי היציאות של ה־`Z3000` באותה פאזה ובאותה עוצמה. אם לא, מחפשים את המינימום באוזן.',small:'maths-lesson8-homework.html'},
sub2:{name:'בקונטרול',idea:'שתי מעטפות של ה־`PEG` נכנסות ל־`321`, אחת מהן הפוכה, וההפרש ביניהן מנגן את הגובה.',
 both:1,run:1,W:8,def:{rP:3,rSk:.5,rCy:1,rSc:.2,bP:.8,bSk:.97,bCy:1,bSc:.2,f1:un(220),s1:1,s2:1,n1:0,n2:1},
 make(){const r=chan('r'),b=chan('b'),z=voice();return{r,b,trig(){},d:0,step(dt){r.step(dt);b.step(dt);this.d=P.s1*(P.n1?-1:1)*r.env()+P.s2*(P.n2?-1:1)*b.env();return .3*Math.sin(TAU*z.step(dt,hz(P.f1)*Math.pow(2,clamp(this.d,-3,4))))},
  snap(){return{r:r.env(),b:P.s2*(P.n2?-1:1)*b.env(),d:this.d}}}},
 mods:()=>[SUM,Z('z1','',{v:'1V/Oct'},{o:'Sine'}),MIX],cab:()=>[['p.rE','s.a','r','r5v'],['p.bE','s.b','b'],['s.o','z1.v','y'],['z1.o','mix.i','k']],
 cards:()=>[cR(),cB(),card('Frap Tools 321',['s1','s2'],['n1','n2']),card('Z3000',['f1'])],
 presets:[['איטי פחות מהיר',{rP:3,rSk:.5,bP:.8,bSk:.97}],['אותה צורה, אותו קצב',{rP:2,rSk:.5,bP:2,bSk:.5}],['⇄ להחליף תפקידים',()=>{const a=P.n1;P.n1=P.n2;P.n2=a}]],
 lanes:[{l:'PEG red',k:'r',c:'#ff7a5c',f:1,lo:-3,hi:3},{l:'PEG blue, אחרי ההיפוך',k:'b',c:'#6fc3f5',f:1,lo:-3,hi:3},{l:'Sum → 1V/Oct',k:'d',c:'#f2c53d',lo:-3,hi:3}],
 read:[['Sum עכשיו',s=>s?s.d.toFixed(1)+' V':'–']],
 how:['שני הערוצים ב־`Cycle`, כל אחד בקצב שלו. ה־`Scale` של שניהם נמוך, `2V`, כדי שהגובה לא יזוז יותר משתי אוקטבות.','כשהמעטפת הכחולה עולה, ההפרש צונח. הקצבים שונים, אז המנגינה משתנה ממחזור למחזור.','כשמחליפים תפקידים מקבלים מראה של המנגינה. כאן, בניגוד לאודיו, שומעים את ההבדל.','יציאת ה־`OR` של ה־`PEG` לא מחליפה את ה־`321`: היא בוחרת את הגבוה מבין שני הערוצים, ולא מחברת.'],
 tr:['במקום המתג ב־`321`, סובבו את `Scale` הכחול שמאלה. גם זה הופך את המעטפת.','הקישו את אותו `Ping` לשני הערוצים והשוו את ה־`Skew`. כמה מהמנגינה נשאר?'],
 asm:'במתגי ה־`Offset` של ה־`321` צריך לוודא שאין מתח נוסף.',small:'maths-lesson8-homework.html'},
drum1:{name:'ידני',ex:'הרכיבו פאצ\' שעובר בהדרגה מסאונד פרקסיבי לסאונד עם מתקף הדרגתי. עשו את המעבר ראשית בצורה ידנית ולאחר מכן הוסיפו שליטה אוטומטית על מידת הפרקסיביות.',
 idea:'כפתור אחד, `Skew`: עד הסוף ימינה זה תוף, שמאלה זה כינור.',W:1.6,def:{rP:1,rSk:.99,rCu:-2,f1:un(165),w1:'saw'},
 make(){const r=chan('r'),z=voice(),k=smooth(.6);return{r,trig(){r.ph=0;r.go()},step(dt){r.step(dt);return .4*wave(z.step(dt,hz(P.f1)),P.w1)*k(vca(5*r.lvl,P.g1,P.q1),dt)},snap(){return{r:r.lvl,sk:r.sk}}}},
 mods:()=>[SER,Z('z1','',{},{o:srcName[P.w1]}),VE(1),MIX],cab:()=>[['ser.aep','p.rA','g'],['p.r5','ve.c1','o','r'],['z1.o','ve.i1','k'],['ve.o1','mix.i','k']],
 cards:()=>[cR('rD','rSk','rCu'),card('Veils',['g1','q1']),card('Z3000',['f1'])],presets:[['תוף',{rSk:.99}],['מרוט',{rSk:.93}],['קשת',{rSk:.3}]],opts:[['w1','Z3000',[['sine','Sine'],['tri','Triangle'],['saw','Saw']]]],
 lanes:[LR('PEG red · המעטפת')],read:[['מתקף',()=>secs(P.rP/factor(Math.round(P.rD))*(1-P.rSk))],['דעיכה',()=>secs(P.rP/factor(Math.round(P.rD))*P.rSk)]],
 how:['טריגר מה־`AEP` מפעיל מעטפת אחת, והיא פותחת את ה־`Veils`.','ה־`Skew` מחלק את זמן המעטפת בין העלייה לירידה. מתקף אפסי נשמע כמו מכה, ומתקף ארוך נשמע כמו קשת.','ההבדל מ־`Maths`: שם מאריכים את ה־`Rise` והתו כולו מתארך. ב־`PEG` אורך התו קבוע, וכשהמתקף גדל הדעיכה קטנה.'],
 tr:['לחצו על הטריגר שוב ושוב וסובבו את ה־`Skew` לאט. איפה התוף מפסיק להיות תוף?','הקישו `Ping` מהיר לתוף קצר, ו־`Ping` איטי לקשת ארוכה.'],
 asm:'הדף מניח שה־`AEP` נותן פעימה קצרה. אם הוא נשאר גבוה לאורך כל הצעד, ה־`Async` יחזיק את המעטפת למעלה עד סוף הצעד.',small:'maths-lesson8-homework.html'},
drum2:{name:'אוטומטי',idea:'הערוץ הכחול מסובב את ה־`Skew` של האדום במקום היד. שני הערוצים ב־`Cycle`, ולא צריך טריגר.',
 both:1,run:1,W:12,def:{rP:.8,rSk:0,rCu:-2,rCy:1,bP:12,bSk:.5,bCy:1,bSc:1,f1:un(165),w1:'saw'},
 make(){const r=chan('r'),b=chan('b'),z=voice(),k=smooth(.6);return{r,b,trig(){},step(dt){b.step(dt);r.step(dt,0,b.env());return .4*wave(z.step(dt,hz(P.f1)),P.w1)*k(vca(5*r.lvl,P.g1,P.q1),dt)},snap(){return{r:r.lvl,b:b.env()/10,sk:r.sk}}}},
 mods:()=>[Z('z1','',{},{o:srcName[P.w1]}),VE(1),MIX],cab:()=>[['p.bE','p.rSkC','b','b'],['p.r5','ve.c1','o','r'],['z1.o','ve.i1','k'],['ve.o1','mix.i','k']],
 cards:()=>[cR('rD','rSk','rCu'),cB(),card('Veils',['g1','q1']),card('Z3000',['f1'])],opts:[['w1','Z3000',[['sine','Sine'],['tri','Triangle'],['saw','Saw']]]],
 lanes:[{l:'PEG blue → Skew CV',k:'b',c:'#6fc3f5',f:1,lo:-.05,hi:1},LR('PEG red · התווים')],read:[['Skew האדום עכשיו',s=>s?pct(s.sk):'–'],['נשמע כמו',s=>!s?'–':s.sk>.95?'תוף':s.sk>.75?'מרוט':'קשת']],
 how:['הכפתור `Skew` של האדום עד הסוף שמאלה. המתח מהכחול מוסיף לו, עד `10V`, ומסובב אותו עד הסוף ימינה וחזרה.','כשהכחול למטה שומעים קשת, וכשהוא למעלה שומעים תוף.','ה־`Scale` הכחול קובע עד כמה רחוק מגיעים אל התוף.'],
 tr:['סובבו את `Curve` הכחול ימינה: המעטפת נשארת גבוהה יותר זמן, ויש יותר תופים מקשתות.','הורידו את `Scale` הכחול לחצי. מה נשאר?'],
 asm:SIM,small:'maths-lesson8-homework.html'},
echo1:{name:"א' · הד",ex:'א\' - בנו פאצ\' שמנגן תו אחד (בודד, פשוט), שחוזר בדיליי עד שהוא דועך בהדרגה. ב\' - כעת נסו לייצר "תא הדהוד מתכתי": לעצב את הדיליי כך שהסאונד הולך ונעשה מתכתי\\פעמוני ככל שההדים דועכים.',
 idea:'אין דיליי במערכת, אז בונים את ההד: הכחול חוזר על התו, והאדום מנמיך אותו. זה הכדור המקפץ בלי הכבל ל־`Div CV`.',
 both:1,W:5.2,def:{rP:5,rSk:1,rCu:0,bP:.45,bSk:.97,bCu:-2,bCy:1,f1:un(440)},make(){return echo(0)},
 mods:()=>[SER,Z('z1','',{},{o:'Sine'}),VE(2),MIX],cab:()=>[['ser.aep','p.rA','g'],['ser.aep','p.bA','g'],['p.b5','ve.c1','v','b'],['p.r5','ve.c2','o','r'],['z1.o','ve.i1','k'],['ve.o1','ve.i2','k'],['ve.o2','mix.i','k']],
 cards:()=>[cR('rD','rSk','rCu'),cB('bD','bSk','bCu'),card('Veils',['g1','q1','g2','q2']),card('Z3000',['f1'])],
 lanes:[LR('PEG red · הדעיכה'),LB('PEG blue · ההדים'),LO('מה ששומעים')],read:[['זמן בין הדים',()=>secs(P.bP/factor(Math.round(P.bD)))],['הדים עד השקט',()=>Math.ceil(P.rP/factor(Math.round(P.rD))/(P.bP/factor(Math.round(P.bD)))-.01)]],
 how:['אותו טריגר מתחיל את שני הערוצים יחד.','הכחול ב־`Cycle`, וכל מחזור שלו הוא הד אחד. ה־`Ping` שלו הוא זמן הדיליי.','האדום יורד לאט ופותח פחות ופחות את `Veils ch2`. האורך שלו קובע כמה הדים נשמעים, כמו `Feedback`.','זה לא דיליי אמיתי. אם משנים גובה באמצע, גם ההדים הבאים משתנים.'],
 tr:['סובבו את `Div/Mult` הכחול בזמן שההדים רצים: אותו הד, מהיר או איטי פי מספר שלם.','סובבו את `Curve` האדום שמאלה: רוב הדעיכה קורית בהתחלה, כמו בחדר.'],
 asm:'הדף מניח שה־`AEP` נותן פעימה קצרה. אם הוא נשאר גבוה, שתי המעטפות יחכו למעלה עד סוף הצעד.',small:'maths-echo-bells.html'},
echo2:{name:"ב' · הד מתכתי",idea:'מוסיפים `Z3000` שני שעושה `FM` לראשון. האדום יוצא הפוך, אז ככל שההדים נחלשים ה־`FM` גדל.',
 both:1,W:5.2,def:{rP:5,rSk:1,rCu:0,rSc:-1,rBi:1,bP:.45,bSk:.97,bCu:-2,bCy:1,f1:un(440),f2:un(312),fm:.65},make(){return echo(1)},
 mods:()=>[SER,Z('z2',' 2',{},{o:'Sine'}),Z('z1',' 1',{fm:'Linear FM'},{o:'Sine'}),VE(3),MIX],cab:()=>[['ser.aep','p.rA','g'],['ser.aep','p.bA','g'],['p.b5','ve.c1','v','b'],['p.r5','ve.c2','o','r'],['p.rE','ve.c3','y','m'],['z2.o','ve.i3','t'],['ve.o3','z1.fm','t'],['z1.o','ve.i1','k'],['ve.o1','ve.i2','k'],['ve.o2','mix.i','k']],
 cards:()=>[cR(),cB('bD','bSk','bCu'),card('Veils',['g1','g2','g3']),card('Z3000 1',['f1','fm']),card('Z3000 2',['f2'])],
 lanes:[LR('PEG red +5V ENV · הדעיכה'),{l:'PEG red ENV, הפוך · כמות ה־FM',k:'m',c:'#f2c53d',f:1},LO('מה ששומעים')],read:[['יחס בין המתנדים',()=>(hz(P.f2)/hz(P.f1)).toFixed(2)],['כמות FM עכשיו',s=>s?pct(s.m):'–']],
 how:['ליציאות של אותו ערוץ יש תפקיד אחר: `+5V ENV` תמיד חיובית ומנמיכה את ההדים. `ENV` עוברת דרך `Scale` ו־`Bi-polar`, וכאן היא הפוכה.','`Scale` עד הסוף שמאלה ו־`Bi-polar` דולק: בתחילת התו היציאה ב־`-5V` ו־`Veils ch3` סגור. בסוף היא ב־`+5V` והוא פתוח.','לכן ההדים הראשונים נקיים, וה־`FM` נכנס באמצע הדרך וגדל.','היחס בין המתנדים לא שלם, ולכן הצליל נשמע כמו פעמון.'],
 tr:['סובבו את `Frequency` של `Z3000 2` לאט. ביחס `1.00` או `0.50` המתכת נעלמת.','סובבו את `Scale` האדום עד הסוף ימינה: עכשיו ההד הראשון הוא המתכתי, וההדים מתנקים.'],
 asm:'שני דברים לבדוק על המודולים: ש־`Veils` נסגר לגמרי במתח שלילי, וכמה עמוק ה־`Linear FM` של ה־`Z3000`. המדריך לא נותן מספר.',small:'maths-echo-bells.html#metal'},
shape1:{name:"א' · שינוי גוון",ex:'א\' - בנו פאצ\' שמשמיע גוון כלשהו בצורה רציפה וללא שינוי, ואז בהדרגה משנה את הגוון (נניח באפנון תדר). מה קורה כשמבצעים את המהלך הזה על מעגל הפולד במצביו השונים? ב\' - אתגר: בנו פאצ\' שמשמיע סאונד כלשהו ולאחר מכן חוזר עליו עם אפקט של טייפ-ריוורס.',
 idea:'ערוץ אחד עם `Bi-polar`: כל עוד המעטפת מתחת ל־`0V` ה־`Veils` סגור והגוון קבוע. כשהיא חוצה את האפס ה־`FM` נכנס בהדרגה.',
 run:1,W:12,def:{rP:6,rSk:.25,rCu:0,rSc:1,rBi:1,rCy:1,f1:un(165),f2:un(247),fm:.7,fo:0,inj:0},
 make(){const r=chan('r'),a=voice(),b=voice(),k=smooth(2);return{r,trig(){},m:0,step(dt){r.step(dt);this.m=k(vca(r.env(),P.g1,1),dt);const mod=this.m*Math.sin(TAU*b.step(dt,hz(P.f2)));return .3*fold(Math.sin(TAU*a.step(dt,hz(P.f1)*(1+FMAX*P.fm*mod))),P.fo,P.inj)},snap(){return{r:r.env(),m:clamp(this.m,0,1)}}}},
 mods:()=>[Z('z2',' 2',{},{o:'Sine'}),VE(1),Z('z1',' 1',{fm:'Linear FM'},{o:'Sine'}),FO,MIX],cab:()=>[['p.rE','ve.c1','y','m'],['z2.o','ve.i1','t'],['ve.o1','z1.fm','t'],['z1.o','fo.i','k'],['fo.o','mix.i','k']],
 cards:()=>[cR(),card('Fold Processor',['fo','inj']),card('Z3000 1',['f1','fm']),card('Z3000 2',['f2']),card('Veils',['g1'])],
 presets:[['בלי קיפול',{fo:0,inj:0}],['קיפול קל',{fo:.2,inj:0}],['קיפול חזק',{fo:.8,inj:0}],['Inject לצד',{fo:.3,inj:.45}]],preL:'מצבי הפולד:',
 lanes:[{l:'PEG red ENV',k:'r',c:'#ff7a5c',f:1,lo:-5,hi:5},{l:'כמות ה־FM',k:'m',c:'#f2c53d',f:1}],read:[['המצב עכשיו',s=>!s?'–':s.m<.02?'גוון קבוע':'משתנה'],['כמות FM',s=>s?pct(s.m):'–']],
 how:['ה־`Z3000` לא עובר דרך `VCA`, אז הצליל רציף.','`Bi-polar` מוריד את המעטפת לטווח של `-5V` עד `+5V`. `Veils` נשאר סגור בחצי התחתון, וזה הזמן שבו הגוון לא משתנה.','בלי קיפול, ה־`FM` מוסיף צלילים מסביב ליסוד. אחרי קיפול חזק הגל כבר עשיר, ואותו `FM` מפזר את כל העושר הזה והתוצאה קרובה לרעש.','`Inject` מזיז את הגל הצידה לפני הקיפול. הקיפול כבר לא סימטרי, ומתווספות הרמוניות זוגיות.'],
 tr:['סובבו את `Curve` שמאלה: החלק הקבוע מתארך, והשינוי מגיע מאוחר ומהר.','`Skew` עד הסוף שמאלה: הגוון נבנה לאט ואז חוזר בבת אחת.'],
 asm:'שלושה דברים לבדוק על המודולים: ש־`Veils` נסגר לגמרי במתח שלילי, כמה עמוק ה־`Linear FM` של ה־`Z3000`, ואיפה ה"אזור המת" של `Inject`. צורת הקיפול בדף מקורבת.',small:'maths-create-shape.html'},
shape2:{name:"ב' · טייפ־ריוורס",idea:'שני הערוצים מתחילים יחד ונמשכים אותו זמן. האדום הוא הסאונד, הכחול הוא אותה צורה במראה, וה־`OR` מחבר אותם.',
 both:1,W:2.8,def:{rP:2.5,rSk:1,rCu:-4,rSc:.5,bP:2.5,bSk:0,bCu:-4,bSc:.5,f1:un(220),w1:'tri'},
 make(){const r=chan('r'),b=chan('b'),z=voice(),k=smooth(.6);return{r,b,o:0,trig(){r.ph=b.ph=0;r.go();b.go()},step(dt){r.step(dt);b.step(dt);this.o=Math.max(r.env(),b.env());return .4*wave(z.step(dt,hz(P.f1)),P.w1)*k(vca(this.o,P.g1,P.q1),dt)},snap(){return{r:r.lvl,b:b.lvl,o:clamp(this.o/5,0,1)}}}},
 mods:()=>[SER,Z('z1','',{},{o:srcName[P.w1]}),VE(1),MIX],cab:()=>[['ser.aep','p.rA','g'],['ser.aep','p.bA','g'],['p.OR','ve.c1','y','o'],['z1.o','ve.i1','k'],['ve.o1','mix.i','k']],
 cards:()=>[cR(),cB(),card('Veils',['g1','q1']),card('Z3000',['f1'])],opts:[['w1','Z3000',[['sine','Sine'],['tri','Triangle'],['saw','Saw']]]],
 lanes:[LR('PEG red · הסאונד'),LB('PEG blue · הריוורס'),{l:'OR → Veils',k:'o',c:'#f2c53d',f:1}],read:[['אורך הסאונד והריוורס',()=>secs(P.rP/factor(Math.round(P.rD)))]],
 how:['`Skew` אדום עד הסוף ימינה: מכה ואז דעיכה. `Skew` כחול עד הסוף שמאלה: אותה דעיכה, מהסוף להתחלה.','`Curve` על `Expo` בשניהם. לכן כל ערוץ כמעט שקט בחצי שבו השני נשמע, וה־`OR`, שבוחר את הגבוה, עובר ביניהם באמצע.','`Scale` של שניהם על `5V`, כי ב־`5V` ה־`Veils` כבר פתוח עד הסוף.','ב־`Maths` היה צריך ש־`EOC` יפעיל את החלק השני. כאן אין שרשור, כי שני הערוצים יוצאים יחד.'],
 tr:['לחצו `Cycle` בשני הערוצים: סאונד וריוורס בלולאה.','החזירו את שני ה־`Curve` לאמצע. מה קורה לשקט שבאמצע?','הוסיפו כבל מ־`OR` גם ל־`Fold CV`, עם ה־`Fold Processor` לפני ה־`Veils`: גם הגוון ייסגר וייפתח.'],
 asm:'שני ה־`Ping` צריכים להיות שווים. אפשר להקיש על שניהם יחד, או לפצל שעון אחד לשתי כניסות ה־`Ping`. הדף מניח שה־`AEP` נותן פעימה קצרה.',small:'maths-create-shape.html'},
qa:{name:'',ex:'בנו פאץ\' שמנגן מהלך של שאלה ותשובה שוב ושוב. השאלה: רצף "כרומטי" של תווים בעלייה. התשובה: סריקה הרמונית על פנדמנטל קבוע, או שינוי משמעותי בגוון של תו אחד רציף. ואריאציות: טווח העלייה, משך המהלך, היחס בין שני חלקיו.',
 idea:'ערוץ אחד עושה הכול: העלייה שלו היא השאלה, הירידה שלו היא התשובה. `EOF` פותח את קול השאלה, ו־`EOR` את קול התשובה.',
 run:1,W:10,def:{rP:5,rSk:.4,rCy:1,rSc:.1,clk:Math.log2(8)/6,f1:un(220),f2:un(110),fo:.05,fa:.8,g1:1,g2:1},
 make(){const r=chan('r'),a=voice(),b=voice(),k1=smooth(1.5),k2=smooth(1.5);return{r,trig(){},h:0,c:1,f:0,step(dt){r.step(dt);this.c+=dt*wHz(P.clk);if(this.c>=1){this.c%=1;this.h=r.env()}
   this.f=clamp(P.fo+P.fa*r.lvl,0,1);const q=.32*wave(a.step(dt,hz(P.f1)*Math.pow(2,this.h)),'tri')*k1(r.st===1?clamp(P.g1,0,1):0,dt);return q+.24*fold(Math.sin(TAU*b.step(dt,hz(P.f2))),this.f,0)*k2(r.st===2?clamp(P.g2,0,1):0,dt)},
   snap(){return{r:r.lvl,h:this.h,f:r.st===2?this.f:0,q:r.st===1?this.h:null,eor:r.eor(),eof:r.eof()}}}},
 mods:()=>[WOG({e:'Ego in'},{s:'Stepped'}),Z('z1',' 1',{v:'1V/Oct'},{o:'Triangle'}),Z('z2',' 2',{},{o:'Sine'}),FO,VE(2),MIX],
 cab:()=>[['p.rE','w.e','y','r'],['w.s','z1.v','b'],['z1.o','ve.i1','k'],['p.rEOF','ve.c1','t','eof'],['z2.o','fo.i','k'],['p.r5','fo.cv','o','r'],['fo.o','ve.i2','k'],['p.rEOR','ve.c2','p','eor'],['ve.o2','mix.i','k']],
 cards:()=>[cR(),card('Wogglebug',['clk']),card('Fold Processor',['fo','fa']),card('Z3000 1 · השאלה',['f1']),card('Z3000 2 · התשובה',['f2']),card('Veils',['g1','g2'])],
 presets:[['כרומטי',{rP:5,rSk:.4,rSc:.1,clk:Math.log2(8)/6}],['טונים שלמים',{rP:5,rSk:.4,rSc:.2,clk:Math.log2(8)/6}],['שאלה קצרה, תשובה ארוכה',{rP:6,rSk:.75,rSc:.1,clk:Math.log2(16)/6}]],
 lanes:[LR('PEG red','r',[['eof','EOF','#5fe0d2'],['eor','EOR','#4fdc7f']]),{l:'השאלה · הגובה',k:'q',c:'#6fc3f5',lo:0,hi:0},{l:'התשובה · כמות הקיפול',k:'f',c:'#f2c53d',f:1}],
 read:[['כל צעד',()=>{const T=P.rP/factor(Math.round(P.rD));return(120*Math.abs(P.rSc)/(T*(1-P.rSk)*wHz(P.clk))).toFixed(1)+' חצאי טון'}],['אורך השאלה',()=>secs(P.rP/factor(Math.round(P.rD))*(1-P.rSk))],['אורך התשובה',()=>secs(P.rP/factor(Math.round(P.rD))*P.rSk)]],
 how:['`EOF` גבוה כשהערוץ עולה ו־`EOR` גבוה כשהוא יורד, אז תמיד נשמע רק קול אחד.','**השאלה.** ה־`Wogglebug` דוגם את העלייה בקצב השעון שלו, וכך קו חלק נעשה מדרגות.','**התשובה.** `Z3000 2` על תו קבוע. המעטפת יורדת, ה־`Fold` נסגר איתה, והצליל עובר מעשיר לנקי.','זה חצי מהפאצ\' של `Maths`: שם היו צריכים שני ערוצים שמפעילים זה את זה.','הדגימה היא בזמן ולא לפי סולם. כדי לקבל חצאי טון מכוונים את `Scale` ואת `Speed` ומסתכלים על "כל צעד".'].map(s=>s.replace(/\*\*(.+?)\*\*/,'<b>$1</b>')),
 tr:['`Skew` הוא היחס בין השאלה לתשובה, `Ping` הוא משך המהלך, ו־`Scale` הוא הטווח של העלייה.','סובבו את `Scale` לצד השלילי: השאלה יורדת במקום לעלות.'],
 asm:'דברים לבדוק על המודולים: שמתח ה־`EOR` וה־`EOF` מספיק לפתוח את `Veils` (המדריך לא נותן מספר), ושעם `Ego/Id` עד הסוף שמאלה ה־`Stepped` נותן את אותו מתח שנכנס. ביציאת `Veils ch1` לא מחברים כבל, ואז היא מצטרפת ליציאה של `ch2`.',small:'maths-question-answer.html'}
};
function echo(metal){const r=chan('r'),b=chan('b'),a=voice(),m=voice(),k=smooth(.8),k3=smooth(2);return{r,b,o:0,m:0,
  trig(){r.ph=b.ph=0;r.go();b.go();b.n=1},
  step(dt){r.step(dt);b.step(dt);this.o=vca(5*b.lvl,P.g1,P.q1)*vca(5*r.lvl,P.g2,P.q2);let f=hz(P.f1);if(metal){this.m=k3(vca(r.env(),P.g3,1),dt);f*=1+FMAX*P.fm*this.m*Math.sin(TAU*m.step(dt,hz(P.f2)))}
   return .4*Math.sin(TAU*a.step(dt,f))*k(this.o,dt)},snap(){return{r:r.lvl,b:b.lvl,o:this.o,m:this.m}}}}

// ---------- Silver Apples: roles as measured on the small-system page ----------
const APP={f1:un(1550),fm:.17,ego:.15,clk:Math.log2(12.6)/6,jit:.6,
 bP:1,bD:0,bSk:.98,bCy:1,bSc:0,q1:.25,f2:un(150),A0:1.4,A1:0,A2:2.6,A3:.9,A4:2.1,A5:.5,A6:1.7,A7:2.9,B0:.7,B1:2.9,B2:2.9,B3:0,B4:2.1,B5:3.5,B6:.7,B7:2.1,fm2:.1,
 rP:.12,rSk:.97,rCu:0,q2:0};
function apples(on){return()=>{const r=chan('r'),b=chan('b'),a=voice(),z=voice(),w=voice(),k1=smooth(1),k2=smooth(.5);const R=Math.random;
 return{r,b,i:0,st:R(),c:0,wr:1,bu:0,f1:0,fz:0,fw:4000,last:0,trig(){},
  step(dt){let y=0;
   this.c+=dt*wHz(P.clk)*this.wr;if(this.c>=1){this.c%=1;this.st=R();this.wr=Math.pow(2,(R()*2-1)*2*P.jit);this.bu=R()<.3?1:0;this.fw=2200*Math.pow(5,R())}
   this.f1=hz(P.f1)*Math.pow(2,10*(.05+.95*P.ego)*this.st*P.fm);                 // assumption: FM 2 with the knob at max = 1 octave per volt
   if(on.s)y+=.16*Math.sin(TAU*a.step(dt,this.f1));
   if(on.k){const was=b.st;b.step(dt,P['B'+this.i]);if(was===2&&b.st===1)this.i=(this.i+1)%8;                                         // EOF rises -> next step
    this.fz=hz(P.f2)*Math.pow(2,P['A'+this.i]+(on.g?b.env()*P.fm2:0));y+=.3*wave(z.step(dt,this.fz),'tri')*k1(vca(5*b.lvl,1,P.q1),dt)}
   if(on.p){r.step(dt,0,0,this.bu);y+=.1*(w.step(dt,this.fw)<.5?1:-1)*k2(vca(5*r.lvl,1,P.q2),dt)}
   return y},
  snap(){return{s:on.s?this.f1:null,k:on.k&&b.lvl>.08?this.fz:null,p:on.p&&r.lvl>.3?this.fw:null,b:b.lvl,r:r.lvl,eof:b.eof(),i:this.i,bu:this.bu}}}}}
const PL={l:'הגובה של כל צליל',pitch:1};
const AMOD={w:o=>WOG(o.s?{sp:'Speed CV'}:{},{...(o.s?{s:'Stepped',g:'Woggle CV'}:{}),...(o.p?{b:'Burst',v:'Woggle VCO'}:{})})};
function appView(name,on,idea,how,tr,extra={}){return{name,idea,run:1,W:8,both:1,app:1,def:{...APP,...(on.g?{bSc:1}:{}),...extra},make:apples(on),how,tr,
 ex:'נסו לייצר את התפקידים השונים בקטע הפותח ביצירה "תפוחי הכסף של הירח" מאת מורטון סובוטניק.',peg:on.k||on.p?1:0,
 mods:()=>[...(on.s||on.p?[AMOD.w(on)]:[]),...(on.k?[['ser','Serge sequencer','img/serge_seq.jpg',{c:'Clock >>',},{a:'Row A',b:'Row B'}]]:[]),...(on.s?[Z('z1',' 1',{f:'FM 2'},{o:'Sine'})]:[]),...(on.k?[Z('z2',on.s?' 2':'',{v:'1V/Oct',...(on.g?{f:'FM 2'}:{})},{o:'Triangle'})]:[]),...(on.k||on.p?[on.k&&on.p?VE(2):on.p?['ve','Veils','img/veils.jpg',{i2:'ch2 in',c2:'ch2 CV'},{o2:'ch2 out'}]:VE(1)]:[]),MIX],
 cab:()=>[...(on.s?[['w.s','z1.f','b'],['w.g','w.sp','p'],['z1.o','mix.i','k']]:[]),
  ...(on.k?[['p.bEOF','ser.c','t','eof'],['ser.a','z2.v','y'],['ser.b','p.bDiv','r'],['p.b5','ve.c1','v','b'],['z2.o','ve.i1','k']]:[]),...(on.g?[['p.bE','z2.f','b','b']]:[]),
  ...(on.p?[['w.b','p.rQ','g','bu'],['p.r5','ve.c2','o','r'],['w.v','ve.i2','k']]:[]),...(on.k||on.p?[[on.p?'ve.o2':'ve.o1','mix.i','k']]:[])],
 cards:()=>[...(on.s||on.p?[card('Wogglebug',['clk','jit',...(on.s?['ego']:[])])]:[]),...(on.s?[card('Z3000 1 · הזרם',['f1','fm'])]:[]),...(on.k?[cB('bD','bSk','bCu',...(on.g?['bSc']:[])),card('Z3000 '+(on.s?'2 ':'')+'· הנקישות',['f2',...(on.g?['fm2']:[])])]:[]),...(on.p?[cR('rD','rSk','rCu')]:[]),...(on.k||on.p?[card('Veils',[...(on.k?['q1']:[]),...(on.p?['q2']:[])])]:[]),
  ...(on.k?[{h:'Serge · Row A = גובה',k:[0,1,2,3,4,5,6,7].map(i=>'A'+i),mini:1},{h:'Serge · Row B = מתי',k:[0,1,2,3,4,5,6,7].map(i=>'B'+i),mini:1}]:[])],
 lanes:[PL,...(on.k?[LB('PEG blue · הנקישות','b',[['eof','EOF','#5fe0d2']])]:[]),...(on.p?[LR('PEG red · הצלצולים')]:[])],
 read:[...(on.s?[['הזרם עכשיו',s=>s?Math.round(s.s)+' Hz':'–']]:[]),...(on.k?[['צעד בסיקוונסר',s=>s?s.i+1:'–']]:[]),...(on.p?[['Burst',s=>!s?'–':s.bu?'פתוח':'סגור']]:[])],
 asm:'המספרים הם נקודת התחלה, ועל המערכת מכוונים באוזן. המדריכים לא אומרים כמה עמוק ה־`FM 2` של ה־`Z3000`, מה הטווח של `Woggle VCO`, וכמה מתח נותנות שורות ה־`Serge` (הדף מניח עד `5V`).',small:'maths-silver-apples.html'}}
Object.assign(V,{
ap1:appView('הזרם',{s:1},'צליל גבוה אחד שלא נקטע וקופץ בין גבהים קרובים, כשש פעמים בשנייה.',['ה־`Z3000` מחובר ישר למיקסר, בלי מעטפת, ולכן הצליל לא נקטע.','ה־`Stepped` נותן גובה אקראי חדש בכל פעימה. ה־`Ego/Id` כמעט עד הסוף שמאלה וכפתור ה־`FM` נמוך, ולכן כל הגבהים קרובים.','ה־`Woggle CV` חוזר לשעון של אותו מודול, אז אורך הצלילים לא קבוע.'],['ב־0:35 בהקלטה הזרם נפתח. פתחו לאט את ה־`FM` והורידו את `Frequency`.','סגרו את ה־`Speed CV`: כל הצלילים באותו אורך.']),
ap2:appView('הנקישות',{k:1},'מכות קצרות ונמוכות שבאות בצבירים. ה־`PEG` והסיקוונסר מפעילים זה את זה, ולא צריך שעון.',['הכחול ב־`Cycle`, וכל מחזור שלו הוא נקישה אחת.','בסוף כל נקישה ה־`EOF` עולה ומקדם את ה־`Serge` בצעד.','`Row A` קובעת את הגובה של הנקישה. `Row B` נכנסת ל־`Div CV` וקובעת כמה מהר תבוא הבאה, וכך נוצרים צבירים.','נקישה מהירה היא גם קצרה יותר, כי ב־`PEG` המעטפת והקצב הם אותו דבר.'],['הורידו את כל `Row B` לאותו ערך: הנקישות נעשות סדירות.','הורידו את `Frequency`. מתי זה נשמע כמו תוף, ומתי כמו עץ?']),
ap3:appView('ההחלקות',{k:1,g:1},'אותו פאצ\' ועוד כבל אחד: המעטפת שפותחת את הנקישה גם מחליקה את הגובה למטה.',['`+5V ENV` פותחת את ה־`Veils`, ו־`ENV` של אותו ערוץ נכנסת ל־`FM 2`. הגובה קופץ למעלה ויורד עם המעטפת.','כפתור ה־`FM` קובע כמה גבוה ההחלקה מתחילה.','`Curve` באמצע, `Linear`, כדי שהנפילה תהיה ישרה כמו בהקלטה.'],['סובבו את `Scale` הכחול לצד השלילי: ההחלקות עולות במקום לרדת.','בהקלטה רק חלק מהמכות מחליקות. פתחו וסגרו ביד את כפתור ה־`FM`.']),
ap4:appView('הצלצולים',{p:1},'צלילים גבוהים מאוד וקצרים מאוד, בהתפרצויות. ה־`Burst` של ה־`Wogglebug` מחליט מתי.',['המתנד הוא ה־`Woggle VCO` שבתוך ה־`Wogglebug`.','ה־`Burst` נכנס ל־`QNT` של האדום. כל עוד הוא גבוה המעטפת חוזרת על עצמה, ויוצאת התפרצות של צלצולים.','ה־`Response` של `Veils` על `Expo`, אז כל צלצול נשמע קצר מאוד.'],['העבירו את הכבל מ־`QNT` ל־`Async` במערכת: במקום התפרצות יהיה צליל אחד שנמשך כל עוד ה־`Burst` פתוח.','סובבו את `Div/Mult` האדום: ההתפרצות נעשית צפופה או דלילה.']),
ap5:appView('הכול יחד',{s:1,k:1,g:1,p:1},'כל ארבעת התפקידים על אותה מערכת. הכול רץ לבד, והידיים פנויות לכפתורים.',['הזרם יושב על `Z3000 1`, הנקישות וההחלקות על `Z3000 2`, והצלצולים על המתנד של ה־`Wogglebug`.','ערוץ כחול לנקישות, ערוץ אדום לצלצולים. ה־`Wogglebug` מוביל את הזרם ואת הצלצולים.','ביציאת `Veils ch1` לא מחברים כבל, ואז היא מצטרפת ליציאה של `ch2`.'],['הנמיכו כל תפקיד במיקסר בתורו. בלי מי מהם הקטע מתפרק?'])});

const TABS=[['sub','1 · חיסור',['sub1','sub2']],['drum','2 · מתוף לכינור',['drum1','drum2']],['ball','3 · הכדור המקפץ',[]],['apples','5 · תפוחי הכסף',['ap1','ap2','ap3','ap4','ap5']],['echo',"5 (חלק ב') · אקו והפעמונים",['echo1','echo2']],['shape','6 · צור צורה',['shape1','shape2']],['qa','7* · שאלה ותשובה',['qa']]];
const BALLX='אחד מהמהלכים השגורים - והמהנים והמתגמלים - ביותר בשפת המוזיקה האלקטרונית הוא הכדור שמקפץ ומתקרב בהדרגה לקרקע ואז חוזר חזרה לגובה ושוב לקרקע. נסו ליצור את הכדור הזה.';

// ---------- state ----------
const store={};let id='',v=null,model=null,hist=[],t0=null,playing=false,pend=false,dirty=true,preview=null,cnt=0;
for(const k in V)store[k]={...BASE,...V[k].def};
const defOf=k=>({...BASE,...V[k].def});

// ---------- audio ----------
let ctx=null,node=null;
function process(e){const o=e.outputBuffer.getChannelData(0);if(!playing||!model){o.fill(0);return}
  const dt=1/ctx.sampleRate,tb=e.playbackTime||ctx.currentTime;
  if(pend){pend=false;hist=[];t0=tb;model.trig()}
  for(let n=0;n<o.length;n++){o[n]=clamp(model.step(dt),-1,1);if((n&127)===0){const s=model.snap();s.t=tb+n*dt-t0;s.n=cnt++;hist.push(s)}}
  if(hist.length>9000)hist.splice(0,hist.length-9000)}
function init(){if(ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=new AC();node=ctx.createScriptProcessor(1024,0,1);node.onaudioprocess=process;node.connect(ctx.destination)}
function stop(){playing=false;hist=[];t0=null;model=v&&v.make();goLabel()}
function go(){if(!v)return;init();if(!ctx)return;if(v.run&&playing){stop();return}ctx.resume().catch(()=>{});if(!playing)model=v.make();playing=true;pend=true;goLabel()}
function goLabel(){$('trig').textContent=!v?'':v.run?(playing?'■ עצירה':'▸ הפעלת צליל'):'טריגר ▸ AEP'}
$('trig').onclick=go;
addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button,summary,a')){e.preventDefault();go()}});

// ---------- knobs ----------
const NS='http://www.w3.org/2000/svg',svgEl=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p.appendChild(e);return e};
const ARC=(a0,a1)=>{const p=a=>[29+22*Math.sin(a*Math.PI/180),29-22*Math.cos(a*Math.PI/180)];const[x0,y0]=p(a0),[x1,y1]=p(a1);return`M${x0} ${y0}A22 22 0 ${Math.abs(a1-a0)>180?1:0} 1 ${x1} ${y1}`};
let setters={},DEF={};
function drag(el,k){const[,min,max]=K[k];let y0=null,v0=0;
  el.addEventListener('pointerdown',e=>{y0=e.clientY;v0=P[k];el.setPointerCapture(e.pointerId);e.preventDefault();if(el.focus)el.focus({preventScroll:true})});
  el.addEventListener('pointermove',e=>{if(y0!==null)setters[k](v0+(y0-e.clientY)/(e.shiftKey?900:180)*(max-min))});
  for(const t of['pointerup','pointercancel'])el.addEventListener(t,()=>{y0=null});el.addEventListener('dblclick',()=>setters[k](DEF[k]))}
function knob(box,k,where){const[name,min,max,fmt,q,pos]=K[k],w=document.createElement('div');w.className='kn';
  w.innerHTML=`<div class="nm">${name}</div><div class="knob" tabindex="0" role="slider" aria-label="${where} ${name}" aria-valuemin="${min}" aria-valuemax="${max}"><svg viewBox="0 0 58 58"><path class="trk" d="${ARC(-150,150)}"/><path class="arc"/><circle class="face" cx="29" cy="29" r="16"/><line class="ptr" x1="29" y1="29" x2="29" y2="15"/></svg></div><div class="val"></div>`;box.appendChild(w);
  const el=w.querySelector('.knob'),arc=w.querySelector('.arc'),ptr=w.querySelector('.ptr'),val=w.querySelector('.val');let line=null;
  if(pos&&v.peg!==0){const g=svgEl('g',{class:'pk'},$('face'));svgEl('title',{},g).textContent=name;svgEl('circle',{cx:pos[0],cy:pos[1],r:52,fill:'#b1b3b6'},g);line=svgEl('line',{x1:pos[0],y1:pos[1],x2:pos[0],y2:pos[1]-51,stroke:'#000','stroke-width':6},g);drag(g,k)}
  const z=min<0?0:-150;
  setters[k]=x=>{x=clamp(x,min,max);P[k]=x;const vv=q?Math.round(x):x,a=-150+300*(vv-min)/(max-min);ptr.setAttribute('transform',`rotate(${a} 29 29)`);arc.setAttribute('d',Math.abs(a-z)<.5?'':ARC(Math.min(a,z),Math.max(a,z)));if(line)line.setAttribute('transform',`rotate(${a} ${pos[0]} ${pos[1]})`);
    val.textContent=fmt(x);el.setAttribute('aria-valuenow',vv.toFixed(2));el.setAttribute('aria-valuetext',fmt(x));dirty=true};
  drag(el,k);const st=q||(max-min)*.01;
  el.addEventListener('wheel',e=>{e.preventDefault();setters[k](P[k]-Math.sign(e.deltaY)*st)},{passive:false});
  el.addEventListener('keydown',e=>{const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(s){e.preventDefault();setters[k]((q?Math.round(P[k]):P[k])+s*st)}else if(e.key==='Home'||e.key==='End'){e.preventDefault();setters[k](e.key==='Home'?min:max)}});
  setters[k](P[k])}
const SWN={rP:'Ping',bP:'Ping',rCy:'Cycle',bCy:'Cycle',rBi:'Bi-polar',bBi:'Bi-polar',n1:'red Phase',n2:'yellow Phase'},last={},pingAt={rP:0,bP:0};
function press(k){if(k[1]==='P'){const now=performance.now()/1000,d=now-(last[k]||-99);last[k]=now;pingAt[k]=now;if(d>.06&&d<16)P[k]=d}else P[k]=P[k]?0:1;dirty=true;labels();rest()}
let sw=[],lights={};
function labels(){for(const[k,b]of sw){if(k[1]==='P')b.textContent='Ping · '+secs(P[k]);else{b.textContent=SWN[k]+(k[0]==='n'?(P[k]?' −':' +'):P[k]?' ON':' OFF');b.setAttribute('aria-pressed',!!P[k])}}
  for(const b of document.querySelectorAll('#ctl [data-k]'))b.setAttribute('aria-pressed',P[b.dataset.k]===b.dataset.v)}
function panelBtn(k,x,y,r){const g=svgEl('g',{class:'pb'},$('face'));svgEl('title',{},g).textContent=SWN[k];lights[k]=svgEl('circle',{cx:x,cy:y,r,stroke:'#fff','stroke-width':3},g);g.addEventListener('click',()=>press(k))}

// ---------- drawing the patch ----------
let J={},cabs=[];
function drawPatch(){const g=$('mods'),peg=v.peg!==0;g.replaceChildren();$('cables').replaceChildren();$('labs').replaceChildren();J={};
  for(const k in PJ)J['p.'+k]=[PJ[k][0],PJ[k][1],'PEG '+PJ[k][2]];
  const list=v.mods(),X=peg?935:0,BW=470,rows=m=>Math.max(1,Object.keys(m[3]).length,Object.keys(m[4]).length);let y=peg?10:0;
  const H=list.reduce((s,m)=>s+58+rows(m)*50,0),gap=peg?clamp((1080-H)/Math.max(1,list.length-1),14,70):40;
  for(const m of list){const[mid,title,img,ins,outs]=m,h=58+rows(m)*50-(mid==='mix'?6:0),b=svgEl('g',img?{class:'lk'}:{},g);
    svgEl('rect',{x:X,y,width:BW,height:h,rx:12,class:'box'},b);const t=svgEl('text',{x:X+18,y:y+36,class:'h'},$('labs'));t.textContent=title;
    const put=(o,cx,dir)=>Object.entries(o).forEach(([j,l],i)=>{const cy=y+74+i*50-8;svgEl('circle',{cx,cy,r:16,class:'jk'},b);svgEl('circle',{cx,cy,r:7,class:'jh'},b);svgEl('text',{x:cx+26,y:cy+8,class:'j'},$('labs')).textContent=l.trim();J[mid+'.'+j]=[cx,cy,title+' '+l.trim()+(/ (in|out)$/.test(' '+l.trim())?'':dir)]});
    put(ins,X+36,' in');put(outs,X+268,' out');if(img)b.addEventListener('click',()=>pop(title,img));y+=h+gap}
  const bot=y-gap;
  $('peg').style.display=peg?'':'none';$('dimB').style.display=v.both?'none':'';
  $('patch').setAttribute('viewBox',peg?`-10 -10 1430 ${Math.max(1112,bot+80)}`:`-40 -10 560 ${bot+60}`);
  cabs=v.cab().map(([a,b,c,sig])=>{const[x0,y0]=J[a],[x1,y1]=J[b],L=Math.hypot(x1-x0,y1-y0),s=Math.min(150,30+L*.16);
    const d=`M${x0} ${y0}C${x0+(x1-x0)*.15} ${y0+s} ${x1-(x1-x0)*.15} ${y1+s} ${x1} ${y1}`;
    svgEl('path',{d,stroke:'#1b1b1b','stroke-width':14,'stroke-opacity':.45},$('cables'));const p=svgEl('path',{d,stroke:COL[c],'stroke-width':9},$('cables'));p.sig=sig;return p});
  $('patch').setAttribute('aria-label',"תרשים הפאץ': "+v.cab().map(c=>J[c[0]][2]+' → '+J[c[1]][2]).join(', '));
  $('wires').innerHTML='<tr><th></th><th>מ־</th><th>אל</th></tr>'+v.cab().map(c=>`<tr><td><i class="dot" style="background:${COL[c[2]]}"></i></td><td class="en">${J[c[0]][2]}</td><td class="en">${J[c[1]][2]}</td></tr>`).join('')}

function buildKnobs(){setters={};sw=[];lights={};$('rack').replaceChildren();$('face').replaceChildren();
  for(const c of v.cards()){const m=document.createElement('div');m.className='mod '+(c.c||'')+(c.mini?' mini':'');m.innerHTML=`<h2>${c.h}</h2><div class="knobs"></div><div class="swr"></div>`;$('rack').appendChild(m);
    for(const k of c.k)knob(m.firstChild.nextSibling,k,c.h);
    for(const k of c.s||[]){const b=document.createElement('button');b.onclick=()=>press(k);m.lastChild.appendChild(b);sw.push([k,b]);
      if(v.peg!==0){const q={rP:[202,134,28],bP:[660,134,28],rCy:[360,124,27],bCy:[500,124,27],rBi:[61,640,27],bBi:[798,640,27]}[k];if(q)panelBtn(k,...q)}}}
  labels()}
function rest(){                                          // anything that depends on the settings but not on time
  const D=DEF;$('sets').innerHTML=(()=>{const keep=P;P=D;const h=v.cards().map(c=>`<tr><td class="en">${c.h}</td><td>${[...(c.s||[]).map(k=>k[1]==='P'?'Ping '+secs(D[k]):k[0]==='n'?SWN[k]+(D[k]?' −':' +'):SWN[k]+(D[k]?' ON':' OFF')),...c.k.map(k=>K[k][0]+' '+K[k][3](D[k]))].map(s=>`<span class="en">${s}</span>`).join(', ')}</td></tr>`).join('');P=keep;return h})()}
function apply(o){if(typeof o==='function')o();else Object.assign(P,o);refresh()}
function refresh(){buildKnobs();drawPatch();dirty=true}

// ---------- tabs ----------
let tab=0;
function openTab(i,view){tab=i;const[key,,views]=TABS[i];stop();
  document.querySelectorAll('#tabs button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  $('ball').hidden=views.length>0;$('work').hidden=!views.length;$('trig').hidden=$('pause').hidden=$('reset').hidden=!views.length;
  if(!views.length){v=null;id='';$('exT').textContent=BALLX;$('idea').innerHTML='';return}
  $('exT').textContent=V[views[0]].ex;
  $('modes').replaceChildren(...(views.length>1?views.map(k=>{const b=document.createElement('button');b.textContent=V[k].name;b.dataset.v=k;b.onclick=()=>openView(k);return b}):[]));
  openView(view||views[0])}
function openView(k){id=k;v=V[k];P=store[k];DEF=defOf(k);stop();
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.v===k);
  $('idea').innerHTML=E(v.idea);$('how').innerHTML=v.how.map(s=>'<li>'+E(s)+'</li>').join('');$('tryL').innerHTML=v.tr.map(s=>'<li>'+E(s)+'</li>').join('');
  $('asm').innerHTML=E("הפאץ' נבנה לפי המדריכים ועוד לא נוסה על המערכת. "+v.asm);$('small').innerHTML=E('במערכת הקטנה: ')+`<a href="${v.small}">אותו תרגיל עם <span class="en">Maths</span></a>`;
  $('scT').textContent=v.wave?'צג – הגלים עצמם':'צג – מה קורה בזמן';
  const c=$('ctl');c.replaceChildren();
  if(v.presets){const g=document.createElement('div');g.className='grp';g.innerHTML=`<span>${v.preL||'נקודות התחלה:'}</span>`;for(const[n,o]of v.presets){const b=document.createElement('button');b.textContent=n;b.onclick=()=>apply(o);g.appendChild(b)}c.appendChild(g)}
  for(const[k2,n,vals]of v.opts||[]){const g=document.createElement('div');g.className='grp';g.innerHTML=`<span class="en">${n}</span>`;for(const[x,t]of vals){const b=document.createElement('button');b.textContent=t;b.dataset.k=k2;b.dataset.v=x;b.onclick=()=>apply({[k2]:x});g.appendChild(b)}c.appendChild(g)}
  const gv=$('gv'),ov=(v.lanes||[]).flatMap(l=>l.ov||[]);gv.replaceChildren();gv.hidden=!ov.length;
  if(ov.length){gv.innerHTML='<span>להציג על המעטפת:</span>';for(const[key,n]of ov){const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',vis[key]);b.onclick=()=>{vis[key]=!vis[key];b.setAttribute('aria-pressed',vis[key])};gv.appendChild(b)}gv.insertAdjacentHTML('beforeend','<a href="peg-eor-eof-halfr.html" target="_blank" rel="noopener">מה זה?</a>')}
  $('read').innerHTML=v.read.map(r=>`<div><span>${r[0]}</span><b dir="auto">–</b></div>`).join('');
  refresh();rest();requestAnimationFrame(fit)}
const vis={eor:true,eof:true};
TABS.forEach(([,n],i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>openTab(i);$('tabs').appendChild(b)});
$('reset').onclick=()=>{Object.assign(P,DEF);refresh()};

// ---------- scope ----------
const cv=$('scope'),cx=cv.getContext('2d');
function fit(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;if(!r.width)return;cv.width=r.width*d;cv.height=r.height*d;cx.setTransform(d,0,0,d,0,0)}
new ResizeObserver(fit).observe(cv);
const winLen=()=>v.run?v.W:clamp(Math.max(P.rP/factor(Math.round(P.rD)),v.both&&!P.bCy?P.bP/factor(Math.round(P.bD)):0)*1.08,.4,20);
function makePreview(){const m=v.make(),W=winLen(),dt=1/6000,out=[];m.trig();for(let i=0,N=Math.ceil(W/dt);i<N;i++){m.step(dt);if(i%16===0){const s=m.snap();s.t=i*dt;s.n=i/16;out.push(s)}}return{W,pts:out}}
function tag(lab,col,x,y,right){cx.font='12px Rubik,sans-serif';cx.direction=right?'rtl':'ltr';const w=cx.measureText(lab).width;cx.fillStyle='rgba(8,17,13,.85)';cx.fillRect(right?x-w-5:x-5,y-13,w+10,17);cx.fillStyle=col;cx.textAlign=right?'right':'left';cx.fillText(lab,x,y);cx.textAlign='left'}
function draw(pts,x0,W,ghost,now){const w=cv.clientWidth,H=cv.clientHeight;if(!w)return;cx.clearRect(0,0,w,H);const L=v.lanes,X=t=>(t-x0)/W*w,step=W>8?2:W>3?1:W>1.5?.5:.25;
  cx.lineWidth=1;cx.font='11px Rubik,sans-serif';cx.direction='ltr';cx.textAlign='left';
  for(let s=Math.max(step,Math.ceil(x0/step)*step);s<x0+W;s+=step){cx.strokeStyle='rgba(124,245,173,.1)';cx.beginPath();cx.moveTo(X(s),0);cx.lineTo(X(s),H);cx.stroke();cx.fillStyle='rgba(124,245,173,.5)';cx.fillText(+s.toFixed(2)+'s',X(s)+3,H-3)}
  const wt=l=>l.pitch?2:1,tot=L.reduce((a,l)=>a+wt(l),0),dec=Math.max(1,Math.floor(pts.length/1600)),pp=dec>1?pts.filter(p=>p.n%dec===0):pts;let top=0;
  L.forEach((l,i)=>{const lh=H/tot*wt(l),bot=top+lh-(i===L.length-1?18:6),hh=bot-top-26;cx.strokeStyle='rgba(124,245,173,.16)';cx.lineWidth=1;cx.beginPath();cx.moveTo(0,top+lh);cx.lineTo(w,top+lh);cx.stroke();cx.globalAlpha=ghost?.6:1;
    if(l.pitch){const lo=Math.log2(90),hi=Math.log2(12000),Y=f=>bot-(Math.log2(f)-lo)/(hi-lo)*hh;for(const f of[100,1000,10000]){cx.strokeStyle='rgba(124,245,173,.12)';cx.beginPath();cx.moveTo(0,Y(f));cx.lineTo(w,Y(f));cx.stroke();cx.fillStyle='rgba(124,245,173,.5)';cx.font='11px Rubik,sans-serif';cx.fillText(f<1000?f+' Hz':f/1000+' kHz',3,Y(f)-3)}
      for(const[k,c]of[['s','#7cf5ad'],['k','#6fc3f5'],['p','#ff7a5c']]){cx.fillStyle=c;for(const p of pp)if(p[k])cx.fillRect(X(p.t),Y(p[k])-1.5,Math.max(1.5,w/pp.length+.5),3)}}
    else{let lo=l.lo||0,hi=l.hi===undefined?1:l.hi;if(lo===hi){hi=Math.max(.2,Math.abs(P.rSc*10));if(P.rSc<0){lo=-hi;hi=0}}
      const Y=y=>bot-(clamp(y,lo,hi)-lo)/(hi-lo)*hh,zero=Y(clamp(0,lo,hi));
      if(lo<0&&hi>0){cx.strokeStyle='rgba(124,245,173,.35)';cx.setLineDash([4,4]);cx.beginPath();cx.moveTo(0,zero);cx.lineTo(w,zero);cx.stroke();cx.setLineDash([])}
      cx.beginPath();let pen=false;for(const p of pp){if(p[l.k]===null){pen=false;continue}const x=X(p.t),y=Y(p[l.k]);pen?cx.lineTo(x,y):cx.moveTo(x,y);pen=true}cx.strokeStyle=l.c;cx.lineWidth=1.8;cx.stroke();
      if(l.f&&pp.length>1){cx.lineTo(X(pp[pp.length-1].t),zero);cx.lineTo(X(pp[0].t),zero);cx.closePath();cx.fillStyle=l.c+'44';cx.fill()}
      let tx=9;for(const[k,n,c]of l.ov||[])if(vis[k]){cx.beginPath();cx.strokeStyle=c;cx.lineWidth=2;let q=null;for(const p of pp){const x=X(p.t),y=bot-p[k]*(hh+6);if(q===null)cx.moveTo(x,y);else{if(q!==y)cx.lineTo(x,q);cx.lineTo(x,y)}q=y}cx.stroke();cx.globalAlpha=1;tag(n,c,tx,top+15);tx+=48;cx.globalAlpha=ghost?.6:1}}
    cx.globalAlpha=1;tag(l.l,l.c||'#7cf5ad',w-9,top+15,true);top+=lh});

  if(!ghost){const x=X(now);cx.strokeStyle='rgba(124,245,173,.7)';cx.lineWidth=1;cx.beginPath();cx.moveTo(x,0);cx.lineTo(x,H);cx.stroke()}}

function drawWaves(){const w=cv.clientWidth,H=cv.clientHeight;if(!w)return;cx.clearRect(0,0,w,H);const f1=hz(P.f1),f2=hz(P.f2),span=4/f1,m=model,pb=playing?m.b.p-m.a.p*f2/f1:0;
  const A=t=>P.s1*(P.n1?-1:1)*wave(t*f1,P.wa),B=t=>P.s2*(P.n2?-1:1)*m.B(t*f1,pb+t*f2);
  [[A,'#ff7a5c',(P.n1?'− ':'+ ')+'A'],[B,'#f2c53d',(P.n2?'− ':'+ ')+'B'],[t=>A(t)+B(t),'#7cf5ad','Sum']].forEach(([f,c,n],i)=>{const h=H/3,mid=h*(i+.5),amp=(h/2-10)/(i===2?Math.max(1,P.s1+P.s2):2);cx.strokeStyle='rgba(124,245,173,.3)';cx.lineWidth=1;cx.setLineDash([4,4]);cx.beginPath();cx.moveTo(0,mid);cx.lineTo(w,mid);cx.stroke();cx.setLineDash([]);
    cx.beginPath();for(let x=0;x<=w;x++){const y=mid-f(x/w*span)*amp;x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.strokeStyle=c;cx.lineWidth=2;cx.globalAlpha=playing?1:.65;cx.stroke();cx.globalAlpha=1;tag(n,c,9,h*i+18)})}

// ---------- loop ----------
function tick(){requestAnimationFrame(tick);if(!v)return;
  let c=null;
  if(v.wave){drawWaves();dirty=false}
  else{if(dirty){dirty=false;preview=makePreview()}
    if(playing&&t0!==null&&hist.length){const now=ctx.currentTime-t0;let i=hist.length-1;while(i>0&&hist[i].t>now)i--;c=hist[i];
      const W=winLen(),x0=v.run?Math.max(0,now-W):0,a=[];for(let j=i;j>=0&&hist[j].t>=x0;j--)if(hist[j].t<=x0+W)a.push(hist[j]);draw(a.reverse(),x0,W,false,now)}
    else draw(preview.pts,0,preview.W,true,0)}
  v.read.forEach((r,i)=>{const b=$('read').children[i].lastChild,t=String(r[1](c));if(b.textContent!==t)b.textContent=t});
  for(const p of cabs)p.setAttribute('stroke-opacity',p.sig&&c&&c[p.sig]!==undefined?.45+.55*clamp(Math.abs(c[p.sig]),0,1):.9);
  const tn=performance.now()/1000;
  for(const k in lights){const on=k[1]==='P'?((tn-pingAt[k])%(P[k]/factor(Math.round(P[k[0]+'D']))))<Math.min(.12,P[k]/3):P[k];lights[k].setAttribute('fill',k[1]==='P'?(on?'#fff':'#9fb3d0'):on?'#3fe03a':'#2c5a2a')}}

// ---------- pictures, theme ----------
function pop(t,src){$('popT').textContent=t;const im=new Image();im.src=src;im.alt=t;$('popI').replaceChildren(im);$('pop').hidden=false;$('popX').focus()}
const closePop=()=>{$('pop').hidden=true};$('popX').onclick=closePop;$('pop').addEventListener('click',e=>{if(e.target.id==='pop')closePop()});addEventListener('keydown',e=>{if(e.key==='Escape')closePop()});
function theme(t){document.documentElement.setAttribute('data-theme',t);const b=$('theme');b.setAttribute('aria-pressed',t==='dark');b.textContent=t==='dark'?'מצב בהיר':'מצב כהה';try{localStorage.setItem('theme',t)}catch(e){}}
{let t='light';try{t=localStorage.getItem('theme')||'light'}catch(e){}theme(t)}
$('theme').onclick=()=>theme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark');

{const h=location.hash.slice(1);let i=TABS.findIndex(t=>t[0]===h||t[2].includes(h));openTab(Math.max(0,i),V[h]?h:undefined)}
window.PEGX={V,openTab,openView,TABS,render(k,sec){openView(k);const m=v.make(),sr=44100,o=new Float32Array(sr*sec);m.trig();for(let n=0;n<o.length;n++)o[n]=m.step(1/sr);return o}};
tick();
}
