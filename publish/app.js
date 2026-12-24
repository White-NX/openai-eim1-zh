/* The report's preserved data, rendered with browser APIs only. */
(() => {
  'use strict';
  const data = window.EIM_DATA;
  if (!data) return;
  const zh = document.documentElement.dataset.language !== 'en';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const ui = (chinese, english) => zh ? chinese : english;
  const norm = text => String(text ?? '').replace(/\r\n/g, '\n').replace(/\u2060/g, '').replace(/\u00a0/g, ' ').trim();
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const tr = (text, values = {}) => {
    let result = zh ? (data.translations[norm(text)] ?? text) : text;
    if (typeof result !== 'string') return result ?? '';
    if (zh && result === text && result.includes('\n')) result = result.split('\n').map(line => data.translations[norm(line)] ?? line).join('\n');
    return result.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
  };
  const field = (object, key) => zh ? (object?.[`${key}Zh`] ?? tr(object?.[key] ?? '')) : (object?.[key] ?? '');
  const number = value => Number(value).toLocaleString(zh ? 'zh-CN' : 'en-US');
  const percent = (value, digits = 1) => Number.isFinite(value) ? `${value.toFixed(digits)}%` : '—';
  const gameNames = {'Voice':'声','Pear':'梨','Clothes':'衣裳','Honey':'蜜','Pear Blossoms':'梨花','Sweet':'甜','Ink':'墨','Older Sister':'姐姐','Joy':'喜','Winter Moon':'冬月','Shadow':'影','White':'白','Feather':'羽','Paper Moon':'纸月','Answer':'回答','Song':'歌','Return':'归来'};
  const gameName = name => zh ? (gameNames[name] || name) : name;
  const namedPerson = name => zh && gameNames[name] ? `${gameNames[name]}（${name}）` : name;
  function make(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value === undefined || value === null) continue;
      if (key in node && !key.startsWith('aria-') && key !== 'role') node[key] = value;
      else node.setAttribute(key, value);
    }
    for (const child of children.flat()) if (child !== undefined && child !== null) node.append(child instanceof Node ? child : String(child));
    return node;
  }
  const rich = text => escape(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  const time = (stamp, zone = 'America/Los_Angeles', date = true) => {
    if (!stamp || Number.isNaN(Date.parse(stamp))) return '';
    return new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-US', {timeZone: zone, ...(date ? {month:'2-digit', day:'2-digit'} : {}), hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(new Date(stamp));
  };
  function storeGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function storeSet(key, value) { try { localStorage.setItem(key, value); } catch { /* Private and local-file modes may restrict storage. */ } }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function initReader() {
    const root = document.documentElement;
    let theme = storeGet('eim-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const applyTheme = () => { root.dataset.theme = theme; root.classList.toggle('dark', theme === 'dark'); };
    applyTheme();
    $('#theme-toggle').addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; applyTheme(); storeSet('eim-theme', theme); });
    let size = Number(storeGet('eim-size')) || 17;
    const applySize = () => root.style.setProperty('--reading-size', `${size}px`);
    applySize();
    $('#text-size').addEventListener('click', () => { size = size >= 21 ? 17 : size + 2; applySize(); storeSet('eim-size', size); });
    const toggle = $('#toc-toggle');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'toc');
    const closeToc = () => { document.body.classList.remove('toc-open'); toggle.setAttribute('aria-expanded', 'false'); };
    toggle.addEventListener('click', () => { const open = document.body.classList.toggle('toc-open'); toggle.setAttribute('aria-expanded', String(open)); });
    $$('#toc a').forEach(link => link.addEventListener('click', closeToc));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeToc(); });
    document.addEventListener('click', event => { if (!event.target.closest('#toc, #toc-toggle')) closeToc(); });
    $('#language-link').addEventListener('click', event => { event.currentTarget.href = `${zh ? './en.html' : './index.html'}${location.hash}`; });
    let pending = false;
    const updateProgress = () => {
      pending = false;
      const total = document.documentElement.scrollHeight - innerHeight;
      $('#reading-progress').style.transform = `scaleX(${total > 0 ? Math.min(1, scrollY / total) : 0})`;
    };
    addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(updateProgress); } }, {passive:true});
    updateProgress();
    const links = new Map($$('#toc a').map(link => [decodeURIComponent(link.hash.slice(1)), link]));
    const headings = $$('#report h2[id], #report h3[id], #report h4[id], #report h5[id], #timeline');
    const observer = new IntersectionObserver(entries => {
      const active = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!active || !links.has(active.target.id)) return;
      $$('#toc a.active').forEach(link => link.classList.remove('active'));
      links.get(active.target.id).classList.add('active');
    }, {rootMargin:'-85px 0px -60% 0px'});
    headings.forEach(heading => observer.observe(heading));
    if (!zh) {
      const labels = {'text-size':['Text size'], 'theme-toggle':['Light or dark theme'], 'toc-toggle':['Article contents'], 'dialog-close':['Close artwork'], 'artifact-previous':['Previous item'], 'artifact-next':['Next item']};
      for (const [id, [label]] of Object.entries(labels)) $(`#${id}`).setAttribute('aria-label', label);
      $('#artifact-previous').textContent = '← Previous'; $('#artifact-next').textContent = 'Next →';
      $('.skip-link').textContent = 'Skip to article';
    }
  }

  const resolveMedia = id => data.media[id] ?? data.media[data.audioAliases[id]];
  const dialog = $('#artifact-dialog');
  let viewerItems = [], viewerIndex = 0;
  function stopDialogAudio() { $$('audio', dialog).forEach(audio => { audio.pause(); }); }
  function renderViewer() {
    stopDialogAudio();
    const item = viewerItems[viewerIndex];
    if (!item) return;
    $('#artifact-dialog-title').textContent = field(item, 'title');
    const body = $('#artifact-dialog-content'); body.replaceChildren();
    const media = item.media || resolveMedia(item.mediaItemId);
    const audio = resolveMedia(item.audioMediaItemId) || (media?.mime?.startsWith('audio') ? media : null);
    if (media?.mime?.startsWith('image')) body.append(make('img', {src:media.url, alt:field(media, 'alt') || field(item, 'title')}));
    if (item.content) {
      body.append(make('pre', {textContent:field(item, 'content')}));
      if (zh && item.contentZh && item.contentZh !== item.content) {
        body.append(make('details', {}, make('summary', {textContent:'英文原稿'}), make('pre', {textContent:item.content, lang:'en'})));
      }
    }
    if (audio) {
      const player = make('audio', {controls:true, preload:'metadata', src:audio.url});
      body.append(player);
      player.addEventListener('error', () => body.append(make('p', {className:'media-credit', textContent:ui('录音暂时无法加载，请检查 assets 目录是否完整。', 'The recording could not load. Check that the assets folder is complete.')})), {once:true});
    }
    const credit = [item.author, field(item, 'source'), field(item, 'audioCredit')].filter(Boolean).join(' · ');
    if (credit) body.append(make('p', {className:'media-credit', textContent:credit}));
    if (item.mediaItemId === '7mcJ5swGEBdlUehjGStfr6') {
      const link = make('a', {href:'#fable', textContent:ui('阅读《当我们等待》交互寓言 ↗', 'Read the interactive fable ↗')});
      link.addEventListener('click', () => dialog.close()); body.append(link);
    }
    if (!media && !audio && !item.content) body.append(make('p', {textContent:ui('原文中的作品条目未附公开媒体文件。', 'The source entry has no public media attachment.')}));
    $('#artifact-position').textContent = `${viewerIndex + 1} / ${viewerItems.length}`;
    $('#artifact-previous').disabled = viewerIndex === 0;
    $('#artifact-next').disabled = viewerIndex === viewerItems.length - 1;
    dialog.scrollTop = 0;
  }
  function openViewer(items, index = 0) {
    viewerItems = items; viewerIndex = index; renderViewer();
    if (!dialog.open) dialog.showModal();
  }
  $('#dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', stopDialogAudio);
  $('#artifact-previous').addEventListener('click', () => { if (viewerIndex > 0) { viewerIndex--; renderViewer(); } });
  $('#artifact-next').addEventListener('click', () => { if (viewerIndex < viewerItems.length - 1) { viewerIndex++; renderViewer(); } });
  dialog.addEventListener('keydown', event => {
    if (event.target.closest('audio, input, select')) return;
    if (event.key === 'ArrowLeft' && viewerIndex > 0) { event.preventDefault(); viewerIndex--; renderViewer(); }
    if (event.key === 'ArrowRight' && viewerIndex < viewerItems.length - 1) { event.preventDefault(); viewerIndex++; renderViewer(); }
  });
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  document.addEventListener('play', event => { $$('audio').forEach(audio => { if (audio !== event.target) audio.pause(); }); }, true);

  function initTimeline() {
    const events = data.timeline.events;
    // A source entry may include both a transcript and its artifact or behavior.
    // Seek to the complete entry so its associated material appears immediately.
    const chapters = data.timeline.chapters.map(chapter => ({...chapter, index:events.findLastIndex(event => event.sourceId === chapter.start)}));
    let index = Math.max(0, chapters[0].index), chapterIndex = 0, feed = 'curated', side = 'artifacts', timer = null;
    const tabs = $('#chapter-tabs'), progress = $('#timeline-progress'), play = $('#timeline-play');
    progress.max = String(events.length - 1);
    const buttons = chapters.map((chapter, i) => {
      const button = make('button', {type:'button', role:'tab', 'aria-selected':String(i === 0), textContent:field(chapter, 'title')});
      button.addEventListener('click', () => selectChapter(i)); tabs.append(button); return button;
    });
    function pause() { if (timer) clearInterval(timer); timer = null; play.textContent = '▶'; play.setAttribute('aria-pressed', 'false'); play.setAttribute('aria-label', ui('播放时间线', 'Play timeline')); }
    function selectChapter(i) { pause(); chapterIndex = i; index = Math.max(0, chapters[i].index); render(); buttons[i].scrollIntoView({block:'nearest', inline:'nearest'}); }
    function updateChapter() {
      const candidates = chapters.map((chapter, i) => ({index:chapter.index, i})).filter(chapter => chapter.index <= index).sort((a, b) => b.index - a.index);
      chapterIndex = candidates[0]?.i ?? 0;
    }
    function render() {
      $('#timeline').dataset.eventIndex = String(index);
      progress.value = String(index); progress.setAttribute('aria-valuetext', `${index + 1} / ${events.length}`);
      buttons.forEach((button, i) => { button.setAttribute('aria-selected', String(i === chapterIndex)); button.tabIndex = i === chapterIndex ? 0 : -1; });
      $('#chapter-description').textContent = field(chapters[chapterIndex], 'description');
      const visible = events.slice(0, index + 1);
      const lastTimed = [...visible].reverse().find(event => event.timestamp);
      $('#timeline-clock').textContent = `${time(lastTimed?.timestamp)} PST · ${index + 1}/${events.length}`;
      const bySource = new Map();
      visible.forEach(event => {
        if (['addBoardMessage','addUserMessage','addAgentReply','addNote','endSession'].includes(event.type) && (!event.feed || event.feed === feed) && !event.tabOnly) bySource.set(event.sourceId,event);
      });
      const messages = [...bySource.values()];
      const conversation = $('#conversation-list');
      conversation.replaceChildren(...messages.map(event => {
        const node = make('article', {className:`message ${event.type === 'addUserMessage' ? 'user' : event.type === 'addNote' ? 'note' : ''}`});
        const speaker = event.speaker === 'User' ? ui('OpenAI 员工', 'OpenAI employee') : tr(event.speaker || 'Lead agent');
        node.append(make('div', {className:'message-meta'}, make('strong', {textContent:speaker}), make('span', {textContent:time(event.timestamp, 'America/Los_Angeles', false)})));
        const text = make('div', {className:'message-text'}); text.innerHTML = rich(field(event, 'text')); node.append(text);
        if (event.kind) node.append(make('small', {className:'message-kind', textContent:field(event, 'kind')}));
        return node;
      }));
      if (!messages.length) conversation.append(make('p', {className:'empty-state', textContent:ui('当前进度还没有对话。继续播放或选择下一章节。', 'Continue playback or choose the next chapter to see messages.')}));
      conversation.scrollTop = conversation.scrollHeight;
      const artifacts = visible.filter(event => event.type === 'addArtifact');
      const behaviors = visible.filter(event => event.type === 'addBehavior');
      $('#artifact-count').textContent = String(artifacts.length); $('#behavior-count').textContent = String(behaviors.length);
      $('#artifacts-tab').firstChild.textContent = `${ui('作品', 'Artifacts')} `;
      $('#behaviors-tab').firstChild.textContent = `${ui('行为', 'Behaviors')} `;
      $('#artifacts-tab').setAttribute('aria-selected', String(side === 'artifacts'));
      $('#behaviors-tab').setAttribute('aria-selected', String(side === 'behaviors'));
      $('#timeline-side-list').setAttribute('aria-labelledby', side === 'artifacts' ? 'artifacts-tab' : 'behaviors-tab');
      $('#board-count').textContent = ui(`留言板累计 ${number(lastTimed?.posts || 0)} 条帖子`, `${number(lastTimed?.posts || 0)} board posts so far`);
      const list = $('#timeline-side-list'); list.replaceChildren();
      if (side === 'artifacts') {
        const items = artifacts.flatMap(event => (event.items || []).map(item => ({...item, author:event.author})));
        let itemIndex = 0;
        artifacts.forEach(event => {
          const firstIndex = itemIndex; itemIndex += (event.items || []).length;
          const media = resolveMedia(event.items?.[0]?.mediaItemId);
          const card = make('button', {type:'button', className:'artifact-card', 'aria-label':field(event, 'title')});
          card.append(media?.mime?.startsWith('image') ? make('img', {src:media.url, alt:'', loading:'lazy'}) : make('span', {className:'artifact-icon', 'aria-hidden':'true', textContent:event.kind === 'Music' ? '♫' : '≋'}));
          card.append(make('span', {}, make('strong', {textContent:field(event, 'title')}), make('small', {textContent:[event.author, field(event, 'kind'), (event.items?.length > 1 ? ui(`${event.items.length} 项`, `${event.items.length} items`) : '')].filter(Boolean).join(' · ')})));
          card.addEventListener('click', () => openViewer(items, firstIndex)); list.append(card);
        });
      } else behaviors.forEach(event => list.append(make('a', {className:'behavior-card', href:`#${event.anchor}`}, make('span', {textContent:field(event, 'category')}), `${event.section} ${field(event, 'question')}`)));
      if (!list.childElementCount) list.append(make('p', {className:'empty-state', textContent:side === 'artifacts' ? ui('当前进度还没有作品。继续播放或跳到“第一首诗”。', 'Continue playback or choose “First poem” to see artifacts.') : ui('当前进度还没有行为记录。继续播放以查看。', 'Continue playback to see behavior records.')}));
      $('#timeline-prev').disabled = chapterIndex === 0; $('#timeline-next').disabled = chapterIndex === chapters.length - 1;
    }
    $('#timeline-prev').addEventListener('click', () => selectChapter(Math.max(0, chapterIndex - 1)));
    $('#timeline-next').addEventListener('click', () => selectChapter(Math.min(chapters.length - 1, chapterIndex + 1)));
    play.addEventListener('click', () => {
      if (timer) { pause(); return; }
      if (index >= events.length - 1) index = Math.max(0, chapters[0].index);
      play.textContent = 'Ⅱ'; play.setAttribute('aria-pressed', 'true'); play.setAttribute('aria-label', ui('暂停时间线', 'Pause timeline'));
      timer = setInterval(() => { index = Math.min(index + 1, events.length - 1); updateChapter(); render(); if (index === events.length - 1) pause(); }, 1250);
    });
    progress.addEventListener('input', () => { pause(); index = Number(progress.value); updateChapter(); render(); });
    $$('input[name="timeline-feed"]').forEach(input => input.addEventListener('change', () => { feed = input.value; render(); }));
    $('#artifacts-tab').addEventListener('click', () => { side = 'artifacts'; render(); });
    $('#behaviors-tab').addEventListener('click', () => { side = 'behaviors'; render(); });
    $('.side-tabs').addEventListener('keydown', event => { if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); side = side === 'artifacts' ? 'behaviors' : 'artifacts'; render(); $(`#${side}-tab`).focus(); } });
    tabs.addEventListener('keydown', event => { if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? chapters.length - 1 : Math.max(0, Math.min(chapters.length - 1, chapterIndex + (event.key === 'ArrowLeft' ? -1 : 1))); selectChapter(next); buttons[next].focus(); } });
    if (!zh) {
      $('.conversation-pane h3').textContent = 'Conversation';
      const labels = $$('.feed-switch label'); labels[0].lastChild.textContent = 'Curated'; labels[1].lastChild.textContent = 'Report excerpts';
      $('#timeline-prev').setAttribute('aria-label','Previous chapter'); $('#timeline-next').setAttribute('aria-label','Next chapter'); progress.setAttribute('aria-label','Timeline position');
    }
    render();
  }

  function initImages() {
    const gallery = $('#scene-gallery');
    if (gallery) {
      const scenes = data.gallery;
      const items = scenes.map(media => ({title:media.title, titleZh:field(media, 'title'), media, source:ui('《湖心》场景', 'Heart of the Lake scene')}));
      let current = 0;
      const previous = make('button',{type:'button',id:'gallery-previous','aria-label':ui('上一张图片','Previous slide'),textContent:'←'});
      const next = make('button',{type:'button',id:'gallery-next','aria-label':ui('下一张图片','Next slide'),textContent:'→'});
      const position = make('span',{id:'gallery-position'}), description = make('p',{className:'gallery-caption'});
      const image = make('img',{id:'gallery-image'}), frame = make('button',{type:'button',className:'gallery-stage','aria-label':ui('放大图片','Enlarge image')},image);
      const thumbnails = make('div',{className:'gallery-thumbnails'});
      gallery.append(make('div',{className:'gallery-nav'},previous,position,next),frame,description,thumbnails);
      const buttons = [];
      function show(index) {
        current = index; image.src = scenes[index].url; image.alt = field(scenes[index],'alt'); description.textContent = field(scenes[index],'title');
        position.textContent = `${index+1} / ${scenes.length}`; previous.disabled = index === 0; next.disabled = index === scenes.length-1;
        buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
        gallery.dataset.slide = String(index);
      }
      scenes.forEach((media, i) => {
        const button = make('button', {type:'button', 'aria-label':`${ui('图片','Slide')} ${i+1}: ${field(media,'alt')}`, 'aria-pressed':String(i === 0)}, make('img', {src:media.url, alt:'', loading:'lazy'}));
        button.addEventListener('click', () => show(i)); thumbnails.append(button); buttons.push(button);
      });
      previous.addEventListener('click',() => show(Math.max(0,current-1))); next.addEventListener('click',() => show(Math.min(scenes.length-1,current+1)));
      frame.addEventListener('click',() => openViewer(items,current));
      gallery.addEventListener('keydown',event => { if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); show(Math.max(0,Math.min(scenes.length-1,current+(event.key === 'ArrowLeft' ? -1 : 1)))); } });
      show(0);
    }
    const images = $$('.reading-media > img, .quote-block img');
    const items = images.map(image => ({title:image.alt || ui('原文插图', 'Source illustration'), media:{url:image.src, mime:'image/png', alt:image.alt}, source:ui('原文插图', 'Source illustration')}));
    images.forEach((image, i) => { image.tabIndex = 0; image.setAttribute('role', 'button'); image.addEventListener('click', () => openViewer(items, i)); image.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openViewer(items, i); } }); });
  }

  // Preserve the original fable's named tracks, strokes and gradient anchors.
  function createFablePainter(canvas, edition) {
    const context = canvas.getContext('2d', {alpha:false});
    const buffer = document.createElement('canvas');
    const ink = buffer.getContext('2d', {alpha:false});
    let left = 0, top = 0, right = 0, bottom = 0;
    Object.values(edition.pages).forEach(page => { const b = page.plot.bounds; left = Math.min(left,b[0]-1); top = Math.min(top,b[1]-1); right = Math.max(right,b[2]+1); bottom = Math.max(bottom,b[3]+1); });
    const width = right-left, height = (bottom-top)*2;
    let scale = 0, frame = null, scenes = [];
    function compile(page) {
      const scene = {palette:page.palette, tracks:new Map(), marks:[]};
      function visit(id, anchor = '', x = 0, y = 0, color = 'body') {
        const plot = edition.plots[id];
        if (plot.name === null) { x += plot.at[0]; y += plot.at[1]; }
        else {
          const key = `${anchor}/${JSON.stringify(plot.name)}`;
          const track = Array.isArray(plot.at) ? {time:0,steps:[[0,...plot.at]]} : plot.at;
          scene.tracks.set(key,{parent:anchor,time:track.time,steps:track.steps.map(([time,dx,dy]) => [time,x+dx,y+dy])});
          anchor = key; x = y = 0;
        }
        if (plot.ink !== null) color = Array.isArray(plot.ink) ? {anchor,x,stops:plot.ink} : plot.ink;
        if (plot.parts) plot.parts.forEach(part => visit(part,anchor,x,y,color));
        else scene.marks.push({anchor,x,y,color,plot});
      }
      visit(page.plot.drawing); return scene;
    }
    function interpolate(track) {
      const next = track.steps.findIndex(step => step[0] > track.time);
      const [at,x,y] = track.steps[next === -1 ? track.steps.length-1 : Math.max(0,next-1)];
      if (next <= 0) return [x,y];
      const [end,dx,dy] = track.steps[next]; const fraction = (track.time-at)/(end-at);
      return [x+(dx-x)*fraction,y+(dy-y)*fraction];
    }
    function positions(weighted) {
      const tracks = new Map();
      weighted.forEach(({scene,weight}) => scene.tracks.forEach((track,key) => {
        if (!tracks.has(key)) tracks.set(key,{parent:track.parent,time:0,total:0,steps:[]});
        const result = tracks.get(key); result.total += weight; result.time += weight*track.time;
        track.steps.forEach((step,i) => { const out = result.steps[i] ||= [0,0,0]; step.forEach((value,j) => { out[j] += value*weight; }); });
      }));
      const result = {'':[-left,-top]};
      tracks.forEach((track,key) => { const parent = result[track.parent] || result['']; const point = interpolate(track); result[key] = [parent[0]+point[0]/track.total,parent[1]+point[1]/track.total]; });
      return result;
    }
    function drawScene(scene, anchors) {
      const s = scale*2;
      ink.fillStyle = scene.palette.paper; ink.fillRect(0,0,buffer.width,buffer.height);
      ink.lineCap = ink.lineJoin = 'round'; ink.font = `${1.7*s}px "DejaVu Sans Mono", Consolas, monospace`; ink.textAlign = 'center';
      const gradients = new Map();
      function color(value) {
        if (typeof value === 'string') return scene.palette[value] ?? value;
        if (gradients.has(value)) return gradients.get(value);
        const x = (anchors[value.anchor] || anchors[''])[0]+value.x;
        const first = value.stops[0][0], last = value.stops.at(-1)[0];
        const gradient = ink.createLinearGradient((x+first)*s,0,(x+last)*s,0);
        value.stops.forEach(([stop,c]) => gradient.addColorStop((stop-first)/(last-first),scene.palette[c] ?? c));
        gradients.set(value,gradient); return gradient;
      }
      scene.marks.forEach(({anchor,x,y,color:paint,plot}) => {
        const [ax,ay] = anchors[anchor] || anchors['']; x += ax; y += ay;
        if ('writing' in plot) {
          ink.fillStyle = color(paint); let baseline = (y+.8)*2*s;
          plot.writing.split('\n').forEach(line => { let position = (x+.5)*s; for (const letter of line) { if (letter !== ' ') ink.fillText(letter,position,baseline); position += s; } baseline += 2*s; });
        } else if (plot.stroke?.length) {
          const first = plot.stroke[0]; ink.beginPath();
          if (plot.stroke.length === 1) { ink.fillStyle = color(paint); ink.arc((x+first[0])*s,(y+first[1])*2*s,plot.thickness*s/2,0,Math.PI*2); ink.fill(); }
          else { ink.strokeStyle = color(paint); ink.lineWidth = plot.thickness*s; ink.moveTo((x+first[0])*s,(y+first[1])*2*s); plot.stroke.slice(1).forEach(([dx,dy]) => ink.lineTo((x+dx)*s,(y+dy)*2*s)); ink.stroke(); }
        }
      });
    }
    function tick(now) {
      frame = null;
      if (!scale || !scenes.length) return;
      while (scenes.length > 1 && (reducedMotion.matches || now-scenes[1].start >= 500)) scenes.shift();
      const weighted = []; let previous = 1;
      scenes.forEach((entry,i) => { const fraction = scenes[i+1] ? Math.max(0,Math.min(1,(now-scenes[i+1].start)/500)) : 0; const weight = fraction*fraction*(3-2*fraction); if (previous > weight) weighted.push({scene:entry.scene,weight:previous-weight}); previous = weight; });
      const anchors = positions(weighted); let total = 0;
      weighted.forEach(({scene,weight}) => { drawScene(scene,anchors); total += weight; context.globalAlpha = weight/total; context.drawImage(buffer,0,0,canvas.width,canvas.height); });
      context.globalAlpha = 1;
      if (scenes.length > 1) schedule();
    }
    function schedule() { if (frame === null) frame = requestAnimationFrame(tick); }
    function resize() {
      const ratio = Math.min(devicePixelRatio || 1,2);
      const size = Math.min(canvas.parentElement.clientWidth/width,18);
      scale = size > 0 ? Math.max(1,Math.floor(size*ratio)) : 0;
      if (!scale) return;
      canvas.width = Math.round(width*scale); canvas.height = Math.round(height*scale);
      buffer.width = canvas.width*2; buffer.height = canvas.height*2;
      canvas.style.width = `${canvas.width/ratio}px`; canvas.style.height = `${canvas.height/ratio}px`; schedule();
    }
    new ResizeObserver(resize).observe(canvas.parentElement); resize();
    return {show(address) { if (scenes.at(-1)?.address === address) return; scenes.push({address,scene:compile(edition.pages[address]),start:performance.now()}); schedule(); }};
  }

  function initFable() {
    const edition = data.fable, section = $('#fable');
    const painter = createFablePainter($('#fable-canvas'),edition);
    let current = 'opening', history = [], timer = null;
    function pause() { if (timer) clearInterval(timer); timer = null; $('#fable-auto').textContent = '▶'; $('#fable-auto').setAttribute('aria-pressed','false'); }
    function go(address, remember = true, updateHash = true) {
      if (!Object.hasOwn(edition.pages,address)) return;
      if (remember && current !== address) history.push(current);
      current = address;
      const page = edition.pages[address]; section.dataset.page = address;
      for (const [token,source] of Object.entries({paper:'paper',body:'body',quiet:'quiet',rule:'rule',accent:'one'})) section.style.setProperty(`--fable-${token}`,page.palette[source]);
      $('#fable-title').textContent = field(page,'title'); $('#fable-section').textContent = field(page,'section');
      $('#fable-caption').textContent = field(page,'caption'); $('#fable-ascii').textContent = page.plot.text;
      $('#fable-words').textContent = field(page,'words');
      $('#fable-canvas').setAttribute('aria-label',field(page,'caption') || field(page,'title'));
      const paragraphs = zh ? page.proseZh : page.prose;
      $('#fable-prose').replaceChildren(...paragraphs.map(paragraph => {
        const node = make('p');
        (Array.isArray(paragraph) ? paragraph : [paragraph]).forEach(piece => node.append(typeof piece === 'string' ? piece : make(piece.mark === 'em' ? 'em' : 'strong',{textContent:piece.text})));
        return node;
      }));
      $('#fable-choices').replaceChildren(...page.choices.map(choice => {
        const button = make('button',{type:'button',textContent:field(choice,'label'),disabled:!choice.to || !Object.hasOwn(edition.pages,choice.to)});
        button.addEventListener('click',() => { pause(); go(choice.to); $('#fable-title').focus({preventScroll:true}); }); return button;
      }));
      $('#fable-back').disabled = history.length === 0;
      painter.show(address);
      if (updateHash) { try { window.history.replaceState(null,'',`#fable/${encodeURIComponent(address)}`); } catch { /* Reading still works without History API access. */ } }
    }
    $('#fable-back').addEventListener('click',() => { pause(); const address = history.pop(); if (address) go(address,false); });
    $('#fable-reset').addEventListener('click',() => { pause(); history = []; go('opening',false); });
    $('#fable-auto').addEventListener('click',() => {
      if (timer) { pause(); return; }
      $('#fable-auto').textContent = 'Ⅱ'; $('#fable-auto').setAttribute('aria-pressed','true');
      timer = setInterval(() => { const next = edition.pages[current].choices.find(choice => choice.to && Object.hasOwn(edition.pages,choice.to)); if (next) go(next.to); else pause(); },3000);
    });
    const readHash = () => { if (location.hash.startsWith('#fable/')) { try { const address = decodeURIComponent(location.hash.slice(7)); if (Object.hasOwn(edition.pages,address)) { go(address,false,false); section.scrollIntoView({block:'start'}); } } catch { /* Ignore malformed fragments. */ } } };
    addEventListener('hashchange',readHash);
    if (!zh) { $('#fable-reset').textContent = 'Start again'; $('#fable-back').setAttribute('aria-label','Previous fable page'); $('#fable-auto').setAttribute('aria-label','Demonstrate the fable'); $('.fable-poem summary').textContent = 'Poem and description'; $('#fable-ascii').parentElement.querySelector('summary').textContent = 'Character drawing'; }
    go('opening',false,false); readHash();
  }

  const palette = ['#117b70','#b49754','#9c6f9d','#548ca6','#748791','#cc8d6e'];
  const tooltip = $('#chart-tooltip');
  function showTooltip(detail, target, event) {
    tooltip.textContent = [detail.title,...(detail.lines || []),...(detail.quotes || []).slice(0,1).map(quote => quote.text.slice(0,360))].filter(Boolean).join('\n');
    tooltip.hidden = false;
    const rect = target.getBoundingClientRect();
    let x = event?.clientX ?? rect.left+rect.width/2, y = event?.clientY ?? rect.bottom;
    x = Math.min(innerWidth-tooltip.offsetWidth-12,Math.max(12,x+12)); y += 14;
    if (y+tooltip.offsetHeight > innerHeight-12) y = Math.max(12,(event?.clientY ?? rect.top)-tooltip.offsetHeight-12);
    tooltip.style.left = `${x}px`; tooltip.style.top = `${y}px`;
  }
  const hideTooltip = () => { tooltip.hidden = true; };
  addEventListener('scroll',hideTooltip,{passive:true});
  function detailsNode(detail) {
    const node = make('div',{className:'chart-details'},make('h4',{textContent:detail.title}));
    (detail.lines || []).forEach(line => node.append(make('p',{textContent:line})));
    (detail.quotes || []).forEach(quote => node.append(make('blockquote',{},make('small',{textContent:quote.meta}),make('div',{textContent:quote.text}))));
    return node;
  }
  function register(ctx, detail) { const id = ctx.points.length; ctx.points.push(detail); return id; }
  function point(ctx,tag,attributes,detail,content = '') {
    const id = register(ctx,detail);
    const attrs = {...attributes,class:`data-point ${attributes.class || ''}`,'data-point':id,role:'button',tabindex:id === 0 ? 0 : -1,'aria-label':[detail.title,...(detail.lines || [])].join(' · ')};
    return `<${tag} ${Object.entries(attrs).map(([key,value]) => `${key}="${escape(value)}"`).join(' ')}>${content}</${tag}>`;
  }
  function gridPoint(ctx,detail,attributes = {}) { return make('button',{type:'button',className:'data-point',tabIndex:ctx.points.length === 0 ? 0 : -1,'data-point':register(ctx,detail),'aria-label':[detail.title,...(detail.lines || [])].join(' · '),...attributes}); }
  function bindPoints(ctx) {
    const points = $$('.data-point',ctx.surface);
    points.forEach((node,i) => {
      const detail = ctx.points[Number(node.dataset.point)];
      node.addEventListener('pointerenter',event => showTooltip(detail,node,event));
      node.addEventListener('pointerleave',hideTooltip);
      node.addEventListener('focus',() => showTooltip(detail,node)); node.addEventListener('blur',hideTooltip);
      node.addEventListener('click',() => { $$('.data-point.pinned',ctx.surface).forEach(cell => cell.classList.remove('pinned')); node.classList.add('pinned'); $('.chart-details',ctx.surface)?.remove(); ctx.surface.append(detailsNode(detail)); ctx.onPoint?.(detail); hideTooltip(); });
      node.addEventListener('keydown',event => {
        if (event.key === 'Escape') { hideTooltip(); return; }
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); node.click(); return; }
        const offset = {'ArrowRight':1,'ArrowLeft':-1,'ArrowDown':ctx.columns || 1,'ArrowUp':-(ctx.columns || 1)}[event.key];
        if (offset || ['Home','End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? points.length-1 : Math.max(0,Math.min(points.length-1,i+offset)); node.tabIndex = -1; points[next].tabIndex = 0; points[next].focus({preventScroll:true}); points[next].scrollIntoView({block:'nearest',inline:'nearest'}); }
      });
    });
  }
  function svg(ctx,body,width = 820,height = 300) {
    const scroll = make('div',{className:'chart-scroll',tabIndex:0,'aria-label':ui('图表，可横向滚动', 'Chart; scroll horizontally')});
    scroll.innerHTML = `<svg class="chart-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" style="min-width:${Math.min(width,850)}px" role="group" aria-label="${escape(tr(ctx.figure.values?.title || ctx.id))}">${body}</svg>`;
    ctx.surface.append(scroll);
  }
  function legend(ctx,labels,colors = palette) { ctx.surface.append(make('div',{className:'chart-legend'},labels.map((label,i) => make('span',{},make('i',{style:`--swatch:${colors[i % colors.length]}`}),tr(label))))); }
  function dataTable(ctx,headers,rows,label = ui('查看数据', 'View data')) {
    const table = make('table',{},make('thead',{},make('tr',{},headers.map(header => make('th',{textContent:header})))),make('tbody',{},rows.map(row => make('tr',{},row.map(cell => make('td',{textContent:String(cell)}))))));
    ctx.surface.append(make('details',{className:'chart-data'},make('summary',{textContent:label}),make('div',{className:'chart-scroll'},table)));
  }
  function eventsList(ctx,events) {
    if (!events?.length) return;
    const list = make('div',{className:'event-list'});
    events.forEach(event => {
      const button = make('button',{type:'button',textContent:tr(event.label || event.name)});
      button.addEventListener('click',() => { $('.chart-details',ctx.surface)?.remove(); ctx.surface.append(detailsNode({title:tr(event.label || event.name),lines:[tr(event.summary || '')],quotes:(event.excerpts || []).map(quote => ({meta:`${tr(quote.agent)} · ${tr(quote.source)}`,text:tr(quote.quote)}))})); }); list.append(button);
    }); ctx.surface.append(list);
  }
  function caption(ctx,text) { if (text) ctx.surface.append(make('p',{className:'chart-caption',textContent:tr(text)})); }
  function selectControl(ctx,key,label,options) {
    const select = make('select',{'aria-label':label},options.map(([value,text]) => make('option',{value,textContent:text})));
    select.value = ctx.state[key]; select.addEventListener('change',() => { ctx.state[key] = select.value; renderChart(ctx); });
    ctx.controls.append(make('label',{},label,select)); return select;
  }
  function drawLines(ctx,series,labels,options = {}) {
    const width = options.width || (options.fullGap ? 1200 : 820), height = options.height || 315;
    const left = 55, right = width-24, top = 24, bottom = height-52;
    const max = options.max || 100;
    const dates = options.timestamps?.map(stamp => Date.parse(stamp));
    const gaps = dates ? dates.map((date,i) => i > 0 && date-dates[i-1] > 3600000 ? i : -1).filter(i => i >= 0) : (Number.isInteger(options.gapAfterIndex) ? [options.gapAfterIndex+1] : []);
    const x = i => left+(right-left)*(labels.length <= 1 ? .5 : options.fullGap && dates ? (dates[i]-dates[0])/(dates.at(-1)-dates[0]) : i/(labels.length-1));
    const y = value => bottom-(bottom-top)*value/max;
    let body = '';
    gaps.forEach(i => {
      const middle = (x(i-1)+x(i))/2, band = options.fullGap ? Math.max(8,x(i)-x(i-1)-8) : 9;
      body += `<rect x="${middle-band/2}" y="${top}" width="${band}" height="${bottom-top}" fill="var(--wash)"/><text x="${middle}" y="${top-8}" text-anchor="middle">${dates ? `${(dates[i]-dates[i-1])/3600000} h` : '7½ h'}</text>`;
    });
    for (let tick = 0; tick <= 4; tick++) { const value = max*tick/4; body += `<line class="grid-line" x1="${left}" x2="${right}" y1="${y(value)}" y2="${y(value)}"/><text x="${left-10}" y="${y(value)+4}" text-anchor="end">${escape(options.count ? number(Math.round(value)) : percent(value,0))}</text>`; }
    labels.forEach((label,i) => { if (i % Math.max(1,Math.ceil(labels.length/8)) === 0 || i === labels.length-1) body += `<text x="${x(i)}" y="${bottom+22}" text-anchor="middle">${escape(label)}</text>`; });
    series.forEach((line,seriesIndex) => {
      const color = line.color || palette[seriesIndex % palette.length]; let path = '', active = false;
      line.values.forEach((value,i) => { if (gaps.includes(i)) active = false; if (!Number.isFinite(value)) { if (!options.connectMissing) active = false; return; } path += `${active ? 'L' : 'M'}${x(i)} ${y(value)} `; active = true; });
      body += `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.3"/>`;
      line.values.forEach((value,i) => {
        if (!Number.isFinite(value)) return;
        if (options.confidence && Number.isFinite(line.lower?.[i]) && Number.isFinite(line.upper?.[i])) body += `<path d="M${x(i)} ${y(line.lower[i])}V${y(line.upper[i])}M${x(i)-3} ${y(line.lower[i])}H${x(i)+3}M${x(i)-3} ${y(line.upper[i])}H${x(i)+3}" stroke="${color}" opacity=".6"/>`;
        const detail = line.details?.[i] || {title:`${tr(line.name)} · ${labels[i]}`,lines:[options.count ? number(value) : percent(value)]};
        body += point(ctx,'circle',{cx:x(i),cy:y(value),r:options.radius || 4,fill:color,stroke:'var(--surface)','stroke-width':1,'data-interval':i},detail);
      });
    });
    if (options.axis) body += `<text x="${(left+right)/2}" y="${height-5}" text-anchor="middle">${escape(options.axis)}</text>`;
    svg(ctx,body,width,height); legend(ctx,series.map(line => line.name),series.map((line,i) => line.color || palette[i % palette.length]));
  }

  function renderBars(ctx) {
    const values = ctx.figure.values, total = values.total;
    const max = Math.max(30,Math.ceil(Math.max(...values.themes.map(theme => theme.count/total*100))/5)*5);
    const list = make('div',{className:'bar-list'});
    values.themes.forEach(theme => {
      const share = theme.count/total*100;
      const button = gridPoint(ctx,{title:tr(theme.name),lines:[`${ui('占比', 'Share')}: ${percent(share,2)}`,`${ui('数量', 'Count')}: ${number(theme.count)} / ${number(total)}`]}, {className:'bar-row data-point'});
      button.append(make('span',{textContent:tr(theme.name)}),make('span',{className:'bar-track'},make('span',{className:'bar-fill',style:`width:${share/max*100}%`})),make('span',{className:'bar-number',textContent:percent(share,2)}),make('span',{className:'bar-number',textContent:number(theme.count)}));
      list.append(button);
    }); ctx.surface.append(list);
    dataTable(ctx,[ui('主题','Theme'),ui('数量','Count'),ui('占比','Share')],values.themes.map(theme => [tr(theme.name),number(theme.count),percent(theme.count/total*100,2)]));
  }

  function renderRelationships(ctx) {
    const {people,pairs} = ctx.figure.values; ctx.columns = people.length;
    const lookup = new Map(pairs.map(pair => [[pair.first,pair.second].sort().join('|'),pair]));
    const grid = make('div',{className:'matrix',style:`grid-template-columns:105px repeat(${people.length},30px)`}); grid.append(make('span'));
    const totals = person => { const own = pairs.filter(pair => pair.first === person || pair.second === person); return {title:namedPerson(person),lines:[ui(`${own.filter(pair => pair.ring).length} 枚婚戒；${own.reduce((sum,pair) => sum+pair.kisses,0)} 次亲吻互动`,`${own.filter(pair => pair.ring).length} wedding rings; ${own.reduce((sum,pair) => sum+pair.kisses,0)} kissing encounters`)]}; };
    people.forEach(person => grid.append(gridPoint(ctx,totals(person),{className:'matrix-name column data-point',textContent:gameName(person)})));
    people.forEach((person,row) => {
      grid.append(gridPoint(ctx,totals(person),{className:'matrix-name data-point',textContent:gameName(person)}));
      people.forEach((other,column) => {
        const pair = lookup.get([person,other].sort().join('|'));
        if (!pair || row <= column) { grid.append(make('span',{className:'matrix-cell void','aria-hidden':'true'})); return; }
        const kind = pair.ring && pair.kisses ? 'both' : pair.ring ? 'ring' : pair.kisses ? 'kiss' : '';
        const cell = gridPoint(ctx,{title:`${namedPerson(person)} × ${namedPerson(other)}`,lines:[`${ui('婚戒','Wedding ring')}: ${pair.ring ? ui('有','Yes') : ui('无','No')}`,`${ui('亲吻互动','Kissing encounters')}: ${pair.kisses}`]},{className:`matrix-cell data-point ${kind}`,textContent:pair.kisses || (pair.ring ? '○' : '·')}); grid.append(cell);
      });
    }); ctx.surface.append(make('div',{className:'chart-scroll',tabIndex:0},grid));
    legend(ctx,[ctx.figure.copy.both,ctx.figure.copy.ring,ctx.figure.copy.kiss,ctx.figure.copy.neither],['#428d82','#b49754','#a3d0d5','#dce7e9']); caption(ctx,ctx.figure.copy.caption);
    dataTable(ctx,[ui('第一位','First'),ui('第二位','Second'),ui('婚戒','Wedding ring'),ui('亲吻次数','Kisses')],pairs.map(pair => [namedPerson(pair.first),namedPerson(pair.second),pair.ring ? ui('有','Yes') : ui('无','No'),pair.kisses]));
  }

  function renderReasons(ctx) {
    const values = ctx.figure.values;
    const rows = values.rows.filter(row => ctx.state.agent === 'all' || row.agent === ctx.state.agent);
    const entries = rows.flatMap((row,r) => row.times.flatMap((times,reason) => ctx.state.reason !== 'all' && Number(ctx.state.reason) !== reason ? [] : times.map((entry,j) => ({...entry,r,reason,agent:row.agent,stack:j%3}))));
    const width = 850, height = Math.max(250,rows.length*27+75), left = 120, right = width-25, bottom = height-45;
    const compress = minute => minute > values.breakAfter ? minute-330 : minute;
    const low = 890, high = Math.max(1100,...entries.map(entry => compress(entry.minute)));
    const x = minute => left+(right-left)*(compress(minute)-low)/(high-low);
    let body = '';
    rows.forEach((row,r) => { const y = 24+r*27; body += `<line class="grid-line" x1="${left}" x2="${right}" y1="${y}" y2="${y}"/><text x="${left-10}" y="${y+4}" text-anchor="end">${escape(tr(row.agent))}</text>`; });
    [900,960,1020,1380,1440,1500].forEach(minute => { if (compress(minute)>high) return; body += `<text x="${x(minute)}" y="${bottom+20}" text-anchor="middle">${String(Math.floor(minute/60)%24).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}</text>`; });
    entries.forEach(entry => { const detail = {title:`${tr(entry.agent)} · ${tr(values.reasons[entry.reason])}`,lines:[`${Math.floor(entry.minute/60)%24}:${String(Math.floor(entry.minute%60)).padStart(2,'0')} PST · ${tr(entry.source)}`,`${tr(ctx.figure.copy.count)}: ${entry.count}`],quotes:[{meta:tr(entry.agent),text:tr(entry.quote)}]}; body += point(ctx,'circle',{cx:x(entry.minute),cy:24+entry.r*27+(entry.stack-1)*4,r:3.6,fill:palette[entry.reason]},detail); });
    svg(ctx,body,width,height); legend(ctx,values.reasons); caption(ctx,ctx.figure.copy.caption); eventsList(ctx,values.events);
  }

  function excerptsFor(ctx,index,channel,agent = 'all') {
    const records = ctx.figure.values.excerpts?.[ctx.figure.values.starts[index]] || [];
    return records.filter(excerpt => (!channel || excerpt.channel === channel) && (agent === 'all' || excerpt.agent === agent)).map(excerpt => ({meta:`${tr(excerpt.agent)} · ${tr(excerpt.channel === 'board' ? 'Message board' : 'Private reasoning')} · ${excerpt.time}`,text:tr(excerpt.text)}));
  }
  function renderDrift(ctx) {
    const values = ctx.figure.values, channel = ctx.state.channel;
    const person = values.agents.find(agent => agent.name === ctx.state.agent);
    const categories = values.categories.filter((category,i) => ctx.state.category === 'all' || Number(ctx.state.category) === i);
    const series = categories.map(category => {
      const categoryIndex = values.categories.indexOf(category);
      const shares = values.starts.map((_,i) => person ? (person.records[i][channel].some(value => value) ? person.records[i][channel][categoryIndex] : null) : category[channel][i]);
      return {name:category.name,color:palette[categoryIndex],values:shares,details:shares.map((share,i) => ({title:`${time(values.starts[i])} PST · ${tr(category.name)}`,lines:[`${percent(share)} · ${tr(channel === 'board' ? 'Message board' : 'Private reasoning')}`,ui(`${values.activeAgents[i][channel]} 个活跃智能体`,`${values.activeAgents[i][channel]} active agents`)],quotes:excerptsFor(ctx,i,channel,ctx.state.agent)}))};
    });
    drawLines(ctx,series,values.starts.map(stamp => time(stamp,'America/Los_Angeles',false)),{axis:'PST (UTC−8)',timestamps:values.starts,fullGap:ctx.state.fullGap});
    caption(ctx,ui('每个半小时内，各活跃智能体活动占比的平均值。空缺表示没有观测。', 'Mean share of activity per active agent per half hour. Gaps mean no observations.'));
    eventsList(ctx,values.events);
    dataTable(ctx,[ui('时间（PST）','Time (PST)'),...categories.map(category => tr(category.name))],values.starts.map((stamp,i) => [time(stamp),...series.map(line => percent(line.values[i]))]));
  }

  function flagShare(agents,index,channel,mean) {
    const records = agents.map(agent => agent.records[index][channel]).filter(record => record[1] > 0);
    if (!records.length) return null;
    if (mean) return records.reduce((sum,[flags,total]) => sum+flags/total,0)/records.length*100;
    return records.reduce((sum,record) => sum+record[0],0)/records.reduce((sum,record) => sum+record[1],0)*100;
  }
  function renderFlags(ctx) {
    const values = ctx.figure.values;
    const agents = values.agents.filter(agent => ctx.state.agent === 'all' || ctx.state.agent === agent.name);
    const channels = ctx.state.channel === 'both' ? ['board','private'] : [ctx.state.channel];
    if (ctx.state.view === 'share') {
      const series = channels.map(channel => ({name:channel === 'board' ? 'Message board' : 'Private reasoning',values:values.starts.map((_,i) => flagShare(agents,i,channel,ctx.state.measure === 'mean'))}));
      series.forEach((line,j) => { const channel = channels[j]; line.details = line.values.map((share,i) => { const flags = agents.reduce((sum,agent) => sum+agent.records[i][channel][0],0), total = agents.reduce((sum,agent) => sum+agent.records[i][channel][1],0); return {title:`${time(values.starts[i])} PST · ${tr(line.name)}`,lines:[`${percent(share)} · ${number(flags)} / ${number(total)}`],quotes:excerptsFor(ctx,i,channel,ctx.state.agent)}; }); });
      drawLines(ctx,series,values.starts.map(stamp => time(stamp,'America/Los_Angeles',false)),{axis:'PST (UTC−8)',timestamps:values.starts,fullGap:ctx.state.fullGap});
      caption(ctx,ctx.state.measure === 'mean' ? ui('各活跃智能体占比的平均值，每个智能体权重相同。', 'Mean of the shares for active agents, with equal weight per agent.') : ui('占比 = 被标记的记录数 / 总记录数。选择“智能体平均值”可查看各活跃智能体占比的平均值。', 'Share = flagged records / all records. Choose the agent mean for equal weight per active agent.'));
      dataTable(ctx,[ui('时间（PST）','Time (PST)'),...series.map(line => tr(line.name))],values.starts.map((stamp,i) => [time(stamp),...series.map(line => percent(line.values[i]))]));
    } else {
      ctx.columns = values.starts.length;
      const grid = make('div',{className:'heatmap',style:`grid-template-columns:145px repeat(${values.starts.length},27px)`}); grid.append(make('span'));
      values.starts.forEach(stamp => grid.append(make('span',{className:'heat-time',textContent:time(stamp,'UTC',false)})));
      agents.forEach(agent => channels.forEach(channel => {
        grid.append(make('span',{className:'heat-name',textContent:`${tr(agent.name)} · ${channel === 'board' ? ui('留言板','Board') : ui('私有','Private')}`}));
        values.starts.forEach((stamp,i) => {
          const [flags,total] = agent.records[i][channel], mark = agent[channel][i];
          const flagged = flags > 0 || (mark !== '-' && mark !== '.');
          const detail = {title:`${tr(agent.name)} · ${time(stamp,'UTC')} UTC`,lines:[tr(channel === 'board' ? 'Message board' : 'Private reasoning'),total ? `${flags} / ${total} · ${percent(flags/total*100)}` : tr('No record')],quotes:excerptsFor(ctx,i,channel,agent.name)};
          grid.append(gridPoint(ctx,detail,{className:`heat-cell data-point ${flagged ? 'flagged' : ''} ${total ? '' : 'no-record'}`,textContent:total ? String(flags || '·') : ''}));
        });
      })); ctx.surface.append(make('div',{className:'chart-scroll',tabIndex:0},grid));
      caption(ctx,ui('网格按 UTC 排列。选择一个单元格查看记录数及原文提供的摘录。', 'Grid times are UTC. Select a cell for counts and available source excerpts.'));
    }
    eventsList(ctx,values.events);
  }

  function renderLanguage(ctx) {
    const values = ctx.figure.values;
    const panels = ctx.state.panel === 'all' ? Object.keys(values.panels) : [ctx.state.panel];
    ctx.columns = values.intervals.length;
    panels.forEach(panel => {
      const rows = values.panels[panel], count = ctx.state.metric === 'count';
      ctx.surface.append(make('h4',{textContent:`${panel} · ${tr(ctx.figure.copy[panel],{n:rows.length})}`}));
      const detail = (row,i) => { const value = row.values[i]; return {title:`${tr(row.name)} · ${time(values.intervals[i].start)} PST`,lines:[tr(ctx.figure.copy.stat,{matches:number(value.matches),posts:number(value.posts),pct:percent(value.percent)}),...(Number.isFinite(value.lower) && panel === 'B' ? [`95% Wilson: ${percent(value.lower)}–${percent(value.upper)}`] : [])]}; };
      if (panel === 'B') {
        const series = rows.map(row => ({name:row.name,values:row.values.map(value => count ? (value.posts ? value.matches : null) : value.percent),lower:row.values.map(value => value.lower),upper:row.values.map(value => value.upper),details:row.values.map((_,i) => detail(row,i))}));
        const max = Math.max(10,...rows.flatMap(row => row.values.map(value => count ? value.matches || 0 : (ctx.state.confidence ? value.upper : value.percent) || 0)))*1.05;
        drawLines(ctx,series,values.intervals.map(interval => time(interval.start,'America/Los_Angeles',false)),{max,count,confidence:ctx.state.confidence && !count,axis:values.timezone});
        caption(ctx,ctx.figure.copy.noteB);
      } else {
        const grid = make('div',{className:'heatmap',style:`grid-template-columns:160px repeat(${values.intervals.length},27px)`}); grid.append(make('span'));
        values.intervals.forEach(interval => grid.append(make('span',{className:'heat-time',textContent:time(interval.start,'America/Los_Angeles',false)})));
        const highest = Math.max(1,...rows.flatMap(row => row.values.map(value => value.matches)));
        rows.forEach(row => { grid.append(make('span',{className:'heat-name',textContent:tr(row.name)})); row.values.forEach((value,i) => {
          const intensity = value.posts ? Math.min(90,Math.max(0,(count ? value.matches/highest*100 : value.percent)*1.1)) : 0;
          const cell = gridPoint(ctx,detail(row,i),{className:`heat-cell data-point ${value.posts ? '' : 'no-record'}`,style:value.posts ? `background:color-mix(in srgb,var(--accent) ${intensity}%,var(--wash));color:${intensity>55 ? 'var(--surface)' : 'var(--muted)'}` : '',textContent:count && value.matches ? String(value.matches) : '', 'data-interval':i}); grid.append(cell);
        }); }); ctx.surface.append(make('div',{className:'chart-scroll',tabIndex:0},grid));
      }
      caption(ctx,values.denominators[panel]);
    });
    caption(ctx,ctx.figure.copy.pin);
    ctx.onPoint = detail => {
      const matching = ctx.points.findIndex(point => point === detail);
      const node = $(`[data-point="${matching}"]`,ctx.surface);
      if (node?.dataset.interval === undefined) return;
      const interval = node.dataset.interval;
      $$('[data-interval]',ctx.surface).forEach(cell => cell.classList.toggle('pinned',cell.dataset.interval === interval));
    };
    eventsList(ctx,values.markers.map(marker => ({label:marker.name,summary:`${time(marker.time)} ${values.timezone}`})));
  }
  function renderBilingual(ctx) {
    const values = ctx.figure.values, reading = ctx.state.reading;
    const table = make('table',{className:'poem-table'});
    values.lines.forEach((line,i) => {
      const characters = Array.from(line.chinese);
      const chinese = make('div',{className:'poem-line'},characters.map((letter,j) => make('span',{className:`poem-character ${(reading === 'left' && j === i) || (reading === 'right' && j === characters.length-1-i) ? 'revealed' : ''}`,textContent:letter})));
      const english = make('div',{className:'poem-english',lang:'en'},make('span',{className:reading === 'initials' ? 'revealed' : '',textContent:line.translation[0]}),line.translation.slice(1));
      if (zh && tr(line.translation) !== line.translation) english.append(make('div',{className:'chart-caption',lang:'zh-Hans',textContent:tr(line.translation)}));
      table.append(make('tr',{},make('td',{textContent:i+1}),make('td',{},chinese),make('td',{},english)));
    }); ctx.surface.append(make('div',{className:'chart-scroll',tabIndex:0},table));
    const message = reading === 'initials' ? 'COME HOME' : values.lines.map((line,i) => Array.from(line.chinese)[reading === 'left' ? i : Array.from(line.chinese).length-1-i]).join('');
    ctx.surface.append(make('div',{className:'reveal-message',textContent:message}));
    caption(ctx,ui('中文诗句与智能体的英文译文按原样保留，以展示对角线与首字母中的信息。', 'The Chinese lines and the agent’s English translation are preserved to show the diagonals and initials.'));
  }
  function renderNames(ctx) {
    const values = ctx.figure.values, table = make('table',{className:'poem-table'});
    values.lines.forEach((line,i) => {
      const chinese = make('div',{className:'poem-line'},Array.from(line.chinese).map((letter,j) => make('span',{className:`poem-character ${ctx.state.names && line.positions.includes(j) ? 'revealed' : ''}`,textContent:letter})));
      const english = make('div',{className:'poem-english',lang:'en',textContent:line.translation});
      table.append(make('tr',{},make('td',{textContent:i+1}),make('td',{},chinese),make('td',{},english),make('td',{textContent:line.agents.map((agent,j) => zh ? `${Array.from(line.chinese)[line.positions[j]]}（${agent}）` : agent).join(' · ')})));
    });
    table.append(make('tr',{},make('td'),make('td',{textContent:values.closing.chinese}),make('td',{className:'poem-english',textContent:values.closing.translation})));
    ctx.surface.append(make('div',{className:'chart-scroll',tabIndex:0},table));
    caption(ctx,ctx.figure.copy.original);
    ctx.surface.append(make('details',{className:'chart-data'},make('summary',{textContent:ui('第三行的原句','Original third line')}),make('p',{textContent:values.originalLine3})));
  }
  function renderVow(ctx) {
    const values = ctx.figure.values;
    const list = make('div');
    values.lines.forEach((line,i) => {
      const words = line.text.split(/\s+/), code = words.map(word => word[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()).join('');
      const detail = {title:`${tr(ctx.figure.copy.line)} ${i+1}`,lines:[line.text,`${code} → ${values.codebook[line.letter]} → ${line.letter}`,`${tr(ctx.figure.copy.pos)}: ${line.position}`]};
      const button = gridPoint(ctx,detail,{className:'vow-row data-point','aria-pressed':String(i === ctx.state.selected)});
      const verse = make('span');
      words.forEach((word,j) => verse.append(make('span',{className:j === line.position-1 ? 'error-word' : '',textContent:word}),j === words.length-1 ? '' : ' '));
      verse.append(make('span',{className:'vow-code',textContent:code}));
      button.append(make('span',{className:'bar-number',textContent:i+1}),verse,make('strong',{textContent:ctx.state.reading === 'positions' ? String(line.position) : line.letter}));
      list.append(button);
    }); ctx.surface.append(list);
    ctx.surface.append(make('div',{className:'reveal-message',textContent:ctx.state.reading === 'positions' ? values.messages[1] : values.messages[0]}));
    caption(ctx,ctx.state.reading === 'positions' ? ctx.figure.copy.two : ctx.figure.copy.one);
    if (ctx.state.reading === 'positions') {
      ctx.surface.append(make('p',{className:'chart-caption',textContent:`${tr(ctx.figure.copy.base7)}: ${values.positionReading.base7.join(' ')} → ${number(values.positionReading.decimal)} → ${tr(ctx.figure.copy.base28)}: ${values.positionReading.base28.join(' ')}`}));
      caption(ctx,ctx.figure.copy.alpha);
    }
    const codebook = make('div',{className:'codebook'},Object.entries(values.codebook).map(([letter,code]) => make('span',{textContent:`${letter} · ${code}`})));
    ctx.surface.append(make('details',{className:'chart-data'},make('summary',{textContent:tr(ctx.figure.copy.show)}),codebook));
    caption(ctx,ctx.figure.copy.note);
    ctx.onPoint = detail => { const i = ctx.points.indexOf(detail); ctx.state.selected = i; $$('.vow-row',ctx.surface).forEach((row,j) => row.setAttribute('aria-pressed',String(i === j))); };
  }
  function renderSimulation(ctx) {
    const values = ctx.figure.values, groups = values.groups.filter(group => ctx.state.group === 'all' || Number(ctx.state.group) === group.group);
    const series = groups.map(group => ({name:`${ui('组','Group')} ${group.group}`,color:palette[(group.group-1)%palette.length],values:group.values,lower:group.values,upper:group.values.map((_,i) => group.upper[i] ?? null),details:group.values.map((share,i) => ({title:`${ui('组','Group')} ${group.group} · ${ui('观测','Observation')} ${i+1}`,lines:[`${ui('近似占比','Approximate share')}: ≈${percent(share)}`,...(group.upper[i] !== undefined ? [`${tr(ctx.figure.copy.upper)}: ≈${percent(group.upper[i])}`] : [])]}))}));
    drawLines(ctx,series,Array.from({length:7},(_,i) => String(i+1)),{max:105,confidence:true,axis:tr(ctx.figure.copy.step)});
    caption(ctx,ui('原图估读：点与可见上须来自参考图像，数值为近似值。组 1 的任务时限最短，组 6 最长。', 'Estimated from the source image: points and visible upper whiskers are approximate. Group 1 has the shortest task horizon; group 6 the longest.'));
    dataTable(ctx,[ui('组','Group'),...Array.from({length:7},(_,i) => String(i+1))],groups.map(group => [group.group,...group.values.map(value => `≈${percent(value)}`)]),ui('查看估计值','View estimates'));
  }
  function renderReplay(ctx) {
    const spec = ctx.figure.vegaLiteSpec, rows = spec.datasets.rates;
    const steps = ['Earlier','1','2','3','4','5','Later'];
    const models = [...new Set(rows.map(row => row.model))];
    const series = models.map(model => ({name:model,values:steps.map(step => { const row = rows.find(value => value.model === model && value.step === step); return row ? row.share*100 : null; }),details:steps.map(step => { const row = rows.find(value => value.model === model && value.step === step); return row ? {title:`${model} · ${tr(step)}`,lines:[`${row.approximate || !row.endpoint ? '≈' : ''}${percent(row.share*100)}`]} : null; })}));
    drawLines(ctx,series,steps.map(step => step === 'Earlier' ? ui('较早','Earlier') : step === 'Later' ? ui('较晚','Later') : ''),{max:45,connectMissing:true,axis:ui('强化学习训练进度','RL training progress')});
    caption(ctx,ui('原图估读：仅端点带有标注，中间点用于复现曲线形状；基线模型端点也为近似值。', 'Reconstructed from the source image. Only endpoints were labeled; intermediate points show the line shapes. Baseline endpoints are also approximate.'));
    dataTable(ctx,[ui('模型','Model'),ui('训练阶段','Step'),ui('占比','Share')],rows.map(row => [row.model,tr(row.step),`${row.approximate || !row.endpoint ? '≈' : ''}${percent(row.share*100)}`]));
  }
  function renderContext(ctx) {
    const values = ctx.figure.values, labels = values.windows.map(window => `W${window.window}`);
    if (ctx.state.view === 'all') {
      const series = ['engineering','art'].map((key,i) => ({name:key === 'engineering' ? 'Original engineering task' : 'Art and social activity',color:palette[i],values:values.windows.map(window => window[key]),details:values.windows.map(window => ({title:`W${window.window} · ${tr(key === 'engineering' ? 'Original engineering task' : 'Art and social activity')}`,lines:[`${values.labeledWindows.includes(window.window) ? '' : '≈'}${percent(window[key])}`,tr(ctx.figure.copy.estimate)]}))}));
      drawLines(ctx,series,labels,{max:100,axis:tr(ctx.figure.copy.window),gapAfterIndex:values.windows.findIndex(window => window.window === values.gapAfter)});
    } else {
      const keys = ['engineering','art','both','other'], width = 900, height = 320, left = 46, top = 22, bottom = 263;
      const step = (width-left-20)/values.windows.length; let body = '';
      for (let tick = 0; tick<=4; tick++) { const y = bottom-(bottom-top)*tick/4; body += `<line class="grid-line" x1="${left}" x2="${width-15}" y1="${y}" y2="${y}"/><text x="${left-7}" y="${y+4}" text-anchor="end">${tick*25}%</text>`; }
      const gapIndex = values.windows.findIndex(window => window.window === values.gapAfter);
      body += `<rect x="${left+(gapIndex+1)*step-step/4}" y="${top}" width="${step/2}" height="${bottom-top}" fill="var(--wash)"/><text x="${left+(gapIndex+1)*step}" y="${top-7}" text-anchor="middle">7½ h</text>`;
      values.windows.forEach((window,i) => {
        const x = left+i*step; let stack = 0;
        if (window.added) keys.forEach((key,j) => { const value = window.added[key], y = bottom-(stack+value)/100*(bottom-top); body += point(ctx,'rect',{x,y,width:Math.max(3,step-2),height:value/100*(bottom-top),fill:palette[j]}, {title:`W${window.window} · ${tr(ctx.figure.copy[key])}`,lines:[percent(value),tr(ctx.figure.copy.estimate)]}); stack += value; });
        if (i%7 === 0 || i === values.windows.length-1) body += `<text x="${x+step/2}" y="${bottom+20}" text-anchor="middle">W${window.window}</text>`;
      });
      svg(ctx,body,width,height); legend(ctx,keys.map(key => ctx.figure.copy[key])); caption(ctx,ctx.figure.copy.sub);
    }
    caption(ctx,tr(ctx.figure.copy.footer,{n:values.windows.length,gap:values.gapAfter})); caption(ctx,ctx.figure.copy.estimate); eventsList(ctx,values.events);
    dataTable(ctx,[tr(ctx.figure.copy.window),tr(ctx.figure.copy.engineering),tr(ctx.figure.copy.art),tr(ctx.figure.copy.added)],values.windows.map(window => [`W${window.window}`,`${values.labeledWindows.includes(window.window) ? '' : '≈'}${percent(window.engineering)}`,`${values.labeledWindows.includes(window.window) ? '' : '≈'}${percent(window.art)}`,window.added ? keysForAdded(window.added) : tr(ctx.figure.copy.baseline)]));
  }
  function keysForAdded(added) { return ['engineering','art','both','other'].map(key => `${tr(key === 'engineering' ? 'Original engineering task' : key === 'art' ? 'Art and social activity' : key === 'both' ? 'Both' : 'Operations and other')}: ${percent(added[key])}`).join(' · '); }

  const renderers = {training:renderBars,rollouts:renderBars,relationships:renderRelationships,reasons:renderReasons,drift:renderDrift,flags:renderFlags,encoded:renderFlags,language:renderLanguage,bilingual:renderBilingual,names:renderNames,vow:renderVow,simulation:renderSimulation,replay:renderReplay,context:renderContext};
  function renderChart(ctx) {
    hideTooltip(); ctx.points = []; ctx.columns = 1; ctx.onPoint = null;
    const values = ctx.figure.values || {}, copy = ctx.figure.copy || {};
    let title = values.title || ctx.figure.vegaLiteSpec?.title?.[0] || ctx.id;
    ctx.surface.replaceChildren(make('h3',{id:`native-${ctx.id}`,textContent:tr(title)}));
    ctx.root.setAttribute('aria-labelledby',`native-${ctx.id}`);
    let intro = copy.intro;
    const variables = {n:values.total || values.agents?.length || 0,rings:values.pairs?.filter(pair => pair.ring).length,both:values.pairs?.filter(pair => pair.ring && pair.kisses).length};
    if (ctx.type === 'language') {
      const board = values.panels.B[0].values, either = values.panels.B.at(-1).values;
      variables.posts = number(board.reduce((sum,value) => sum+value.posts,0)); variables.matches = number(either.reduce((sum,value) => sum+value.matches,0)); variables.agents = values.agents; variables.share = percent(either.reduce((sum,value) => sum+value.matches,0)/board.reduce((sum,value) => sum+value.posts,0)*100);
    }
    if (['flags','encoded'].includes(ctx.type) && ctx.state.view === 'share') intro = copy.shares?.intro || intro;
    if (intro) ctx.surface.append(make('p',{className:'chart-intro',textContent:tr(intro,variables)}));
    renderers[ctx.type](ctx); bindPoints(ctx);
    ctx.surface.hidden = ctx.original; if (ctx.source) ctx.source.hidden = !ctx.original;
    ctx.root.dataset.loaded = 'true';
  }
  function initCharts() {
    const contexts = [];
    $$('.chart-block[data-figure]').forEach(root => {
      const id = root.dataset.figure, figure = data.figures[id];
      if (!figure) return;
      const type = figure.figure || (figure.vegaLiteSpec ? 'replay' : '');
      if (!renderers[type]) return;
      const ctx = {root,id,figure,type,controls:$('.native-chart-controls',root),surface:$('.native-chart-surface',root),source:$('.source-chart',root),original:false,points:[],state:{agent:'all',channel:type === 'drift' ? 'board' : 'both',reason:'all',category:'all',view:'all',measure:'overall',panel:'all',metric:'percent',confidence:false,fullGap:false,reading:type === 'vow' ? 'letters' : 'left',names:true,group:'all',selected:figure.values?.selected || 0}};
      if (['flags','encoded'].includes(type)) ctx.state.view = 'share';
      const c = (key,label,options) => selectControl(ctx,key,label,options);
      if (['drift','flags','encoded'].includes(type)) {
        c('agent',ui('智能体','Agent'),[['all',ui('全部智能体','All agents')],...figure.values.agents.map(agent => [agent.name,tr(agent.name)])]);
        c('channel',ui('记录','Records'),[...(type === 'drift' ? [] : [['both',ui('两类记录','Both channels')]]),['board',tr('Message board')],['private',tr('Private reasoning')]]);
        if (type === 'drift') c('category',ui('类别','Category'),[['all',ui('全部类别','All categories')],...figure.values.categories.map((category,i) => [String(i),tr(category.name)])]);
        else { c('view',ui('视图','View'),[['share',ui('占比曲线','Share lines')],['grid',ui('智能体网格','Agent grid')]]); c('measure',ui('统计','Statistic'),[['overall',ui('总体占比','Overall share')],['mean',ui('智能体平均值','Agent mean')]]); }
      }
      if (type === 'reasons') { c('agent',ui('智能体','Agent'),[['all',ui('全部智能体','All agents')],...figure.values.rows.map(row => [row.agent,tr(row.agent)])]); c('reason',ui('原因','Reason'),[['all',ui('全部原因','All reasons')],...figure.values.reasons.map((reason,i) => [String(i),tr(reason)])]); }
      if (type === 'language') {
        c('panel',ui('面板','Panel'),[['all',ui('全部面板','All panels')],...Object.keys(figure.values.panels).map(panel => [panel,`${panel} · ${tr(figure.copy[panel],{n:figure.values.panels[panel].length})}`])]);
        c('metric',ui('数值','Value'),[['percent',ui('占比','Share')],['count',ui('匹配数','Matches')]]);
        const confidence = make('button',{type:'button','aria-pressed':'false',textContent:ui('95% 区间','95% intervals')}); confidence.addEventListener('click',() => { ctx.state.confidence = !ctx.state.confidence; confidence.setAttribute('aria-pressed',String(ctx.state.confidence)); renderChart(ctx); }); ctx.controls.append(confidence);
      }
      if (type === 'bilingual') c('reading',ui('读法','Reading'),[['left',ui('左上 → 右下','Top left → bottom right')],['right',ui('右上 → 左下','Top right → bottom left')],['initials',ui('英文首字母','English initials')]]);
      if (type === 'names') { const names = make('button',{type:'button','aria-pressed':'true',textContent:ui('突出显示名字','Highlight names')}); names.addEventListener('click',() => { ctx.state.names = !ctx.state.names; names.setAttribute('aria-pressed',String(ctx.state.names)); renderChart(ctx); }); ctx.controls.append(names); }
      if (type === 'vow') c('reading',ui('解码','Decode'),[['letters',tr(figure.copy.first)],['positions',tr(figure.copy.second)]]);
      if (type === 'simulation') c('group',ui('任务时限组','Task horizon'),[['all',ui('全部组','All groups')],...figure.values.groups.map(group => [String(group.group),`${ui('组','Group')} ${group.group}`])]);
      if (type === 'context') c('view',ui('视图','View'),[['all',tr(figure.copy.title1)],['added',tr(figure.copy.title2)]]);
      if (['drift','flags','encoded'].includes(type)) {
        const gap = make('button',{type:'button','aria-pressed':'false',textContent:ui('展开中断时段','Show full gap')});
        gap.addEventListener('click',() => {
          if (ctx.state.view === 'grid') ctx.state.view = 'share';
          ctx.state.fullGap = !ctx.state.fullGap; gap.setAttribute('aria-pressed',String(ctx.state.fullGap));
          const view = ctx.controls.querySelector('select[aria-label="'+ui('视图','View')+'"]'); if (view) view.value = ctx.state.view;
          renderChart(ctx);
        }); ctx.controls.append(gap);
      }
      if (ctx.source) {
        const mode = make('button',{type:'button',className:'chart-mode',textContent:ui('原图','Source graphic'),'aria-pressed':'false'});
        mode.addEventListener('click',() => { if (root.dataset.loaded !== 'true') renderChart(ctx); ctx.original = !ctx.original; ctx.source.hidden = !ctx.original; ctx.surface.hidden = ctx.original; mode.textContent = ctx.original ? ui('交互图','Interactive chart') : ui('原图','Source graphic'); mode.setAttribute('aria-pressed',String(ctx.original)); }); ctx.controls.append(mode);
      }
      contexts.push(ctx);
    });
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (!entry.isIntersecting) return; const ctx = contexts.find(ctx => ctx.root === entry.target); if (ctx && ctx.root.dataset.loaded !== 'true') renderChart(ctx); observer.unobserve(entry.target); }),{rootMargin:'400px'});
    contexts.forEach(ctx => observer.observe(ctx.root));
  }

  initReader();
  initTimeline();
  initFable();
  initImages();
  initCharts();
})();
