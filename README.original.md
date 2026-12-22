# Metal Sug 4D

**[브라우저에서 바로 플레이 · Play in Chrome](https://t9t9.github.io/MetalSug4D/)**

<img src="media/preview.gif" width="800" height="450" alt="Eight views of the outpost assault in 20 seconds">

**English edition** · Choose **START GAME** to deploy. Open **CONTROLS** for the current view or **AUDIO** to adjust the music, effects and vehicles. Press **P**, then **Return to title**, to pause a mission. **CONTINUE** resumes it in the same tab. Reloading starts a new run. The game saves your high score and volume settings in your browser.

[View the new title screen](media/title.jpg)

## 영문판 업데이트

타이틀 일러스트에서 주인공이 두 손으로 총을 잡는 자세를 다듬고, 세로 화면에서도 양손이 보이도록 구도를 조정했습니다. 게임 메뉴, 전투 표시, 터치 버튼과 결과 화면을 영어로 통일했습니다. **START GAME**으로 시작하고 **CONTROLS**에서 조작법을 확인하세요. 전투 중 **P**를 누르고 **Return to title**을 선택하면 같은 탭에서 **CONTINUE**로 이어 할 수 있습니다. 새로고침하면 작전이 초기화되고 최고 점수와 음량 설정은 브라우저에 남습니다.

## 강변 전초기지

강을 건너는 보급로가 끊겼습니다. 전차와 함께 폐허가 된 시가지를 돌파하고, 포로 네 명을 구출하며 강변의 벙커 네 곳을 파괴하세요. 전차에서 내려 직접 싸우거나 부대 전체를 지휘할 수 있습니다.

## 모바일 조작

가로 화면을 권장합니다. 왼쪽 스틱으로 이동하면서 오른쪽 사격 버튼을 누르고 있으면 가까운 적을 향해 연사합니다. 수류탄과 점프는 한 번씩 탭하세요. 아군 전차 근처에서 탑승 버튼을 누르면 하차 버튼으로 바뀝니다. 1인칭과 3인칭에서는 빈 화면을 드래그해 시점을 돌립니다. 8번 전략 모드는 아군을 탭하거나 드래그해 선택하고 지면이나 적을 탭해 명령합니다.

## 개발과 조작

하나의 전투를 여덟 시점으로 플레이합니다. 시점을 바꿔도 날아가던 수류탄, 전차의 위치와 체력이 그대로 이어집니다. 픽셀 모드의 보병은 동작별 스프라이트를 사용합니다. 3D 모드에는 Blender에서 제작한 부품과 Bob 수류탄 모델을 적용했습니다. Three.js가 화면을 그리고 C++와 Rust로 만든 WebAssembly 모듈이 연기와 탄도, 카메라 움직임을 계산합니다. 배경음악과 효과음은 Web Audio로 합성합니다.

숫자 1–8로 모드를 바꾸고 Tab으로 화풍을 전환합니다. WASD로 이동하고 Space로 점프합니다. 좌클릭은 무제한 사격, 우클릭은 수류탄 투척입니다. G 보급품은 수류탄을 5개로 채우고 초록 십자가 구급상자는 체력을 완전히 회복합니다. 포로가 남긴 H 상자로 중기관총을 얻으세요. E로 전차에 타고 내립니다. 8번 전략 모드에서는 드래그로 선택하고 우클릭으로 이동하거나 공격합니다. F1은 도움말입니다.

## Riverside Outpost

The supply route across the river has fallen silent. Push through the ruined city with your tank, free four prisoners and destroy the four bunkers guarding the river. Fight on foot, take the wheel or command the whole squad.

## Mobile controls

Play in landscape. Move with the left stick and hold fire on the right to shoot nearby enemies automatically. Tap to jump, throw a grenade or enter and leave a friendly tank. Drag the scene to look around in first or third person. In tactical mode, tap or drag to select troops, then tap a destination or target.

## Development and controls

The new title illustration shows the soldier supporting his weapon with both hands, including on portrait screens. The menus, HUD, touch controls and mission results are now in English. Eight cameras share one live battle. Switch views mid-throw and the grenade keeps its trajectory. Infantry sprites animate in pixel mode, while the 3D views use Blender assemblies and a grenade built in Bob. Three.js renders the battlefield. C++ and Rust modules compiled to WebAssembly handle smoke, ballistics and camera motion. Web Audio synthesizes the score and effects.

Press 1–8 to switch modes or Tab to change the rendering style. Move with WASD, jump with Space and board or leave a tank with E. Hold left click for unlimited fire. Right click throws a grenade. G packs refill your supply to five, green crosses restore full health and rescued prisoners drop H machine guns. In mode 8, drag to select troops and right click to move or attack. Press F1 for help.

## Gameplay · 1920 × 1080

| First contact | Under fire |
|---|---|
| ![Arcade](media/01.jpg) | ![Assault](media/02.jpg) |
| ![Pixel overhead](media/03.jpg) | ![Pixel first person](media/04.jpg) |
| ![First person](media/05.jpg) | ![Rifle](media/06.jpg) |
| ![Over shoulder](media/07.jpg) | ![Third person](media/08.jpg) |
| ![High angle](media/09.jpg) | ![Side view](media/10.jpg) |
| ![Grenade](media/11.jpg) | ![Tactical](media/12.jpg) |

## 빌드 · Build

Open docs/index.html directly in Chrome. To rebuild with the bundled WebAssembly core, use Node.js and PowerShell.

    npm install
    ./build.ps1 -JsOnly
    node tests/battle.mjs
    node tests/title.cjs
    node tests/medkit.cjs
    node tests/mobile.cjs
    Copy-Item MetalSug4D.html docs/index.html

For a native rebuild, install Emscripten, Rust with the wasm32-unknown-emscripten target and rust-lld, then run ./build.ps1 without -JsOnly. The offline HTML includes the [Three.js r180 MIT notice](https://github.com/mrdoob/three/blob/r180/LICENSE).
