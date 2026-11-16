import AsyncStorage from '@react-native-async-storage/async-storage';
const KEY='@contatos/pre-edit-backups-v1';
let queue:Promise<void>=Promise.resolve();
export function backupBeforeEdit(id:string,details:unknown):Promise<void>{
 const operation=queue.then(async()=>{
  const raw=await AsyncStorage.getItem(KEY);let rows:unknown=raw?JSON.parse(raw):{};
  if(!rows||typeof rows!=='object'||Array.isArray(rows))throw new Error('Não foi possível ler a cópia de segurança. Nenhuma alteração foi aplicada.');
  const backups=rows as Record<string,{savedAt:string;details:unknown}[]>;
  backups[id]=[{savedAt:new Date().toISOString(),details},...(backups[id]??[]).slice(0,4)];
  await AsyncStorage.setItem(KEY,JSON.stringify(backups));
 });queue=operation.catch(()=>{});return operation;
}
export async function latestBackupText(id:string):Promise<string>{
 await queue;
 const raw=await AsyncStorage.getItem(KEY);
 if(!raw)return 'Ainda não há cópia anterior deste contato nesta versão.';
 const records:unknown=JSON.parse(raw);
 if(!records||typeof records!=='object'||Array.isArray(records))throw new Error('Não foi possível ler a cópia anterior.');
 const entries=(records as Record<string,unknown>)[id];
 if(!Array.isArray(entries)||!entries.length)return 'Ainda não há cópia anterior deste contato nesta versão.';
 const entry=entries[0] as {savedAt?:string;details?:{givenName?:string;middleName?:string;familyName?:string;phones?:{number?:string;label?:string}[]}};
 const name=[entry.details?.givenName,entry.details?.middleName,entry.details?.familyName].filter(Boolean).join(' ');
 const phones=Array.isArray(entry.details?.phones)?entry.details.phones.map(p=>`${p.number??''}${p.label?' · '+p.label:''}`).join('\n'):'';
 return `${name || 'Sem nome'}\n\n${phones || 'Sem telefones'}\n\nCópia de ${entry.savedAt?new Date(entry.savedAt).toLocaleString('pt-BR'):'data não disponível'}. Somente consulta; nada foi restaurado.`;
}
