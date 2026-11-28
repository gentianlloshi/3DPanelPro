with open('/app/applet/src/components/hallway/HallwayThreeView.tsx', 'r') as f:
    c = f.read()

# 1. Import DoorOpen
old_import = "import { Box, Eye, EyeOff, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';"
new_import = "import { Box, Eye, EyeOff, RotateCcw, ChevronDown, ChevronUp, DoorOpen } from 'lucide-react';"
assert old_import in c, 'import not found'
c = c.replace(old_import, new_import, 1)

# 2. Add doorsOpen state
old_state = """  const [showDoors, setShowDoors] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);"""
new_state = """  const [showDoors, setShowDoors] = useState(true);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);"""
assert old_state in c, 'state not found'
c = c.replace(old_state, new_state, 1)

# 3. Replace TopBox and Main Doors
old_doors_and_tb = """      // TopBox
      if (topBox > 0) {
        const tbStartY = h - topBox;
        addBox(modGroup, w, topBox, d, w / 2, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
      }

      // Doors with all 5 DoorStyles + all 6 HandleTypes
      if (showDoors && mod.doorCount > 0) {
        const doorW = w / mod.doorCount - 0.3;
        const doorH = mainBodyH - 0.3;
        const doorY = plinth + mainBodyH / 2;
        const doorZ = d + t / 2;
        const isMirrorDoor = mod.doorStyle === 'Mirror';
        const doorMat = isMirrorDoor ? mirrorMat : carcassMat;

        for (let i = 0; i < mod.doorCount; i += 1) {
          const doorX = i * (w / mod.doorCount) + w / (2 * mod.doorCount);

          if (mod.doorStyle === 'Glass') {
            const frameT = 4.2;
            addBox(modGroup, frameT, doorH, t, doorX - doorW / 2 + frameT / 2, doorY, doorZ, carcassMat, mod.id);
            addBox(modGroup, frameT, doorH, t, doorX + doorW / 2 - frameT / 2, doorY, doorZ, carcassMat, mod.id);
            addBox(modGroup, doorW - 2 * frameT, frameT, t, doorX, doorY + doorH / 2 - frameT / 2, doorZ, carcassMat, mod.id);
            addBox(modGroup, doorW - 2 * frameT, frameT, t, doorX, doorY - doorH / 2 + frameT / 2, doorZ, carcassMat, mod.id);
            addBox(modGroup, doorW - 2 * frameT, doorH - 2 * frameT, 0.5, doorX, doorY, doorZ, glassMat, mod.id);
          } else {
            addBox(modGroup, doorW, doorH, t, doorX, doorY, doorZ, doorMat, mod.id);

            if (mod.doorStyle === 'Shaker') {
              const st = 5.5;
              const rz = doorZ + t / 2 + 0.35;
              addBox(modGroup, st, doorH - 2, 0.7, doorX - doorW / 2 + st / 2, doorY, rz, carcassMat, mod.id);
              addBox(modGroup, st, doorH - 2, 0.7, doorX + doorW / 2 - st / 2, doorY, rz, carcassMat, mod.id);
              addBox(modGroup, doorW - 2 * st, st, 0.7, doorX, doorY + doorH / 2 - st / 2, rz, carcassMat, mod.id);
              addBox(modGroup, doorW - 2 * st, st, 0.7, doorX, doorY - doorH / 2 + st / 2, rz, carcassMat, mod.id);
            } else if (mod.doorStyle === 'Slatted') {
              const slatCount = Math.max(4, Math.floor((doorW - 4) / 3.4));
              const step = (doorW - 4) / slatCount;
              for (let s = 0; s < slatCount; s += 1) {
                addBox(
                  modGroup,
                  1.5,
                  doorH - 4,
                  0.8,
                  doorX - doorW / 2 + 2.5 + s * step,
                  doorY,
                  doorZ + t / 2 + 0.4,
                  carcassMat,
                  mod.id
                );
              }
            }
          }

          // Handle geometry
          if (mod.handle !== 'None') {
            const isLeftDoor = i % 2 === 0;
            const edgeX = isLeftDoor ? doorX + doorW / 2 - 4.2 : doorX - doorW / 2 + 4.2;
            const handleY = Math.min(doorY + 5, 118);
            const handleZ = doorZ + t / 2 + 1.1;

            if (mod.handle === 'LinearBar') {
              const barH = Math.min(60, Math.max(26, doorH * 0.36));
              addBox(modGroup, 1.4, barH, 1.8, edgeX, handleY, handleZ, handleMat, mod.id);
            } else if (mod.handle === 'ProfileIncaso') {
              addBox(modGroup, 2.2, 22, 0.6, edgeX, handleY, doorZ + t / 2 + 0.3, handleMat, mod.id);
            } else if (mod.handle === 'GolaProfile') {
              const gx = isLeftDoor ? doorX + doorW / 2 - 0.8 : doorX - doorW / 2 + 0.8;
              addBox(modGroup, 1.5, doorH - 2, 1.2, gx, doorY, doorZ + t / 2 + 0.35, handleMat, mod.id);
            } else if (mod.handle === 'Knob') {
              const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.0, 16), handleMat);
              knob.rotation.x = Math.PI / 2;
              knob.position.set(edgeX, handleY, handleZ);
              knob.userData = { moduleId: mod.id };
              modGroup.add(knob);
            } else if (mod.handle === 'FingerPull') {
              addBox(modGroup, 3.6, 10, 1.4, edgeX, handleY, doorZ + t / 2 + 0.6, handleMat, mod.id);
            }
          }
        }
      }"""

new_doors_and_tb = """      // TopBox: Hollow carcass with sides, bottom, top, back, dividers, shelves, and doors
      if (topBox > 0) {
        const tbStartY = h - topBox;
        const tbDoorCnt = Math.max(1, mod.doorCount);

        // Outer carcass panels
        addBox(modGroup, t, topBox, d, t / 2, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, t, topBox, d, w - t / 2, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, w - 2 * t, t, d, w / 2, tbStartY + t / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, w - 2 * t, t, d, w / 2, tbStartY + topBox - t / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, w - 2 * t, Math.max(2, topBox - 2 * t), 0.4, w / 2, tbStartY + topBox / 2, 0.2, carcassMat, mod.id);

        // Vertical dividers between compartments
        for (let k = 1; k < tbDoorCnt; k += 1) {
          const divX = (k * w) / tbDoorCnt;
          addBox(modGroup, t, Math.max(2, topBox - 2 * t), Math.max(4, d - 3), divX, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
        }

        // Horizontal shelf inside compartments if height >= 45 cm
        if (topBox >= 45) {
          for (let k = 0; k < tbDoorCnt; k += 1) {
            const bayW = w / tbDoorCnt - t;
            const bayCx = (k + 0.5) * (w / tbDoorCnt);
            addBox(modGroup, Math.max(4, bayW - 0.4), t, Math.max(4, d - 4), bayCx, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
          }
        }

        // TopBox styled doors
        if (showDoors && tbDoorCnt > 0) {
          const tbDoorW = w / tbDoorCnt - 0.3;
          const tbDoorH = Math.max(10, topBox - 0.3);
          const tbDoorCy = tbStartY + topBox / 2;
          const tbDoorZ = d + t / 2;

          for (let k = 0; k < tbDoorCnt; k += 1) {
            const isLeft = k % 2 === 0;

            if (doorsOpen) {
              const hingeX = isLeft ? k * (w / tbDoorCnt) : (k + 1) * (w / tbDoorCnt);
              const tbPivot = new THREE.Group();
              tbPivot.position.set(hingeX, 0, tbDoorZ);
              tbPivot.rotation.y = isLeft ? -Math.PI * 0.42 : Math.PI * 0.42;

              const localX = isLeft ? tbDoorW / 2 : -tbDoorW / 2;
              addBox(tbPivot, tbDoorW, tbDoorH, t, localX, tbDoorCy, 0, carcassMat, mod.id);

              if (mod.handle !== 'None') {
                const localHx = isLeft ? tbDoorW - 4.2 : -tbDoorW + 4.2;
                addBox(tbPivot, 1.4, Math.min(24, tbDoorH * 0.5), 1.6, localHx, tbDoorCy, t / 2 + 0.8, handleMat, mod.id);
              }
              modGroup.add(tbPivot);
            } else {
              const doorX = k * (w / tbDoorCnt) + w / (2 * tbDoorCnt);
              addBox(modGroup, tbDoorW, tbDoorH, t, doorX, tbDoorCy, tbDoorZ, carcassMat, mod.id);
              if (mod.handle !== 'None') {
                const edgeX = isLeft ? doorX + tbDoorW / 2 - 4.2 : doorX - tbDoorW / 2 + 4.2;
                addBox(modGroup, 1.4, Math.min(24, tbDoorH * 0.5), 1.6, edgeX, tbDoorCy, tbDoorZ + t / 2 + 0.8, handleMat, mod.id);
              }
            }
          }
        }
      }

      // Main Doors with all 5 DoorStyles + all 6 HandleTypes & interactive opening
      if (showDoors && mod.doorCount > 0) {
        const doorW = w / mod.doorCount - 0.3;
        const doorH = mainBodyH - 0.3;
        const doorY = plinth + mainBodyH / 2;
        const doorZ = d + t / 2;
        const isMirrorDoor = mod.doorStyle === 'Mirror';
        const doorMat = isMirrorDoor ? mirrorMat : carcassMat;

        for (let i = 0; i < mod.doorCount; i += 1) {
          const isLeftDoor = i % 2 === 0;

          if (doorsOpen) {
            const hingeX = isLeftDoor ? i * (w / mod.doorCount) : (i + 1) * (w / mod.doorCount);
            const pivot = new THREE.Group();
            pivot.position.set(hingeX, 0, doorZ);
            pivot.rotation.y = isLeftDoor ? -Math.PI * 0.42 : Math.PI * 0.42;

            const localDoorX = isLeftDoor ? doorW / 2 : -doorW / 2;

            if (mod.doorStyle === 'Glass') {
              const frameT = 4.2;
              addBox(pivot, frameT, doorH, t, localDoorX - doorW / 2 + frameT / 2, doorY, 0, carcassMat, mod.id);
              addBox(pivot, frameT, doorH, t, localDoorX + doorW / 2 - frameT / 2, doorY, 0, carcassMat, mod.id);
              addBox(pivot, doorW - 2 * frameT, frameT, t, localDoorX, doorY + doorH / 2 - frameT / 2, 0, carcassMat, mod.id);
              addBox(pivot, doorW - 2 * frameT, frameT, t, localDoorX, doorY - doorH / 2 + frameT / 2, 0, carcassMat, mod.id);
              addBox(pivot, doorW - 2 * frameT, doorH - 2 * frameT, 0.5, localDoorX, doorY, 0, glassMat, mod.id);
            } else {
              addBox(pivot, doorW, doorH, t, localDoorX, doorY, 0, doorMat, mod.id);

              if (mod.doorStyle === 'Shaker') {
                const st = 5.5;
                const rz = t / 2 + 0.35;
                addBox(pivot, st, doorH - 2, 0.7, localDoorX - doorW / 2 + st / 2, doorY, rz, carcassMat, mod.id);
                addBox(pivot, st, doorH - 2, 0.7, localDoorX + doorW / 2 - st / 2, doorY, rz, carcassMat, mod.id);
                addBox(pivot, doorW - 2 * st, st, 0.7, localDoorX, doorY + doorH / 2 - st / 2, rz, carcassMat, mod.id);
                addBox(pivot, doorW - 2 * st, st, 0.7, localDoorX, doorY - doorH / 2 + st / 2, rz, carcassMat, mod.id);
              } else if (mod.doorStyle === 'Slatted') {
                const slatCount = Math.max(4, Math.floor((doorW - 4) / 3.4));
                const step = (doorW - 4) / slatCount;
                for (let s = 0; s < slatCount; s += 1) {
                  addBox(
                    pivot,
                    1.5,
                    doorH - 4,
                    0.8,
                    localDoorX - doorW / 2 + 2.5 + s * step,
                    doorY,
                    t / 2 + 0.4,
                    carcassMat,
                    mod.id
                  );
                }
              }
            }

            // Handle geometry on pivot
            if (mod.handle !== 'None') {
              const localEdgeX = isLeftDoor ? doorW - 4.2 : -doorW + 4.2;
              const handleY = Math.min(doorY + 5, 118);
              const handleZ = t / 2 + 1.1;

              if (mod.handle === 'LinearBar') {
                const barH = Math.min(60, Math.max(26, doorH * 0.36));
                addBox(pivot, 1.4, barH, 1.8, localEdgeX, handleY, handleZ, handleMat, mod.id);
              } else if (mod.handle === 'ProfileIncaso') {
                addBox(pivot, 2.2, 22, 0.6, localEdgeX, handleY, t / 2 + 0.3, handleMat, mod.id);
              } else if (mod.handle === 'GolaProfile') {
                const gx = isLeftDoor ? doorW - 0.8 : -doorW + 0.8;
                addBox(pivot, 1.5, doorH - 2, 1.2, gx, doorY, t / 2 + 0.35, handleMat, mod.id);
              } else if (mod.handle === 'Knob') {
                const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.0, 16), handleMat);
                knob.rotation.x = Math.PI / 2;
                knob.position.set(localEdgeX, handleY, handleZ);
                knob.userData = { moduleId: mod.id };
                pivot.add(knob);
              } else if (mod.handle === 'FingerPull') {
                addBox(pivot, 3.6, 10, 1.4, localEdgeX, handleY, t / 2 + 0.6, handleMat, mod.id);
              }
            }
            modGroup.add(pivot);
          } else {
            const doorX = i * (w / mod.doorCount) + w / (2 * mod.doorCount);

            if (mod.doorStyle === 'Glass') {
              const frameT = 4.2;
              addBox(modGroup, frameT, doorH, t, doorX - doorW / 2 + frameT / 2, doorY, doorZ, carcassMat, mod.id);
              addBox(modGroup, frameT, doorH, t, doorX + doorW / 2 - frameT / 2, doorY, doorZ, carcassMat, mod.id);
              addBox(modGroup, doorW - 2 * frameT, frameT, t, doorX, doorY + doorH / 2 - frameT / 2, doorZ, carcassMat, mod.id);
              addBox(modGroup, doorW - 2 * frameT, frameT, t, doorX, doorY - doorH / 2 + frameT / 2, doorZ, carcassMat, mod.id);
              addBox(modGroup, doorW - 2 * frameT, doorH - 2 * frameT, 0.5, doorX, doorY, doorZ, glassMat, mod.id);
            } else {
              addBox(modGroup, doorW, doorH, t, doorX, doorY, doorZ, doorMat, mod.id);

              if (mod.doorStyle === 'Shaker') {
                const st = 5.5;
                const rz = doorZ + t / 2 + 0.35;
                addBox(modGroup, st, doorH - 2, 0.7, doorX - doorW / 2 + st / 2, doorY, rz, carcassMat, mod.id);
                addBox(modGroup, st, doorH - 2, 0.7, doorX + doorW / 2 - st / 2, doorY, rz, carcassMat, mod.id);
                addBox(modGroup, doorW - 2 * st, st, 0.7, doorX, doorY + doorH / 2 - st / 2, rz, carcassMat, mod.id);
                addBox(modGroup, doorW - 2 * st, st, 0.7, doorX, doorY - doorH / 2 + st / 2, rz, carcassMat, mod.id);
              } else if (mod.doorStyle === 'Slatted') {
                const slatCount = Math.max(4, Math.floor((doorW - 4) / 3.4));
                const step = (doorW - 4) / slatCount;
                for (let s = 0; s < slatCount; s += 1) {
                  addBox(
                    modGroup,
                    1.5,
                    doorH - 4,
                    0.8,
                    doorX - doorW / 2 + 2.5 + s * step,
                    doorY,
                    doorZ + t / 2 + 0.4,
                    carcassMat,
                    mod.id
                  );
                }
              }
            }

            // Handle geometry
            if (mod.handle !== 'None') {
              const edgeX = isLeftDoor ? doorX + doorW / 2 - 4.2 : doorX - doorW / 2 + 4.2;
              const handleY = Math.min(doorY + 5, 118);
              const handleZ = doorZ + t / 2 + 1.1;

              if (mod.handle === 'LinearBar') {
                const barH = Math.min(60, Math.max(26, doorH * 0.36));
                addBox(modGroup, 1.4, barH, 1.8, edgeX, handleY, handleZ, handleMat, mod.id);
              } else if (mod.handle === 'ProfileIncaso') {
                addBox(modGroup, 2.2, 22, 0.6, edgeX, handleY, doorZ + t / 2 + 0.3, handleMat, mod.id);
              } else if (mod.handle === 'GolaProfile') {
                const gx = isLeftDoor ? doorX + doorW / 2 - 0.8 : doorX - doorW / 2 + 0.8;
                addBox(modGroup, 1.5, doorH - 2, 1.2, gx, doorY, doorZ + t / 2 + 0.35, handleMat, mod.id);
              } else if (mod.handle === 'Knob') {
                const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.0, 16), handleMat);
                knob.rotation.x = Math.PI / 2;
                knob.position.set(edgeX, handleY, handleZ);
                knob.userData = { moduleId: mod.id };
                modGroup.add(knob);
              } else if (mod.handle === 'FingerPull') {
                addBox(modGroup, 3.6, 10, 1.4, edgeX, handleY, doorZ + t / 2 + 0.6, handleMat, mod.id);
              }
            }
          }
        }
      }"""
assert old_doors_and_tb in c, 'doors and tb not found'
c = c.replace(old_doors_and_tb, new_doors_and_tb, 1)

# 4. Update useEffect deps
old_deps = "}, [config, selectedId, showDoors]);"
new_deps = "}, [config, selectedId, showDoors, doorsOpen]);"
assert old_deps in c, 'deps not found'
c = c.replace(old_deps, new_deps, 1)

# 5. Add doorsOpen toggle to bottom dock
old_dock_btn = """            <button
              type=\"button\"
              onClick={() => setShowDoors((v) => !v)}
              aria-pressed={showDoors}
              className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border ${
                showDoors
                  ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              {showDoors ? <Eye className=\"w-3 h-3\" /> : <EyeOff className=\"w-3 h-3\" />}
              <span>{showDoors ? 'Fshih Dyert' : 'Shfaq Dyert'}</span>
            </button>"""

new_dock_btn = """            <button
              type=\"button\"
              onClick={() => setShowDoors((v) => !v)}
              aria-pressed={showDoors}
              className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border ${
                showDoors
                  ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              {showDoors ? <Eye className=\"w-3 h-3\" /> : <EyeOff className=\"w-3 h-3\" />}
              <span>{showDoors ? 'Fshih Dyert' : 'Shfaq Dyert'}</span>
            </button>

            <button
              type=\"button\"
              onClick={() => {
                if (!showDoors) setShowDoors(true);
                setDoorsOpen((v) => !v);
              }}
              aria-pressed={doorsOpen}
              className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border ${
                doorsOpen
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <DoorOpen className=\"w-3 h-3\" />
              <span>{doorsOpen ? 'Mbyll Dyert' : 'Hap Dyert (Brendësia)'}</span>
            </button>"""
assert old_dock_btn in c, 'dock btn not found'
c = c.replace(old_dock_btn, new_dock_btn, 1)

with open('/app/applet/src/components/hallway/HallwayThreeView.tsx', 'w') as f:
    f.write(c)

print('Successfully updated HallwayThreeView.tsx')
