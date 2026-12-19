"use strict";
const $=id=>document.getElementById(id);
const N=window.Quiet;
let uiLanguage="pt-BR",staticLabels=null;
function locale(){return uiLanguage==="en"?"en-US":"pt-BR"}
function tr(text){return uiLanguage==="en"?(QUIET_EN[text]||text):text}
function resolveLanguage(value){if(value==="en"||value==="pt-BR")return value;const system=N?.deviceLanguage?.()||navigator.language||"pt";return system.toLowerCase().startsWith("pt")?"pt-BR":"en"}
function applyStaticLanguage(){
  document.documentElement.lang=uiLanguage;
  if(!staticLabels){
    staticLabels=[];
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let n;while((n=walker.nextNode()))if(n.nodeValue.trim()&&Object.prototype.hasOwnProperty.call(QUIET_EN,n.nodeValue.trim()))staticLabels.push({node:n,original:n.nodeValue,kind:"text"});
    for(const e of document.querySelectorAll("[aria-label],[placeholder],[title]"))for(const attr of ["aria-label","placeholder","title"]){const value=e.getAttribute(attr);if(value&&Object.prototype.hasOwnProperty.call(QUIET_EN,value))staticLabels.push({node:e,original:value,kind:attr})}
  }
  for(const item of staticLabels){if(item.kind==="text")item.node.nodeValue=item.original.replace(item.original.trim(),tr(item.original.trim()));else item.node.setAttribute(item.kind,tr(item.original))}
}
function languageRow(onChange){
  const row=node("div","setting-row"),select=node("select");row.append(node("label","",tr("Idioma")));
  for(const [value,label] of [["system",tr("Sistema")],["pt-BR","Português (Brasil)"],["en","English"]])select.append(new Option(label,value));
  select.setAttribute("aria-label",tr("Idioma"));select.value=settings.language||"system";
  select.onchange=()=>{settings.language=select.value;uiLanguage=resolveLanguage(settings.language);saveSettings();applyStaticLanguage();onChange?.()};
  row.append(select);return row
}
const DEFAULTS={language:"system",theme:"amoled",customBg:"#000000",customFg:"#ffffff",font:"serif",customFont:null,size:20,line:1.6,word:0,letter:0,paragraph:.85,margin:25,vpad:24,align:"left",weight:400,volume:false,keepScreenOn:true,swipe:true,brightness:-1,rememberHidden:true,hideOnOpen:true,markColor:"#F8D74E",markStyle:"highlight",quoteStyle:"black"};
const THEMES={amoled:["#000000","#ffffff","Preto"],white:["#ffffff","#171717","Branco"],sepia:["#efe4cf","#49382a","Sépia"],gray:["#242424","#e5e5e5","Cinza"],green:["#dce6d8","#273c30","Verde"]};
const COLORS=["#F8D74E","#F5A623","#E85D5D","#B93A48","#ED80B1","#A775E0","#745CE8","#447EDC","#48B5ED","#46D2CD","#36AC91","#64C66C","#B1CE6A","#A98B67","#9CA3AF","#F4F4F4"];
const FONTS={serif:"Georgia,serif",sans:"system-ui,sans-serif",mono:"monospace",roboto:"Roboto,Arial,sans-serif",noto:"'Noto Serif',Georgia,serif",custom:"QuietCustom,serif"};
let state={books:[],settings:{}},settings={...DEFAULTS},book=null,chapter=0,page=0,pages=1,hidden=true,selection=null,currentPath="",modal=null,toastTimer,saveTimer,layoutToken=0,searchToken=0,lastWidth=0,lastHeight=0,resizeTimer,searchHit=null;
let touchStart=null,suppressClickUntil=0,collectionFilter="";
// Page totals are per book and layout, not hard-coded EPUB print pages.
const pageCountCache=new Map();
let pageIndex=null,countGeneration=0,countTimer=null,countProbe=null;
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,fn,cls="",aria){const b=node("button",cls,text);b.type="button";b.addEventListener("click",fn);if(aria)b.setAttribute("aria-label",aria);return b}
function safeParse(text,fallback){try{return JSON.parse(text)}catch(e){return fallback}}
function getState(){if(N)state=safeParse(N.getState(),state);state.books=Array.isArray(state.books)?state.books:[];settings={...DEFAULTS,...(state.settings||{})};uiLanguage=resolveLanguage(settings.language);applyStaticLanguage()}
function saveSettings(){if(N)N.settings(JSON.stringify(settings));state.settings={...settings}}
function updateBook(patch){if(!book)return;Object.assign(book,patch);if(N)N.saveBook(book.id,JSON.stringify(patch))}
function authorLabel(b){return b.author==="Autor desconhecido"||b.author==="Unknown author"?tr("Autor desconhecido"):b.author}
function sectionLabel(label){if(!label)return tr("Seção");const m=/^(?:Seção|Section) (\d+)$/.exec(label);return m?tr("Seção ")+m[1]:label}
function bookUrl(id,path){return "/book/"+id+"/"+path.split("/").map(encodeURIComponent).join("/")}
function formatPct(b){return Math.min(100,Math.max(0,Math.round(Number(b.position?.percent||0))))}
function toast(text){$("toast").textContent=text;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3300)}
function busy(text){$("busyText").textContent=text;$("busy").hidden=false}
function unbusy(){$("busy").hidden=true}
function error(text){unbusy();toast(text)}
function cover(b){const c=node("div","cover");const f=node("div","cover-fallback");f.append(node("strong","",b.title),node("small","",b.author));c.append(f);if(b.cover){const img=node("img");img.alt="";img.loading="lazy";img.addEventListener("load",()=>f.hidden=true);img.addEventListener("error",()=>img.remove());img.src=bookUrl(b.id,b.cover);c.append(img)}return c}
function renderLibrary(){
  $("library").hidden=false;$("reader").hidden=true;const all=state.books;
  $("count").textContent=all.length?all.length+" "+(all.length===1?tr("livro na biblioteca"):tr("livros na biblioteca")):tr("Seus livros, no seu ritmo.");
  const select=$("collectionFilter");const collections=[...new Set(all.map(b=>b.collection).filter(Boolean))].sort((a,b)=>a.localeCompare(b));select.replaceChildren(new Option(tr("Todas as coleções"),""),...collections.map(s=>new Option(s,s)));if(collections.includes(collectionFilter))select.value=collectionFilter;else collectionFilter="";
  const q=$("filter").value.trim().toLocaleLowerCase(locale()),sort=$("sort").value;
  let list=all.filter(b=>(!collectionFilter||b.collection===collectionFilter)&&(!q||(b.title+" "+b.author).toLocaleLowerCase(locale()).includes(q)));
  list.sort((a,b)=>sort==="title"?a.title.localeCompare(b.title):sort==="author"?a.author.localeCompare(b.author):sort==="added"?b.added-a.added:sort==="progress"?formatPct(b)-formatPct(a):(b.lastOpened||b.added)-(a.lastOpened||a.added));
  const continueBook=all.filter(b=>b.lastOpened&&!b.finished&&formatPct(b)<100).sort((a,b)=>b.lastOpened-a.lastOpened)[0];
  $("continue").hidden=!continueBook||!!q||!!collectionFilter;$("continueCard").replaceChildren();
  if(continueBook){const c=button("",()=>openBook(continueBook),"continue-card");const d=node("div","details");d.append(node("div","name",continueBook.title),node("div","author",authorLabel(continueBook)));const p=node("div","progress");const fill=node("span");fill.style.width=formatPct(continueBook)+"%";p.append(fill);d.append(p,node("div","percent",formatPct(continueBook)+tr("% lido")));c.append(cover(continueBook),d);$("continueCard").append(c)}
  $("bookList").replaceChildren();
  for(const b of list){const c=node("div","book-card");const open=button("",()=>openBook(b),"open-book",b.title);open.append(cover(b),node("div","name",b.title),node("div","author",authorLabel(b)),node("div","status-small",b.finished?tr("Concluído"):formatPct(b)>0?formatPct(b)+tr("% lido"):tr("Não iniciado")));c.append(open,button("⋮",()=>bookMenu(b),"book-more",tr("Opções do livro")));$("bookList").append(c)}
  $("empty").hidden=all.length!==0;$("bookList").parentElement.hidden=all.length===0;
  if(all.length&&!list.length)$("bookList").append(node("p","result-empty",tr("Nenhum livro encontrado.")));
}
function sheet(title,content,kind="panel"){
  modal=kind;$("sheetTitle").textContent=title;$("sheetContent").replaceChildren(content);$("overlay").hidden=false;$("sheet").scrollTop=0;
}
function closeSheet(){if(modal==="import"&&N)N.cancelImport();modal=null;$("overlay").hidden=true;$("sheetContent").replaceChildren()}
function cancelSheet(){closeSheet();clearSelection()}
function importPrompt(json){
  unbusy();const b=safeParse(json,null);if(!b)return;const c=node("div");const preview=node("div","continue-card");const details=node("div","details");details.append(node("div","name",b.title),node("div","author",authorLabel(b)),node("div","muted",b.chapters.length+tr(" seções")));preview.append(cover(b),details);c.append(preview,node("p","info",tr("Desejas incluir este livro na biblioteca? O arquivo será copiado para o armazenamento privado do QuietReader.")));const actions=node("div","button-row");
  actions.append(button(tr("Só abrir"),()=>acceptImport(false),"secondary"),button(tr("Adicionar"),()=>acceptImport(true),"primary"));c.append(actions);sheet(tr("Importar livro"),c,"import")
}
function acceptImport(save){const b=N?safeParse(N.accept(save),null):null;modal=null;$("overlay").hidden=true;if(!b?.id){toast(tr("Não foi possível abrir."));return}if(save)getState();openBook(save?(state.books.find(x=>x.id===b.id)||b):b)}
function openExisting(id){unbusy();getState();const b=state.books.find(x=>x.id===id);if(b)openBook(b);else toast(tr("Livro não encontrado."))}
function bookMenu(b){
  const c=node("div");c.append(node("p","muted",authorLabel(b)));const collection=node("input","text-field");collection.placeholder=tr("Coleção ou categoria");collection.value=b.collection||"";c.append(node("div","section-label",tr("Coleção")),collection,button(tr("Salvar coleção"),()=>{b.collection=collection.value.trim();N?.saveBook(b.id,JSON.stringify({collection:b.collection}));closeSheet();renderLibrary()},"secondary full"));const list=node("div","sheet-list");
  list.append(button(tr("Abrir livro"),()=>{closeSheet();openBook(b)}),button(b.finished?tr("Marcar como não concluído"):tr("Marcar como concluído"),()=>{b.finished=!b.finished;N?.saveBook(b.id,JSON.stringify({finished:b.finished}));closeSheet();renderLibrary()}),button(tr("Exportar anotações"),()=>exportNotes(b)),button(tr("Remover da biblioteca"),()=>{const nc=node("div");nc.append(node("p","",tr("A cópia interna do EPUB e suas marcações serão removidas. O arquivo original não será alterado.")));const a=node("div","button-row");a.append(button(tr("Cancelar"),()=>bookMenu(b),"secondary"),button(tr("Remover"),()=>{N?.remove(b.id);getState();closeSheet();renderLibrary()},"danger secondary"));nc.append(a);sheet(tr("Remover livro?"),nc)},"danger"));c.append(list);sheet(b.title,c)
}
function librarySettings(){
  const c=node("div"),list=node("div","sheet-list");
  list.append(button(tr("Importar livros (EPUB)"),()=>{closeSheet();N?.pick()}),button(tr("Preferências de leitura"),()=>openSettings()),button(tr("Exportar todas as anotações"),()=>exportNotes()),button(tr("Criar backup ZIP"),()=>{closeSheet();N?.backup()}),button(tr("Restaurar backup ZIP"),()=>{const d=node("div");d.append(node("p","",tr("A restauração adiciona livros ausentes e recupera preferências. Livros já existentes e suas marcações são preservados.")));d.append(button(tr("Selecionar backup"),()=>{closeSheet();N?.restore()},"primary full"));sheet(tr("Restaurar biblioteca"),d)}));
  c.append(languageRow(()=>{if(!book)renderLibrary();librarySettings()}),list,node("div","section-label","QuietReader 0.3.1"),node("p","muted",tr("Leitor EPUB offline. Nenhum acesso à rede. Livros e anotações são locais. Cria backups antes de desinstalar o aplicativo.")));sheet(tr("Configurações"),c)
}
function openBook(b){
  if(book)savePosition();
  resetPageIndex();closeSheet();unbusy();book=b;book.annotations=Array.isArray(book.annotations)?book.annotations:[];book.bookmarks=Array.isArray(book.bookmarks)?book.bookmarks:[];
  $("library").hidden=true;$("reader").hidden=false;$("readerTitle").textContent=book.title;
  hidden=!!settings.hideOnOpen;applySettings();applyChrome(false);
  const pos=b.position||{chapter:0,offset:0,ratio:0};updateBook({lastOpened:Date.now()});
  loadChapter(clamp(Number(pos.chapter)||0,0,b.chapters.length-1),pos);
}
function closeBook(){
  if(!book)return;savePosition();resetPageIndex();book=null;searchHit=null;N?.readMode(false,false,false,false);N?.brightness(-1);$("flow").replaceChildren();closeSheet();clearSelection();getState();renderLibrary()
}
function back(){if(!$("overlay").hidden){cancelSheet();return}if(book){if(selection){clearSelection();return}if(hidden){hidden=false;applyChrome(true);return}closeBook();return}N?.finishApp()}
function clamp(x,a,b){return Math.min(b,Math.max(a,x))}
function applySettings(){
  const r=document.documentElement,t=THEMES[settings.theme]||[settings.customBg,settings.customFg];
  for(const [k,v] of Object.entries({"--readerbg":t[0],"--readerfg":t[1],"--font":FONTS[settings.font]||FONTS.serif,"--size":settings.size+"px","--lineheight":settings.line,"--wordspace":settings.word+"px","--letterspace":settings.letter+"px","--paragraph":settings.paragraph+"em","--margin":settings.margin+"px","--vpad":settings.vpad+"px","--alignment":settings.align,"--weight":settings.weight}))r.style.setProperty(k,v);
  if(settings.customFont?.file&&/^[a-f0-9]{64}\.(ttf|otf)$/.test(settings.customFont.file)){
    let custom=$("customFontStyle");if(!custom){custom=node("style");custom.id="customFontStyle";document.head.append(custom)}custom.textContent="@font-face{font-family:QuietCustom;src:url('/font/"+settings.customFont.file+"')}";
  }
  if(book){N?.brightness(Number(settings.brightness));N?.readMode(true,hidden,settings.volume,settings.keepScreenOn)}
}
function applyChrome(relayout){
  if(!book)return;const anchor=relayout?readingLocation():null;$("chrome").hidden=hidden;N?.readMode(true,hidden,settings.volume,settings.keepScreenOn);
  if(anchor){updateBook({position:anchor});setTimeout(()=>{if(book)layoutPages(anchor)},120)}
}
function chapterRaw(i){return N?safeParse(N.chapter(book.id,i),{error:tr("Falha ao ler a seção.")}):{error:tr("Leitor nativo indisponível.")}}
function normalize(base,href){
  try{
    const url=new URL(href,"https://epub.local/"+base.split("/").map(encodeURIComponent).join("/"));
    if(url.origin!=="https://epub.local")return null;
    return {path:decodeURIComponent(url.pathname.slice(1)),fragment:decodeURIComponent(url.hash.slice(1))}
  }catch(e){return null}
}
const permitted=new Set(("p div section article aside header footer main nav h1 h2 h3 h4 h5 h6 span b strong i em u s del ins small sup sub mark code pre blockquote q cite abbr ruby rt rp ul ol li dl dt dd table colgroup col caption thead tbody tfoot tr th td hr br a img figure figcaption center time address").split(" "));
const removed=new Set(["script","style","link","meta","base","iframe","object","embed","form","input","button","textarea","select","audio","video","canvas","math","noscript","template"]);
function sanitized(raw,path){
  const doc=new DOMParser().parseFromString(raw,"text/html"),out=document.createDocumentFragment();
  function copy(n,parent){
    if(n.nodeType===3){parent.append(document.createTextNode(n.nodeValue));return}
    if(n.nodeType!==1)return;const tag=n.localName.toLowerCase();if(removed.has(tag))return;
    if(tag==="svg"){
      const image=n.querySelector("image");if(image){const href=image.getAttribute("href")||image.getAttribute("xlink:href");if(href){const normalized=normalize(path,href);if(normalized){const el=node("img");el.src=bookUrl(book.id,normalized.path);el.alt=image.getAttribute("aria-label")||tr("Ilustração");parent.append(el)}}}return;
    }
    if(!permitted.has(tag)){for(const child of n.childNodes)copy(child,parent);return}
    const e=node(tag),id=n.getAttribute("id")||n.getAttribute("name");
    if(id)e.id="epub-"+id;
    const lang=n.getAttribute("lang")||n.getAttribute("xml:lang");if(lang)e.lang=lang;
    const dir=n.getAttribute("dir");if(dir==="rtl"||dir==="ltr")e.dir=dir;
    if(tag==="img"){
      const src=n.getAttribute("src");if(!src)return;const normalized=normalize(path,src);
      if(!normalized)return;e.src=bookUrl(book.id,normalized.path);e.alt=n.getAttribute("alt")||"";e.loading="eager";e.draggable=false;
    }else if(tag==="a"){const href=n.getAttribute("href");if(href){const target=normalize(path,href);if(target){e.href="#";e.dataset.path=target.path;e.dataset.fragment=target.fragment}}}
    if(tag==="td"||tag==="th"){for(const a of ["colspan","rowspan"]){const v=Number(n.getAttribute(a));if(v>1&&v<50)e.setAttribute(a,String(v))}}
    if(tag==="ol"&&n.hasAttribute("start"))e.start=Number(n.getAttribute("start"))||1;
    for(const child of n.childNodes)copy(child,e);parent.append(e)
  }
  for(const n of doc.body.childNodes)copy(n,out);return out
}
function loadChapter(i,pos={}){
  if(!book)return;clearTimeout(saveTimer);clearSelection();chapter=clamp(i,0,book.chapters.length-1);const raw=chapterRaw(chapter);
  if(raw.error){$("flow").replaceChildren(node("p","",raw.error));page=0;pages=1;ensurePageIndex();pageIndex.counts[chapter]=null;updateIndicators();return}
  currentPath=raw.path;$("flow").replaceChildren(sanitized(raw.html,raw.path));$("chapterTitle").textContent=sectionLabel(book.chapters[chapter]?.title||tr("Seção ")+(chapter+1));
  if(!($("flow").textContent.trim())&&!$("flow").querySelector("img"))$("flow").append(node("p","",tr("Esta seção está vazia.")));
  applyAnnotations();
  if(searchHit&&searchHit.chapter===chapter)paintRange(searchHit.start,searchHit.end,{search:true});
  layoutPages(pos);
  // Image dimensions can change column layout after decoding.
  const token=++layoutToken;
  for(const img of $("flow").querySelectorAll("img"))if(!img.complete)img.addEventListener("load",()=>{if(token===layoutToken&&book){const here=readingLocation();layoutPages(here)}},{once:true});
  if(document.fonts?.ready)document.fonts.ready.then(()=>{if(token===layoutToken&&book)layoutPages(readingLocation())});
}
function textNodes(){const walker=document.createTreeWalker($("flow"),NodeFilter.SHOW_TEXT);let n,list=[],offset=0;while((n=walker.nextNode())){const len=n.data.length;list.push({n,start:offset,end:offset+len});offset+=len}return list}
function rangeAt(start,end=start+1){
  const list=textNodes();if(!list.length)return null;const total=list[list.length-1].end;start=clamp(start,0,total);end=clamp(end,start,total);
  let a=list.find(x=>x.end>start)||list[list.length-1],b=list.find(x=>x.end>=end)||list[list.length-1];
  if(a.start>b.start)b=a;
  const r=document.createRange();try{r.setStart(a.n,clamp(start-a.start,0,a.n.length));r.setEnd(b.n,clamp(end-b.start,0,b.n.length));return r}catch(e){return null}
}
function offsetOf(n,local){const r=document.createRange();r.selectNodeContents($("flow"));try{r.setEnd(n,local);return r.toString().length}catch(e){return 0}}
function pageWidth(){return Math.max(1,$("viewport").clientWidth)}
function readingLocation(){
  if(!book)return {chapter:0,offset:0,ratio:0,percent:0};
  const viewport=$("viewport"),rect=viewport.getBoundingClientRect();let offset=null;
  // Find the first text caret visible on the page, not an index tied to font size.
  if(document.caretRangeFromPoint){
    outer:for(const y of [5,15,30,60,100,160,250,360])for(const x of [3,Math.min(28,rect.width/2),rect.width/2]){
      const r=document.caretRangeFromPoint(rect.left+x,rect.top+y);if(r&&r.startContainer.nodeType===3&&$("flow").contains(r.startContainer)){
        const check=document.createRange();try{check.setStart(r.startContainer,r.startOffset);check.setEnd(r.startContainer,Math.min(r.startOffset+1,r.startContainer.length));const rr=check.getBoundingClientRect();if(rr.left>=rect.left-5&&rr.left<rect.right+1&&rr.top>=rect.top-12&&rr.top<rect.bottom){offset=offsetOf(r.startContainer,r.startOffset);break outer}}catch(e){}
      }
    }
  }
  return {chapter,offset,ratio:pages>1?page/(pages-1):0,page,percent:progressPercent()};
}
function layoutPages(pos={}){
  if(!book||$("reader").hidden)return;
  const v=$("viewport"),f=$("flow"),w=pageWidth();f.style.width=w+"px";f.style.columnWidth=w+"px";f.style.height=v.clientHeight+"px";lastWidth=w;lastHeight=v.clientHeight;
  v.scrollLeft=0;pages=Math.max(1,Math.ceil((Math.max(f.scrollWidth,v.scrollWidth)-2)/w));
  ensurePageIndex();
  let target=0;
  if(pos.last)target=pages-1;
  else if(pos.fragment){const el=document.getElementById("epub-"+pos.fragment);if(el)target=Math.floor((el.getBoundingClientRect().left-v.getBoundingClientRect().left+1)/w)}
  else if(Number.isFinite(pos.offset)&&pos.offset>=0){const r=rangeAt(pos.offset);const rect=r?.getClientRects()[0];if(rect)target=Math.floor((rect.left-v.getBoundingClientRect().left+1)/w);else target=Math.round((pos.ratio||0)*(pages-1))}
  else target=Math.round((pos.ratio||0)*(pages-1));
  setPage(target,false)
}
function setPage(i,save=true){page=clamp(Math.round(i),0,pages-1);$("viewport").scrollLeft=page*pageWidth();updateIndicators();if(save)scheduleSave()}
function weights(){return book.chapters.map(c=>Math.max(1,Number(c.weight)||1))}
function paginationKey(){
  const v=$("viewport");return JSON.stringify([book.id,v.clientWidth,v.clientHeight,settings.font,settings.customFont?.file||"",settings.size,settings.weight,settings.line,settings.word,settings.letter,settings.paragraph,settings.align]);
}
function resetPageIndex(){
  countGeneration++;clearTimeout(countTimer);countTimer=null;
  if(countProbe){countProbe.remove();countProbe=null}
  if(pageIndex)pageIndex.running=false;pageIndex=null;
}
// The actual open chapter is authoritative; other sections are rendered silently
// in an off-screen CSS column layout, one section at a time.
function ensurePageIndex(){
  if(!book)return;
  const key=paginationKey();
  if(!pageIndex||pageIndex.key!==key){
    resetPageIndex();
    pageIndex=pageCountCache.get(key)||{key,counts:book.chapters.map(()=>null),failed:new Set(),running:false};
    pageCountCache.delete(key);pageCountCache.set(key,pageIndex);
    while(pageCountCache.size>5)pageCountCache.delete(pageCountCache.keys().next().value);
  }
  pageIndex.counts[chapter]=pages;pageIndex.failed.delete(chapter);
  if(!pageIndex.running&&!countTimer&&pageIndex.counts.some((n,i)=>n===null&&!pageIndex.failed.has(i))){
    const generation=countGeneration,index=pageIndex;
    countTimer=setTimeout(()=>{countTimer=null;measureRemaining(index,generation)},180);
  }
}
function pageInfo(){
  if(!book)return {current:1,total:1,counts:[1],approximate:true};
  const w=weights(),actual=pageIndex?.counts||w.map(()=>null);let knownPages=0,knownWeight=0;
  actual.forEach((n,i)=>{if(Number.isFinite(n)){knownPages+=n;knownWeight+=w[i]}});
  const density=knownWeight?knownPages/knownWeight:1/2400;
  const counts=actual.map((n,i)=>Number.isFinite(n)?Math.max(1,n):Math.max(1,Math.ceil(w[i]*density)));
  counts[chapter]=pages;
  return {current:counts.slice(0,chapter).reduce((a,b)=>a+b,0)+page+1,total:counts.reduce((a,b)=>a+b,0),counts,approximate:actual.some(n=>n===null)};
}
function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function measureRemaining(index,generation){
  if(!book||pageIndex!==index||generation!==countGeneration)return;
  index.running=true;
  const holder=node("div","page-count-probe"),probe=node("article","page-flow");
  holder.setAttribute("aria-hidden","true");holder.inert=true;
  const w=pageWidth(),h=$("viewport").clientHeight;
  holder.style.width=w+"px";holder.style.height=h+"px";probe.style.width=w+"px";probe.style.height=h+"px";probe.style.columnWidth=w+"px";
  holder.append(probe);$("reader").append(holder);countProbe=holder;
  const valid=()=>book&&pageIndex===index&&generation===countGeneration;
  try{
    if(document.fonts?.ready)await Promise.race([document.fonts.ready,wait(750)]);
    // Prior sections matter most for the numerator.
    const order=index.counts.map((_,i)=>i);
    for(const i of order){
      if(!valid())return;if(index.counts[i]!==null||index.failed.has(i))continue;
      // Do not count a whole book synchronously; allow touches and rendering between sections.
      await wait(14);if(!valid())return;
      const raw=chapterRaw(i);if(raw.error){index.failed.add(i);continue}
      try{
        probe.replaceChildren(sanitized(raw.html,raw.path));
        for(const el of probe.querySelectorAll("[id]"))el.removeAttribute("id");
        if(!probe.textContent.trim()&&!probe.querySelector("img"))probe.append(node("p","",tr("Esta seção está vazia.")));
        const pending=[...probe.querySelectorAll("img")].filter(img=>!img.complete);
        if(pending.length){
          await Promise.race([Promise.allSettled(pending.map(img=>img.decode?img.decode():Promise.resolve())),wait(900)]);
          if(!valid())return;
          // The estimate stays explicitly approximate if an image did not finish loading.
          if(pending.some(img=>!img.complete)){index.failed.add(i);probe.replaceChildren();continue}
        }
        if(!valid())return;
        if(i!==chapter)index.counts[i]=Math.max(1,Math.ceil((Math.max(probe.scrollWidth,holder.scrollWidth)-2)/w));
        else index.counts[i]=pages;
        probe.replaceChildren();updateIndicators();
      }catch(e){index.failed.add(i);probe.replaceChildren();console.warn(tr("Não foi possível medir uma seção"),i)}
    }
    if(valid()){updateIndicators();scheduleSave()}
  }finally{
    holder.remove();if(countProbe===holder)countProbe=null;
    if(valid())index.running=false;
  }
}
function progressPercent(){if(!book)return 0;const info=pageInfo();return info.total===1?100:clamp((info.current-1)/(info.total-1)*100,0,100)}
function updateIndicators(){if(!book)return;const info=pageInfo(),percent=progressPercent(),atEnd=chapter===book.chapters.length-1&&page===pages-1;
  $("progressText").textContent=(atEnd?"100":Math.floor(percent))+"%";
  $("pageText").textContent=(info.approximate?"≈ ":"")+info.current.toLocaleString(locale())+tr(" de ")+info.total.toLocaleString(locale());
  $("pageText").setAttribute("aria-label",(info.approximate?tr("Estimativa em cálculo: "):tr("Página "))+info.current+tr(" de ")+info.total);
  $("seek").value=atEnd?1000:Math.floor(percent*10);
  const active=book.bookmarks?.some(m=>m.chapter===chapter&&Math.abs((m.ratio||0)-(pages>1?page/(pages-1):0))<.005);$("toggleBookmark").textContent=active?"◆":"◇";
}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(savePosition,180)}
function savePosition(){clearTimeout(saveTimer);if(!book)return;const p=readingLocation();if(chapter===book.chapters.length-1&&page===pages-1)p.percent=100;updateBook({position:p,lastOpened:Date.now()})}
function turn(dir){if(!book||!$("overlay").hidden||selection)return;searchHit=null;if(dir>0){if(page<pages-1)setPage(page+1);else if(chapter<book.chapters.length-1){loadChapter(chapter+1);scheduleSave()}else {savePosition();toast(tr("Fim do livro"))}}else{if(page>0)setPage(page-1);else if(chapter>0){loadChapter(chapter-1,{last:true});scheduleSave()}}}
function jump(ch,pos={}){closeSheet();searchHit=pos.searchHit||null;loadChapter(ch,pos);scheduleSave()}
function jumpPercent(val){if(!book)return;const info=pageInfo(),w=info.counts;let left=Math.round(clamp(val/1000,0,1)*Math.max(0,info.total-1)),ch=0;while(ch<w.length-1&&left>=w[ch]){left-=w[ch];ch++}jump(ch,{ratio:w[ch]>1?clamp(left/(w[ch]-1),0,1):0,last:val===1000})}
function updateSelection(){
  if(!book||!$("overlay").hidden)return;const s=window.getSelection();if(!s||s.isCollapsed||!s.rangeCount){if(!selection?.locked){selection=null;$("selection").hidden=true}return}
  const r=s.getRangeAt(0);if(!$("flow").contains(r.startContainer)||!$("flow").contains(r.endContainer))return;
  const text=s.toString().trim();if(!text)return;
  selection={chapter,start:offsetOf(r.startContainer,r.startOffset),end:offsetOf(r.endContainer,r.endOffset),text};$("selection").hidden=false;
}
function clearSelection(){selection=null;$("selection").hidden=true;window.getSelection()?.removeAllRanges()}
function captureSelection(){if(!selection)updateSelection();const selected=selection?{...selection}:null;if(selected){selection.locked=true;window.getSelection()?.removeAllRanges();$("selection").hidden=true}return selected}
function finishSelection(){clearSelection();closeSheet()}
function paintRange(start,end,mark){
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return;
  const list=textNodes().filter(t=>t.end>start&&t.start<end).reverse();
  for(const t of list){const a=Math.max(0,start-t.start),b=Math.min(t.n.length,end-t.start);if(b<=a)continue;
    const r=document.createRange();r.setStart(t.n,a);r.setEnd(t.n,b);const span=node("span",mark.search?"search-hit":"annotation");
    if(!mark.search){span.dataset.annotation=mark.id;const color=COLORS.includes(mark.color)?mark.color:COLORS[0];
      if(mark.style==="highlight"){span.style.background=color;span.style.color="#121212"}
      else {span.style.textDecorationLine=mark.style==="strike"?"line-through":"underline";span.style.textDecorationColor=color;span.style.textDecorationThickness="2px";span.style.textUnderlineOffset="2px"}
    }try{r.surroundContents(span)}catch(e){}
  }
}
function applyAnnotations(){for(const mark of book?.annotations||[])if(mark.chapter===chapter)paintRange(mark.start,mark.end,mark)}
function repaint(anchor=readingLocation()){loadChapter(chapter,anchor);scheduleSave()}
function markEditor(selected,existing=null,isNote=false){
  if(!selected)return;let color=existing?.color||settings.markColor,style=existing?.style||settings.markStyle;
  const c=node("div"),clip=node("div","info",selected.text.slice(0,250)+(selected.text.length>250?"…":""));c.append(clip);
  const segment=node("div","segment");function renderStyles(){segment.replaceChildren();for(const [v,label] of [["highlight",tr("Grifado")],["underline",tr("Sublinhado")],["strike",tr("Riscado")]])segment.append(button(label,()=>{style=v;renderStyles()},style===v?"selected":""))}renderStyles();c.append(segment);
  const swatches=node("div","swatches");function renderColors(){swatches.replaceChildren();for(const col of COLORS){const b=button(color===col?"✓":"",()=>{color=col;renderColors()},color===col?"selected":"",col);b.style.backgroundColor=col;swatches.append(b)}}renderColors();c.append(swatches);
  const note=node("textarea","text-field");note.placeholder=tr("Nota pessoal (opcional)");note.rows=isNote?4:2;note.value=existing?.note||"";c.append(note);
  const actions=node("div","button-row");actions.append(button(tr("Cancelar"),finishSelection,"secondary"),button(tr("Salvar"),()=>{
    const mark={id:existing?.id||"m"+Date.now()+"-"+Math.random().toString(36).slice(2,7),chapter:selected.chapter,start:selected.start,end:selected.end,text:selected.text,style,color,note:note.value.trim(),date:existing?.date||Date.now()};
    const marks=book.annotations.filter(x=>x.id!==mark.id);marks.push(mark);updateBook({annotations:marks});settings.markColor=color;settings.markStyle=style;saveSettings();finishSelection();if(chapter===mark.chapter)repaint();toast(tr("Marcação salva"))
  },"primary"));c.append(actions);sheet(existing?tr("Editar marcação"):isNote?tr("Adicionar nota"):tr("Marcar trecho"),c,"selection")
}
function quoteText(text){return text+"\n\n— "+book.title+", "+book.author}
function shareEditor(sel){
  if(!sel)return;let style=settings.quoteStyle||"black";const c=node("div"),seg=node("div","segment quote-style"),prev=node("div","quote-preview");
  function refresh(){seg.replaceChildren();for(const [v,name] of [["black",tr("Preto")],["white",tr("Branco")],["sepia",tr("Sépia")]])seg.append(button(name,()=>{style=v;refresh()},v===style?"selected":""));prev.style.background=style==="white"?"#faf9f5":style==="sepia"?"#efe3cc":"#101010";prev.style.color=style==="white"?"#1d1d1d":style==="sepia"?"#4b3425":"#f0f0f0";prev.replaceChildren(node("div","", "“"+sel.text+"”"),node("span","source",book.title+"\n"+book.author))}
  refresh();c.append(seg,prev);const a=node("div","button-row");a.append(button(tr("Como texto"),()=>{N?.shareText(quoteText(sel.text));finishSelection()},"secondary"),button(tr("Gerar imagem"),()=>{settings.quoteStyle=style;saveSettings();N?.shareQuote(sel.text,book.title,book.author,style);finishSelection()},"primary"));c.append(a);sheet(tr("Compartilhar citação"),c,"selection")
}
function toggleBookmark(){
  if(!book)return;const p=readingLocation(),marks=book.bookmarks||[],found=marks.find(x=>x.chapter===chapter&&Math.abs((x.ratio||0)-(p.ratio||0))<.005);
  if(found){updateBook({bookmarks:marks.filter(x=>x.id!==found.id)});toast(tr("Marcador removido"))}else{updateBook({bookmarks:[...marks,{...p,id:"b"+Date.now(),title:book.chapters[chapter].title,date:Date.now()}]});toast(tr("Página marcada"))}updateIndicators()
}
function tocSheet(){
  const c=node("div","sheet-list");const toc=Array.isArray(book.toc)&&book.toc.length?book.toc:book.chapters.map((x,i)=>({title:x.title,chapter:i}));for(const item of toc){const b=button(sectionLabel(item.title),()=>jump(item.chapter,{fragment:item.fragment||""}));if(item.chapter===chapter)b.style.color="var(--accent)";c.append(b)}sheet(tr("Sumário"),c)
}
function marksSheet(){
  const c=node("div"),segment=node("div","segment"),list=node("div","sheet-list");let mode="annotations",filter="";
  function render(){
    segment.replaceChildren(button(tr("Trechos"),()=>{mode="annotations";render()},mode==="annotations"?"selected":""),button(tr("Páginas"),()=>{mode="bookmarks";render()},mode==="bookmarks"?"selected":""));
    list.replaceChildren();
    if(mode==="annotations"){
      const dropdown=node("select","text-field");dropdown.append(new Option(tr("Todas as cores"),""),...COLORS.map((col,i)=>{const o=new Option(tr("Cor ")+(i+1)+" · "+col,col);o.style.color=col;return o}));dropdown.value=filter;dropdown.onchange=()=>{filter=dropdown.value;render()};list.append(dropdown);
      const marks=book.annotations.filter(a=>!filter||a.color===filter).sort((a,b)=>a.chapter-b.chapter||a.start-b.start);
      if(!marks.length)list.append(node("p","result-empty",tr("Nenhum trecho marcado.")));
      for(const mark of marks){const item=node("div","sheet-item annotation-item");item.append(node("small","note-title",sectionLabel(book.chapters[mark.chapter]?.title||tr("Seção"))));const txt=node("div","note-text",mark.text);txt.style.borderLeft="3px solid "+mark.color;txt.style.paddingLeft="9px";item.append(txt);if(mark.note)item.append(node("p","muted",mark.note));const a=node("div","button-row");a.append(button(tr("Ir"),()=>jump(mark.chapter,{offset:mark.start}),"secondary"),button(tr("Editar"),()=>markEditor(mark,mark),"secondary"),button(tr("Compartilhar"),()=>shareEditor(mark),"secondary"),button(tr("Excluir"),()=>{updateBook({annotations:book.annotations.filter(m=>m.id!==mark.id)});render();repaint()},"danger"));item.append(a);list.append(item)}
    }else{
      if(!book.bookmarks.length)list.append(node("p","result-empty",tr("Nenhuma página marcada.")));
      for(const m of book.bookmarks){const item=node("div","sheet-item");item.append(node("div","",sectionLabel(m.title)),node("small","",Math.round(m.percent||0)+tr("% do livro")));const a=node("div","button-row");a.append(button(tr("Ir para página"),()=>jump(m.chapter,m),"secondary"),button(tr("Remover"),()=>{updateBook({bookmarks:book.bookmarks.filter(b=>b.id!==m.id)});render();updateIndicators()},"danger"));item.append(a);list.append(item)}
    }
  }render();c.append(segment,list,button(tr("Exportar anotações"),()=>exportNotes(book),"secondary full"));sheet(tr("Marcações"),c)
}
function exportNotes(target){
  const books=target?[target]:state.books;
  let text=tr("# Anotações — QuietReader")+"\n\n";
  for(const b of books){text+="## "+b.title+" — "+b.author+"\n\n";for(const a of b.annotations||[]){text+="> "+a.text.replace(/\n/g,"\n> ")+"\n\n"+(a.note?tr("Nota: ")+a.note+"\n\n":"")+tr("Seção: ")+(b.chapters[a.chapter]?.title||a.chapter+1)+" · "+a.style+" · "+a.color+"\n\n"}for(const m of b.bookmarks||[])text+=tr("- Página marcada: ")+m.title+" ("+Math.round(m.percent||0)+"%)\n";text+="\n"}
  N?.exportNotes(text)
}
function searchSheet(){
  const c=node("div"),q=node("input","text-field");q.type="search";q.placeholder=tr("Palavra ou frase");const results=node("div","sheet-list");c.append(q,button(tr("Pesquisar"),run,"primary full"),results);
  async function run(){const token=++searchToken,query=q.value.trim();if(query.length<2){results.replaceChildren(node("p","result-empty",tr("Digite pelo menos duas letras.")));return}
    results.replaceChildren(node("p","muted",tr("Pesquisando…")));let number=0;const needle=query.toLocaleLowerCase();
    for(let i=0;i<book.chapters.length;i++){
      if(token!==searchToken||!book||modal!=="search")return;const raw=chapterRaw(i);if(!raw.error){const fragment=sanitized(raw.html,raw.path);const text=fragment.textContent,lower=text.toLocaleLowerCase();let at=0,index;
        while((index=lower.indexOf(needle,at))>=0&&number<200){const start=index,end=index+query.length,snippet=text.slice(Math.max(0,index-38),Math.min(text.length,end+52)).trim();if(number===0)results.replaceChildren();const b=button("",()=>jump(i,{offset:start,searchHit:{chapter:i,start,end}}));b.append(node("span","",("…"+snippet+"…")),node("small","",sectionLabel(book.chapters[i].title)));results.append(b);number++;at=end}
      }
      if(number>=200)break;if(i%4===0)await new Promise(r=>setTimeout(r,0))
    }if(token!==searchToken)return;if(number===0)results.replaceChildren(node("p","result-empty",tr("Nenhum resultado.")));else results.prepend(node("div","muted",number+(number===200?"+":"")+tr(" resultado(s)")));
  }
  q.addEventListener("keydown",e=>{if(e.key==="Enter")run()});sheet(tr("Buscar no livro"),c,"search")
}
function settingChange(key,value,anchor){settings[key]=value;applySettings();if(book){layoutPages(anchor||readingLocation());scheduleSave()}saveSettings()}
function openSettings(){
  const c=node("div"),section=node("div","section-label",tr("Tema de leitura"));c.append(languageRow(()=>{if(book){updateIndicators();$("chapterTitle").textContent=sectionLabel(book.chapters[chapter]?.title)}openSettings()}),section);
  const themeRow=node("div","theme-options");
  function themes(){themeRow.replaceChildren();for(const [key,[bg,fg,label]] of Object.entries(THEMES)){const b=button("",()=>{settingChange("theme",key,readingLocation());themes()},settings.theme===key?"selected":"");b.style.background=bg;b.style.color=fg;b.append(node("span","","Aa"),node("span","theme-name",tr(label)));themeRow.append(b)}}themes();c.append(themeRow);
  const custom=node("div","setting-row");custom.append(node("label","",tr("Tema personalizado")));const custBg=node("input");custBg.type="color";custBg.value=settings.customBg;custBg.setAttribute("aria-label",tr("Cor de fundo"));const custFg=node("input");custFg.type="color";custFg.value=settings.customFg;custFg.setAttribute("aria-label",tr("Cor do texto"));
  function customChange(){const p=readingLocation();settings.customBg=custBg.value;settings.customFg=custFg.value;settingChange("theme","custom",p);themes()}custBg.onchange=customChange;custFg.onchange=customChange;custom.append(custBg,custFg);c.append(custom,button(tr("Usar cores personalizadas"),customChange,"secondary full"));
  c.append(node("div","section-label",tr("Tipografia")));
  function choose(label,key,options){const row=node("div","setting-row"),select=node("select");row.append(node("label","",label));for(const [value,text] of options)select.append(new Option(text,value));select.value=String(settings[key]);select.onchange=()=>settingChange(key,key==="weight"?Number(select.value):select.value,readingLocation());row.append(select);c.append(row)}
  choose(tr("Fonte"),"font",[["serif",tr("Serifada")],["sans",tr("Sem serifa")],["noto",tr("Noto Serif (sistema)")],["roboto","Roboto"],["mono",tr("Monoespaçada")],...(settings.customFont?[["custom",settings.customFont.name]]:[])]);
  c.append(button(tr("Importar fonte TTF / OTF"),()=>N?.font(),"secondary full"));
  function slider(label,key,min,max,step,formatter){
    const wrapper=node("div","setting-range"),r=node("div","range-label"),out=node("output","",formatter(settings[key])),input=node("input");input.type="range";input.min=min;input.max=max;input.step=step;input.value=settings[key];input.setAttribute("aria-label",label);r.append(node("label","",label),out);wrapper.append(r,input);let anchor=null;
    input.addEventListener("pointerdown",()=>anchor=readingLocation());
    input.oninput=()=>{if(!anchor)anchor=readingLocation();out.textContent=formatter(Number(input.value));settings[key]=Number(input.value);applySettings();if(book)layoutPages(anchor)};
    input.onchange=()=>{saveSettings();if(book)scheduleSave();anchor=null};c.append(wrapper)
  }
  slider(tr("Tamanho da fonte"),"size",12,40,1,v=>v+" sp");slider(tr("Espaçamento entre linhas"),"line",1,2.6,.1,v=>Number(v).toFixed(1)+"×");slider(tr("Espaçamento entre palavras"),"word",0,14,1,v=>v+" px");slider(tr("Espaçamento entre letras"),"letter",0,3,.2,v=>Number(v).toFixed(1)+" px");slider(tr("Espaçamento entre parágrafos"),"paragraph",0,2,.1,v=>Number(v).toFixed(1)+" em");slider(tr("Margens laterais"),"margin",8,50,1,v=>v+" px");slider(tr("Margens verticais"),"vpad",8,55,1,v=>v+" px");
  choose(tr("Alinhamento"),"align",[["left",tr("À esquerda")],["justify",tr("Justificado")],["center",tr("Centralizado")],["right",tr("À direita")]]);choose(tr("Peso da fonte"),"weight",[[400,"Regular"],[500,tr("Médio")],[600,tr("Seminegrito")],[700,tr("Negrito")]]);c.append(node("div","section-label",tr("Comportamento")));
  function check(label,key){const row=node("label","check-row");row.append(node("span","",label));const input=node("input");input.type="checkbox";input.checked=!!settings[key];input.onchange=()=>settingChange(key,input.checked,readingLocation());row.append(input);c.append(row)}
  check(tr("Manter a tela ligada durante a leitura"),"keepScreenOn");check(tr("Começar com os controles ocultos"),"hideOnOpen");check(tr("Virar páginas deslizando"),"swipe");check(tr("Virar páginas com botões de volume"),"volume");
  slider(tr("Brilho da leitura"),"brightness",-1,1,.05,v=>v<0?tr("Sistema"):Math.round(v*100)+"%");
  c.append(node("p","info",tr("Toque no centro para mostrar ou ocultar os controles. Toque no lado esquerdo ou direito para virar a página. Não há animações de transição.")));
  c.append(button(tr("Restaurar configurações de leitura"),()=>{const pos=readingLocation();settings={...DEFAULTS,language:settings.language,customFont:settings.customFont};applySettings();if(book){layoutPages(pos);scheduleSave()}saveSettings();openSettings()},"secondary full"));sheet(tr("Ajustes de leitura"),c)
}
function fontImported(json){unbusy();const f=safeParse(json,null);if(!f)return;const p=readingLocation();settings.customFont=f;settingChange("font","custom",p);openSettings();toast(tr("Fonte importada"))}
function refresh(message){unbusy();getState();if(!book)renderLibrary();else applySettings();if(message)toast(message)}
function onViewportClick(e){
  if(Date.now()<suppressClickUntil||!book||!$("overlay").hidden)return;
  const s=window.getSelection();if(s&&!s.isCollapsed){updateSelection();return}
  const a=e.target.closest("a[data-path]");if(a){e.preventDefault();const c=book.chapters.findIndex(ch=>ch.path===a.dataset.path);if(c>=0)jump(c,{fragment:a.dataset.fragment||""});return}
  const mark=e.target.closest(".annotation");if(mark&&mark.dataset.annotation){const found=book.annotations.find(m=>m.id===mark.dataset.annotation);if(found){markEditor(found,found);return}}
  if(selection){clearSelection();return}
  const ratio=e.clientX/window.innerWidth;if(ratio<.30)turn(-1);else if(ratio>.70)turn(1);else{hidden=!hidden;applyChrome(true)}
}
function wire(){
  $("add").onclick=$("emptyImport").onclick=()=>N?.pick();$("filter").oninput=renderLibrary;$("sort").onchange=renderLibrary;$("collectionFilter").onchange=()=>{collectionFilter=$("collectionFilter").value;renderLibrary()};
  $("librarySettings").onclick=librarySettings;$("goLibrary").onclick=closeBook;$("toggleBookmark").onclick=toggleBookmark;$("tocBtn").onclick=tocSheet;$("marksBtn").onclick=marksSheet;$("searchBtn").onclick=searchSheet;$("typeBtn").onclick=openSettings;$("hideBtn").onclick=()=>{hidden=true;applyChrome(true)};$("seek").onchange=()=>jumpPercent(Number($("seek").value));
  $("sheetClose").onclick=cancelSheet;$("overlay").addEventListener("click",e=>{if(e.target===$("overlay"))cancelSheet()});
  $("selCopy").onclick=()=>{const s=captureSelection();if(s)N?.copy(s.text);clearSelection()};
  $("selMark").onclick=()=>markEditor(captureSelection());
  $("selNote").onclick=()=>markEditor(captureSelection(),null,true);
  $("selShare").onclick=()=>shareEditor(captureSelection());
  // Prevent a toolbar press from destroying the browser's current text selection.
  $("selection").addEventListener("mousedown",e=>e.preventDefault());
  document.addEventListener("selectionchange",updateSelection);
  $("reader").addEventListener("click",onViewportClick);
  $("chrome").addEventListener("click",e=>e.stopPropagation());$("selection").addEventListener("click",e=>e.stopPropagation());
  $("viewport").addEventListener("touchstart",e=>{const t=e.changedTouches[0];touchStart={x:t.clientX,y:t.clientY,time:Date.now()}},{passive:true});
  $("viewport").addEventListener("touchend",e=>{if(!touchStart||!settings.swipe)return;const t=e.changedTouches[0],dx=t.clientX-touchStart.x,dy=t.clientY-touchStart.y;const quick=Date.now()-touchStart.time<700;touchStart=null;
    if(quick&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5&&!selection&&window.getSelection()?.isCollapsed){suppressClickUntil=Date.now()+400;turn(dx<0?1:-1)}
  },{passive:true});
  document.addEventListener("keydown",e=>{if(book&&$("overlay").hidden){if(e.key==="ArrowRight"){turn(1);e.preventDefault()}else if(e.key==="ArrowLeft"){turn(-1);e.preventDefault()}else if(e.key==="Escape"){hidden=!hidden;applyChrome(true)}}});
  window.addEventListener("resize",()=>{if(!book)return;const w=pageWidth(),h=$("viewport").clientHeight;if(w===lastWidth&&h===lastHeight)return;const anchor=book.position||readingLocation();clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(book)layoutPages(anchor)},90)});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&book)savePosition()});
  window.addEventListener("pagehide",()=>{if(book)savePosition()});
}
window.QR={busy,error,importPrompt,openExisting,refresh,fontImported,back,turn,flush:savePosition,
  // Read-only diagnostics for pagination tests.
  inspect:()=>({chapter,page,pages,hidden,global:book?pageInfo():null,location:book?readingLocation():null})};
getState();wire();renderLibrary();N?.ready();
