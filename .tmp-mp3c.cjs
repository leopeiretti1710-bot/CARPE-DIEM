const fs=require('fs');
let s=fs.readFileSync('src/components/hud/RadialWheelMenu.tsx','utf8');

const old = `  const centerLabel = (focusMode !== 'none' || level !== 'root') ? 'Volver' : 'Cerrar';
  const CenterIcon = (focusMode !== 'none' || level !== 'root') ? ChevronLeft : X;

  return (
    <>
      <div className={\`pointer-events-none absolute bottom-3 z-40 sm:bottom-5 \${sideClass}\`} style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {showDial && (
          <div className="pointer-events-auto mb-3 flex flex-col items-end gap-2">
            <div className="max-w-[220px] rounded-full bg-white/95 px-4 py-2 shadow-lg backdrop-blur">
              <p className="truncate text-center text-sm font-semibold" style={{ color: '#3B2F2A' }}>{title}</p>
            </div>

            <div
              className="relative rounded-full shadow-2xl backdrop-blur"
              style={{ width: size, height: size, backgroundColor: 'rgba(255,249,244,0.94)', touchAction: 'none' }}
              onPointerDown={onRingPointerDown}
              onPointerMove={onRingPointerMove}
              onPointerUp={onRingPointerUp}
              onPointerCancel={onRingPointerUp}
              
            >
              <div className="absolute rounded-full border" style={{ inset: 24, borderColor: '#E7D7CC' }} />
              <div className="absolute rounded-full border" style={{ inset: 62, borderColor: '#EFE5DA' }} />

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { if (focusMode !== 'none') { setFocusMode('none'); return; } if (level === 'root') { closeAll(); } else { goBack(); } }}
                className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-white shadow-inner"
                style={{ width: 78, height: 78, color: '#3B2F2A' }}
                aria-label={centerLabel}
                title={centerLabel}
              >
                <CenterIcon size={22} />
                <span className="mt-1 text-[10px] font-semibold">{centerLabel}</span>
              </button>

              {visible.map(({ item, angle }) => {
                const x = Math.cos((angle * Math.PI) / 180) * ringRadius;
                const y = Math.sin((angle * Math.PI) / 180) * ringRadius;
                const Icon = item.icon;
                const isColor = item.kind === 'color';
                return (
                  <button
                    key={\`\${focusMode}-\${level}-\${activeCategory ?? 'none'}-\${item.id}\`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onPick(item)}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl bg-white/96 shadow-md transition-transform active:scale-[0.98]"
                    style={{ left: center + x, top: center + y, width: itemSize, height: itemSize, color: '#3B2F2A' }}
                    aria-label={item.label}
                    title={item.label}
                  >
                    <div style={{ transform: \`rotate(\${-rotation}deg)\` }} className="flex flex-col items-center justify-center">
                      {item.thumb ? (
                        <img src={item.thumb} alt="" className="h-8 w-8 object-contain" draggable={false} />
                      ) : isColor ? (
                        <span className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: item.tint ?? '#E7D8C8', borderColor: '#D9CBB8' }} />
                      ) : (
                        <Icon size={20} />
                      )}
                      <span className="mt-0.5 max-w-[60px] text-[9px] font-medium leading-[1.05] text-center whitespace-normal break-words" style={{ color: '#3B2F2A' }}>
                        {item.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {dragging && <p className="pr-2 text-[10px]" style={{ color: '#7A6257' }}>Solt� para ajustar</p>}
        
          </div>
        )}

        {!forceOpen && !ghost && !showDial && (
          <button
            type="button"
            onClick={() => { setOpen(true); setLevel('root'); setActiveCategory(null); }}
            className="pointer-events-auto ml-auto flex h-[58px] w-[58px] items-center justify-center rounded-full shadow-xl ring-4 ring-white/70"
            style={{ backgroundColor: '#F3DFF2', color: '#6A4E63' }}
            aria-label="Abrir men�"
            title="Abrir men�"
          >
            <span className="text-xl">?</span>
          </button>
        )}

        {mode === 'editar' && !open && !forceOpen && !ghost && (
          <div className="pointer-events-auto mt-2 rounded-2xl bg-white/92 px-3 py-2 shadow backdrop-blur" style={{ color: '#5A4A56' }}>
            <p className="text-[11px] font-medium" style={{ color: '#4F7F6B' }}>Edici�n activa</p>
            <button type="button" onClick={() => { cancelPlacement(); setMode('habitacion'); }} className="mt-1 min-h-[36px] rounded-lg px-2 text-[11px] underline" style={{ color: '#6A5A66' }}>
              Salir de edici�n
            </button>
          </div>
        )}
      </div>`;

const neu = `  const centerLabel = (focusMode !== 'none' || level !== 'root') ? 'Volver' : 'Cerrar';
  const CenterIcon = (focusMode !== 'none' || level !== 'root') ? ChevronLeft : X;

  const mobileItems = currentItems;
  const mobileActive = Math.min(mobileIndex, Math.max(0, mobileItems.length - 1));

  return (
    <>
      {isMobile ? (
        !ghost && (
          <Mp3ClickWheel
            items={mobileItems}
            title={title}
            side={menuHand}
            open={open}
            forceOpen={forceOpen}
            canGoBack={focusMode !== 'none' || level !== 'root'}
            onOpen={() => { setOpen(true); setLevel('root'); setActiveCategory(null); }}
            onClose={closeAll}
            onBack={goBack}
            onSelect={(item) => onPick(item as MenuItem)}
            activeIndex={mobileActive}
            onActiveIndexChange={setMobileIndex}
          />
        )
      ) : (
      <div className={\`pointer-events-none absolute bottom-3 z-40 sm:bottom-5 \${sideClass}\`} style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {showDial && (
          <div className="pointer-events-auto mb-3 flex flex-col items-end gap-2">
            <div className="max-w-[220px] rounded-full bg-white/95 px-4 py-2 shadow-lg backdrop-blur">
              <p className="truncate text-center text-sm font-semibold" style={{ color: '#3B2F2A' }}>{title}</p>
            </div>

            <div
              className="relative rounded-full shadow-2xl backdrop-blur"
              style={{ width: size, height: size, backgroundColor: 'rgba(255,249,244,0.94)', touchAction: 'none' }}
              onPointerDown={onRingPointerDown}
              onPointerMove={onRingPointerMove}
              onPointerUp={onRingPointerUp}
              onPointerCancel={onRingPointerUp}
              
            >
              <div className="absolute rounded-full border" style={{ inset: 24, borderColor: '#E7D7CC' }} />
              <div className="absolute rounded-full border" style={{ inset: 62, borderColor: '#EFE5DA' }} />

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { if (focusMode !== 'none') { setFocusMode('none'); return; } if (level === 'root') { closeAll(); } else { goBack(); } }}
                className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-white shadow-inner"
                style={{ width: 78, height: 78, color: '#3B2F2A' }}
                aria-label={centerLabel}
                title={centerLabel}
              >
                <CenterIcon size={22} />
                <span className="mt-1 text-[10px] font-semibold">{centerLabel}</span>
              </button>

              {visible.map(({ item, angle }) => {
                const x = Math.cos((angle * Math.PI) / 180) * ringRadius;
                const y = Math.sin((angle * Math.PI) / 180) * ringRadius;
                const Icon = item.icon;
                const isColor = item.kind === 'color';
                return (
                  <button
                    key={\`\${focusMode}-\${level}-\${activeCategory ?? 'none'}-\${item.id}\`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onPick(item)}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl bg-white/96 shadow-md transition-transform active:scale-[0.98]"
                    style={{ left: center + x, top: center + y, width: itemSize, height: itemSize, color: '#3B2F2A' }}
                    aria-label={item.label}
                    title={item.label}
                  >
                    <div style={{ transform: \`rotate(\${-rotation}deg)\` }} className="flex flex-col items-center justify-center">
                      {item.thumb ? (
                        <img src={item.thumb} alt="" className="h-8 w-8 object-contain" draggable={false} />
                      ) : isColor ? (
                        <span className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: item.tint ?? '#E7D8C8', borderColor: '#D9CBB8' }} />
                      ) : (
                        <Icon size={20} />
                      )}
                      <span className="mt-0.5 max-w-[60px] text-[9px] font-medium leading-[1.05] text-center whitespace-normal break-words" style={{ color: '#3B2F2A' }}>
                        {item.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {dragging && <p className="pr-2 text-[10px]" style={{ color: '#7A6257' }}>Solt� para ajustar</p>}
        
          </div>
        )}

        {!forceOpen && !ghost && !showDial && (
          <button
            type="button"
            onClick={() => { setOpen(true); setLevel('root'); setActiveCategory(null); }}
            className="pointer-events-auto ml-auto flex h-[58px] w-[58px] items-center justify-center rounded-full shadow-xl ring-4 ring-white/70"
            style={{ backgroundColor: '#F3DFF2', color: '#6A4E63' }}
            aria-label="Abrir men�"
            title="Abrir men�"
          >
            <span className="text-xl">?</span>
          </button>
        )}

        {mode === 'editar' && !open && !forceOpen && !ghost && (
          <div className="pointer-events-auto mt-2 rounded-2xl bg-white/92 px-3 py-2 shadow backdrop-blur" style={{ color: '#5A4A56' }}>
            <p className="text-[11px] font-medium" style={{ color: '#4F7F6B' }}>Edici�n activa</p>
            <button type="button" onClick={() => { cancelPlacement(); setMode('habitacion'); }} className="mt-1 min-h-[36px] rounded-lg px-2 text-[11px] underline" style={{ color: '#6A5A66' }}>
              Salir de edici�n
            </button>
          </div>
        )}
      </div>
      )}`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old, neu);
fs.writeFileSync('src/components/hud/RadialWheelMenu.tsx',s); console.log('ok');
