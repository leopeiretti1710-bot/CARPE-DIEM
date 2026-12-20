const fs=require('fs');
let s=fs.readFileSync('src/components/hud/RadialWheelMenu.tsx','utf8');

const old = `import { CATALOG, CATALOG_BY_ID, type CatalogItem } from '../../data/catalog';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';`;
const neu = `import { CATALOG, CATALOG_BY_ID, type CatalogItem } from '../../data/catalog';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';
import { Mp3ClickWheel } from './Mp3ClickWheel';`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old, neu);

const old2 = `export function RadialWheelMenu({ onOpenLibrary, onOpenCalendar, onOpenAccount, onOpenShop }: Props) {
  const [open, setOpen] = useState(false);`;
const neu2 = `export function RadialWheelMenu({ onOpenLibrary, onOpenCalendar, onOpenAccount, onOpenShop }: Props) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileIndex, setMobileIndex] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(max-width: 767px)');
    const apply = () => setIsMobile(mql.matches);
    apply();
    mql.addEventListener?.('change', apply);
    return () => mql.removeEventListener?.('change', apply);
  }, []);`;
if(!s.includes(old2)) throw new Error('nf2');
s=s.replace(old2, neu2);

s=s.replace(
`  useEffect(() => { setRotation(0); }, [level, focusMode, activeCategory, selectedId]);`,
`  useEffect(() => { setRotation(0); setMobileIndex(0); }, [level, focusMode, activeCategory, selectedId]);`);

fs.writeFileSync('src/components/hud/RadialWheelMenu.tsx',s); console.log('ok');
