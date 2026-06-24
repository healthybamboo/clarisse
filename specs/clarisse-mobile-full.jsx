import React, { useState } from "react";

// ─────────────────────────────────────────────────────────────
//  Clarisse — スマホ版 / フォーカス移動モデル
//  ・常に 上=原因 / 中央=注目ノード / 下=未来 の一貫レイアウト
//  ・どのノードをタップしても、それが新しい中心になり世界が再構成
//  ・上下ツリーは連続レールで親子連結。並行はレール分岐、深掘りは＋で展開
//  ・パンくず/戻るで元の中心へ復帰
// ─────────────────────────────────────────────────────────────

const C = {
  bg:"#EAEDE5", panel:"#FFFFFF", panel2:"#F1F3EC", line:"#CFD6C9",
  ink:"#293330", muted:"#697670", faint:"#9AA69E",
  past:"#B26A30", pastBg:"#F8EEE2", pastLine:"#E1C09A",
  future:"#2A8893", futureBg:"#E4F1F1", futureLine:"#A6D2D5",
  ember:"#C8431F", accent:"#5C8C4E", contested:"#B5860C",
};

function Mark({size=22}){
  return (
    <svg width={Math.round(size*1.15)} height={size} viewBox="-78 -70 140 122" fill="none">
      <defs><linearGradient id="cm" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#C8431F"/><stop offset="1" stopColor="#F2A35E"/></linearGradient></defs>
      <path d="M50 -42 C18 -64 -22 -64 -50 -36 C-72 -12 -72 26 -52 50" fill="none" stroke="url(#cm)" strokeWidth="14" strokeLinecap="round"/>
      <path d="M36 -26 C12 -44 -18 -42 -36 -22 C-52 -2 -50 28 -34 44" fill="none" stroke={C.ink} strokeWidth="13" strokeLinecap="round"/>
      <path d="M-8 -4 L-8 18 M0 -5 L0 18 M8 -4 L8 18" stroke={C.ink} strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

// ===== グラフ: 各ノードに causes(原因id) と futures(未来id) =====
const G = {
  yen:    {title:"円、1ドル160円突破", kind:"起点", detail:"日米金利差を背景に円売りが加速。", causes:["gap","boj","spec"], futures:["price","intv","exp","hike"]},
  gap:    {title:"日米の大きな金利差", kind:"事実", causes:["boj2","fed"], futures:["yen"]},
  boj:    {title:"日銀の緩和的な政策", kind:"背景", causes:["defl"], futures:["yen"]},
  spec:   {title:"投機筋の円売り", kind:"諸説あり", dash:true, causes:[], futures:["yen"]},
  boj2:   {title:"日銀が利上げに慎重", kind:"背景", causes:[], futures:["gap"]},
  fed:    {title:"米国の高金利が長期化", kind:"事実", causes:[], futures:["gap"]},
  defl:   {title:"長年のデフレ・低成長", kind:"背景", causes:[], futures:["boj"]},
  price:  {title:"輸入物価高で家計を圧迫", kind:"予測", causes:["yen","imp"], futures:["wage","spend"]},
  imp:    {title:"エネルギー・食料の輸入依存", kind:"背景", causes:[], futures:["price"]},
  intv:   {title:"為替介入の観測", kind:"予測", causes:["yen"], futures:["calm"]},
  exp:    {title:"輸出・観光に追い風", kind:"予測", causes:["yen"], futures:["earn"]},
  hike:   {title:"利上げ観測の高まり", kind:"予測", causes:["yen"], futures:[]},
  wage:   {title:"実質賃金の伸び悩み", kind:"予測", causes:["price"], futures:["coolspend"]},
  spend:  {title:"消費の買い控え", kind:"予測", causes:["price"], futures:[]},
  calm:   {title:"相場が一時的に落ち着く", kind:"予測", causes:["intv"], futures:[]},
  earn:   {title:"製造業の業績改善", kind:"予測", causes:["exp"], futures:[]},
  coolspend:{title:"個人消費の冷え込み", kind:"予測", causes:["wage"], futures:[]},
};
// エッジ確率 "from>to"
const P = {
  "gap>yen":78,"boj>yen":60,"spec>yen":30,"boj2>gap":70,"fed>gap":66,"defl>boj":55,
  "yen>price":72,"imp>price":65,"yen>intv":50,"yen>exp":55,"yen>hike":38,
  "price>wage":60,"price>spend":45,"intv>calm":48,"exp>earn":58,"wage>coolspend":58,
};

// 意見マップ(対立軸・要約・サイト別プレビュー)。主要ノードは専用、他は汎用生成
const OP = {
  yen:{axis:{title:"円安をどう評価するか",left:"打撃・是正すべき",right:"許容・恩恵もある"},
    summary:"家計打撃を重く見る是正派と、輸出・観光の恩恵を説く容認派に割れています。",
    ps:[
      {src:"くらし新報",dom:"kurashi.co.jp",th:"🛒",st:"懸念",camp:"是正派",pos:20,head:"家計は限界に"},
      {src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:46,head:"構造要因を解説"},
      {src:"マネー速報",dom:"money-flash.jp",th:"💹",st:"前向き",camp:"容認派",pos:72,head:"輸出には追い風"},
      {src:"財政当局より",dom:"gov.jp",th:"🏛️",st:"牽制",camp:"是正派",pos:32,head:"急変動を注視"},
    ]},
  price:{axis:{title:"物価高の受け止め",left:"生活防衛・批判的",right:"やむを得ない"},
    summary:"家計負担を重く見る声と、コスト構造上やむを得ないとする声に分かれています。",
    ps:[
      {src:"くらし新報",dom:"kurashi.co.jp",th:"🛒",st:"懸念",camp:"生活防衛派",pos:22,head:"定番品も値上げ"},
      {src:"業界紙",dom:"industry.jp",th:"🏭",st:"容認",camp:"容認派",pos:72,head:"原材料高で不可避"},
      {src:"消費者団体",dom:"consumer.org",th:"📣",st:"監視",camp:"生活防衛派",pos:30,head:"便乗値上げを注視"},
      {src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:48,head:"物価と賃金を分析"},
    ]},
  exp:{axis:{title:"円安と輸出の見方",left:"恩恵は一部に偏る",right:"全体に追い風"},
    summary:"輸出企業の追い風を評価する声と、恩恵が一部に偏るとの慎重な見方があります。",
    ps:[
      {src:"業界紙",dom:"industry.jp",th:"🏭",st:"前向き",camp:"楽観派",pos:74,head:"製造業に好機"},
      {src:"地域経済誌",dom:"local-econ.jp",th:"🗺️",st:"慎重",camp:"慎重派",pos:30,head:"恩恵は大企業中心"},
      {src:"観光協会",dom:"kanko.jp",th:"🧳",st:"歓迎",camp:"楽観派",pos:66,head:"インバウンド回復"},
      {src:"経済研究所",dom:"econ-lab.org",th:"🧭",st:"分析",camp:"中立",pos:48,head:"波及効果を試算"},
    ]},
};
const CAMP_COL={"是正派":"#B14A3C","容認派":"#2A8893","生活防衛派":"#B14A3C","楽観派":"#2A8893","慎重派":"#B26A30","中立":"#697670"};
const campCol=(c)=>CAMP_COL[c]||"#697670";

// ニューストップ
const NEWS=[
  {key:"yen",cat:"経済",title:"円、1ドル160円突破　「家計が限界」の声",src:"マネー速報",mins:18,comments:2310,hot:true,emoji:"💴",catC:"#5C8C4E"},
  {key:"bear",cat:"速報",title:"クマ、市街地のスーパーに侵入　住民騒然",src:"全国ニュース",mins:3,comments:1240,hot:true,emoji:"🐻",catC:"#C0392B"},
  {key:"me",cat:"海外",title:"中東で緊張が一気に高まる　原油が乱高下",src:"ワールド通信",mins:34,comments:890,emoji:"🛢️",catC:"#6E5BA6"},
  {key:"ai",cat:"IT",title:"生成AI規制、来春にも　現場に激震",src:"テックウォッチ",mins:52,comments:1670,emoji:"🤖",catC:"#2D7DB0"},
  {key:"price",cat:"生活",title:"値上げの春、再び　あの定番商品も…",src:"くらし新報",mins:80,comments:1580,emoji:"🛒",catC:"#C98A2B"},
  {key:"ev",cat:"海外",title:"EV販売がまさかの失速　戦略を転換",src:"ワールド通信",mins:95,comments:540,emoji:"🚗",catC:"#6E5BA6"},
];

// 任意トピックの汎用グラフ(円安以外)。{g, p} を返す
function genGraph(title){
  const g={
    seed:{title,kind:"起点",detail:"この出来事を起点に、原因と未来をたどります。",causes:["c1","c2","c3"],futures:["f1","f2","f3","f4"]},
    c1:{title:"直接のきっかけ",kind:"事実",causes:["c1a"],futures:["seed"]},
    c2:{title:"背景にある構造的な要因",kind:"背景",causes:[],futures:["seed"]},
    c3:{title:"一部で指摘される異説",kind:"諸説あり",dash:true,causes:[],futures:["seed"]},
    c1a:{title:"さらに根本の事情",kind:"背景",causes:[],futures:["c1"]},
    f1:{title:"短期的な影響が広がる",kind:"予測",causes:["seed"],futures:["f1a"]},
    f2:{title:"関係者・制度の対応が進む",kind:"予測",causes:["seed"],futures:[]},
    f3:{title:"周辺への波及・二次的影響",kind:"予測",causes:["seed"],futures:[]},
    f4:{title:"長期的な構造変化",kind:"予測",causes:["seed"],futures:[]},
    f1a:{title:"対応をめぐる議論の高まり",kind:"予測",causes:["f1"],futures:[]},
  };
  const p={"c1>seed":64,"c2>seed":50,"c3>seed":28,"c1a>c1":58,"seed>f1":66,"seed>f2":52,"seed>f3":44,"seed>f4":30,"f1>f1a":52};
  return {g,p};
}

function getOpinion(g,id){
  if(g===G&&OP[id]) return OP[id];
  const t=g[id]?g[id].title:"この出来事";
  return {axis:{title:"この論点をめぐる立場",left:"慎重・批判的",right:"前向き・擁護的"},
    summary:`「${t}」については、慎重に見る立場と前向きに捉える立場に分かれています。`,
    ps:[
      {src:"全国ニュース",dom:"zenkoku-news.jp",th:"📰",st:"中立報道",camp:"中立",pos:50,head:"事実関係を整理"},
      {src:"専門メディア",dom:"analysis.jp",th:"🧭",st:"分析",camp:"中立",pos:42,head:"背景を解説"},
      {src:"慎重派コラム",dom:"opinion-a.jp",th:"⚠️",st:"懸念",camp:"慎重派",pos:24,head:"リスクを指摘"},
      {src:"前向き派コラム",dom:"opinion-b.jp",th:"🌤️",st:"前向き",camp:"楽観派",pos:72,head:"好機と評価"},
    ]};
}

// 中心ノードから上下のツリーを生成(循環/祖先を回避)
function buildTree(g,p,id,dir,depth,block){
  const node=g[id]; if(!node) return [];
  const kids=(dir==="cause"?node.causes:node.futures)||[];
  return kids.filter(k=>!block.has(k)).map(k=>{
    const kn=g[k];
    const prob=dir==="cause"?p[`${k}>${id}`]:p[`${id}>${k}`];
    const nb=new Set(block); nb.add(k);
    return {id:k,title:kn.title,kind:kn.kind,dash:kn.dash,prob,
      children:depth>0?buildTree(g,p,k,dir,depth-1,nb):[]};
  });
}


export default function App(){
  const [tab,setTab]=useState("news");        // news | map
  const [gph,setGph]=useState({g:G,p:P});
  const [hist,setHist]=useState(["yen"]);     // フォーカス履歴
  const [sheet,setSheet]=useState(null);
  const [smode,setSmode]=useState("actions"); // actions | opinion
  const openSheet=(n)=>{ setSheet(n); setSmode("actions"); };
  const focus=hist[hist.length-1];
  const node=gph.g[focus];
  const block=new Set([focus]);
  const causes=buildTree(gph.g,gph.p,focus,"cause",0,block);
  const futures=buildTree(gph.g,gph.p,focus,"future",2,block);

  const moveTo=(id)=>{ if(id!==focus) setHist(h=>[...h,id]); };
  const gotoCrumb=(i)=>setHist(h=>h.slice(0,i+1));
  const openTopic=(item)=>{
    if(item.key==="yen"){ setGph({g:G,p:P}); setHist(["yen"]); }
    else if(item.key==="price"){ setGph({g:G,p:P}); setHist(["price"]); }
    else { setGph(genGraph(item.title)); setHist(["seed"]); }
    setSheet(null); setTab("map");
  };

  return (
    <div style={{minHeight:"100vh",background:"#cfd4cb",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"24px 12px",gap:14,fontFamily:"Inter,system-ui,sans-serif"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&family=Spline+Sans+Mono:wght@400;500&display=swap');
        .mono{font-family:'Spline Sans Mono',monospace}.disp{font-family:'Fraunces',serif}
        .tap{cursor:pointer}
        .recenter{animation:rc .36s cubic-bezier(.2,.8,.2,1)}@keyframes rc{from{transform:scale(.97);opacity:.4}to{transform:none;opacity:1}}
        .sheet{animation:up .28s cubic-bezier(.2,.8,.2,1)}@keyframes up{from{transform:translateY(100%)}to{transform:translateY(0)}}
        .scrim{animation:fade .2s}@keyframes fade{from{opacity:0}to{opacity:1}}
        .scroll::-webkit-scrollbar{width:0}
      `}</style>
      <div className="mono" style={{fontSize:12,color:"#41504a"}}>Clarisse — スマホ版・トップ→マップ（中心が入れ替わる）</div>

      <div style={{width:390,height:800,background:C.bg,borderRadius:42,boxShadow:"0 24px 70px rgba(20,30,26,.4)",border:"11px solid #1b211e",position:"relative",overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{position:"absolute",top:0,left:"50%",transform:"translateX(-50%)",width:150,height:26,background:"#1b211e",borderBottomLeftRadius:16,borderBottomRightRadius:16,zIndex:50}}/>
        <div style={{paddingTop:34,paddingBottom:10,paddingLeft:18,paddingRight:18,background:C.panel,borderBottom:`1px solid ${C.line}`,display:"flex",alignItems:"center",gap:9,flexShrink:0,zIndex:20}}>
          <Mark size={22}/><div className="disp" style={{fontSize:19,fontWeight:600,color:C.ink}}>Clarisse</div>
          <span className="mono" style={{fontSize:10,color:C.muted,marginLeft:"auto"}}>{tab==="news"?"ニューストップ":node.title.slice(0,10)}</span>
        </div>

        {/* パンくず(マップ時・たどってきた中心) */}
        {tab==="map"&&hist.length>1&&(
          <div className="scroll" style={{flexShrink:0,background:C.panel,borderBottom:`1px solid ${C.line}`,padding:"8px 12px",display:"flex",alignItems:"center",gap:6,overflowX:"auto",zIndex:20}}>
            <button className="tap" onClick={()=>setHist(h=>h.slice(0,-1))} style={{flexShrink:0,background:C.panel2,border:`1px solid ${C.line}`,borderRadius:8,padding:"4px 10px",fontSize:11,color:C.ink,fontFamily:"inherit",cursor:"pointer"}}>↩ 戻る</button>
            {hist.map((id,i)=>(
              <React.Fragment key={i}>
                {i>0&&<span style={{color:C.faint,flexShrink:0,fontSize:11}}>›</span>}
                <button className="tap" onClick={()=>gotoCrumb(i)} style={{flexShrink:0,background:i===hist.length-1?C.ink:"transparent",color:i===hist.length-1?"#fff":C.muted,border:`1px solid ${i===hist.length-1?C.ink:C.line}`,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:i===hist.length-1?600:400,fontFamily:"inherit",cursor:"pointer",maxWidth:130,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{gph.g[id].title}</button>
              </React.Fragment>
            ))}
          </div>
        )}

        {tab==="news"
          ? <NewsTab onOpen={openTopic}/>
          : (
        <div className="scroll" style={{flex:1,overflowY:"auto",padding:"14px 14px 28px"}}>
          <div className="recenter" key={focus}>
            <div className="mono" style={{fontSize:10,color:C.past,marginBottom:6,paddingLeft:14}}>▲ なぜ起きた — 原因（並行）</div>
            <Tree items={causes} tone="past" mode="center" joinBottom onMove={moveTo} onMenu={openSheet}/>
            <RailLink col={C.past}/>

            {/* 中央=注目ノード */}
            <div className="tap" onClick={()=>openSheet({id:focus,...node})} style={{background:C.panel,border:`2px solid ${C.ink}`,borderRadius:14,padding:"13px 14px",boxShadow:"0 6px 22px rgba(41,51,48,.16)"}}>
              <div style={{display:"flex",alignItems:"center",gap:7}}>
                <span className="mono" style={{fontSize:9,color:C.ember,border:`1px solid ${C.ember}`,borderRadius:4,padding:"1px 6px"}}>注目中</span>
                <span className="mono" style={{fontSize:9,color:C.muted}}>原因 {node.causes.length}・未来 {node.futures.length}</span>
                <button className="tap" onClick={(e)=>{e.stopPropagation();openSheet({id:focus,...node});}} style={{marginLeft:"auto",background:"none",border:"none",color:C.muted,fontSize:15,cursor:"pointer",lineHeight:1,padding:0}}>⋯</button>
              </div>
              <div className="disp" style={{fontSize:18,fontWeight:600,color:C.ink,marginTop:7,lineHeight:1.3}}>{node.title}</div>
              {node.detail&&<div style={{fontSize:11,color:C.muted,marginTop:5,lineHeight:1.45}}>{node.detail}</div>}
            </div>

            <RailLink col={C.future}/>
            <div className="mono" style={{fontSize:10,color:C.future,margin:"2px 0 6px",paddingLeft:14}}>▼ この先 — 同時に複数起こりうる（合計100%でない）</div>
            <Tree items={futures} tone="future" mode="expand" onMove={moveTo} onMenu={openSheet}/>
            {!futures.length&&<div className="mono" style={{fontSize:10.5,color:C.faint,paddingLeft:30,marginTop:2}}>この先はまだ未登録（本番では生成）。</div>}
            <div className="mono" style={{fontSize:9.5,color:C.faint,marginTop:14,padding:"0 8px",textAlign:"center",lineHeight:1.6}}>未来カードはタップでその場展開（中心は固定）。原因カードはタップでそこを中心に組み直し。</div>
          </div>
        </div>
        )}

        {/* 下部タブバー */}
        <div style={{flexShrink:0,background:C.panel,borderTop:`1px solid ${C.line}`,display:"flex",paddingBottom:18,paddingTop:8,zIndex:20}}>
          {[["news","ニュース","📰"],["map","マップ","🕸️"]].map(([k,l,ic])=>(
            <button key={k} className="tap" onClick={()=>setTab(k)} style={{flex:1,background:"none",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:3,cursor:"pointer"}}>
              <span style={{fontSize:18,filter:tab===k?"none":"grayscale(1) opacity(.5)"}}>{ic}</span>
              <span className="mono" style={{fontSize:9.5,color:tab===k?C.ember:C.faint,fontWeight:tab===k?600:400}}>{l}</span>
            </button>
          ))}
        </div>

        {sheet&&(
          <>
            <div className="scrim" onClick={()=>setSheet(null)} style={{position:"absolute",inset:0,background:"rgba(20,30,26,.42)",zIndex:60}}/>
            <div className="sheet scroll" style={{position:"absolute",left:0,right:0,bottom:0,maxHeight:"84%",overflowY:"auto",background:C.panel,borderTopLeftRadius:24,borderTopRightRadius:24,zIndex:61,boxShadow:"0 -10px 40px rgba(20,30,26,.25)"}}>
              <div style={{display:"flex",justifyContent:"center",paddingTop:10}}><div style={{width:38,height:4,borderRadius:2,background:C.line}}/></div>
              <div style={{padding:"12px 20px 26px"}}>
                {smode==="actions"?(
                  <>
                    <div className="disp" style={{fontSize:18,fontWeight:600,color:C.ink,lineHeight:1.35}}>{sheet.title}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:9,marginTop:14}}>
                      {sheet.id!==focus&&<button className="tap" onClick={()=>{moveTo(sheet.id);setSheet(null);}} style={{background:C.ink,border:"none",color:"#fff",borderRadius:11,padding:"13px",fontSize:13.5,fontWeight:600,fontFamily:"inherit",textAlign:"left",cursor:"pointer"}}>🎯 ここを中心にする</button>}
                      <button className="tap" style={{background:C.pastBg,border:`1px solid ${C.pastLine}`,color:C.past,borderRadius:11,padding:"13px",fontSize:13.5,fontWeight:600,fontFamily:"inherit",textAlign:"left",cursor:"pointer"}}>◀ 原因を増やす</button>
                      <button className="tap" style={{background:C.futureBg,border:`1px solid ${C.futureLine}`,color:C.future,borderRadius:11,padding:"13px",fontSize:13.5,fontWeight:600,fontFamily:"inherit",textAlign:"left",cursor:"pointer"}}>▶ 未来を増やす</button>
                      <button className="tap" onClick={()=>setSmode("opinion")} style={{background:C.accent,border:"none",color:"#fff",borderRadius:11,padding:"13px",fontSize:13.5,fontWeight:600,fontFamily:"inherit",textAlign:"left",cursor:"pointer"}}>👁 意見マップを見る</button>
                    </div>
                  </>
                ):(
                  <Opinion g={gph.g} node={sheet} onBack={()=>setSmode("actions")}/>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="mono" style={{fontSize:11,color:"#5a675f",maxWidth:380,textAlign:"center",lineHeight:1.6}}>
        画面の型は常に同じ（上=原因／中央=注目／下=未来）。カードをタップすると中心が入れ替わり、その出来事を軸に原因と未来が組み直されます。パンくずで戻れます。
      </div>
    </div>
  );
}

const RailLink=({col})=>(<div style={{position:"relative",height:16}}><div style={{position:"absolute",left:16,top:0,bottom:0,borderLeft:`2px solid ${col}`,opacity:.7}}/></div>);

// 連続レールのツリー。mode="center"=タップで中心移動 / "expand"=タップでその場展開
function Tree({items,tone,mode,joinBottom,onMove,onMenu}){
  const RAIL=16,CW=30,ELBOW=20;
  const col=tone==="future"?C.future:C.past;
  const bg=tone==="future"?C.futureBg:C.pastBg;
  const [open,setOpen]=useState({});
  const isOpen=(p)=>!!open[p];
  const Node=({n,isLast,path,depth})=>{
    const c=n.dash?C.contested:col;
    const bd=n.dash?C.contested:(tone==="future"?C.futureLine:C.pastLine);
    const kids=n.children&&n.children.length;
    const opened=isOpen(path);
    const expandable=mode==="expand"&&kids;
    const showKids=expandable&&opened;
    const down=!isLast||(depth===0&&joinBottom);
    const onCard=()=>{ if(mode==="center") onMove(n.id); else if(expandable) setOpen(o=>({...o,[path]:!opened})); };
    return (
      <div style={{display:"flex"}}>
        <div style={{width:CW,flexShrink:0,position:"relative"}}>
          <div style={{position:"absolute",left:RAIL,top:0,height:ELBOW,borderLeft:`2px ${n.dash?"dashed":"solid"} ${c}`,opacity:.7}}/>
          <div style={{position:"absolute",left:RAIL,top:ELBOW,width:CW-RAIL,borderTop:`2px ${n.dash?"dashed":"solid"} ${c}`,opacity:.7}}/>
          {down&&<div style={{position:"absolute",left:RAIL,top:ELBOW,bottom:0,borderLeft:`2px solid ${col}`,opacity:.7}}/>}
        </div>
        <div style={{flex:1,minWidth:0,paddingBottom:9}}>
          <span className="mono" style={{display:"inline-block",fontSize:9.5,color:c,border:`1px solid ${c}`,borderRadius:9,padding:"0 7px",background:C.bg,marginBottom:4}}>{n.prob!=null?`${n.prob}%`:"—"}</span>
          <div className="tap" onClick={onCard} style={{background:bg,border:`1.5px ${n.dash?"dashed":"solid"} ${bd}`,borderRadius:11,padding:"9px 11px",boxShadow:"0 2px 9px rgba(41,51,48,.07)"}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span className="mono" style={{fontSize:8.5,color:c,border:`1px solid ${c}`,borderRadius:4,padding:"1px 5px"}}>{n.kind||"予測"}</span>
              {mode==="center"&&<span className="mono" style={{fontSize:8.5,color:C.muted,marginLeft:2}}>タップで中心に</span>}
              {expandable&&<span className="mono" style={{fontSize:9,color:c,marginLeft:2}}>{opened?"▾ 閉じる":`▸ さらに先 ${kids}`}</span>}
              <button className="tap" onClick={(e)=>{e.stopPropagation();onMenu({id:n.id,title:n.title});}} style={{marginLeft:"auto",background:"none",border:"none",color:C.faint,fontSize:14,cursor:"pointer",lineHeight:1,padding:0}}>⋯</button>
            </div>
            <div style={{fontSize:12.5,fontWeight:600,lineHeight:1.35,color:C.ink,marginTop:5}}>{n.title}</div>
          </div>
          {showKids?<div style={{marginTop:9}}>{n.children.map((ch,i)=><Node key={i} n={ch} isLast={i===n.children.length-1} path={`${path}-${i}`} depth={depth+1}/>)}</div>:null}
        </div>
      </div>
    );
  };
  return <div>{items.map((n,i)=><Node key={i} n={n} isLast={i===items.length-1} path={`${tone}-${i}`} depth={0}/>)}</div>;
}

// 意見マップ(軸プロット＋要約＋サイト別プレビュー)
function Opinion({g,node,onBack}){
  const o=getOpinion(g,node.id);
  const camps=[...new Set(o.ps.map(p=>p.camp))];
  return (
    <div>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
        <button className="tap" onClick={onBack} style={{background:C.panel2,border:`1px solid ${C.line}`,borderRadius:8,padding:"4px 10px",fontSize:11,color:C.ink,fontFamily:"inherit",cursor:"pointer"}}>‹ 戻る</button>
        <div className="mono" style={{fontSize:10,color:C.accent}}>意見マッピング</div>
      </div>
      <div className="disp" style={{fontSize:16.5,fontWeight:600,color:C.ink,lineHeight:1.35,marginBottom:10}}>{node.title}</div>

      {/* 軸プロット */}
      <div style={{background:C.panel2,border:`1px solid ${C.line}`,borderRadius:11,padding:"12px 12px 8px"}}>
        <div className="mono" style={{fontSize:9.5,color:C.muted,textAlign:"center",marginBottom:6}}>{o.axis.title}</div>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span className="mono" style={{fontSize:9.5,color:C.past}}>◀ {o.axis.left}</span><span className="mono" style={{fontSize:9.5,color:C.future}}>{o.axis.right} ▶</span></div>
        <div style={{position:"relative",height:54}}>
          <div style={{position:"absolute",left:0,right:0,top:27,height:2,background:`linear-gradient(90deg,${C.past},${C.line},${C.future})`,borderRadius:2}}/>
          {o.ps.map((p,i)=>{const row=i%3;return(<div key={i} title={`${p.camp}｜${p.src}`} style={{position:"absolute",left:`${p.pos}%`,top:27+(row-1)*15,transform:"translate(-50%,-50%)",width:13,height:13,borderRadius:"50%",background:campCol(p.camp),border:`2px solid ${C.panel}`,boxShadow:"0 1px 3px rgba(0,0,0,.25)"}}/>);})}
        </div>
      </div>

      {/* 陣営凡例 */}
      <div style={{display:"flex",flexWrap:"wrap",gap:6,margin:"10px 0"}}>
        {camps.map(c=>(<span key={c} className="mono" style={{fontSize:9.5,color:campCol(c),border:`1px solid ${campCol(c)}`,borderRadius:12,padding:"2px 9px",display:"flex",alignItems:"center",gap:5}}><span style={{width:7,height:7,borderRadius:"50%",background:campCol(c)}}/>{c}（{o.ps.filter(p=>p.camp===c).length}）</span>))}
      </div>

      {/* 要約 */}
      <div style={{fontSize:11.5,color:C.ink,lineHeight:1.6,background:C.panel2,border:`1px solid ${C.line}`,borderRadius:9,padding:"9px 11px",marginBottom:12}}>📝 {o.summary}</div>

      {/* サイト別プレビュー */}
      <div className="mono" style={{fontSize:10,color:C.muted,marginBottom:7}}>各サイトの報じ方</div>
      {o.ps.map((p,i)=>{const col=campCol(p.camp);return(
        <div key={i} className="tap" style={{display:"flex",gap:10,background:C.panel,border:`1px solid ${C.line}`,borderRadius:10,overflow:"hidden",marginBottom:8}}>
          <div style={{width:62,flexShrink:0,background:`linear-gradient(135deg,${col}33,${col}0d)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>{p.th}</div>
          <div style={{flex:1,minWidth:0,padding:"9px 11px 9px 0"}}>
            <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:3}}><span style={{width:8,height:8,borderRadius:2,background:col,flexShrink:0}}/><span className="mono" style={{fontSize:9,color:C.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.src}・{p.dom}</span></div>
            <div style={{fontSize:12.5,fontWeight:600,color:C.ink,lineHeight:1.35}}>{p.head}</div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginTop:5}}><span className="mono" style={{fontSize:9,background:col,color:"#fff",borderRadius:4,padding:"1px 6px"}}>{p.st}</span><span className="mono" style={{fontSize:9,color:C.faint}}>{p.camp}</span><span className="mono" style={{fontSize:9,color:col,marginLeft:"auto"}}>記事へ ↗</span></div>
          </div>
        </div>
      );})}
      <div className="mono" style={{fontSize:9,color:C.faint,textAlign:"center",marginTop:6}}>事前生成（モック）の意見マップ</div>
    </div>
  );
}

// ===== ニューストップ(1カラム) =====
function NewsTab({onOpen}){
  const fmt=(m)=>m<60?`${m}分前`:`${Math.floor(m/60)}時間前`;
  const hero=NEWS[1];
  return (
    <div className="scroll" style={{flex:1,overflowY:"auto"}}>
      {/* カテゴリタブ */}
      <div className="scroll" style={{display:"flex",gap:0,background:C.panel,borderBottom:`2px solid ${C.line}`,overflowX:"auto",padding:"0 6px"}}>
        {[["トップ",C.ink,true],["速報","#C0392B"],["経済","#5C8C4E"],["海外","#6E5BA6"],["IT","#2D7DB0"],["生活","#C98A2B"]].map(([t,col,on])=>(
          <div key={t} style={{flexShrink:0,padding:"11px 14px",fontSize:13,fontWeight:on?700:500,color:on?col:C.muted,borderBottom:`3px solid ${on?col:"transparent"}`}}>{t}</div>
        ))}
      </div>
      {/* 速報帯 */}
      <div style={{background:"#C0392B",color:"#fff",padding:"6px 16px",display:"flex",alignItems:"center",gap:9}}>
        <span className="mono" style={{fontSize:9.5,fontWeight:700,background:"#fff",color:"#C0392B",borderRadius:3,padding:"1px 6px"}}>速報</span>
        <span style={{fontSize:11.5,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>クマの市街地侵入が各地で急増、政府が緊急会議へ</span>
      </div>
      {/* ヒーロー */}
      <div className="tap" onClick={()=>onOpen(hero)} style={{margin:"12px 14px",background:C.panel,border:`1px solid ${C.line}`,borderRadius:14,overflow:"hidden",boxShadow:"0 2px 10px rgba(41,51,48,.07)"}}>
        <div style={{height:118,background:`linear-gradient(135deg,${hero.catC}33,${hero.catC}11)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:46,position:"relative"}}>{hero.emoji}
          <span className="mono" style={{position:"absolute",top:9,left:9,fontSize:9.5,fontWeight:700,color:"#fff",background:"#C0392B",borderRadius:4,padding:"2px 7px"}}>速報 🔥</span>
        </div>
        <div style={{padding:"11px 13px"}}>
          <div className="disp" style={{fontSize:17,fontWeight:600,lineHeight:1.35,color:C.ink}}>{hero.title}</div>
          <div className="mono" style={{fontSize:9.5,color:C.muted,marginTop:7,display:"flex",gap:10}}><span>{hero.src}</span><span>{fmt(hero.mins)}</span><span>💬{hero.comments.toLocaleString()}</span></div>
          <div style={{marginTop:9,fontSize:11,color:C.ember,fontWeight:600}}>🕸️ この出来事の裏側をたどる →</div>
        </div>
      </div>
      {/* リスト */}
      {NEWS.map((f,i)=>(
        <div key={i} className="tap" onClick={()=>onOpen(f)} style={{margin:"0 14px 10px",background:C.panel,border:`1px solid ${C.line}`,borderRadius:12,padding:"11px 12px",display:"flex",gap:11}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
              <span className="mono" style={{fontSize:9,fontWeight:700,color:"#fff",background:f.catC,borderRadius:3,padding:"1px 6px"}}>{f.cat}</span>
              {f.hot&&<span className="mono" style={{fontSize:9,color:"#C0392B",fontWeight:700}}>🔥話題</span>}
            </div>
            <div style={{fontSize:13.5,fontWeight:600,lineHeight:1.4,color:C.ink}}>{f.title}</div>
            <div className="mono" style={{fontSize:9,color:C.muted,marginTop:6,display:"flex",gap:9}}><span>{f.src}</span><span>{fmt(f.mins)}</span><span>💬{f.comments.toLocaleString()}</span></div>
          </div>
          <div style={{width:64,height:64,flexShrink:0,borderRadius:10,background:`linear-gradient(135deg,${f.catC}33,${f.catC}0d)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>{f.emoji}</div>
        </div>
      ))}
      <div className="mono" style={{textAlign:"center",fontSize:8.5,color:C.faint,padding:"4px 0 16px",letterSpacing:"1px"}}>Fahrenheit <span style={{color:C.ember}}>451°</span> に捧ぐ</div>
    </div>
  );
}
