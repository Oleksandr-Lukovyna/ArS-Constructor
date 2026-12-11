import {COLUMNS} from './model.mjs';
const fields=COLUMNS.map(c=>c.id);
// Validation only: never normalize or modify the source records.
export function validateRegistry(payload,{strict=false}={}){
 if(!payload||!Array.isArray(payload.rows))throw Error('Некоректний data.json: відсутній масив rows.');
 if(strict&&(!payload.rows.length||typeof payload.sheet!=='string'||!payload.sheet.trim()||!Number.isInteger(payload.headerRow)||payload.headerRow<1))throw Error('Некоректні метадані або порожній реєстр.');
 const seen=new Set();
 for(const r of payload.rows){
  if(!r||!Number.isSafeInteger(r.excelRow)||r.excelRow<1||!r.values||typeof r.values!=='object'||Array.isArray(r.values))throw Error('Некоректний запис: очікуються excelRow та values.');
  if(seen.has(r.excelRow))throw Error(`Повторний номер рядка: ${r.excelRow}.`);seen.add(r.excelRow);
  if(strict&&(r.excelRow<=payload.headerRow||Object.keys(r.values).length!==fields.length||fields.some(id=>!Object.hasOwn(r.values,id)||typeof r.values[id]!=='string')))throw Error(`Рядок ${r.excelRow}: очікуються всі ${fields.length} колонок із текстовими значеннями.`);
  if(!strict&&Object.values(r.values).some(v=>typeof v!=='string'))throw Error(`Рядок ${r.excelRow}: значення клітинок мають бути текстовими.`);
 }
 return {rows:payload.rows.length,columns:fields.length};
}
