import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { FACE_FIELDS, type BookFace, type LibraryBook } from '../../../data/library';

type Props = { ghost?: boolean; valid?: boolean };

function BookBox({ book, ghost }: { book: LibraryBook; ghost?: boolean }) {
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const [textures, setTextures] = useState<Partial<Record<BookFace, THREE.Texture>>>({});

  const height = Math.max(0.24, Math.min(0.46, (book.height_cm ?? 21) / 50));
  const thickness = Math.max(0.035, Math.min(0.14, (book.thickness_cm ?? 4) / 90));
  const width = Math.max(0.16, Math.min(0.3, (book.width_cm ?? 15) / 80));

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const loaded: Partial<Record<BookFace, THREE.Texture>> = {};
    let alive = true;
    (Object.keys(FACE_FIELDS) as BookFace[]).forEach((face) => {
      const url = faceUrls[`${book.id}:${face}`];
      if (!url) return;
      loader.load(url, (texture) => {
        if (!alive) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        loaded[face] = texture;
        setTextures({ ...loaded });
      });
    });
    return () => {
      alive = false;
      Object.values(loaded).forEach((texture) => texture?.dispose());
    };
  }, [book.id, faceUrls]);

  const colorFor = (face: BookFace): string => {
    if (ghost) return '#A9E5D8';
    switch (face) {
      case 'cover':
        return '#E8A45D';
      case 'spine':
        return '#D98C50';
      case 'edge':
        return '#EFE0CF';
      case 'back_cover':
        return '#C98254';
      case 'top':
        return '#F4E7D6';
      case 'bottom':
        return '#D8C7B4';
    }
  };

  const materials = useMemo(() => {
    const order: BookFace[] = ['cover', 'back_cover', 'top', 'bottom', 'spine', 'edge'];
    return order.map((face) => {
      const texture = textures[face];
      if (texture) return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75, transparent: !!ghost, opacity: ghost ? 0.6 : 1 });
      return new THREE.MeshStandardMaterial({ color: colorFor(face), roughness: 0.8, transparent: !!ghost, opacity: ghost ? 0.6 : 1 });
    });
  }, [textures, ghost]);

  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);

  const isCover = book.display_mode === 'cover';
  const scaleX = isCover ? width : thickness;
  const scaleZ = isCover ? thickness : width;

  return (
    <group position={[0, height / 2, 0]}>
      <mesh castShadow receiveShadow scale={[scaleX, height, scaleZ]} material={materials}>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, -height / 2 - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[scaleX * 1.1, scaleZ * 1.1]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.08} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function LibraryShelfModel({ ghost = false, valid = true }: Props) {
  const books = useLibraryStore((s) => s.books);
  const visible = books.slice(0, 10);

  const shelfColor = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#D9B48F';
  const darkColor = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#B88A64';

  return (
    <group>
      {/* estructura: 2.0 x 1.0 x 0.5 (4x1 celdas = 2.0x0.5) */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.04, 0.5]} />
        <meshStandardMaterial color={darkColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.04, 0.5]} />
        <meshStandardMaterial color={shelfColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </mesh>
      <mesh position={[0, 0.84, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.04, 0.5]} />
        <meshStandardMaterial color={shelfColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </mesh>
      {[-0.98, 0.98].map((x) => (
        <mesh key={x} position={[x, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.04, 0.88, 0.5]} />
          <meshStandardMaterial color={darkColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
        </mesh>
      ))}
      <mesh position={[0, 0.44, -0.25]} receiveShadow>
        <boxGeometry args={[2.0, 0.9, 0.02]} />
        <meshStandardMaterial color={shelfColor} roughness={0.9} transparent={ghost} opacity={ghost ? 0.55 : 1} />
      </mesh>

      {!ghost &&
        visible.map((book, index) => (
          <group key={book.id} position={[-0.88 + index * 0.18, index < 5 ? 0.04 : 0.46, 0]}>
            <BookBox book={book} />
          </group>
        ))}
      {!ghost && (
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[1.6, 0.3, 0.03]} />
          <meshStandardMaterial color="#FFF7EC" roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}
