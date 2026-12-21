const fs=require('fs');const path=require('path');const sass=require('sass');const {pathToFileURL}=require('url');
const root=process.cwd();const html=fs.readFileSync('src/app/pages/index/index.component.html','utf8');
const banner=html.slice(html.indexOf('<section class="app-download pb-24"'));
const css=sass.compile('src/app/pages/index/index.component.scss').css;
const base=pathToFileURL(path.join(root,'src')+path.sep).href;
fs.writeFileSync('.angular/app-banner-preview.html',`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${base}"><style>@font-face{font-family:Roobert;src:url(assets/fonts/roobert/roobert-regular-webfont.woff2)}*{box-sizing:border-box}body{margin:0;padding:24px 12px;background:#fff;font-family:Roobert,sans-serif}.container{max-width:1240px;margin:auto}.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}${css}</style></head><body>${banner}</body></html>`);
