import {releaseURL} from './config.mjs?v=nested1';
export function mountCard(config,doc=document){
 const pathname=doc.location.pathname.replace(/\/+$/,'');
 const category=pathname===config.registryPath.replace(/\/+$/,'');
 if(!category&&pathname!==config.catalogPath.replace(/\/+$/,''))return;
 if(doc.getElementById('ars-constructor-card'))return;
 const main=doc.querySelector('.page_catalog_category, .page_catalog, .pkp_page_content, #mainContent, main');
 if(!main)return;
 const card=doc.createElement('div');card.id='ars-constructor-card';
 const cover=doc.createElement('a');cover.className='ars-card-cover';cover.href=config.atlasPath;
 const img=doc.createElement('img');img.src=releaseURL(config.activeRelease,'Archivum_Logo_1.png').href;img.alt='Конструктор бібліографічних мереж';cover.append(img);
 const desc=doc.createElement('div');desc.className='ars-card-description';
 const title=doc.createElement('a');title.className='ars-card-title';title.href=config.atlasPath;title.textContent='КОНСТРУКТОР БІБЛІОГРАФІЧНИХ МЕРЕЖ';
 const author=doc.createElement('div');author.textContent='Олександр Луковина';
 const note=doc.createElement('div');note.className='ars-card-note';note.textContent='Інтерактивний дослідницький інструмент';
 desc.append(title,author,note);card.append(cover,desc);
 const description=category&&main.querySelector('.description');
 if(description)description.after(card);else main.append(card);
}
