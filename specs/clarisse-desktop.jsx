import React, { useState } from "react";

// ─────────────────────────────────────────────────────────────
//  Clarisse — PC版（スマホのフォーカスモデルを横幅に展開）
//  ・左ナビ / 中央=フォーカスマップ(上=原因・中央=注目・下=未来) / 右=意見パネル常設
//  ・未来カード=その場展開 / 原因カード=中心すげ替え / パンくずで戻る
//  ・ニューストップ → 記事クリックでマップへ遷移
// ─────────────────────────────────────────────────────────────

const C = {
  bg:"#EAEDE5", bg2:"#E2E6DC", panel:"#FFFFFF", panel2:"#F1F3EC", line:"#CFD6C9",
  ink:"#293330", muted:"#697670", faint:"#9AA69E",
  past:"#B26A30", pastBg:"#F8EEE2", pastLine:"#E1C09A",
  future:"#2A8893", futureBg:"#E4F1F1", futureLine:"#A6D2D5",
  ember:"#C8431F", accent:"#5C8C4E", contested:"#B5860C",
};
const CAMP_COL={"是正派":"#B14A3C","容認派":"#2A8893","生活防衛派":"#B14A3C","楽観派":"#2A8893","慎重派":"#B26A30","中立":"#697670"};
const campCol=(c)=>CAMP_COL[c]||"#697670";

function Mark({size=24}){
  return (
    <svg width={Math.round(size*1.15)} height={size} viewBox="-78 -70 140 122" fill="none">
      <defs><linearGradient id="cm" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#C8431F"/><stop offset="1" stopColor="#F2A35E"/></linearGradient></defs>
      <path d="M50 -42 C18 -64 -22 -64 -50 -36 C-72 -12 -72 26 -52 50" fill="none" stroke="url(#cm)" strokeWidth="14" strokeLinecap="round"/>
      <path d="M36 -26 C12 -44 -18 -42 -36 -22 C-52 -2 -50 28 -34 44" fill="none" stroke={C.ink} strokeWidth="13" strokeLinecap="round"/>
      <path d="M-8 -4 L-8 18 M0 -5 L0 18 M8 -4 L8 18" stroke={C.ink} strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

// ===== 円安トピックの詳細グラフ(edge probをinline) =====
const YEN = {
  yen:    {title:"円、1ドル160円突破", kind:"起点", detail:"日米金利差を背景に円売りが加速。", causes:[{id:"gap",prob:78},{id:"boj",prob:60},{id:"spec",prob:30}], futures:[{id:"price",prob:72},{id:"intv",prob:50},{id:"exp",prob:55},{id:"hike",prob:38}]},
  gap:    {title:"日米の大きな金利差", kind:"事実", causes:[{id:"boj2",prob:70},{id:"fed",prob:66}], futures:[{id:"yen",prob:78}]},
  boj:    {title:"日銀の緩和的な政策", kind:"背景", causes:[{id:"defl",prob:55}], futures:[{id:"yen",prob:60}]},
  spec:   {title:"投機筋の円売り", kind:"諸説あり", dash:true, causes:[], futures:[{id:"yen",prob:30}]},
  boj2:   {title:"日銀が利上げに慎重", kind:"背景", causes:[], futures:[{id:"gap",prob:70}]},
  fed:    {title:"米国の高金利が長期化", kind:"事実", causes:[], futures:[{id:"gap",prob:66}]},
  defl:   {title:"長年のデフレ・低成長", kind:"背景", causes:[], futures:[{id:"boj",prob:55}]},
  price:  {title:"輸入物価高で家計を圧迫", kind:"予測", causes:[{id:"yen",prob:72},{id:"imp",prob:65}], futures:[{id:"wage",prob:60},{id:"spend",prob:45}]},
  imp:    {title:"エネルギー・食料の輸入依存", kind:"背景", causes:[], futures:[{id:"price",prob:65}]},
  intv:   {title:"為替介入の観測", kind:"予測", causes:[{id:"yen",prob:50}], futures:[{id:"calm",prob:48}]},
  exp:    {title:"輸出・観光に追い風", kind:"予測", causes:[{id:"yen",prob:55}], futures:[{id:"earn",prob:58}]},
  hike:   {title:"利上げ観測の高まり", kind:"予測", causes:[{id:"yen",prob:38}], futures:[]},
  wage:   {title:"実質賃金の伸び悩み", kind:"予測", causes:[{id:"price",prob:60}], futures:[{id:"coolspend",prob:58}]},
  spend:  {title:"消費の買い控え", kind:"予測", causes:[{id:"price",prob:45}], futures:[]},
  calm:   {title:"相場が一時的に落ち着く", kind:"予測", causes:[{id:"intv",prob:48}], futures:[]},
  earn:   {title:"製造業の業績改善", kind:"予測", causes:[{id:"exp",prob:58}], futures:[]},
  coolspend:{title:"個人消費の冷え込み", kind:"予測", causes:[{id:"wage",prob:58}], futures:[]},
};
const OP = {
  yen:{axis:{title:"円安をどう評価するか",left:"打撃・是正すべき",right:"許容・恩恵もある"},
    summary:"家計打撃を重く見る是正派と、輸出・観光の恩恵を説く容認派に割れています。",
    ps:[{src:"くらし新報",dom:"kurashi.co.jp",th:"🛒",st:"懸念",camp:"是正派",pos:20,head:"家計は限界に"},{src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:46,head:"構造要因を解説"},{src:"マネー速報",dom:"money-flash.jp",th:"💹",st:"前向き",camp:"容認派",pos:72,head:"輸出には追い風"},{src:"財政当局より",dom:"gov.jp",th:"🏛️",st:"牽制",camp:"是正派",pos:32,head:"急変動を注視"}]},
  price:{axis:{title:"物価高の受け止め",left:"生活防衛・批判的",right:"やむを得ない"},
    summary:"家計負担を重く見る声と、コスト構造上やむを得ないとする声に分かれています。",
    ps:[{src:"くらし新報",dom:"kurashi.co.jp",th:"🛒",st:"懸念",camp:"生活防衛派",pos:22,head:"定番品も値上げ"},{src:"業界紙",dom:"industry.jp",th:"🏭",st:"容認",camp:"容認派",pos:72,head:"原材料高で不可避"},{src:"消費者団体",dom:"consumer.org",th:"📣",st:"監視",camp:"生活防衛派",pos:30,head:"便乗値上げを注視"},{src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:48,head:"物価と賃金を分析"}]},
  exp:{axis:{title:"円安と輸出の見方",left:"恩恵は一部に偏る",right:"全体に追い風"},
    summary:"輸出企業の追い風を評価する声と、恩恵が一部に偏るとの慎重な見方があります。",
    ps:[{src:"業界紙",dom:"industry.jp",th:"🏭",st:"前向き",camp:"楽観派",pos:74,head:"製造業に好機"},{src:"地域経済誌",dom:"local-econ.jp",th:"🗺️",st:"慎重",camp:"慎重派",pos:30,head:"恩恵は大企業中心"},{src:"観光協会",dom:"kanko.jp",th:"🧳",st:"歓迎",camp:"楽観派",pos:66,head:"インバウンド回復"},{src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:48,head:"波及効果を試算"}]},
};

// ニューストップ
const NEWS=[
  {key:"yen",cat:"経済",title:"円、1ドル160円突破　「家計が限界」の声続出",src:"マネー速報",mins:18,comments:2310,hot:true,emoji:"💴",catC:"#5C8C4E"},
  {key:"bear",cat:"速報",title:"クマ、市街地のスーパーに侵入　住民騒然",src:"全国ニュース",mins:3,comments:1240,hot:true,emoji:"🐻",catC:"#C0392B"},
  {key:"me",cat:"海外",title:"中東で緊張が一気に高まる　原油市場が乱高下",src:"ワールド通信",mins:34,comments:890,emoji:"🛢️",catC:"#6E5BA6"},
  {key:"ai",cat:"IT",title:"生成AI規制、来春にも　クリエイター激震",src:"テックウォッチ",mins:52,comments:1670,emoji:"🤖",catC:"#2D7DB0"},
  {key:"rain",cat:"国内",title:"首都圏を襲った記録的大雨　交通網マヒ",src:"地域ニュース",mins:66,comments:760,emoji:"🌧️",catC:"#3E7C8C"},
  {key:"price",cat:"生活",title:"値上げの春、再び　あの定番商品もついに…",src:"くらし新報",mins:80,comments:1580,emoji:"🛒",catC:"#C98A2B"},
  {key:"ev",cat:"海外",title:"EV販売がまさかの失速　各社が戦略を転換",src:"ワールド通信",mins:95,comments:540,emoji:"🚗",catC:"#6E5BA6"},
  {key:"sns",cat:"IT",title:"大手SNS、未成年を締め出しへ",src:"テックウォッチ",mins:120,comments:2040,emoji:"📵",catC:"#2D7DB0"},
];

// 任意トピックの汎用グラフ(円安以外)
function genGraph(title){
  return {
    seed:{title,kind:"起点",detail:"この出来事を起点に、原因と未来をたどります。",
      causes:[{id:"c1",prob:64},{id:"c2",prob:50},{id:"c3",prob:28}],
      futures:[{id:"f1",prob:66},{id:"f2",prob:52},{id:"f3",prob:44},{id:"f4",prob:30}]},
    c1:{title:"直接のきっかけ",kind:"事実",causes:[{id:"c1a",prob:58}],futures:[{id:"seed",prob:64}]},
    c2:{title:"背景にある構造的な要因",kind:"背景",causes:[],futures:[{id:"seed",prob:50}]},
    c3:{title:"一部で指摘される異説",kind:"諸説あり",dash:true,causes:[],futures:[{id:"seed",prob:28}]},
    c1a:{title:"さらに根本の事情",kind:"背景",causes:[],futures:[{id:"c1",prob:58}]},
    f1:{title:"短期的な影響が広がる",kind:"予測",causes:[{id:"seed",prob:66}],futures:[{id:"f1a",prob:52}]},
    f2:{title:"関係者・制度の対応が進む",kind:"予測",causes:[{id:"seed",prob:52}],futures:[]},
    f3:{title:"周辺への波及・二次的影響",kind:"予測",causes:[{id:"seed",prob:44}],futures:[]},
    f4:{title:"長期的な構造変化",kind:"予測",causes:[{id:"seed",prob:30}],futures:[]},
    f1a:{title:"対応をめぐる議論の高まり",kind:"予測",causes:[{id:"f1",prob:52}],futures:[]},
  };
}
function getOpinion(g,id){
  if(g===YEN&&OP[id]) return OP[id];
  const t=g[id]?g[id].title:"この出来事";
  return {axis:{title:"この論点をめぐる立場",left:"慎重・批判的",right:"前向き・擁護的"},
    summary:`「${t}」については、慎重に見る立場と前向きに捉える立場に分かれています。`,
    ps:[{src:"全国ニュース",dom:"zenkoku-news.jp",th:"📰",st:"中立報道",camp:"中立",pos:50,head:"事実関係を整理"},{src:"専門メディア",dom:"analysis.jp",th:"🧭",st:"分析",camp:"中立",pos:42,head:"背景を解説"},{src:"慎重派コラム",dom:"opinion-a.jp",th:"⚠️",st:"懸念",camp:"慎重派",pos:24,head:"リスクを指摘"},{src:"前向き派コラム",dom:"opinion-b.jp",th:"🌤️",st:"前向き",camp:"楽観派",pos:72,head:"好機と評価"}]};
}

// 中心から上下ツリー生成
function buildTree(g,id,dir,depth,block){
  const node=g[id]; if(!node) return [];
  const kids=(dir==="cause"?node.causes:node.futures)||[];
  return kids.filter(k=>!block.has(k.id)).map(k=>{
    const kn=g[k.id]; const nb=new Set(block); nb.add(k.id);
    return {id:k.id,title:kn.title,kind:kn.kind,dash:kn.dash,prob:k.prob,
      children:depth>0?buildTree(g,k.id,dir,depth-1,nb):[]};
  });
}

export default function App(){
  const [view,setView]=useState("news");       // news | map
  const [gph,setGph]=useState(YEN);
  const [hist,setHist]=useState(["yen"]);
  const [opinionId,setOpinionId]=useState(null); // 右パネル対象
  const [grounding,setGrounding]=useState(false);

  const focus=hist[hist.length-1];
  const node=gph[focus];

  const openTopic=(item)=>{
    if(item.key==="yen"){ setGph(YEN); setHist(["yen"]); }
    else if(item.key==="price"){ setGph(YEN); setHist(["price"]); }
    else { setGph(genGraph(item.title)); setHist(["seed"]); }
    setOpinionId(null); setView("map");
  };
  const moveTo=(id)=>{ if(id!==focus){ setHist(h=>[...h,id]); setOpinionId(null);} };
  const gotoCrumb=(i)=>{ setHist(h=>h.slice(0,i+1)); setOpinionId(null); };

  return (
    <div style={{height:"100vh",display:"flex",flexDirection:"column",background:C.bg,fontFamily:"Inter,system-ui,sans-serif",color:C.ink,overflow:"hidden"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&family=Spline+Sans+Mono:wght@400;500&display=swap');
        .mono{font-family:'Spline Sans Mono',monospace}.disp{font-family:'Fraunces',serif}
        *{box-sizing:border-box}
        .tap{cursor:pointer;transition:transform .12s,box-shadow .18s,border-color .15s,background .15s}
        .card:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(41,51,48,.13)}
        .recenter{animation:rc .34s cubic-bezier(.2,.8,.2,1)}@keyframes rc{from{opacity:.35;transform:scale(.99)}to{opacity:1;transform:none}}
        .scroll::-webkit-scrollbar{width:9px}.scroll::-webkit-scrollbar-thumb{background:#cfd6c9;border-radius:5px}
        .navitem:hover{background:${C.panel2}}
      `}</style>

      <div style={{flex:1,display:"flex",minHeight:0}}>
        {/* ===== 左ナビ ===== */}
        <aside style={{width:228,flexShrink:0,background:C.panel,borderRight:`1px solid ${C.line}`,display:"flex",flexDirection:"column",padding:"18px 14px"}}>
          <div style={{display:"flex",alignItems:"center",gap:9,padding:"0 4px"}}>
            <Mark size={26}/>
            <div><div className="disp" style={{fontSize:21,fontWeight:600,letterSpacing:".3px"}}>Clarisse</div>
              <div className="mono" style={{fontSize:8.5,color:C.muted,marginTop:1}}>“なぜ?” から、その裏側へ</div></div>
          </div>

          <div style={{marginTop:22,display:"flex",flexDirection:"column",gap:3}}>
            <NavItem icon="📰" label="ニューストップ" active={view==="news"} onClick={()=>setView("news")}/>
            <NavItem icon="🕸️" label="因果マップ" active={view==="map"} onClick={()=>setView("map")}/>
          </div>

          {view==="map"&&(
            <div style={{marginTop:20}}>
              <div className="mono" style={{fontSize:9,color:C.faint,padding:"0 4px 6px"}}>たどってきた中心</div>
              <div style={{display:"flex",flexDirection:"column",gap:2}}>
                {hist.map((id,i)=>(
                  <button key={i} className="tap navitem" onClick={()=>gotoCrumb(i)} style={{textAlign:"left",background:i===hist.length-1?C.panel2:"transparent",border:"none",borderLeft:`2px solid ${i===hist.length-1?C.ember:"transparent"}`,borderRadius:"0 7px 7px 0",padding:"6px 8px",fontSize:11.5,color:i===hist.length-1?C.ink:C.muted,fontWeight:i===hist.length-1?600:400,fontFamily:"inherit",cursor:"pointer",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i>0?"↳ ":""}{gph[id].title}</button>
                ))}
              </div>
            </div>
          )}

          <div style={{marginTop:"auto",display:"flex",flexDirection:"column",gap:8}}>
            <div onClick={()=>setGrounding(g=>!g)} className="tap" style={{display:"flex",alignItems:"center",gap:9,background:grounding?C.futureBg:C.panel2,border:`1px solid ${grounding?C.future:C.line}`,borderRadius:10,padding:"9px 10px"}}>
              <div style={{width:36,height:20,borderRadius:10,background:grounding?C.future:C.line,position:"relative",flexShrink:0}}><span style={{position:"absolute",top:2,left:grounding?18:2,width:16,height:16,borderRadius:"50%",background:"#fff",transition:"left .15s"}}/></div>
              <div><div style={{fontSize:11,fontWeight:600}}>{grounding?"ライブAI参照":"事前生成(高速)"}</div><div className="mono" style={{fontSize:8.5,color:C.muted}}>{grounding?"実Web検索で裏取り":"待たずに表示"}</div></div>
            </div>
            <button className="tap navitem" style={{background:"transparent",border:`1px solid ${C.line}`,borderRadius:9,padding:"7px",fontSize:11,color:C.muted,fontFamily:"inherit",cursor:"pointer"}}>⚙ 情報ソース設定</button>
            <div className="mono" style={{textAlign:"center",fontSize:8,color:C.faint,letterSpacing:"1px"}}>Fahrenheit <span style={{color:C.ember}}>451°</span> に捧ぐ</div>
          </div>
        </aside>

        {/* ===== 中央 ===== */}
        {view==="news"
          ? <NewsPortal onOpen={openTopic}/>
          : <MapCanvas gph={gph} focus={focus} node={node} moveTo={moveTo} onOpinion={(id)=>setOpinionId(id)}/>}

        {/* ===== 右: 意見パネル ===== */}
        {view==="map"&&(
          <OpinionPanel gph={gph} id={opinionId||focus} grounding={grounding} onClose={()=>setOpinionId(null)} pinned={!opinionId}/>
        )}
      </div>
    </div>
  );
}

function NavItem({icon,label,active,onClick}){
  return (
    <button className="tap navitem" onClick={onClick} style={{display:"flex",alignItems:"center",gap:9,background:active?C.panel2:"transparent",border:"none",borderRadius:9,padding:"9px 10px",fontSize:13,fontWeight:active?600:500,color:active?C.ink:C.muted,fontFamily:"inherit",cursor:"pointer",textAlign:"left"}}>
      <span style={{fontSize:15,filter:active?"none":"grayscale(.4) opacity(.7)"}}>{icon}</span>{label}
    </button>
  );
}

// ===== ニューストップ =====
function NewsPortal({onOpen}){
  const fmt=(m)=>m<60?`${m}分前`:`${Math.floor(m/60)}時間前`;
  const hero=NEWS[1], rest=NEWS;
  return (
    <main className="scroll" style={{flex:1,overflowY:"auto",minWidth:0}}>
      {/* category strip */}
      <div style={{position:"sticky",top:0,zIndex:5,background:C.panel,borderBottom:`2px solid ${C.line}`,display:"flex",gap:0,padding:"0 22px"}}>
        {[["トップ",C.ink,true],["速報","#C0392B"],["経済","#5C8C4E"],["海外","#6E5BA6"],["IT","#2D7DB0"],["国内","#3E7C8C"],["生活","#C98A2B"]].map(([t,col,on])=>(
          <div key={t} style={{padding:"13px 16px",fontSize:13.5,fontWeight:on?700:500,color:on?col:C.muted,borderBottom:`3px solid ${on?col:"transparent"}`,cursor:"pointer"}}>{t}</div>
        ))}
      </div>
      <div style={{background:"#C0392B",color:"#fff",padding:"7px 22px",display:"flex",alignItems:"center",gap:10}}>
        <span className="mono" style={{fontSize:10,fontWeight:700,background:"#fff",color:"#C0392B",borderRadius:3,padding:"1px 7px"}}>速報</span>
        <span style={{fontSize:12.5,fontWeight:500}}>各地でクマの市街地侵入が相次ぐ、政府が緊急の対応会議を開催へ</span>
      </div>

      <div style={{padding:"20px 22px",maxWidth:1100,margin:"0 auto"}}>
        <div style={{display:"grid",gridTemplateColumns:"1.4fr 1fr",gap:18}}>
          {/* hero */}
          <div className="tap card" onClick={()=>onOpen(hero)} style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:16,overflow:"hidden"}}>
            <div style={{height:200,background:`linear-gradient(135deg,${hero.catC}33,${hero.catC}11)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:72,position:"relative"}}>{hero.emoji}
              <span className="mono" style={{position:"absolute",top:12,left:12,fontSize:10,fontWeight:700,color:"#fff",background:"#C0392B",borderRadius:4,padding:"3px 9px"}}>速報 🔥</span>
            </div>
            <div style={{padding:"15px 17px"}}>
              <div className="disp" style={{fontSize:23,fontWeight:600,lineHeight:1.3}}>{hero.title}</div>
              <div className="mono" style={{fontSize:10,color:C.muted,marginTop:9,display:"flex",gap:12}}><span>{hero.src}</span><span>{fmt(hero.mins)}</span><span>💬{hero.comments.toLocaleString()}</span></div>
              <div style={{marginTop:11,fontSize:11,color:C.ember,fontWeight:600}}>🕸️ この出来事の裏側をたどる →</div>
            </div>
          </div>
          {/* ranking */}
          <div style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:16,padding:"14px 16px"}}>
            <div className="disp" style={{fontSize:15,fontWeight:600,marginBottom:10,display:"flex",alignItems:"center",gap:7}}>🔥 いま読まれている</div>
            {NEWS.slice(0,5).map((f,i)=>(
              <div key={i} className="tap" onClick={()=>onOpen(f)} style={{display:"flex",gap:10,padding:"9px 0",borderBottom:i<4?`1px solid ${C.line}`:"none"}}>
                <span className="disp" style={{fontSize:20,fontWeight:600,color:i<3?C.ember:C.faint,width:20,flexShrink:0}}>{i+1}</span>
                <div><div style={{fontSize:12.5,fontWeight:600,lineHeight:1.4}}>{f.title}</div><div className="mono" style={{fontSize:9,color:C.muted,marginTop:3}}>{f.src}・💬{f.comments.toLocaleString()}</div></div>
              </div>
            ))}
          </div>
        </div>

        {/* grid of cards */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginTop:20}}>
          {rest.map((f,i)=>(
            <div key={i} className="tap card" onClick={()=>onOpen(f)} style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:13,overflow:"hidden"}}>
              <div style={{height:96,background:`linear-gradient(135deg,${f.catC}30,${f.catC}0c)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:40,position:"relative"}}>{f.emoji}
                <span className="mono" style={{position:"absolute",top:9,left:9,fontSize:9,fontWeight:700,color:"#fff",background:f.catC,borderRadius:3,padding:"1px 7px"}}>{f.cat}</span>
              </div>
              <div style={{padding:"11px 13px"}}>
                <div style={{fontSize:13,fontWeight:600,lineHeight:1.4,minHeight:36}}>{f.title}</div>
                <div className="mono" style={{fontSize:9,color:C.muted,marginTop:7,display:"flex",gap:9}}><span>{f.src}</span><span>{fmt(f.mins)}</span><span>💬{f.comments.toLocaleString()}</span></div>
              </div>
            </div>
          ))}
          {/* mock ad */}
          <div style={{background:C.panel2,border:`1px dashed ${C.line}`,borderRadius:13,padding:"13px",display:"flex",flexDirection:"column",justifyContent:"center"}}>
            <span className="mono" style={{fontSize:8.5,color:C.faint}}>広告・PR</span>
            <div style={{fontSize:12.5,fontWeight:600,marginTop:5,color:C.muted}}>あなたの知りたいニュースを、もっと深く。</div>
          </div>
        </div>
      </div>
    </main>
  );
}

// ===== 中央マップ(フォーカス) =====
function MapCanvas({gph,focus,node,moveTo,onOpinion}){
  const block=new Set([focus]);
  const causes=buildTree(gph,focus,"cause",0,block);
  const futures=buildTree(gph,focus,"future",2,block);
  return (
    <main className="scroll" style={{flex:1,overflowY:"auto",minWidth:0,position:"relative"}}>
      <div className="recenter" key={focus} style={{maxWidth:620,margin:"0 auto",padding:"26px 24px 60px"}}>
        <div className="mono" style={{fontSize:10,color:C.past,marginBottom:8,paddingLeft:16}}>▲ なぜ起きた — 原因（並行・クリックでそこを中心に）</div>
        <Tree items={causes} tone="past" mode="center" joinBottom moveTo={moveTo} onOpinion={onOpinion}/>
        <RailLink col={C.past}/>

        {/* 中央=注目 */}
        <div className="card" style={{background:C.panel,border:`2px solid ${C.ink}`,borderRadius:15,padding:"16px 18px",boxShadow:"0 8px 26px rgba(41,51,48,.16)"}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span className="mono" style={{fontSize:9.5,color:C.ember,border:`1px solid ${C.ember}`,borderRadius:4,padding:"1px 7px"}}>注目中</span>
            <span className="mono" style={{fontSize:9.5,color:C.muted}}>原因 {node.causes.length}・未来 {node.futures.length}</span>
            <button className="tap" onClick={()=>onOpinion(focus)} style={{marginLeft:"auto",background:C.accent,border:"none",color:"#fff",borderRadius:8,padding:"5px 12px",fontSize:11,fontWeight:600,fontFamily:"inherit",cursor:"pointer"}}>👁 意見マップ</button>
          </div>
          <div className="disp" style={{fontSize:24,fontWeight:600,marginTop:9,lineHeight:1.25}}>{node.title}</div>
          {node.detail&&<div style={{fontSize:12.5,color:C.muted,marginTop:6,lineHeight:1.5}}>{node.detail}</div>}
        </div>

        <RailLink col={C.future}/>
        <div className="mono" style={{fontSize:10,color:C.future,margin:"3px 0 8px",paddingLeft:16}}>▼ この先 — 同時に複数起こりうる（クリックでその場展開・合計100%でない）</div>
        <Tree items={futures} tone="future" mode="expand" moveTo={moveTo} onOpinion={onOpinion}/>
        {!futures.length&&<div className="mono" style={{fontSize:10.5,color:C.faint,paddingLeft:32,marginTop:2}}>この先はまだ未登録（本番では生成）。</div>}
      </div>
    </main>
  );
}

const RailLink=({col})=>(<div style={{position:"relative",height:18}}><div style={{position:"absolute",left:16,top:0,bottom:0,borderLeft:`2px solid ${col}`,opacity:.7}}/></div>);

function Tree({items,tone,mode,joinBottom,moveTo,onOpinion}){
  const RAIL=16,CW=32,ELBOW=22;
  const col=tone==="future"?C.future:C.past;
  const bg=tone==="future"?C.futureBg:C.pastBg;
  const [open,setOpen]=useState({});
  const Node=({n,isLast,path,depth})=>{
    const c=n.dash?C.contested:col;
    const bd=n.dash?C.contested:(tone==="future"?C.futureLine:C.pastLine);
    const kids=n.children&&n.children.length;
    const opened=!!open[path];
    const expandable=mode==="expand"&&kids;
    const down=!isLast||(depth===0&&joinBottom);
    const onCard=()=>{ if(mode==="center") moveTo(n.id); else if(expandable) setOpen(o=>({...o,[path]:!opened})); };
    return (
      <div style={{display:"flex"}}>
        <div style={{width:CW,flexShrink:0,position:"relative"}}>
          <div style={{position:"absolute",left:RAIL,top:0,height:ELBOW,borderLeft:`2px ${n.dash?"dashed":"solid"} ${c}`,opacity:.7}}/>
          <div style={{position:"absolute",left:RAIL,top:ELBOW,width:CW-RAIL,borderTop:`2px ${n.dash?"dashed":"solid"} ${c}`,opacity:.7}}/>
          {down&&<div style={{position:"absolute",left:RAIL,top:ELBOW,bottom:0,borderLeft:`2px solid ${col}`,opacity:.7}}/>}
        </div>
        <div style={{flex:1,minWidth:0,paddingBottom:10}}>
          <span className="mono" style={{display:"inline-block",fontSize:9.5,color:c,border:`1px solid ${c}`,borderRadius:9,padding:"0 8px",background:C.bg,marginBottom:5}}>{n.prob!=null?`${n.prob}%`:"—"}</span>
          <div className="tap card" onClick={onCard} style={{background:bg,border:`1.5px ${n.dash?"dashed":"solid"} ${bd}`,borderRadius:12,padding:"11px 13px"}}>
            <div style={{display:"flex",alignItems:"center",gap:7}}>
              <span className="mono" style={{fontSize:9,color:c,border:`1px solid ${c}`,borderRadius:4,padding:"1px 6px"}}>{n.kind||"予測"}</span>
              {mode==="center"&&<span className="mono" style={{fontSize:9,color:C.muted}}>クリックで中心に</span>}
              {expandable&&<span className="mono" style={{fontSize:9.5,color:c}}>{opened?"▾ 閉じる":`▸ さらに先 ${kids}`}</span>}
              <button className="tap" onClick={(e)=>{e.stopPropagation();onOpinion(n.id);}} style={{marginLeft:"auto",background:"none",border:`1px solid ${C.line}`,color:C.muted,borderRadius:7,padding:"2px 8px",fontSize:9,fontFamily:"inherit",cursor:"pointer"}}>意見</button>
            </div>
            <div style={{fontSize:14,fontWeight:600,lineHeight:1.35,marginTop:6}}>{n.title}</div>
          </div>
          {expandable&&opened?<div style={{marginTop:10}}>{n.children.map((ch,i)=><Node key={i} n={ch} isLast={i===n.children.length-1} path={`${path}-${i}`} depth={depth+1}/>)}</div>:null}
        </div>
      </div>
    );
  };
  return <div>{items.map((n,i)=><Node key={i} n={n} isLast={i===items.length-1} path={`${tone}-${i}`} depth={0}/>)}</div>;
}

// ===== 右: 意見パネル =====
function OpinionPanel({gph,id,grounding,onClose,pinned}){
  const o=getOpinion(gph,id);
  const node=gph[id];
  const camps=[...new Set(o.ps.map(p=>p.camp))];
  return (
    <aside className="scroll" style={{width:360,flexShrink:0,background:C.panel,borderLeft:`1px solid ${C.line}`,overflowY:"auto",padding:"20px 18px"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
        <div className="mono" style={{fontSize:10,color:C.accent}}>意見マッピング</div>
        <span className="mono" style={{fontSize:8.5,color:C.faint,marginLeft:"auto"}}>{grounding?"ライブAI参照":"事前生成"}</span>
      </div>
      <div className="disp" style={{fontSize:18,fontWeight:600,lineHeight:1.3,marginBottom:12}}>{node.title}</div>

      <div style={{background:C.panel2,border:`1px solid ${C.line}`,borderRadius:11,padding:"13px 13px 9px"}}>
        <div className="mono" style={{fontSize:9.5,color:C.muted,textAlign:"center",marginBottom:7}}>{o.axis.title}</div>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span className="mono" style={{fontSize:9.5,color:C.past}}>◀ {o.axis.left}</span><span className="mono" style={{fontSize:9.5,color:C.future}}>{o.axis.right} ▶</span></div>
        <div style={{position:"relative",height:60}}>
          <div style={{position:"absolute",left:0,right:0,top:30,height:2,background:`linear-gradient(90deg,${C.past},${C.line},${C.future})`,borderRadius:2}}/>
          {o.ps.map((p,i)=>{const row=i%3;return(<div key={i} title={`${p.camp}｜${p.src}`} style={{position:"absolute",left:`${p.pos}%`,top:30+(row-1)*16,transform:"translate(-50%,-50%)",width:14,height:14,borderRadius:"50%",background:campCol(p.camp),border:`2px solid ${C.panel}`,boxShadow:"0 1px 3px rgba(0,0,0,.25)"}}/>);})}
        </div>
      </div>

      <div style={{display:"flex",flexWrap:"wrap",gap:6,margin:"11px 0"}}>
        {camps.map(c=>(<span key={c} className="mono" style={{fontSize:9.5,color:campCol(c),border:`1px solid ${campCol(c)}`,borderRadius:12,padding:"2px 9px",display:"flex",alignItems:"center",gap:5}}><span style={{width:7,height:7,borderRadius:"50%",background:campCol(c)}}/>{c}（{o.ps.filter(p=>p.camp===c).length}）</span>))}
      </div>

      <div style={{fontSize:11.5,color:C.ink,lineHeight:1.6,background:C.panel2,border:`1px solid ${C.line}`,borderRadius:9,padding:"10px 12px",marginBottom:13}}>📝 {o.summary}</div>

      <div className="mono" style={{fontSize:10,color:C.muted,marginBottom:8}}>各サイトの報じ方</div>
      {o.ps.map((p,i)=>{const col=campCol(p.camp);return(
        <a key={i} className="tap card" href={`https://www.google.com/search?q=${encodeURIComponent(p.src+" "+node.title)}`} target="_blank" rel="noreferrer" style={{display:"flex",gap:10,textDecoration:"none",color:"inherit",background:C.panel,border:`1px solid ${C.line}`,borderRadius:10,overflow:"hidden",marginBottom:9}}>
          <div style={{width:66,flexShrink:0,background:`linear-gradient(135deg,${col}33,${col}0d)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26}}>{p.th}</div>
          <div style={{flex:1,minWidth:0,padding:"9px 11px 9px 0"}}>
            <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:3}}><span style={{width:8,height:8,borderRadius:2,background:col,flexShrink:0}}/><span className="mono" style={{fontSize:9,color:C.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.src}・{p.dom}</span></div>
            <div style={{fontSize:13,fontWeight:600,lineHeight:1.35}}>{p.head}</div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginTop:6}}><span className="mono" style={{fontSize:9,background:col,color:"#fff",borderRadius:4,padding:"1px 6px"}}>{p.st}</span><span className="mono" style={{fontSize:9,color:C.faint}}>{p.camp}</span><span className="mono" style={{fontSize:9,color:col,marginLeft:"auto"}}>検索 ↗</span></div>
          </div>
        </a>
      );})}
      <div className="mono" style={{fontSize:9,color:C.faint,textAlign:"center",marginTop:4}}>{pinned?"中央ノードの意見マップ":"選択ノードの意見マップ"}</div>
    </aside>
  );
}
