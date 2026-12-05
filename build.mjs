import { mkdir, writeFile } from 'node:fs/promises';
import { studio, projects } from './content.mjs';
import { about, esc, footer, header, home, listing, preloader, projectDetails, videoOverlay } from './components.mjs';
const routes = [
  ['/',studio.name+' — Independent Product Studio',studio.hero,home],
  ['/about/','About Us — '+studio.name,studio.introduction[0],about],
  ['/projects/','Our Projects — '+studio.name,studio.projectsIntro,listing],
  ...projects.map(p=>['/projects/'+p.slug+'/',p.name+' — '+studio.name,p.description,()=>projectDetails(p)]),
  ['/contact/','Contact — '+studio.name,studio.contactIntro,()=>footer(true)]
];
function documentFor([path,title,desc,body]) {
  const origin=studio.origin.replace(/\/$/,'');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#f8f8f9"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:type" content="website"><link rel="canonical" href="'+esc(origin+path)+'"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="preload" href="/assets/geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/assets/style.css">'+(path==='/'?'<link rel="stylesheet" href="/assets/reel.css">':'')+'<link rel="stylesheet" href="/assets/mobile.css" media="(max-width: 812px), (max-width: 1024px) and (pointer: coarse), (max-width: 1024px) and (max-height: 520px) and (orientation: landscape)"><script>document.documentElement.classList.add("js");if(!matchMedia("(max-width: 812px), (max-width: 1024px) and (pointer: coarse), (max-width: 1024px) and (max-height: 520px) and (orientation: landscape), (prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("loading");<\/script><script type="module" src="/assets/site.js"><\/script></head><body id="top">'+preloader()+header(path)+'<main id="main" tabindex="-1">'+body()+'</main>'+(path==='/contact/'?'':footer())+videoOverlay()+'</body></html>';
}
for(const route of routes){
  const dir=new URL('./dist'+route[0],import.meta.url);
  await mkdir(dir,{recursive:true});
  await writeFile(new URL('index.html',dir),documentFor(route));
}
console.log('Built '+routes.length+' pages.');
