(function () {
  const USERNAME = /^[A-Za-z0-9_]{1,15}$/;
  const state = { sources: [], mode: "my", layout: "grid", theme: "auto", query: "", tags: [] };

  function normalizeSource(source) {
    const value = String(source.value || "").trim();
    if (source.type === "x") {
      const username = value.replace(/^@/, "");
      if (!USERNAME.test(username)) throw new Error("Enter a valid X username (1–15 letters, numbers or underscores).");
      return { type: "x", value: username };
    }
    if (source.type !== "rss") throw new Error("Choose a supported source type.");
    let url;
    try { url = new URL(value); } catch { throw new Error("Enter a complete RSS/Atom feed URL."); }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Feed URLs must use HTTP(S) and cannot contain embedded credentials.");
    url.hash = "";
    return { type: "rss", value: url.href };
  }

  function normalizeConfiguration() {
    const sources = [], seen = new Set();
    state.sources.forEach(input => {
      const source = normalizeSource(input), key = source.type + ":" + source.value;
      if (!seen.has(key)) { seen.add(key); sources.push(source); }
    });
    if (!sources.length) throw new Error("Add at least one feed source.");
    return { sources, mode: sources.length > 1 && state.mode === "community" ? "community" : "my",
      layout: state.layout, theme: state.theme, query: state.query.trim(),
      tags: [...new Set(state.tags.map(t => t.trim().toLowerCase()).filter(Boolean))] };
  }

  function serialize(config) {
    const url = new URL("/", window.location.origin);
    url.searchParams.set("v", "1");
    config.sources.forEach(s => url.searchParams.append("source", s.type + ":" + s.value));
    if (config.mode === "community" && config.sources.length > 1) url.searchParams.set("mode", "community");
    url.searchParams.set("layout", config.layout);
    url.searchParams.set("theme", config.theme);
    if (config.query) url.searchParams.set("q", config.query);
    config.tags.forEach(tag => url.searchParams.append("tag", tag));
    return url.href;
  }

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function field(title, control) {
    const label = node("label", "builder-field");
    label.append(node("span", "", title), control);
    return label;
  }
  function select(options) {
    const el = document.createElement("select");
    options.forEach(([value, text]) => { const opt = node("option", "", text); opt.value = value; el.append(opt); });
    return el;
  }
  function mount(root) {
    root.classList.remove("hidden");
    document.querySelector("#app").classList.add("builder-mode");
    const wrap = node("section", "builder");
    const head = node("header", "builder-heading");
    head.append(node("p", "builder-eyebrow", "ECHO GRID / FEED BUILDER"), node("h1", "", "Build your feed."),
      node("p", "builder-intro", "Bring your sources together, preview the result, then share it or embed it anywhere."));
    wrap.append(head);

    const panel = node("section", "builder-panel");
    const sourceHead = node("div", "builder-section-head");
    sourceHead.append(node("h2", "", "Sources"));
    const add = node("button", "builder-secondary", "+ Add source"); add.type = "button";
    sourceHead.append(add); panel.append(sourceHead);
    const sourceList = node("div", "builder-sources"); panel.append(sourceList);

    const options = node("div", "builder-options");
    const mode = select([["my","My Feed"],["community","Community"]]);
    const layout = select([["grid","Grid"],["list","List"]]);
    const theme = select([["auto","System"],["light","Light"],["dark","Dark"]]);
    options.append(field("Feed mode",mode),field("Layout",layout),field("Theme",theme)); panel.append(options);
    const extras = node("div","builder-options builder-extra");
    const query = document.createElement("input"); query.placeholder = "Optional search query";
    const tags = document.createElement("input"); tags.placeholder = "Optional tags, separated by commas";
    extras.append(field("Search",query),field("Keyword tags",tags)); panel.append(extras);

    const previewBtn = node("button","builder-primary","Preview feed"); previewBtn.type="button";
    panel.append(previewBtn);
    const feedback = node("p","builder-feedback"); feedback.setAttribute("role","status"); panel.append(feedback);
    wrap.append(panel);

    const preview = node("section","builder-preview hidden");
    const previewHead = node("div","builder-section-head");
    previewHead.append(node("h2","","Preview"));
    const count = node("span","builder-count"); previewHead.append(count); preview.append(previewHead);
    const cards = node("div","builder-preview-items"); preview.append(cards);
    const output = node("section","builder-output hidden");
    output.append(node("h2","","Ready to share"));
    const share = document.createElement("input"); share.readOnly=true;
    const shareCopy=node("button","builder-secondary","Copy URL"); shareCopy.type="button";
    const shareStatus=node("span","builder-copy-status"); shareStatus.setAttribute("role","status"); shareStatus.setAttribute("aria-live","polite");
    const shareField=field("Share URL",share); shareField.append(shareCopy,shareStatus); output.append(shareField);
    const iframe=document.createElement("textarea"); iframe.readOnly=true; iframe.rows=4;
    const iframeCopy=node("button","builder-secondary","Copy embed"); iframeCopy.type="button";
    const iframeStatus=node("span","builder-copy-status"); iframeStatus.setAttribute("role","status"); iframeStatus.setAttribute("aria-live","polite");
    const iframeField=field("Website embed code",iframe); iframeField.append(iframeCopy,iframeStatus); output.append(iframeField);
    const gridUrl=document.createElement("input"); gridUrl.readOnly=true;
    const gridCopy=node("button","builder-secondary","Copy Grid URL"); gridCopy.type="button";
    const gridStatus=node("span","builder-copy-status"); gridStatus.setAttribute("role","status"); gridStatus.setAttribute("aria-live","polite");
    const gridField=field("LUKSO Grid · IFRAME properties.src",gridUrl);
    gridField.append(gridCopy,gridStatus);
    gridField.append(node("small","builder-help","For LUKSO Grid, use this raw URL as the IFRAME widget's properties.src. Do not paste the HTML iframe snippet into the src field."));
    output.append(gridField);
    const open=node("a","builder-open","Open configured feed ↗"); open.target="_blank"; open.rel="noopener noreferrer"; output.append(open);
    wrap.append(preview,output); root.replaceChildren(wrap);

    function renderSources() {
      sourceList.replaceChildren();
      state.sources.forEach((source,index)=>{
        const row=node("div","builder-source-row");
        const type=select([["x","X profile"],["rss","RSS / Atom URL"]]); type.value=source.type;
        type.setAttribute("aria-label","Source type");
        const input=document.createElement("input"); input.value=source.value;
        input.placeholder=source.type==="x"?"@username":"https://example.com/feed.xml";
        input.setAttribute("aria-label","Source value");
        const remove=node("button","builder-remove","Remove"); remove.type="button";
        type.addEventListener("change",()=>{source.type=type.value;source.value="";renderSources();});
        input.addEventListener("input",()=>source.value=input.value);
        remove.addEventListener("click",()=>{state.sources.splice(index,1);renderSources();});
        row.append(type,input,remove);sourceList.append(row);
      });
    }
    add.type="button"; add.addEventListener("click",()=>{state.sources.push({type:"x",value:""});renderSources();});
    mode.addEventListener("change",()=>state.mode=mode.value);
    layout.addEventListener("change",()=>state.layout=layout.value);
    theme.addEventListener("change",()=>state.theme=theme.value);
    query.addEventListener("input",()=>state.query=query.value);
    tags.addEventListener("input",()=>state.tags=tags.value.split(","));
    async function copy(value,button,status,sourceField,defaultLabel) {
      if (button._copyTimer) clearTimeout(button._copyTimer);
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") throw new Error("Clipboard API unavailable");
        await navigator.clipboard.writeText(value);
        button.textContent="Copied ✓";
        status.textContent="Copied to clipboard.";
        status.classList.add("is-success");
        button._copyTimer=setTimeout(()=>{button.textContent=defaultLabel;status.textContent="";status.classList.remove("is-success");},2200);
      } catch {
        sourceField.focus();
        sourceField.select();
        button.textContent="Copy unavailable";
        status.textContent="Clipboard access is blocked in this embedded context. The text is selected; copy it manually.";
        status.classList.remove("is-success");
      }
    }
    shareCopy.addEventListener("click",()=>copy(share.value,shareCopy,shareStatus,share,"Copy URL"));
    iframeCopy.addEventListener("click",()=>copy(iframe.value,iframeCopy,iframeStatus,iframe,"Copy embed"));
    gridCopy.addEventListener("click",()=>copy(gridUrl.value,gridCopy,gridStatus,gridUrl,"Copy Grid URL"));
    previewBtn.addEventListener("click",async()=>{
      feedback.textContent="";cards.replaceChildren();output.classList.add("hidden");
      try {
        const config=normalizeConfiguration();
        previewBtn.disabled=true;previewBtn.textContent="Loading preview…";
        const settled=await Promise.allSettled(config.sources.map(async source=>{
          const endpoint=source.type==="x"?"/api/rss?username="+encodeURIComponent(source.value):"/api/rss?url="+encodeURIComponent(source.value);
          const response=await fetch(endpoint);const data=await response.json();
          if(!response.ok||!Array.isArray(data))throw new Error(data.error||"Source request failed.");
          return data.map(post=>({...post,_source:source.type==="x"?"@"+source.value:new URL(source.value).hostname}));
        }));
        const successful=settled.map((result,index)=>({result,index})).filter(item=>item.result.status==="fulfilled");
        const failed=settled.map((result,index)=>({result,index})).filter(item=>item.result.status==="rejected");
        let posts=successful.flatMap(item=>item.result.value).sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
        if(config.mode==="my")posts=settled[0]?.status==="fulfilled"?settled[0].value:[];
        failed.forEach(item=>{
          const source=config.sources[item.index];
          const label=source.type==="x"?"@"+source.value:new URL(source.value).hostname;
          const status=node("p","builder-source-status","Unavailable: "+label+" — "+(item.result.reason?.message||"Request failed"));
          cards.append(status);
        });
        if(config.query)posts=posts.filter(p=>((p.text||"")+" "+(p.title||"")).toLowerCase().includes(config.query.toLowerCase()));
        if(config.tags.length)posts=posts.filter(p=>config.tags.some(t=>((p.text||"")+" "+(p.title||"")).toLowerCase().includes(t)));
        posts=posts.slice(0,6);
        count.textContent=posts.length+" posts shown · "+successful.length+"/"+config.sources.length+" sources available";
        cards.classList.toggle("is-list",config.layout==="list");
        cards.classList.toggle("is-grid",config.layout==="grid");
        if(!posts.length)cards.append(node("p","builder-empty","No matching posts were returned. You can still generate this configuration."));
        posts.forEach(post=>{const card=node("article","builder-preview-card");card.append(node("strong","",post.authorName||post.authorHandle||post._source),node("p","",post.text||post.title||"Untitled post"),node("small","",post._source));cards.append(card);});
        const url=serialize(config);share.value=url;gridUrl.value=url;open.href=url;
        iframe.value='<iframe\n  src="'+url.replace(/&/g,"&amp;")+'"\n  width="100%"\n  height="600"\n  loading="lazy"\n  allow="clipboard-write"\n  title="Echo Grid Feed"\n></iframe>';
        preview.classList.remove("hidden");output.classList.remove("hidden");
        feedback.textContent=failed.length ? "Preview loaded with "+failed.length+" unavailable source(s). Share and embed URLs are still available." : "Preview ready. Share and embed URLs use the same version 1 configuration.";
      } catch(error) { feedback.textContent=error.message||"Unable to preview this configuration."; }
      finally { previewBtn.disabled=false;previewBtn.textContent="Preview feed"; }
    });
    state.sources.push({type:"x",value:""});renderSources();
  }
  window.EchoGridBuilder={mount};
})();