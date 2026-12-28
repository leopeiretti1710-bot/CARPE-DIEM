const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/CalendarModel3D.tsx','utf8');
s=s.replace(`  const opacity = ghost ? 0.55 : 1;
  const transparent = ghost;
  return (
    <group>
      <CalendarPaper ghost={ghost} valid={valid} />
      {ghost && (
        <mesh position={[0, 1.05, 0.06]} raycast={noRaycast}>
          <boxGeometry args={[0.88, 1.08, 0.04]} />
          <meshStandardMaterial color={valid ? '#D8F2D8' : '#F2CFCF'} transparent opacity={opacity} />
        </mesh>
      )}
    </group>
  );`,
`  const opacity = ghost ? 0.55 : 1;
  return (
    <group>
      <CalendarPaper ghost={ghost} valid={valid} />
      {ghost && (
        <mesh position={[0, 1.05, 0.06]} raycast={noRaycast}>
          <boxGeometry args={[0.88, 1.08, 0.04]} />
          <meshStandardMaterial color={valid ? '#D8F2D8' : '#F2CFCF'} transparent opacity={opacity} />
        </mesh>
      )}
    </group>
  );`);
fs.writeFileSync('src/components/scene/models/CalendarModel3D.tsx',s); console.log('ok');
