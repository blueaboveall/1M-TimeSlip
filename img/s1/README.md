# S1 디자인 리소스

- `arrow.png`, `hand.png`: [RealWorld Graphics의 Windows XP 커서 모음](https://www.rw-designer.com/cursor-set/windows-xp-complete-edition). 32×32 원본과 클릭 좌표를 유지해 PNG로 변환.
- `folder.png`, `folder-open.png`: [Software History Society XPIcons](https://github.com/softwarehistorysociety/XPIcons/tree/main/XP)의 FolderClosed 및 FolderOpened.
- `settings.png`: [Visnalize Windows 7 아이콘 모음](https://github.com/visnalize/resources/tree/main/icons/win7)의 `dsuiext_4137.ico`. 프로토타입에서 선택한 24px 이미지.
- `typing.mp3`: [StavSounds의 Keyboard_Tactile_3](https://freesound.org/people/StavSounds/sounds/766633/), CC0.
- `paper-open.mp3`: [OwlStorm의 Page Turn (1)](https://freesound.org/people/OwlStorm/sounds/151220/), CC0.
- `paper-close.mp3`: [Ym_The_Cosmic의 Flipping Page Back](https://freesound.org/people/Ym_The_Cosmic/sounds/858467/), CC0.
- `wallpaper.jpg`: S1 HTML 프로토타입의 언덕 배경.
- `dos-saemmul.woff`: 독립 HTML에 포함된 도스샘물 (Damheo Lee), [원본 프로젝트](https://github.com/hurss/fonts) · [라이선스](DOSSaemmul-LICENSE.txt).
- `paper.webp`: 독립 HTML에서 사용한 찢긴 종이 질감.
- 마우스 클릭음 "철컥", 알림창 "딩", 게임 시작음, PC통신 터미널 벨: 파일 없이 `js/s1.js`의 Web Audio(`s1ClickSynth`·`playS1Alert`·`playS1Startup`·`playS1Bell`)로 직접 합성한 소리. 외부 음원을 쓰지 않아 별도 저작권 표기가 필요 없음.
- 클릭음: `click.mp3`를 이 폴더에 넣으면 그 소리를 쓰고, 없으면 `s1ClickSynth`의 합성음을 씀. (예: [Pixabay "Old Computer Click" by Finntastico](https://pixabay.com/sound-effects/film-special-effects-old-computer-click-152513/), Pixabay Content License)
