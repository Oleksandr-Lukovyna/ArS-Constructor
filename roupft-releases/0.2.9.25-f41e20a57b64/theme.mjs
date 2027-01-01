const KEY='ars.roupft.theme.v1';
export function installTheme(button,onChange=()=>{}){
 let theme='light';try{if(localStorage.getItem(KEY)==='dark')theme='dark';}catch{}
 function apply(){const dark=theme==='dark';document.documentElement.dataset.arsTheme=theme;button.setAttribute('aria-pressed',String(dark));button.title=dark?'Увімкнути світлу тему':'Увімкнути нічну тему';button.setAttribute('aria-label',button.title);onChange();}
 button.onclick=()=>{theme=theme==='dark'?'light':'dark';try{localStorage.setItem(KEY,theme);}catch{}apply();};apply();
}
