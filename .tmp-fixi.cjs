const fs=require('fs');
let s=fs.readFileSync('src/components/library/BookInspector3D.tsx','utf8');
s=s.replace(
`import { Camera, Check, ChevronLeft, ImagePlus, Pencil, Plus, Trash2, Users, X, Star } from 'lucide-react';
import { FACE_FIELDS, FACE_LABELS, STATUS_LABELS, type BookFace, type BookHighlight, type BookStatus, type LibraryBook } from '../../data/library';`,
`import { Camera, Check, ChevronLeft, ImagePlus, Pencil, Plus, Star, Trash2, Users } from 'lucide-react';
import { FACE_FIELDS, STATUS_LABELS, type BookFace, type BookStatus, type LibraryBook } from '../../data/library';`);
fs.writeFileSync('src/components/library/BookInspector3D.tsx',s); console.log('ok');
