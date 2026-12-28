const fs=require('fs');
let s=fs.readFileSync('src/lib/calendarTexture.ts','utf8');
s=s.replace("export const DAYS_ES = ['Lun', 'Mar', 'MiǸ', 'Jue', 'Vie', 'Sǭb', 'Dom'];","export const DAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];");
fs.writeFileSync('src/lib/calendarTexture.ts',s); console.log('ok');
