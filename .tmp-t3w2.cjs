const fs=require('fs');
let s=fs.readFileSync('src/components/RoomApp.tsx','utf8');

const old = `      } else if (id === 'lib-add') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setInspectorId(b.id); setFocusMode('libro'); })();
      } else if (id === 'lib-scan') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setScanner({bookId:b.id, face:'spine'}); })();
      } else if (id === 'book-faces' || id === 'book-notes' || id === 'book-frags' || id === 'book-settings') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: id }));
      } else if (id === 'book-mode') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: 'book-mode' }));
      } else if (id === 'lib-search') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'search' }));
      } else if (id === 'lib-filter') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'filter' }));
      }`;
const neu = `      } else if (id === 'lib-add') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setInspectorId(b.id); setFocusMode('libro'); })();
      } else if (id === 'lib-scan') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setScanner({bookId:b.id, face:'spine'}); })();
      } else if (id === 'book-faces' || id === 'book-notes' || id === 'book-frags' || id === 'book-settings') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: id }));
      } else if (id === 'book-mode') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: 'book-mode' }));
      } else if (id === 'lib-search') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'search' }));
      } else if (id === 'lib-filter') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'filter' }));
      }`;
if(s.includes(old)) s=s.replace(old,neu);
fs.writeFileSync('src/components/RoomApp.tsx',s); console.log('ok');
