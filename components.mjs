import { studio, projects, media } from './content.mjs';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const attrs = (s) => esc(s);
export function animatedText(text, mode='word') {
  const words = text.split(' ');
  let index = 0;
  const parts = words.map(word => {
    const units = mode === 'char' ? Array.from(word) : [word];
    return '<span class="word-mask" aria-hidden="true">'+units.map(unit => '<span class="unit" style="--i:'+index+++'">'+esc(unit)+'</span>').join('')+'</span>';
  });
  return '<span class="sr-only">'+esc(text)+'</span>'+parts.join(' ');
}
const titleLines = lines => lines.map(s => '<span class="title-line">'+animatedText(s)+'</span>').join('');
const arrow = (dir='diagonal') => '<span class="arrow '+dir+'" aria-hidden="true"></span>';
const cross = '<i class="cross" aria-hidden="true"></i>';
const corners = '<span class="corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
function slide(text) { return '<span class="slide"><span>'+text+'</span><span aria-hidden="true">'+text+'</span></span>'; }
function cta(text, href) { return '<a class="cta" href="'+attrs(href)+'"><i></i>'+slide(esc(text))+arrow('right')+'</a>'; }
function wordmark() {return media.STUDIO_LOGO_PLACEHOLDER ? '<img class="brand-img" src="'+attrs(media.STUDIO_LOGO_PLACEHOLDER.src)+'" alt="'+esc(studio.name)+'">' : '<span class="wordmark">'+esc(studio.wordmark[0])+'<span>'+esc(studio.wordmark[1])+'</span></span>';}
export function preloader() {return '<div class="preloader" aria-hidden="true"><span>'+wordmark()+'</span><div class="load-value">00</div></div><div class="page-curtain" aria-hidden="true"></div>';}
function newsletter(id) {
  const ready = Boolean(studio.newsletterEndpoint);
  return '<div class="newsletter"><h3>Studio newsletter</h3><form data-newsletter '+(ready?'action="'+attrs(studio.newsletterEndpoint)+'"':'')+'><label class="sr-only" for="'+id+'">Email address</label><div class="email-wrap"><input id="'+id+'" name="email" type="email" autocomplete="email" required placeholder="Your email address" '+(ready?'':'disabled')+'><button type="submit" aria-label="Subscribe" '+(ready?'':'disabled')+'>'+arrow('right')+'</button></div><p class="form-note" role="status">'+(ready?'':'Sign-ups open soon.')+'</p></form></div>';
}
export function header(path) {
  const navigation = [['Home','/'],['About Us','/about/'],['Projects','/projects/'],['Contact','/contact/']];
  return '<a class="skip-link" href="#main">Skip to content</a><header class="header"><a class="brand" href="/" aria-label="'+esc(studio.name)+' home">'+wordmark()+'</a><div class="header-controls"><button class="sound" aria-label="Turn sound on" aria-pressed="false" title="Turn sound on"><span aria-hidden="true">'+[1,3,5,2,4,3,1].map((v,i)=>'<i style="--level:'+v+';--i:'+i+'"></i>').join('')+'</span></button><a class="talk-button" href="/contact/" aria-label="Let’s Talk">'+slide('Let’s Talk')+'<i aria-hidden="true"></i>'+arrow()+'</a><button class="menu-toggle" aria-label="Open menu" aria-controls="site-menu" aria-expanded="false"><span class="toggle-label"><span>Menu</span><span aria-hidden="true">Close</span></span><i class="dots" aria-hidden="true"></i></button></div></header><div class="menu-shade" hidden></div><nav id="site-menu" class="nav-menu" aria-label="Main navigation" inert><div class="menu-panel menu-links">'+navigation.map(([label,url])=>'<a href="'+url+'" '+(path===url?'aria-current="page"':'')+'>'+slide(label)+arrow()+'</a>').join('')+'</div><div class="menu-panel menu-letter">'+newsletter('menu-email')+'</div><a class="menu-panel menu-talk" href="/contact/">'+slide('Let’s Talk')+arrow()+'</a><div class="menu-panel menu-labs"><span>'+esc(studio.labsName)+'</span><small>Coming soon</small></div></nav><div class="reading-progress" aria-hidden="true"></div>';
}
function mediaSlot(key, fallback='', cls='', scene=false) {
  const spec=media[key];
  let content=fallback;
  if(spec?.adapter) content = '';
  else if(spec?.src && /\.(mp4|webm)(?:[?#]|$)/i.test(spec.src)) content='<video class="slot-media" muted loop playsinline preload="none" data-loop-video '+(spec.poster?'poster="'+attrs(spec.poster)+'"':'')+' src="'+attrs(spec.src)+'"></video>';
  else if(spec?.src) content='<img class="slot-media" src="'+attrs(spec.src)+'" alt="'+attrs(spec.alt)+'" decoding="async" '+(key==='HERO_3D_PLACEHOLDER'?'fetchpriority="high"':'loading="lazy"')+'>';
  return '<div class="media-slot '+cls+'" data-slot="'+key+'" '+(scene?'data-scene ':'')+(spec?.adapter?'data-adapter="'+attrs(spec.adapter)+'" data-src="'+attrs(spec.src)+'"':'')+'>'+content+'</div>';
}
function heroScene(){
  const graphic=mediaSlot('HERO_3D_PLACEHOLDER','','hero-stage',true);
  return '<div class="hero-frame">'+graphic+'</div>';
}
function scrollIndicator() {return '<div class="scroll-strip">'+cross+cross+'<a class="scroll-explore" href="#introduction"><span aria-hidden="true">↓</span> Scroll to explore</a>'+cross+cross+'</div>';}
function reelLabel(text) {
  return '<span class="reel-label">'+[...text].map((letter,index)=>
    '<span class="reel-letter" style="--index:'+index+'"><span>'+letter+'</span><span>'+letter+'</span></span>'
  ).join('')+'</span>';
}
function reelBand() {
  const marks=Array.from({length:5},(_,index)=>'<i class="cross" style="--index:'+index+'"></i>').join('');
  const labels='<div>'+('<span>▶ Play reel</span>'.repeat(15))+'</div>';
  return '<div class="reel-band"><div class="reel-crosses">'+marks+'</div><div class="reel-marquee">'+labels+labels+'</div></div>';
}
function studioReel(){
  const fallback='<div class="reel-art" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
  const marks='<div class="reel-marks" aria-hidden="true">'+reelBand()+reelBand()+'</div>';
  const control='<button class="open-reel" aria-label="Open studio reel"><span aria-hidden="true">▶</span></button>';
  return '<div class="reel-track"><div class="reel-sticky"><div class="reel-surface">'+mediaSlot('STUDIO_REEL_PLACEHOLDER',fallback,'reel-media')+marks+'<span class="stage-caption mono">Studio showreel</span><div class="reel-action" aria-hidden="true">'+reelLabel('Play')+reelLabel('Reel')+'</div>'+control+'<small class="reel-state mono">'+(media.STUDIO_REEL_PLACEHOLDER?'':'Coming soon')+'</small></div></div></div>';
}
function intro() {
  const thread='<svg class="reel-thread" viewBox="0 0 1000 1400" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M -45 595 C 66 515 190 498 258 551 C 351 624 284 704 182 658 C 77 611 158 527 278 589 C 347 626 391 687 483 670"/><circle r="3"/></svg>';
  const description=studio.introduction.map(text=>'<p class="reveal">'+animatedText(text)+'</p>').join('');
  return '<section id="introduction" class="studio-intro section-pad">'+thread+'<h2 class="intro-title reveal">'+titleLines(studio.motto)+'</h2><div class="intro-body">'+description+cta('Our Approach','/about/#approach')+'</div>'+studioReel()+'</section>';
}
function projectMedia(p) {
  const fallback='<div class="project-proof" aria-hidden="true"><span>'+p.number+'</span></div>';
  return mediaSlot(p.media,fallback,'product-media product-'+p.number);
}
function projectCard(p){
  return '<a class="project-card" href="/projects/'+p.slug+'/"><div class="project-window">'+projectMedia(p)+corners+'<span class="product-status">'+esc(p.status)+'</span><span class="cursor-disc" aria-hidden="true">'+arrow()+'</span></div><div class="card-info"><div><h3 class="reveal">'+animatedText(p.name,'char')+'</h3><p>'+esc(p.category)+'</p></div><span class="card-arrow">'+arrow()+'</span></div></a>';
}
function projectGrid(standalone=false) {
  const tag=standalone?'h1':'h2';
  return '<section class="projects section-pad '+(standalone?'listing':'')+'"><div class="projects-heading"><'+tag+' class="display reveal">'+animatedText('Our Projects','char')+'</'+tag+'><p class="projects-intro">'+esc(studio.projectsIntro)+'</p></div><div class="project-grid">'+projects.map(projectCard).join('')+'</div>'+(standalone?'':'<div class="center">'+cta('All Projects','/projects/')+'</div>')+'</section>';
}
function philosophy(){
  return '<section class="philosophy"><div class="philosophy-copy section-pad"><h2 class="display reveal">'+titleLines(studio.philosophyTitle)+'</h2><div class="philosophy-text">'+studio.philosophy.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div></div><div class="cinema" data-ink="dark"><div class="cinema-pin">'+mediaSlot('PHILOSOPHY_VISUAL_PLACEHOLDER','<div class="frames" aria-hidden="true"><i></i><i></i><i></i></div>','cinema-media',true)+'<div class="cinema-words" aria-label="'+studio.progression.join(' ')+'">'+studio.progression.map(s=>'<span aria-hidden="true">'+s+'</span>').join('')+'</div></div></div></section>';
}
export function home(){
  return '<section class="hero section-pad"><h1 class="hero-title reveal">'+animatedText(studio.hero)+'</h1>'+heroScene()+scrollIndicator()+'</section>'+intro()+projectGrid()+philosophy();
}
export function about(){
  return '<section class="inner-hero section-pad"><p class="eyebrow">About Us</p><h1 class="display reveal">'+titleLines(studio.aboutTitle)+'</h1><p class="inner-lead">'+esc(studio.introduction[0])+'</p></section><section id="approach" class="approach section-pad"><div class="approach-heading"><p class="eyebrow">Our approach</p><h2 class="display reveal">'+animatedText('Build Different.')+'</h2><p>We build our own products around the ways people learn, form habits and make progress in everyday life.</p></div><dl class="values">'+studio.values.map(([title,desc])=>'<div><dt class="reveal">'+animatedText(title)+'</dt><dd>'+esc(desc)+'</dd></div>').join('')+'</dl></section>';
}
export function projectDetails(p) {
  const next=projects[(projects.indexOf(p)+1)%projects.length];
  return '<article class="details section-pad"><a class="back-link" href="/projects/">'+arrow('left')+slide('All projects')+'</a><div class="detail-heading"><h1 class="display reveal">'+animatedText(p.name,'char')+'</h1><span class="detail-status"><i></i>'+esc(p.status)+'</span></div><div class="detail-summary"><p class="eyebrow">'+esc(p.category)+'</p><p>'+esc(p.description)+'</p></div><div class="detail-media">'+projectMedia(p)+corners+'</div>'+(p.purpose?'<div class="product-notes"><h2 class="reveal">'+animatedText('The idea')+'</h2><p>'+esc(p.purpose)+'</p></div>':'')+(p.capabilities?'<div class="product-notes"><h2 class="reveal">'+animatedText('Potential capabilities')+'</h2><ul>'+p.capabilities.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+(p.launchUrl?cta('Visit product',p.launchUrl):'')+'<a class="next-project" href="/projects/'+next.slug+'/"><span class="eyebrow">Next project</span><span>'+esc(next.name)+arrow()+'</span></a></article>';
}
export const listing = ()=>projectGrid(true);
function linkList(items,isMail) {
  return Object.entries(items).map(([label,target])=>target?'<a class="channel" href="'+attrs((isMail&&!target.startsWith('mailto:')?'mailto:':'')+target)+'">'+esc(label)+arrow()+'</a>':'<span class="channel pending">'+esc(label)+'</span>').join('');
}
export function footer(contactPage=false){
  const tag=contactPage?'h1':'h2';
  return '<footer id="contact" class="footer section-pad '+(contactPage?'contact-page':'')+'"><div class="foot-lead"><p class="eyebrow">Get in touch</p><'+tag+' class="display reveal">'+titleLines(studio.contactTitle)+'</'+tag+'><p>'+esc(studio.contactIntro)+'</p></div><div class="foot-grid"><div><h3>Contact</h3>'+linkList(studio.enquiries,true)+(Object.values(studio.enquiries).every(x=>!x)?'<small>Enquiry details coming soon.</small>':'')+'</div><div><h3>Find us</h3>'+linkList(studio.social,false)+(Object.values(studio.social).every(x=>!x)?'<small>Official profiles coming soon.</small>':'')+'</div>'+newsletter('footer-email')+'</div><div class="foot-base"><p>© '+esc(studio.name)+'. All rights reserved.</p><span>Built with purpose.</span><a href="#top" class="to-top">Back to top '+arrow('up')+'</a></div></footer>';
}
export function videoOverlay(){
  const reel=media.STUDIO_REEL_PLACEHOLDER;
  const video=reel?.src && /\.(webm|mp4)(?:[?#]|$)/i.test(reel.src);
  return '<dialog class="reel-dialog" aria-labelledby="reel-title"><button class="close-reel" aria-label="Close studio reel">Close <span aria-hidden="true">×</span></button><div><p class="eyebrow">'+esc(studio.name)+'</p><h2 id="reel-title">Studio reel</h2>'+(video?'<video controls playsinline preload="none" data-src="'+attrs(reel.src)+'"></video>':'<p>Coming soon.</p>')+'</div></dialog>';
}
