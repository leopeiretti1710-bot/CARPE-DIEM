const fs=require('fs');
let s=fs.readFileSync('src/components/RoomApp.tsx','utf8');
s=s.replace("import { Component, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';",
"import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';");
s=s.replace(`  const events = useLibraryStore((s) => s.events);
  const addEvent = useLibraryStore((s) => s.addEvent);`, '');
s=s.replace(`  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);`,
`  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);`);
fs.writeFileSync('src/components/RoomApp.tsx',s); console.log('ok');
