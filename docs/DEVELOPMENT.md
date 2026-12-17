# 개발 문서

제품의 현재 구조·실행·시험·저장 형식과 유지보수 기준을 한 문서로 정리한다. 변경 이력은 이 문서에 쌓지 않고 Git 커밋에 남긴다. 작업 원칙은 [AGENTS.md](../AGENTS.md)를 따른다.

## 구조

| 위치 | 역할 |
| --- | --- |
| `desktop/main.cjs` | Electron 메인 프로세스: 창, `app://` 프로토콜, IPC 등록, 백업·동기화 연결 |
| `desktop/ui-protocol.cjs` | 화면을 여는 `app://ui/`(dist 파일, 인쇄 페이지), 1.1.8 화면 설정 옮기기 |
| `desktop/local-names.cjs` | Windows가 만들 수 없는 기록의 이름을 그 디스크에 쓰는 꼴 |
| `desktop/preload.cjs` | 화면에 노출하는 `window.appApi` API |
| `desktop/index.html`, `desktop/app.js`, `desktop/app.css` | 화면 기반(상태·공통 UI·기본 스타일): 화면 상태, 아이콘·대화상자·알림, 사이드바 고정·미리보기·너비 조절, 위 막대, 클릭·입력·단축키 분배(`actions`), 태그 저장 순서, 처리하지 못한 오류의 진단 기록. 시작 화면·자료 목록·읽기 화면·패널은 아래 데스크톱 스크립트(`renderer.js` 등)가 그린다. 첫 화면도 그 스크립트가 저장소 정보를 받은 뒤 그린다. 초기 디자인 시안의 코드·문구는 없다(`tests/prototype-gone.test.cjs`) |
| `desktop/renderer.js`, `library.js`, `tags.js`, `notes.js`, `notebook.js`, `ink.js`, `insight.js`, `review.js`, `appearance.js`, `help.js` 등 | 데스크톱 화면 기능. `help.js`는 저장소 다시 읽기 안내, 단축키 목록(`?`·F1), 설정의 알림·도움말 |
| `desktop/storage.cjs`, `backup.cjs`, `sync.cjs`, `vault-lock.cjs` | 자료 저장소 읽기·쓰기, 백업·복원, 여러 PC 동기화, 동시 실행 잠금 |
| `core/` | 번역과 PDF 처리의 핵심: `pdf-text.js`, `pdf-layout.js`, `pdf-view.js`, `pdf-print.cjs`, `translation-policy.cjs`, `translation-quality.cjs`, `translation-core.cjs`, `sha256.cjs`. 실행 환경에 기대지 않는다([핵심 경계](#핵심core-경계)). 책임 구분은 [번역 유지보수 기준](#번역-유지보수-기준) |
| `desktop/translation.cjs` | 번역 작업: 큐, 모델 호출, 재시도, 캐시·결과 파일 쓰기. 검증·요청 분할·내보내기 문서는 `core/translation-core.cjs`에서 가져온다 |
| `desktop/chatgpt.cjs`, `api-llm.cjs`, `local-llm.cjs`, `llm.cjs` | 번역 LLM 연결 |
| `desktop/legacy.cjs` | 이전 이름으로 만든 저장소 폴더·동기화 폴더·백업·설정 폴더를 넘겨받는다 |
| `desktop/ocr.cjs` | 텍스트가 그림인 쪽(이미지로 내보낸 슬라이드, 스캔)의 로컬 OCR(tesseract.js, 영어). 쪽이 기다릴 때만 워커를 늘려 최대 3개(코어 수 − 1 이하)로 여러 쪽을 동시에 읽는다 |
| `desktop/vault-watch.cjs` | 저장소 폴더 감시: 앱 밖에서 폴더·PDF가 바뀌면 화면에 알린다([파일 변동 자동 반영](#파일-변동-자동-반영)) |
| `desktop/diagnostics.cjs` | 로컬 진단 기록(userData의 `logs/`): 무엇이 실패했는지를 경로·키·본문 없이 남긴다 |
| `scripts/build.mjs` | `desktop/`·`core/`의 화면 파일과 PDF.js·KaTeX·글꼴을 `dist/`로 조립한다. `dist/`는 생성물이다 |
| `scripts/dev.mjs` | 개발 실행과 변경 감시 |
| `scripts/package.mjs`, `scripts/archive.py`, `.github/workflows/release.yml` | 배포 패키지·압축·릴리스. 이름은 모두 이름 파일(`core/app-name.json`)에서 읽는다. `archive.py --dry-run`은 패키지 이름과 릴리스 노트를 JSON으로 보여 준다. 이름 변경 안내는 `docs/release/name-change.md`가 있을 때만 넣는다. 버전마다 "## <버전>에서 달라진 것" 절은 릴리스 페이지에서 접히는 `<details>`로 만든다(`fold_changes`). 가장 새 버전은 펼친 채로, 이전 버전은 접힌 채로 두고, 제목을 누르면 열린다. 릴리스 노트의 지원·미지원 문장은 실제 기능과 맞춘다(OCR은 영어, 수식·표는 다시 조판하지 않음, 동기화는 공유 폴더). `BUILD-INFO.json`의 `verification`은 고정 글이 아니라 릴리스 단계가 넘기는 `APP_RELEASE_VERIFICATION`(워크플로는 실제로 한 시험을 적는다)이고, 없으면 '기록 없음'이다. `tests/release-docs.test.cjs`가 릴리스 노트의 OCR 문장과 문서가 가리키는 파일 경로를 확인한다 |
| `scripts/check-dist.cjs` | `dist/` 스크립트를 한 전역 범위에 적재해 문법 오류·전역 이름 충돌을 찾는다 |
| `scripts/third-party-notices.mjs` | `THIRD_PARTY_NOTICES.md` 생성(`npm run notices`, 점검은 `npm run notices -- --check`) |
| `tests/` | 단위 시험과 Electron 스모크 시험 |

## 개발 실행

Node.js 24 이상에서 최초 한 번 `npm ci`, 이후 `npm run dev`로 실행한다. `package.json`·`package-lock.json`이 바뀐 커밋을 받은 뒤에도 `npm ci`를 다시 실행한다. 종료는 실행한 터미널에서 `Ctrl+C`.

| 변경 파일 | 반영 동작 |
| --- | --- |
| `desktop/index.html`, `app.js`, `app.css`, 화면 스크립트·스타일 | 자동 화면 새로고침 |
| `desktop/*.cjs`, `pdf-layout.js`, `pdf-text.js` | 앱 자동 재시작 |
| `scripts/build.mjs`, `package.json` | 자산을 다시 준비하고 반영 |

개발 모드의 설정·인증은 userData 경로에 `-dev`를 붙인 별도 위치에 저장한다. `ELECTRON_SKIP_BINARY_DOWNLOAD`를 설정한 환경에서는 해제한 뒤 `node node_modules/electron/install.js`로 개발용 Electron을 준비한다.

### 알려진 무해한 터미널 기록

Linux에서 `npm start`·`npm run dev`로 실행하면 Electron 안의 Chromium이 터미널에 다음을 남길 수 있다. 둘 다 앱 기능과 저장에는 영향이 없다.

- `vaapi_wrapper.cc … Installed VAAPI version is too old`: GPU 프로세스가 동영상 하드웨어 가속(VA-API)을 살피다가, 시스템의 libva가 Chromium이 요구하는 것보다 오래되어 쓰지 않는다는 기록이다. 앱은 동영상을 쓰지 않으므로 `desktop/main.cjs`가 Linux에서만 `disable-accelerated-video-decode`·`disable-accelerated-video-encode`를 붙여 이 확인 자체를 하지 않게 했다(`tests/desktop-smoke.cjs`가 두 스위치를 확인). Windows·macOS는 그대로다.
- `compositor_animation_observer.cc … active for too long … location=Button@ui/views/…`: Linux에서 Electron이 그리는 창 메뉴 막대 단추의 마우스 올림 효과 타이머가 오래 켜져 있었다는 Chromium 내부 경고다. 앱 코드가 다루는 부분이 아니라 그대로 둔다.

## 시험과 배포

```sh
npm test                                   # 단위 시험
npm run build && npm run check:dist        # 화면 자산 조립과 적재 점검
APP_TEST_SOURCE=1 npm run test:desktop   # 설치 파일 없이 소스로 데스크톱 통합 시험
npm run test:ocr                           # 그림 슬라이드의 로컬 OCR(실제 tesseract.js), 조각난 글자층 스캔본의 줄 잇기
npm run test:export-images                 # 번역 PDF 저장의 쪽 그림: PNG로 몫을 넘는 쪽은 JPEG로 몫 안에
npm run test:unopenable                    # 암호 걸린·손상된 PDF: 추가할 때 알림, 열 때 한국어 안내, 번역 막기; 번역 중단 화면
npm run test:keyboard-layout               # 목록 키보드(건너뛰기·화살표), 1024×640 넘침, 일괄 도구 줄 높이, 단축키 창, 다크 대비
npm run test:view-window                   # 원문·번역 새 창: 앱의 읽기 화면으로 열림, 보기 전용
npm run test:diagnostics                   # 진단 기록: 오류 기록, 진단 정보 복사, 죽은 화면 복구
npm run test:update                        # 새 버전 알림: 알림, 다시 알림, 건너뛰기, 지금 확인, 켜 둔 동안 확인, 끄기, 실패한 확인
npm run test:vault-moved                   # 열어 둔 저장소 폴더의 이름을 바꾸거나 옮겼을 때: 찾을 수 없다고 알리고 다시 고르기
npm run test:slide-layout                  # 슬라이드 배치: 일부러 끊은 줄, 가운데 정렬, 원문 글자색, 도형을 피하는 가림
npm run test:tool-row                      # 좁은 창의 도구 줄: 넘치는 도구는 ⋯ 아래로, 넓어지면 제자리로
npm run test:ink                           # 기능별 스모크(test:library, test:ai, test:local, test:api,
                                           #   test:auto-tag, test:duplicates, test:bibliography, test:vault-watch, test:notebook, test:memo, test:search, test:help, test:sync, test:multi-select, test:pdf-layout, test:textbox, test:escape, test:transfer, test:key-scroll, test:reading-place 등)
npm run test:language                      # 언어 설정: 첫 화면 언어, 영어 화면 전체(한글이 남지 않는지, 800px), 번역 결과 언어 묻기, AI 답변 언어
                                           #   단위 시험은 npm test에 든다: language, ai-language, memo-labels, print-text, i18n-lint
npm run package                            # Linux 배포 패키지
npm run package:win                        # Windows 배포 패키지
```

**화면을 그리는 비용**. 화면 하나를 그리는 동안 보이는 자료 목록(`filtered()`)은 한 번만 계산한다(`app.js`의 `drawOnce`: 그리는 중에는 상태가 바뀌지 않는다. 그리는 밖에서는 부를 때마다 계산한다). 이름 순서는 `Intl.Collator` 하나(`koOrder`)로 비교한다(`localeCompare`에 옵션을 주면 부를 때마다 만든다: 제목 2,000개 정렬이 60ms → 6ms). `applyItemSnapshot`은 화면을 한 번만 그린다(`applySnapshot`이 먼저 그리던 목록 화면을 건너뛴다. 읽던 쪽을 버렸다가 다시 그리지 않는다). PDF 여러 개를 가져올 때 `library.json`은 파일마다가 아니라 20개 또는 1.5초마다 쓴다(`storage.cjs`의 `importPDFs`: 쓰기에 실패하면 마지막 쓰기 뒤의 파일을 함께 되돌린다). 줄을 묶을 때(`pdf-layout.js`의 `textLines`) 기준선·범위 검사를 글자를 읽는 검사보다 먼저 한다(결과는 같다).

**AI 결과를 넣은 뒤 보이는 곳**(`notes.js`의 `aiTakenTop`). 넓은 편집기의 AI에서 `메모에 추가`·`주석에 추가`·`섹션에 추가`나 `바꾸기`를 누르면, 그 메모·주석이 열려 있는 편집기(넓은 편집기, 새 창)는 맨 위로 가고 패널의 그 카드는 머리가 보이게 된다. 스크롤을 그대로 두면 길어진 글의 가운데(끝에서 읽다가 추가했을 때의 옛 끝)가 보였다. 회귀: `npm run test:ai-add`. AI 탭의 `메모로 보내기`도 같다: 그 메모가 열려 있는 편집기는 맨 위로 가고, 알림의 `메모 보기`는 메모 탭을 그 카드의 머리부터 보여 준다(`openMemo`; 전에는 AI 대화를 보던 스크롤 자리가 그대로 남았다, `ai-smoke`).

**번역 쪽의 레이어 재사용**. 번역 쪽은 뷰어가 화면 근처의 쪽만 그려 두므로, 멀어졌다 돌아온 쪽은 번역 레이어를 다시 만들었다(원문 쪽을 한 번 더 그려 픽셀을 읽고, 블록마다 배경·잉크·여백을 재고, 글을 맞춘다: 쪽당 약 50ms로 동시보기 스크롤의 끊김이었다). 완성된 레이어는 쪽 자체의 좌표로 되어 있어 그대로 다시 붙인다(`core/pdf-view.js`의 `draw`가 쓰는 `controller.layers`, 최근 80쪽). 번역이 바뀌면(`stamp`) 새로 만든다.

**번역 쪽을 미리 만들기**(`core/pdf-view.js`의 `buildAhead`). 처음 보는 쪽의 레이어도 스크롤 중에 만들면 끊기므로, 번역 쪽이 쉬는 동안(200ms 동안 스크롤이 없고 창이 한가할 때) 읽는 쪽 주변의 레이어를 한 번에 한 쪽씩 미리 만든다. 순서는 앞쪽 우선이다(+1, +2, −1, +3, +4, −2, +5, +6). 미리 만드는 레이어는 재기 위해 그 쪽에 보이지 않게 붙였다가 떼어 `controller.layers`에 두고, 뷰어가 그 쪽을 그리면 `draw`가 그대로 붙인다(다시 번역 단추와 `onPaint`는 그때). 만드는 중에 그 쪽이 실제로 그려지면 미리 만들기가 물러난다(`appTicket`). 스크롤이 이어지면 미루므로, 쉬지 않고 계속 넘기는 동안에는 처음 보는 쪽을 그때 만든다.

**동시보기의 휠**(`renderer.js`의 `pairedWheel`·`pairedGlideStep`). 브라우저에 맡기면 포인터 아래 쪽이 먼저 움직이고 다른 쪽은 스크롤 이벤트를 받아 한 프레임 뒤에 맞춰져, 움직이는 동안 두 쪽이 서로 미끄러진다. 동시보기에서는 휠을 직접 받아 프레임마다 이 쪽을 옮기고 곧바로 다른 쪽을 맞춘다(`pairPane`). 마우스 휠의 한 칸은 몇 프레임에 걸쳐 따라가고(`GLIDE_MS`), 트랙패드의 작은 걸음(50px 미만)은 오는 대로 따른다. 스크롤바·키보드·터치, Shift+휠(가로)·Ctrl+휠(확대), 쪽 안에서 따로 스크롤되는 상자, 원문만·번역만 보기는 전과 같다. 회귀: `npm run test:dual-scroll`.

**노트북 쪽의 필기 캔버스**. 쪽마다 있는 필기 캔버스(`.nb-ink`)는 보이는 곳에서 한 화면 안쪽에 있을 때만 픽셀을 가진다(`notebook.js`의 `nbNear`·`nbPagesFollow`: 두 화면보다 멀어지면 1픽셀로 줄이고, 스크롤로 한 화면 안에 들어오면 다시 그린다). 모든 쪽을 다 그려 두면 촘촘한 화면에서 쪽당 18MB(30쪽이면 약 0.5GB)라, 새 창에서 위아래로 스크롤할 때 끊겼다(1500×950·배율 2·30쪽에서 캔버스 456MB → 30MB, 50ms 넘는 프레임 5 → 0). 화이트보드는 자기 띠(`nbBand`)를 그대로 쓴다. 검증: `tests/notebook-scroll-smoke.cjs`.

**패키지에서 빼는 것**(`scripts/package-ignore.cjs`). 실행 중에 `node_modules`에서 읽지 않는 것은 릴리스에 넣지 않는다: 빌드가 이미 `dist/`에 복사·번들한 PDF.js(딸린 canvas 바이너리 포함)와 CodeMirror, 그리고 쓰는 패키지 안의 다른 빌드·소스·타입 파일·소스맵(`pdf-lib`는 `cjs/`만, KaTeX는 메모 PDF용 `dist/katex.js`만, OCR 데이터는 `4.0.0_best_int`만). tesseract 코어는 네 벌 중 `tesseract-core-simd`·`tesseract-core` 두 벌만 남긴다(tesseract.js 5.1.1은 LSTM 전용으로 불러도 `-lstm` 코어를 읽지 않는다. `-lstm`만 남기면 패키지된 앱에서 OCR이 되지 않는다). 리눅스 패키지의 `resources`가 207MB에서 58MB로 줄었다. 앱이 새 패키지를 `require`하면 `tests/package-contents.test.cjs`가 목록(`RUNTIME_PACKAGES`)에 없다고 알린다. 제외 규칙을 바꾸면 패키지된 앱으로 `ocr`·`ink`·`pdf-print`·`memo-picture`·`api-llm` 스모크를 돌린다. `dist/`의 PDF.js는 압축본(`.min.mjs`)을 같은 이름으로 넣고, KaTeX 글꼴은 woff2만 넣는다.

패키지마다 앱의 라이선스(`LICENSE` → `LICENSE.txt`), `THIRD_PARTY_NOTICES.md`, `COMMERCIAL.md`, Electron의 `LICENSE`(`LICENSE-electron.txt`)와 `LICENSES.chromium.html`을 리소스 폴더의 `notices/`에 넣는다(macOS는 `.app/Contents/Resources/notices/`; `scripts/package.mjs`, 이름은 `desktop/notices.cjs`). 그래서 `.app`만 담는 macOS zip과 이 폴더를 그대로 담는 MSIX에도 고지가 들어가고, 앱은 설정 → 알림·도움말 → `라이선스`에서 이 파일을 읽어 보여 준다(소스로 실행하면 저장소의 파일을 읽는다). Windows·Linux 압축 파일은 예전처럼 실행 파일 옆에도 라이선스와 고지를 둔다(`scripts/archive.py`).

**Electron fuses**(`scripts/fuses.mjs`, `@electron/fuses`). 릴리스하는 앱은 `RunAsNode`(`ELECTRON_RUN_AS_NODE=1 앱 스크립트`로 아무 스크립트나 이 앱으로 실행), `EnableNodeOptionsEnvironmentVariable`(`NODE_OPTIONS`로 코드 주입), `EnableNodeCliInspectArguments`(`--inspect`로 디버거 연결)를 끄고 `OnlyLoadAppFromAsar`를 켠다. 패키지된 앱 시험은 Playwright가 `--inspect`로 앱을 몰므로, 시험을 마친 뒤 압축·zip·MSIX 전에 잠근다(`release.yml`·`mac.yml`·`msix.yml`의 `Seal`; macOS는 바이너리가 바뀌어 다시 서명한다). 바꾼 뒤 다시 읽어 바라는 상태가 아니면 릴리스를 멈춘다. 이전 이름의 설정 폴더를 넘겨받을 때 그 앱이 켜져 있는지는 이제 앱을 Node로 띄우지 않고 묻는다: Linux는 `/proc/net/unix`의 듣는 소켓, macOS는 시스템의 `nc -U -z`(`legacy.cjs`의 `socketAnswers`). 로컬에서 `release/` 아래 앱을 잠그면 스모크 시험(패키지를 쓰는 경우)이 돌지 않으니 시험 전에는 잠그지 않는다. 잠그지 않는 것: `EnableEmbeddedAsarIntegrityValidation`(패키저의 asar 무결성 정보가 필요하다), `GrantFileProtocolExtraPrivileges`(화면은 1.1.9부터 `app://ui`라 쓰지 않지만, 끄면 `file://` 페이지의 localStorage도 막혀 1.1.8에서 넘어온 화면 설정을 한 번 옮기는 일(`moveLocalStorage`)을 할 수 없다. 옮길 설치가 남지 않으면 끈다. 아래 "화면은 app://ui").

스모크 시험이 띄우는 앱은 `tests/app-executable.cjs`가 고른다: `APP_TEST_EXECUTABLE`로 지정한 실행 파일, `APP_TEST_SOURCE=1`이면 소스(Electron), 둘 다 없으면 이 운영체제용으로 패키지된 앱(`release/betanote-<linux|win32>-x64/`)이고, 패키지된 앱이 없으면 소스로 실행한다(그때 한 줄로 알린다). 패키지된 앱이 있으면 그것을 시험하므로, 패키지한 뒤 소스를 고쳤다면 `APP_TEST_SOURCE=1`을 주거나 다시 패키지한다.

Windows PowerShell에서는 `$env:APP_TEST_SOURCE="1"`을 설정한 뒤 `npm run test:desktop`을 실행한다. 스모크 시험은 임시 저장소와 모의 모델을 쓴다. `test:ink`의 필기 복구 시험은 읽기 전용 권한으로 저장 실패를 만들므로 root 권한에서는 실패를 재현하지 못한다. 모의 모델 통과를 실제 논문 번역 품질로 보고하지 않는다.

## 데이터 위치

| 데이터 | 위치 |
| --- | --- |
| 원문 PDF | 자료 저장소의 `papers/` |
| 메타데이터·메모·태그·컬렉션·주석 | `.betanote/library.json` |
| 번역 | `.betanote/translation-<id>.json`(원문 SHA-256과 연계) |
| 필기·AI 결과·교정·백업 | `.betanote/ink/`, `.betanote/ai/`, `.betanote/corrections/`, `.betanote/backups/` |
| 다른 저장소에서 받는 중인 파일·작업 기록 | 받는 저장소의 `.betanote/transfer-<uuid>/`, `.betanote/transfer-<uuid>.json`(보내기가 끝나면 지워지고, 중간에 꺼지면 다음에 열 때 정리) |
| 앱 설정·최근 목록·창 위치 | Electron userData의 `settings.json`(최근 저장소는 폴더로 구별한다: 화면과 메뉴는 폴더 경로로 만든 열쇠로 열고 지우며, 이름 옆에 위치를 보인다. 저장소 번호가 같은 폴더와 그 사본은 두 항목이다. 폴더가 옮겨졌거나 드라이브가 빠진 항목을 열면 원시 파일 오류 대신 이름·위치와 함께 '다시 연결하거나 최근 목록에서 지우라'고 알린다(`APP_RECENT_MISSING`, `npm run test:recents`))(`window`: 닫을 때의 위치·크기·최대화. 그 모니터가 없으면 크기만 쓴다). 이 PC의 설정 파일(`settings.json`, `chatgpt-host.json`·`chatgpt-session.json`, `llm-keys.json`)을 읽을 수 없으면(깨진 JSON, 객체가 아님) 옆에 `<이름>.broken-<시각>`으로 옮겨 두고 기본값으로 시작하며 창이 그 사실을 알린다(`settings-file.cjs`, ChatGPT·API 키는 다시 연결 안내). 빠진 칸(최근 목록 등)은 기본값으로 채운다. 그래도 창을 띄우기 전에 실패하면 오류 상자로 알리고 끝낸다(창 없는 프로세스가 단일 실행 잠금을 쥔 채 남지 않게). 검증: `tests/settings-file.test.cjs`, `npm run test:startup` |
| ChatGPT 세션 | userData의 암호화된 `chatgpt-session.json`(보안 저장소가 없으면 디스크에 쓰지 않음) |
| API 키 | userData의 암호화된 `llm-keys.json` |
| 전문 검색 색인 | userData의 `fulltext/` |
| 내용 검색 캐시(텍스트 상자·노트북 글) | userData의 `content-index/<저장소 id>.json` |
| OCR 결과·언어 데이터 | userData의 `ocr/`(쪽마다 PDF 지문·쪽 번호·렌더 배율을 이름으로 한 JSON), `ocr/data/` |
| 진단 기록 | userData의 `logs/app.log`와 그 앞의 두 파일(`app.1.log`, `app.2.log`). 파일 하나 512KB, 모두 1.5MB까지 |
| 사용자 테마·스니펫 | userData의 `themes/`, `snippets/` |

### 메타데이터 백업 보존과 외부 변경

- `.betanote/backups/`의 자동 백업은 `storage.cjs`의 `expiredBackups`가 정리한다. 최근 20개는 모두 남기고, 그보다 오래된 것은 2주 동안 하루의 마지막 하나, 이후 8주 동안 한 주의 마지막 하나를 남긴다. 파일 형식과 이름 규칙은 그대로다.
- 다른 프로그램이 `library.json`을 바꾸면 저장을 거절한다(`APP_EXTERNAL_CHANGE`). 화면은 창으로 돌아올 때와 저장이 거절될 때 다시 읽기를 안내하고, `vault-reload`가 재시작 없이 저장소를 다시 연다. 화면이 저장하지 못한 메모는 `mergePendingNotes`로 합친다. 한쪽만 고친 메모는 그 내용을, 양쪽에서 고친 메모는 디스크 내용 뒤에 표식과 함께 화면 내용을 남긴다. 번역 중에는 다시 읽지 않는다.
- 저장은 임시 파일에 쓴 뒤 이름을 바꿔 덮는다(`atomicText`). Windows에서 클라우드 동기화·백신이 파일을 잠깐 잡으면(EPERM·EACCES·EBUSY) 약 2초 동안 다시 시도하고, 그래도 안 되면 파일은 그대로 두고 경로 없는 문구로 알린다(코드는 남긴다).
- 형식 버전이 이 앱이 아는 것(2)보다 크면 `APP_NEWER_VAULT`로 업데이트를 안내한다. 손상된 메타데이터로 보아 백업 복구를 권하지 않는다.

### 파일 변동 자동 반영

탐색기나 동기화 도구로 저장소 폴더에 PDF·폴더를 넣거나 지우면 목록과 파일 트리가 저절로 따라간다. `파일 목록 새로고침`(F5, 파일 보기의 ↻ 단추)은 그대로 있다.

- **감시**(`vault-watch.cjs`, main): 열린 저장소 폴더를 `fs.watch`로 본다(하위 폴더 포함. 지원하지 않는 시스템에서는 맨 위 폴더만). 이벤트를 1.2초 모은 뒤 폴더와 PDF의 목록(경로·크기·수정 시각, 내용은 읽지 않음)을 다시 읽어, 앱이 폴더를 마지막으로 **전체 읽기** 했을 때의 목록과 비교하고 다를 때만 `vault-files-changed`를 보낸다. `.betanote`와 점으로 시작하는 이름, PDF가 아닌 파일은 보지 않는다.
- **"본 상태"의 기록**: 폴더를 전체로 읽는 스냅숏(`snapshot()`의 `refresh`)만 기록하고, 읽기를 시작하기 **전**의 목록을 쓴다(`reading()`). 편집에 답하는 스냅숏(`refresh:false`)은 기록하지 않는다. 그런 스냅숏은 디스크를 다시 읽지 않으므로, 기록하면 직전에 밖에서 생긴 변경을 "이미 봤다"고 잘못 넘기게 된다.
- **앱 자신의 변경**: 가져오기·이동·삭제도 알림이 간다(밖의 변경과 구분하면 같은 순간의 변경을 놓친다). 화면은 다시 읽은 결과가 지금 보이는 것과 같으면 아무것도 다시 그리지 않는다.
- **화면**(`help.js`의 `followVaultFiles`): 알림을 받으면 F5와 같은 읽기(`refreshStorage`)를 하되 방해가 되지 않을 때만 한다. 라이브러리 화면이고, 창·메뉴가 열려 있지 않고, 글자를 입력하는 중이 아닐 때다. 아니면 2초마다 다시 본다. 논문을 읽는 중에는 리더를 건드리지 않고 라이브러리로 돌아오면 반영한다. 보던 폴더·검색·필터·선택·스크롤 위치는 유지한다.
- **한계**: 네트워크 드라이브처럼 변경 이벤트가 오지 않는 폴더에서는 F5를 써야 한다.
- 검증: `tests/vault-watch.test.cjs`, `npm run test:vault-watch`.

### 서지정보 가져오기와 첨부파일

- **자동 채우기의 DOI**(1.1.9). PDF가 자기 것으로 적은 DOI(메타데이터, 1쪽의 doi.org 링크)는 그대로 쓴다. 본문 글자에서만 찾은 DOI는 인용한 논문의 것일 수 있어(자기 DOI가 없는 학회 논문·프리프린트), 그 DOI의 기록 제목 낱말의 60% 이상이 PDF에서 읽은 제목(1쪽의 가장 큰 글자, 메타데이터 제목)에 있을 때만 쓴다(`titleCovered`). 아니면 DOI가 없는 것처럼 제목 검색으로 넘어간다.
- **BibTeX 가져오기**. 읽을 수 없는 항목(닫히지 않은 중괄호, `=`가 없는 필드)은 그 인용 키와 함께 건너뛰고 다음 항목(줄 맨 앞의 `@`)부터 읽는다. 모두 읽지 못하면 예전처럼 구문 오류로 알린다. 너무 긴 필드는 잘라서, 60자가 넘는 키워드는 빼고 가져오며 결과 창에 적는다. 한 번에 5,000개·20MB까지(넘는 항목은 건너뛴 항목으로 적음). 인용 키는 모든 언어의 글자·숫자와 `_:.-/+`를 받는다(DBLP 키의 `/`, 한글 키). `and others`는 "others"라는 저자가 아니라 "외"다.
- **목록 검색**은 낱말마다 찾는다("vaswani 2017"). **본문 검색**은 줄 끝에서 나뉜 낱말(`represen-⏎tations`)과 조각난 낱말(`self-atten tion`)도 찾는다: 5자 이상인 검색어는 쪽의 글자·숫자만 이은 것에서도 찾는다(`compact`, 메모리 상한에 함께 셈).
- **편집할 때마다 PDF 확인**. 편집에 답하는 스냅숏은 10분 안에 읽을 수 있음을 확인한 PDF를 다시 열지 않는다(예전 10초: 3,000편에서 편집마다 약 1초). 폴더가 바뀌면(감시가 알림) 모든 PDF를 다시 본다.
- **메모 총량**. 저장소의 메모를 모두 합친 상한은 3,000만 자(예전 500만 자, 넘으면 모든 저장이 "메모 형식을 확인하세요."로 실패했다). 넘으면 그 까닭을 알린다.
- **정렬**. 제목순과 컬렉션 이름은 숫자를 수로 비교한다("논문 2"가 "논문 10" 앞, 폴더처럼).
- **macOS의 한글 파일 이름**. macOS에서 새로 찾은 PDF는 이름을 합친 꼴(NFC)로 적는다(파일은 어느 꼴로도 찾힌다). 동기화로 Windows에 가도 풀어진 글자로 보이지 않는다. 이전 기록은 그대로 둔다(바꾸면 다른 기기에 남은 풀어진 이름의 파일이 새 논문으로 등록될 수 있다). **Windows가 만들 수 없는 이름**(1.1.9). 다른 기기가 적은 이름에 `< > : " | ? *`·제어 문자가 있거나, 끝이 점·공백이거나, 장치 이름(CON, PRN, AUX, NUL, COM0–9, LPT0–9, 확장자가 붙어도)이면 Windows에서는 늘 같은 다른 꼴로 디스크에 쓴다(`local-names.cjs`의 `localPath`: `:`→`：` 등 같은 글자의 전각, 제어 문자→`_`, 끝의 점→`．`·공백→`_`, 장치 이름→`이름_`). 기록은 적힌 이름 그대로 둔다(고쳐 적으면 기기 사이에서 이름이 오간다). 그래서 표가 필요 없고, 기록 경로를 이 디스크의 파일로 바꾸는 모든 곳이 이 함수를 거친다: `resolvePath`·`directory`·`scan`(그 꼴의 파일을 아는 첨부로 보고, 그 꼴의 폴더는 기록의 이름으로 보이며 그 안의 새 PDF도 기록의 폴더 이름으로 적는다), 동기화가 PDF를 내려놓거나 남은 복사본을 치울 때, 백업(디스크 이름으로 담고, 빠진 파일로 세지 않음)과 복원, 저장소 간 보내기의 읽기와 놓기. 다시 적용해도 그대로이고, macOS·Linux에서는 모든 이름이 그대로다. 앱 안에서 옮기거나 이름을 바꿀 때는 예전처럼 어느 OS에서나 Windows가 받는 이름만 받는다. 시험: `tests/local-names.test.cjs`(Windows 규칙을 다른 OS에서 켜 두 기기 동기화·훑기·백업). 기록 경로 검사는 `C:`처럼 글자 하나 뒤의 `:`로 시작하는 이름을 드라이브로 보고 받지 않는다(예전 그대로).

RIS·BibTeX·CSL JSON을 읽어 항목을 만든다(`bibliography.cjs`의 `parseBibliography`, `storage.cjs`의 `importBibliography`). 가져오기 전에 저장소 백업을 남긴다.

- **첨부파일 링크**: RIS는 `L1`·`L4`, BibTeX는 `file` 필드에서 읽는다(`bibFiles`). `file`은 `설명:경로:종류`를 `;`로 이은 형식(Zotero·JabRef·Mendeley)과 경로만 적은 형식을 모두 받는다. 경로 안의 `\:`·`\;`는 이스케이프로 풀고, Mendeley의 `$\backslash$`는 `\`로 읽는다. CSL JSON에는 첨부 링크 규격이 없어 읽지 않는다.
- **선택**: 파일에 링크가 하나라도 있으면 "첨부파일 포함 / 서지정보만 / 취소"를 묻는다. 링크가 없으면 묻지 않는다.
- **포함할 때**: 링크를 실제 파일로 푼다(`attachmentFile`). `file://` 주소, 전체 경로, 서지 파일이 있는 폴더 기준의 상대 경로, EndNote의 `internal-pdf://`(서지 파일 옆 `<이름>.Data/PDF/`)를 받는다. PDF만 받고 웹 주소는 받지 않는다. 찾은 PDF는 저장소 안에 **서지 파일 이름으로 만든 폴더**(`refs.bib` → `refs/`)로 **복사**해 그 항목에 붙이고(첫 파일이 대표 원문, 나머지는 보충 자료), 원본 파일은 건드리지 않는다. 폴더는 첫 PDF를 찾았을 때 만들고, 이미 있으면 그대로 쓴다. 폴더 이름으로 쓸 수 없는 이름(`con`, 점으로 시작하는 이름 등)이면 `papers/`를 쓴다. 이름이 같은 파일이 이미 있으면 `이름 (2).pdf`처럼 번호를 붙인다.
- **결과 안내**: 붙인 개수와 붙이지 못한 파일의 이름·이유(파일 없음, PDF가 아님, 웹 주소 등)를 보여 준다. 안내와 기록에는 파일 이름만 넣고 폴더 경로는 넣지 않는다.
- 컬렉션·메모·주석·필기는 교환 파일로 옮겨지지 않는다.
- 검증: `tests/bibliography.test.cjs`(링크 형식), `tests/storage.test.cjs`(복사·이름 충돌·실패 사유), `npm run test:bibliography`(화면 선택과 결과 안내).

### 같은 PDF, 병합, 삭제

- **추가할 때**: 내용(SHA-256)이 같은 PDF가 저장소에 있으면 그 파일은 추가하지 않고 화면에 알린다(`knownCopies`). 사용자는 기존 자료를 열거나 `그래도 추가`를 고른다. 휴지통에 있는 자료와 같으면 그렇다고 알린다. 저장소 폴더에 직접 넣은 사본은 물을 수 없으므로 이전처럼 별도 자료로 등록된다.
- **옮긴 파일 다시 잇기**(`scan`): 등록된 첨부의 파일이 없어지고 내용이 같은 새 파일이 하나 나타나면 그 첨부가 새 위치를 가리킨다. 다음 두 경우도 같은 첨부로 되돌린다. ① 앱이 옮기면서 "남은 사본"으로 기억해 둔 자리(`movedCopies`)로 파일이 손으로 되돌아온 경우. ② 파일을 새 자리에 복사해 새 자료로 등록된 뒤 옛 자리를 지운 경우, 또는 그 둘을 병합해 한 자료에 같은 PDF 첨부가 둘이 된 뒤 옛 파일을 지운 경우. 이때 번역·필기·교정·AI 기록·주석이 있는 첨부가 파일을 넘겨받고 기록이 없는 쪽 첨부(손대지 않은 새 자료면 그 자료째)는 없앤다. 양쪽 다 기록이 있으면 둘 다 두고 대표 첨부만 파일이 있는 쪽으로 바꾼다.
- **병합할 때**(`mergePapers`): 양쪽에 내용이 같은 PDF가 있으면 하나만 남긴다. 번역·필기·교정·AI 기록·주석 중 하나라도 있는 쪽을 남기고, 둘 다 없으면 유지 항목의 것을 남긴다. 양쪽 모두 기록이 있으면 둘 다 남기고 알린다. 남기지 않은 사본은 `제거한 첨부`로 가며 파일은 건드리지 않는다. 읽기 상태는 더 진행된 쪽(읽기 전 < 읽는 중 < 완독)을 따른다.
- **삭제**(`deleteAttachments`, IPC `delete-paper`·`delete-attachment`): 휴지통(숨기기)과 달리 PDF 파일을 저장소 폴더에서 지운다. 파일은 OS 휴지통으로 보내고(`shell.trashItem`), 쓸 수 없으면 바로 지운다. 그 자료의 메모·주석과 첨부별 번역 캐시·필기·교정·AI 기록도 지운다. 삭제 전에 메타데이터 백업을 만들지만 백업에 PDF와 첨부별 기록은 없다. 지우지 못한 파일은 결과로 알리고 `movedCopies`에 남겨 다시 등록되지 않게 한다. 동기화 폴더를 쓰는 저장소에서는 삭제가 다른 PC로 전달되지만 그 PC의 PDF 파일까지 지우지는 않는다.
- **사이드바에서 삭제**: 왼쪽 폴더 목록의 파일을 오른쪽 클릭하면 메뉴 끝에 `파일 삭제…`가 있다. 그 자료의 유일한 파일이면 자료 삭제와 같고(기록도 함께 지움), 다른 첨부가 있으면 그 첨부만 지운다. 둘 다 확인 창을 거친다.

- **병합 뒤의 대표 첨부**: PDF가 없는 자료에 PDF가 있는 자료를 병합하면 합쳐진 자료의 대표 첨부는 병합된 쪽이 열던 파일이 된다(`mergePapers`). 자료에 파일이 있는데 대표 첨부가 가리키는 파일이 없는 `library.json`(이전 판이 이 병합에서 남긴 상태)은 열 때 살아 있는 첨부 하나를 대표로 잡아 고치고 저장한다(`validateData`). 백업 복구를 요구하지 않는다.
- **중복 자료 후보 전체 병합**(`중복 자료 후보` 창의 `전체 병합`, `storage.cjs`의 `duplicateGroups`, main의 `merge-all-duplicates`): 후보 쌍을 서로 이어진 것끼리 묶고(A–B, B–C는 한 묶음), 묶음마다 먼저 등록된 자료를 남겨 나머지를 병합한다. 병합 규칙은 하나씩 병합할 때와 같다(`mergePapers`). 백업은 전체에 대해 한 번(`중복 자료 전체 병합 전`) 만든다. 번역 중인 자료가 든 묶음은 건너뛰고, 실패한 묶음은 세어 알린다. 실행 전에 한 번 더 확인하며, `동일 DOI` 후보에 따로 두려는 자료가 섞일 수 있음을 알린다. 검증: `tests/storage.test.cjs`, `npm run test:bibliography`.
- **폴더 삭제**(파일 트리의 폴더 메뉴 `폴더 삭제…`, `storage.cjs`의 `deleteFolder`): 폴더와 그 안의 것을 함께 지운다. PDF가 모두 그 폴더 아래에 있는 자료는 통째로 지우고(메모·주석·번역·필기·AI 기록 포함), 다른 폴더에도 PDF가 있는 자료는 그 폴더의 첨부만 지운다. PDF와 폴더는 컴퓨터의 휴지통으로 보내고, 쓸 수 없으면 바로 지운다. 백업은 폴더 전체에 대해 한 번(`폴더 삭제 전`) 만든다. 지우지 못한 PDF가 있으면 이름을 알리고 폴더를 남긴다. 저장소 맨 위 폴더와 `.betanote`, `translations`는 지울 수 없다. 확인 창은 지워질 PDF·자료·하위 폴더 수를 먼저 보여 준다. 검증: `tests/storage.test.cjs`, `npm run test:duplicates`.

### 이름과 식별자

제품 이름은 **βnote**(그리스 문자 β + note, 한글 베타노트)다. 이름은 **이름 파일 `core/app-name.json` 한 곳**에 둔다. 코드·스크립트·CI·시험은 이름을 글자로 쓰지 않고 이 파일에서 읽는다(Node는 `require('../core/app-name.cjs')`, 화면은 빌드가 실어 주는 전역 `appName`, 파이썬·셸은 JSON). 화면 문구는 `{app}`(이름)·`{id}`(id)로 쓰고 `tr()`이 채운다. `tests/app-name.test.cjs`가 `desktop/`·`core/`·`scripts/`·`.github/`·`tests/`에 지금 이름과 이전 이름이 글자로 없는지 본다(예외: 이름 파일, 번역 자리표시자 `PAPINOTE_MATH_`, 저장소 주소).

| 이름 파일 | 값 | 쓰는 곳 |
| --- | --- | --- |
| `name` | `βnote` | 화면, 창 제목(`βnote`, `βnote 노트북`, `βnote 번역`, `βnote 원문`), 메뉴, 대화상자, 정보 창, 진단 보고 첫 줄, ChatGPT 연결 이름, 내보낸 PDF 필기의 작성자(`/T`), 예시 테마 작성자, `index.html`의 `<title>`, 로고의 `aria-label`, Windows 실행 파일의 제품 이름·설명(`win32metadata`), 릴리스 제목·노트 |
| `product` | `BetaNote` | 설정 폴더(userData) 이름(`package.json`의 `productName`과 같아야 함). 개발 실행은 `BetaNote-dev`. 넘겨받기 잠금 `.BetaNote-adopt.lock`·치워 둔 폴더 `.BetaNote-before-*` |
| `id` | `betanote` | `package.json`의 `name`(같아야 함), 실행 파일, 배포 폴더·압축 파일·라이선스 사본(`LICENSE-BETANOTE.txt`), 저장소의 `.betanote/`, `betanote-sync`, `betanote-full-backup`, 내보낸 PDF 필기의 `/NM betanote-<번호>`, 공유 임시 폴더 이름(`betanote-takeover-*` 등), `brand/betanote-*` 그림 파일 |
| `citekeyPrefix` | `beta` | 기본 인용 키 `beta<번호>` |
| `history` | 이전 이름들(최근 것이 앞) | 넘겨받기: 이전 저장소·동기화 폴더·백업 표식·설정 폴더와 화면 저장 키 접두사 |

폴더와 실행 파일에는 그리스 문자를 쓰지 않는다(OCR 작업 스레드·압축·서명 도구에서 문제가 될 수 있다). 한글 `베타노트`는 README 첫머리처럼 이름을 처음 소개할 때 `βnote(베타노트)`로 한 번 쓴다. 화면 글자 안에서는 `βnote`만 쓴다. 기호·글자 로고·색은 `docs/BRANDING.md`.

**내부 이름은 `app`이다.** 사용자에게 보이지 않는 이름은 브랜드 대신 고정된 `app`을 쓰고, 이름을 바꿔도 바꾸지 않는다. 브랜드와 무관하고 짧아서, 다음 이름 바꾸기에 코드 수정과 넘겨받기가 줄어든다.

- 다리 `window.appApi`(페이지에 이미 `const app`이 있어 `app`은 쓰지 않음), 프로토콜 `app://`, 전역 `app*`(`appInk`, `appI18n` …)
- CSS 클래스·사용자 정의 이벤트·창 이름·CodeMirror 측정 키 `app-*`, 끌어 놓기 형식 `application/x-app-*`, 요청 머리글 `X-App-Token`·`X-App-Consent`
- 진단 로그 `app.log`, 오류 코드 `APP_*`
- 환경 변수 `APP_` + 두 단어 이상: 다른 프로그램의 변수와 겹치지 않게 한다(`APP_UI_LANG`, `APP_DEV_MODE`, `APP_TEST_SOURCE`, `APP_TEST_EXECUTABLE`, `APP_CHROMIUM_PATH` …)
- 화면 저장 키 `app-*`(디스크에 남으므로 이전 접두사에서 넘겨받는다, 아래 표)
- 공유 임시 폴더만은 `app-` 대신 `id`로 시작한다. `app-`은 너무 흔해 10분 정리 규칙이 다른 프로그램의 폴더를 지울 수 있다.

테마 공개 규칙 CSS 변수 `--kn-*`과 `data-kn-*`는 옛 이름에서 온 것이지만 바꾸지 않는다. 사용자 테마가 기대는 공개 규칙이고 브랜드 이름 전체가 아니다.

#### 이름 바꾸기 절차

1. `core/app-name.json`: 지금 이름을 `history` 맨 앞으로 내리고 새 `name`·`product`·`id`·`citekeyPrefix`를 쓴다.
2. `package.json`의 `name`·`productName`과 `package-lock.json`의 `name` 두 곳(맨 위와 `packages[""]`; `npm install`이 `package.json`에 맞춰 준다). 이름 파일의 `id`·`product`와 다르면 `npm test`가 실패한다.
   - 새 이름의 첫 판을 낼 때까지 `docs/release/name-change.md`를 만들거나 고친다(`{name}`·`{previous}`·`{citekeyPrefix}`는 이름 파일 값으로 채워진다). 첫 판을 낸 뒤 지운다.
3. 로고 그림(`brand/`의 SVG: 글자·기호, `aria-label`의 이름)을 새로 그리고 파일 이름을 새 `id`로 바꾼 뒤(`git mv`로 `<id>-mark.svg`, `<id>-wordmark.svg`, `<id>-logo.svg` …) `node scripts/brand.mjs`로 PNG·ICO·배너·시트를 다시 만든다. 글자 로고에서 옅게 그릴 부분에는 `class="logo-word-note"`를 단다. 화면 로고는 빌드가 이 파일들에서 만든다.
4. 화면 문구에서 새 이름 뒤 한국어 조사(`로`/`으로`, `를`/`을` …)가 어색한 열쇠가 있으면 그 문구만 고친다.
5. 글: README, `AGENTS.md`, `CONTRIBUTING.md`, `docs/BRANDING.md`(현재 방향·이름 이력), 이 문서의 이름 표와 넘겨받기 표, `docs/RELEASE-READINESS.md`의 릴리스 안내 절, 라이선스 글(`CLA.md`, `COMMERCIAL.md`)의 제품 이름. `THIRD_PARTY_NOTICES.md`는 `npm run notices`로 다시 만든다. 남은 곳은 `tests/names.test.cjs`가 줄마다 알려 준다.
6. 시험: `npm test`(이름 파일·`package.json` 일치, 코드에 브랜드 글자 없음, 이전 이름 검사, 넘겨받기), `APP_TEST_SOURCE=1 node tests/takeover-smoke.cjs`, 실제 자료로 이전 이름 → 새 이름 넘겨받기(설정 폴더와 저장소 복사본).
7. 넘겨받기에서 알아 둘 점(모든 PC를 함께 바꿀 것, Linux 보안 저장소 재연결, 기본 인용 키 변경)을 릴리스 안내에 적는다.

### 이전 이름에서 넘겨받기

이 앱은 knote(태그 `v0.3.0`)에서 Papi Note를 거쳐 βnote가 됐다. 이전 이름으로 만든 자료는 `desktop/legacy.cjs`(폴더)와 `desktop/storage-keys.js`(화면 저장 키)가 새 앱이 처음 만날 때 한 번 넘겨받는다. 둘 다 이전 이름을 이름 파일의 `history`에서 읽는다. 이전 이름은 이름 파일, 번역 수식 자리표시자 `PAPINOTE_MATH_`, 기록을 적은 글(이 절, `docs/BRANDING.md`의 이름 이력·검토 기록, 릴리스 안내)에만 남는다(`tests/names.test.cjs`가 확인한다). 옮길 수 있으면 이름만 바꾸고 복사하지 않는다. 이전 폴더는 지우지도 합치지도 않는다.

| 이전 | 지금 | 넘겨받는 때와 방법 |
| --- | --- | --- |
| 저장소의 `.papinote/`, `.knote/` | `.betanote/` | 저장소를 열 때 폴더 이름을 바꾼다. 둘 다 있으면 심볼릭 링크가 아닌 쪽, `library.json`이 있는 쪽, `.papinote` 순으로 고르고 나머지는 둔다. 이전 이름 폴더가 심볼릭 링크면 거절한다. `.betanote`가 이미 있으면 그것을 쓴다 |
| 동기화 폴더의 `papinote-sync/`, `knote-sync/` | `betanote-sync/` | 동기화할 때와 동기화 폴더를 살펴볼 때 이름을 바꾼다. 이름을 바꾸지 못하면 동기화는 멈추고, 살펴보기는 이전 이름 폴더를 그대로 읽는다 |
| 전체 백업의 `papinote-full-backup`·`knote-full-backup`, `.papinote/…`·`.knote/…` 경로 | `betanote-full-backup`, `.betanote/…` | 이전 백업을 그대로 검증하고, 처음부터 `.betanote/`로 복원한다(복원 뒤 이름을 바꾸는 단계가 없다). 바꾼 경로가 겹치는 목록은 손상으로 본다 |
| 설정 폴더 `Papi Note`·`knote`(개발 실행은 `-dev`가 붙은 것) | `BetaNote`(`BetaNote-dev`) | 시작할 때 맨 먼저, 단일 실행 잠금보다 앞에서, 실제로 쓰는 설정 폴더가 기본 자리(appData의 `BetaNote`)일 때만(스위치가 아니라 경로로 본다: Chromium은 공백으로 준 `--user-data-dir`를 무시한다). 규칙은 하나다: **새 폴더를 쓰는 중이면 넘겨받지 않는다.** 쓰는 중 = 앱이 만드는 항목(`settings.json`, `llm-keys.json`, `chatgpt-session.json`, `chatgpt-host.json`, `themes`, `snippets`, `fulltext`, `ocr`, `Local Storage`, `IndexedDB`; `legacy.cjs`의 `APP_ITEMS`)이 하나라도 있음. 그래서 이전 앱을 다시 열어 그 폴더가 되살아나도, 사용자가 `settings.json`만 지워도 바꾸지 않는다. 쓰는 중이 아니고(없거나 Chromium이 앱 코드보다 먼저 만든 것만) `Papi Note`(없으면 `knote`)에 `settings.json`이 있고 그 앱이 실행 중이 아니면: 새 폴더를 `.BetaNote-before-<pid>`로 치우고(빈 폴더는 `rmdir`) 이전 폴더를 통째로 이름 바꾼 뒤, 치운 것에 앱 항목이 없으면 지운다(지우지 못해도 넘겨받기는 끝난 것). 이름 바꾸기가 안 될 때만(다른 드라이브 등) `.BetaNote-from-<pid>`에 통째로 복사해(링크는 링크로) 항목을 확인한 뒤 한 번에 바꿔 넣는다. 다른 프로그램이 잡은 폴더(EPERM·EBUSY·EACCES)는 2초쯤 다시 해 보고 복사하지 않는다. 이전 앱이 실행 중인지는 Chromium처럼 판단한다: `SingletonLock`(host-pid)이 다른 호스트를 가리키면(설정 폴더를 공유하는 다른 컴퓨터) 애매하므로 실행 중으로 본다. 이 호스트면 `SingletonSocket` 링크가 가리키는 소켓에 연결해 본다(`ELECTRON_RUN_AS_NODE`로 짧게 실행, `NODE_OPTIONS`는 넘기지 않음; 응답하면 실행 중, 거절·없음이면 아님). 소켓이 없으면 살아 있는 pid면 실행 중. 실행 중으로 볼 때는 늘 그 `SingletonLock` 경로를 알린다(이전 앱이 닫혀 있으면 지우면 된다). 넘겨받기가 필요한 상태에서 난 오류는 모두 실패다(남은 폴더 정리 오류만 빼고): 치운 것을 되돌리고, 원인(디스크 공간 부족 / 이전 앱 실행 중 / 폴더를 잡고 있음 / 그 밖)을 알린 뒤 창을 만들지 않고 끝낸다. 그 실행의 Chromium은 임시 폴더(`betanote-takeover-*`)를, 그것을 만들 수 없으면 appData의 `.BetaNote-stop-<pid>`를 설정 폴더로 쓰고 끝날 때 지운다. 둘 다 만들 수 없으면 Chromium이 쓰기 전에 안내 없이 끝낸다. Chromium이 닫으며 다시 만든 것은 다음 시작이 10분 지난 것부터 하나씩 지운다. 그 실행은 앱 항목을 만들지 않으므로 다음 시작이 다시 한다. 한 번에 한 실행만: appData의 `.BetaNote-adopt.lock`(O_EXCL; pid·호스트·이번 부팅의 `boot_id`(Linux, 다른 시스템에는 없음)·고유 값). 그 프로세스가 끝났거나 다른 부팅의 것이거나(`boot_id`가 다를 때만; 시계로 계산한 부팅 시각은 쓰지 않는다) 자기 pid면 지난 것이고, 짧은 `.break` 잠금(고유 값을 담음) 아래서 다시 읽어 처음 읽은 내용과 똑같을 때만 지운다(그사이 다른 실행이 새로 만든 잠금은 지우지 않는다). 낡은 `.break`도 같은 방식으로만 지운다. 다시 읽을 때 없으면 다른 실행이 잡은 것으로 본다. 잠금을 다른 실행이 잡고 있으면 조용히 끝내고, 같은 잠금이 1분 넘게 막고 있으면 그 파일 경로를 알린다. 실행이 남긴 `.BetaNote-from-*`은 지우고, `.BetaNote-before-*`는 앱 항목이 없을 때만 지운다. 앱 항목이 있으면 새 폴더가 쓰는 중이 아닐 때(Electron이 만든 빈 폴더 포함) 그 폴더를 치우고 되돌린다. 되돌리지 못하면 넘겨받을 것이 있든 없든 그 폴더의 경로를 알리고 창 없이 끝낸다(계속하면 새 폴더가 쓰는 중이 되어 그 폴더가 다시 돌아오지 않는다). 새 폴더가 쓰는 중이면 둔다. 되돌린 뒤에는 다시 보고, 쓰는 중이 됐으면 넘겨받지 않는다. 지우기 실패는 무시한다. 다른 자리의 설정 폴더(`--user-data-dir`)는 건드리지 않는다 |
| 화면 저장 키 `betanote-*`, `papinote-*`, `knote-*` | `app-*` | 화면이 뜰 때, 무엇이든 읽기 전에 한 번 옮긴다. 새 키가 이미 있으면 새 것을 두고, 여럿이면 나중 앱의 것을 둔다. 옮길 접두사는 이름 파일의 `id`와 `history`에서 만든다 |

알아 둘 점(릴리스 안내에도 적는다):

- **모든 PC를 함께 새 앱으로.** 동기화하는 PC 가운데 한 대라도 이전 앱을 쓰면 그 PC는 이전 이름의 동기화 폴더를 찾다가 새로 만든다. 저장소 폴더도 이전 앱은 `.papinote`를 찾는다. 이전 이름 자리에 이전 앱을 막는 표식은 남기지 않았다.
- **이전 폴더가 함께 있을 때.** 저장소에 `.betanote`와 함께 휴지통이 아닌 자료가 든 이전 이름 폴더가 있거나, 동기화 폴더에 저장소가 든 이전 이름 폴더가 있으면, 새 폴더를 쓰고 그 폴더를 실행마다 한 번 알린다(이전 앱에서 더한 자료는 새 앱에 보이지 않는다).
- **이전 앱이 열어 둔 저장소.** 이전 이름 폴더의 `writer.lock`은 다른 컴퓨터의 것이면, 또는 이 컴퓨터에서 그 프로세스가 살아 있으면(부팅 시각과 관계없이) 거절하고 지울 잠금 파일을 알려 준다. 시계가 뛰어도 실행 중인 앱 밑에서 폴더를 옮기지 않기 위해서다. 반쯤 쓴 잠금은 1분이 지나면 지난 것으로 본다. 폴더 이름 바꾸기가 다른 프로그램(동기화·백신) 때문에 거절되면 약 2초 동안 다시 해 보고, 그래도 안 되면 이전 폴더를 그대로 두고 알아들을 수 있는 문구로 멈춘다. `.betanote` 자기 잠금(`vault-lock.cjs`)은 부팅 시각이 다르면 지난 것으로 본다.
- **git으로 맞추는 저장소.** 저장소 맨 위 `.gitignore`는 사용자 파일이라 고치지 않는다. 대신 잠글 때 `.betanote/.gitignore`에 이 컴퓨터만 쓰는 파일을 적는다(`desktop/vault-git.cjs`의 `gitignore`). 적는 파일은 다음과 같다.
  - `writer.lock`, `writer.lock.*`
  - `backups/`: 컴퓨터마다 만들고 오래된 것을 지우는 메타데이터 백업과 충돌 사본
  - `sync/`: 기기별 동기화 상태
  - `translation-*.chunks.json`: 번역 진행 중 파일. 동기화도 옮기지 않는다
  - `library.corrupt-*.json`

  파일이 없으면 만든다. 이미 있으면 사람이 적은 줄은 그대로 두고, 빠진 이름만 앱의 주석 한 줄 아래에 한 번 덧붙인다.

  `.gitignore`는 이미 git에 올라간 파일을 빼지 못한다. 그래서 저장소를 열 때 git의 색인(`.git/index`, 위로 올라가며 찾고 worktree의 `.git` 파일도 따른다)에 그런 파일이 있는지 본다(`localTracked`). git 명령은 돌리지 않고, 경로를 줄여 적는 index v4는 보지 않는다. 있으면 실행마다 한 번 알리고 저장소 맨 위에서 한 번 돌릴 명령을 보인다. 그 명령(`untrackCommand`)은 `git rm -r --cached`로 git에서만 빼고 이 컴퓨터의 파일은 남긴 뒤, `.gitignore`와 함께 커밋한다. 알림의 단추는 `확인`·`명령 복사`·`다시 알리지 않기`이고, 마지막 것은 설정 `gitNoticeOff`에 저장소 id로 남는다. 두 컴퓨터가 백업을 서로 다르게 만들고 지워 pull마다 충돌(added by them, deleted by us, both deleted)이 나던 것을 막는다.
- **Linux에서 API 키와 ChatGPT 연결.** 앱 이름에 묶인 보안 저장소 키로 암호화돼 있어 이름이 바뀌면 풀지 못할 수 있다. 그러면 시작할 때 알리고, 설정의 그 연결 칸에 "다시 연결하세요"를 보인다. 못 읽은 키는 다시 넣거나 지울 때까지 파일에 그대로 둔다(다른 키를 저장해도 지우지 않는다). Windows·macOS에서는 보안 저장소 설명 없이 다시 연결하라고만 한다. Windows는 사용자 계정에 묶여 그대로 읽힐 것으로 보지만 실기기 확인이 필요하다.
- 보안 저장소는 Electron `safeStorage`의 비동기 호출(`isAsyncEncryptionAvailable`·`encryptStringAsync`·`decryptStringAsync`)로 쓴다(`main.cjs`). 쓸 수 있는지는 시작할 때 한 번 묻는다. 동기 호출로 암호화해 둔 기존 파일은 `decryptStringAsync`가 그대로 읽는다(Electron 문서 기준). 복호화 결과가 `shouldReEncrypt`를 알리면(저장소의 키가 바뀜) 읽은 값을 새 키로 다시 써 둔다. 읽지 못한 키가 하나라도 있으면 파일을 다시 쓰지 않는다. `ChatGPT`·`ApiKeyStore`는 `protect`·`unprotect`가 바로 답하든 나중에 답하든 받는다(`tests/chatgpt.test.cjs`, `tests/api-llm.test.cjs`).
- **기본 인용 키.** 인용 키를 직접 정하지 않은 자료는 모두 `beta<id>`로 인용한다(Papi Note는 `papi<id>`, knote는 `knote<id>`). 저장소에 값을 더하지 않는다. 원고에서 예전 기본 키로 인용했다면 그 키를 자료의 인용 키 칸에 적으면 된다.
- **번역 수식 자리표시자 `PAPINOTE_MATH_`는 그대로 둔다.** 화면에 나오지 않고 모델에게 보내는 글에만 들어가는데, 그 글이 청크 캐시 키가 되므로 바꾸면 진행 중이던 번역의 남은 부분을 다시 요청한다. (knote에서 Papi Note로 바뀔 때는 `KNOTE_MATH_`에서 바뀌었다.) 번역 지침 문구와 `PROMPT_VERSION`은 그대로다.
- 내보낸 PDF의 필기 주석은 `/NM betanote-<id>`, `/T βnote`(UTF-16 글자)로 쓴다. 이전에 내보낸 PDF는 그대로이고, 앱이 내보낸 PDF를 다시 읽는 곳은 없다.
- 남는 것: 설정 폴더 `logs/`의 옛 `papinote*.log`는 읽지도 지우지도 않는다(새 기록은 `app.log`). 그 뒤 βnote가 쓰던 `betanote.log`도 같다. 사용자가 자기 CSS 테마에서 옛 클래스(`.papinote-ink-*`, `.betanote-ink-*` 등)를 직접 겨냥했다면 더는 맞지 않는다(공개한 테마 규칙은 CSS 변수 `--kn-*`와 `data-kn-*`다).
- 이름을 다시 바꾸게 되면 "이름 바꾸기 절차"를 따른다. 넘겨받기는 이름 파일의 `history`로 이루어지므로 코드는 고치지 않고, 위 표에 한 줄씩 더한다.

## 번역 유지보수 기준



### 책임과 변경 위치

| 변경 대상 | 기준 파일 | 검증 |
| --- | --- | --- |
| 번역 지침·의미 변경 | core/translation-policy.cjs | 프롬프트와 PROMPT_VERSION을 함께 검토, 기존 캐시와 새 요청의 구분 |
| PDF 글리프·수식·위첨자/아래첨자 | core/pdf-text.js | tests/translation.test.cjs의 수식·첨자 사례 |
| 문단·단·읽기 순서·겹침·글꼴 | core/pdf-layout.js | 단위 시험, PDF 레이아웃·품질 회귀 |
| 화면·선택·페이지 표시 | core/pdf-view.js | PDF 레이아웃·데스크톱 회귀 |
| 번역 큐·모델 호출·캐시 파일 | desktop/translation.cjs | 번역 단위 시험, 실패·부분 결과·재시작 |
| 쪽·응답 검증, 수식 보호, 요청 분할과 캐시 키, 내보내기 문서 | core/translation-core.cjs | 번역 단위 시험, tests/core-boundary.test.cjs |
| PDF 출력 | core/pdf-print.cjs | PDF 출력 회귀, 화면과 같은 수식/배치 규칙 |
| 인증·모델 조회 | desktop/chatgpt.cjs | 인증·모델 캐시 단위 시험 |
| API 키 연결(OpenAI·Claude·Gemini)·키 보관 | desktop/api-llm.cjs | tests/api-llm.test.cjs(모의 HTTP 서버), `npm run test:api`(화면, 모의 공급자) |
| 로컬 모델 연결(Ollama·OpenAI 호환) | desktop/local-llm.cjs | tests/local-llm.test.cjs(모의 HTTP 서버), `npm run test:local`(화면, 모의 Ollama) |
| LLM 연결 계약·번역 응답 검증·연결별 설정 | desktop/llm.cjs | tests/llm.test.cjs. ChatGPT(`gpt-web`) 캐시 키에는 연결을 넣지 않아 기존 캐시를 유지하고, 다른 연결은 키·기록에 `connection`을 남긴다 |
| 번역 시작 화면 | desktop/renderer.js, core/pdf-view.js | 준비 즉시 표시, 병렬 준비, 원문 미리 읽기, 취소·중복 클릭 회귀, `npm run bench:translation-start` |

프롬프트 본문과 버전은 한 모듈로 통합했다. 기존 프롬프트 내용과 버전은 그대로 유지하므로 이번 리팩터링 때문에 재번역할 필요가 없다. pdf-layout.js는 기존 공개 함수를 그대로 내보내며 pdf-text.js 함수를 재사용한다. 브라우저에서는 pdf-view.js가 두 모듈을 순서대로 불러온다. 빌드와 개발 감시에도 새 모듈을 포함했다.

### 핵심(core) 경계

`core/`는 다른 실행 환경(모바일 웹뷰 등)에 같은 파일을 실을 수 있도록 실행 환경에서 떼어 둔다. `tests/core-boundary.test.cjs`가 지킨다.

- `core/`의 파일은 서로만 불러온다. Node 모듈, Electron, `desktop/`의 파일을 불러오지 않고 `process`·`Buffer`·`window.appApi`를 쓰지 않는다. 파일·네트워크·저장이 필요한 일은 `desktop/`이 맡는다.
- `translation-core.cjs`는 브라우저용으로 묶어(esbuild) Node 없는 환경에서 실행해도 같은 캐시 키를 낸다. 캐시 키는 `sha256.cjs`로 만들며 Node `crypto`의 SHA-256과 같은 값이다. 이 값이 달라지면 기존 사용자의 번역 캐시가 맞지 않게 되므로 해시 방식을 바꾸지 않는다.
- 캐시 키의 연결 이름: `pageChunks`는 연결을 받으면 키에 넣는다. 기본 연결(ChatGPT)일 때 넣지 않는 것은 `desktop/translation.cjs`가 정한다(연결 개념 이전의 캐시와 맞추기 위해).
- `pdf-view.js`가 바깥에 요구하는 것은 네 가지뿐이다: `readOriginal`, `originalHash`, `ocrPage`(없어도 됨), `openPdfLink`. 데스크톱에서는 preload의 `window.appApi`가 이를 주고, 다른 환경은 `setHost`로 넘긴다.
- 화면에서 쓰는 이름은 그대로다: 빌드가 `core/pdf-text.js`·`pdf-layout.js`·`pdf-view.js`를 `dist/`의 같은 이름으로 복사한다.
- OCR(`desktop/ocr.cjs`)은 Node 워커와 파일에 기대므로 핵심 밖이다. 다른 환경은 `ocrPage`를 따로 구현한다.

### 번역 언어를 추가하는 절차

지금 번역 결과 언어는 한국어 하나다. 언어에 따라 달라지는 것은 `translation-policy.cjs`의 `LANGUAGES` 프로필에서 읽는다. 한국어의 번역 파일 이름(`translation-<id>.json`)과 캐시 키는 그대로이고, 다른 언어는 `-lang-<코드>`가 붙은 파일을 따로 쓴다(백업·동기화의 기존 파일 이름 규칙에 그대로 들어간다).

언어를 추가할 때 함께 해야 하는 일은 다음과 같다. 프로필에 한 줄을 넣는 것으로 끝나지 않는다.

1. **프롬프트**: `TRANSLATION_INSTRUCTIONS`와 `USER_RULES_NOTE`가 한국어 문장을 요구한다. 언어별 지침으로 나누고 `PROMPT_VERSION`을 언어별로 관리한다.
2. **응답 검사**: 프로필의 `written`은 그 언어 고유 문자가 있는지로 미번역 응답을 가린다. 라틴 문자를 쓰는 언어(독일어·프랑스어 등)는 이 방법으로 영어와 구분되지 않으므로 별도 판정이 필요하다. `translation.cjs`의 원문 그대로 반환 검사와 `translation-quality.cjs`도 함께 본다.
3. **배치**: `pdf-layout.js`의 맞춤(글자 축소 한도, 줄 간격, 줄바꿈)은 한글 폭 기준이다. 언어별로 `test:pdf-layout`·`test:layout-quality`에 해당하는 측정을 추가한다.
4. **글꼴**: 화면과 PDF 출력은 Noto Sans/Serif KR만 싣는다(`scripts/build.mjs`, `translation.cjs`). 언어별 글꼴과 라이선스 고지를 추가한다.
5. **언어 선택 전달**: 번역 결과 언어는 설정(`language.translation`)과 번역 창에서 고르지만, 번역 작업은 아직 모듈의 기본 언어(`TARGET`)를 쓴다. 고른 언어를 작업·캐시 조회·필기 바탕·교정까지 넘기고, 번역 위 필기와 교정이 다른 언어의 번역에 겹쳐 보이지 않게 한다. 그 뒤 `core/languages.cjs`에서 그 언어의 `translation`을 켠다([언어 설정](#언어-설정)).
6. **저장 PDF의 글**: 앱이 PDF에 넣는 글은 번역 언어로 쓴다(`trIn`). 그 언어의 표(`core/i18n-<코드>.js`)를 더하고 main(`desktop/main.cjs`의 표 require)과 화면에서 불러온다. 표가 없으면 영어로 들어간다.
7. **화면 문구**: 번역 창의 "다른 언어는 준비 중입니다."와 "본문을 한국어로 번역합니다."(`desktop/renderer.js`)를 고친다.

### 새 논문 유형을 지원하는 절차

1. 원문 추출, 문단 구조, 모델 응답, 화면 배치, PDF 출력 중 실패 단계부터 확인한다.
2. 재배포 가능한 최소 PDF/텍스트·좌표 사례로 축소한다. 실패 사례와 정상이어야 하는 반례를 함께 추가한다.
3. 위 표의 담당 모듈에서 규칙을 수정한다. 출판사 이름별 분기보다 글꼴·기하·문자 특성으로 설명되는 조건을 우선한다.
4. 원문 보존, 수식·숫자·단위, 단/페이지 연결, 번역 누락·중복, 화면/출력 문자 일치를 검사한다.
5. 실제 논문·실모델 품질은 별도 평가한다. 모의 번역의 길이·정확성을 실제 모델 성능으로 해석하지 않는다.

원문 변경 감지와 번역 시작 시의 해시 검증을 속도 개선 목적으로 제거하지 않는다. 렌더링·출력에서 임의 HTML을 허용하지 않고 sub/sup 처리의 이스케이프 규칙을 유지한다.

### 레이아웃 유지 번역의 불변 조건과 측정

새 논문에서 생기는 겹침·미번역은 규칙을 덧대기 전에 묶음으로 잰다. `tests/translation-audit.cjs`가 폴더의 PDF를 앱에서 번역하고 쪽마다 다음을 센다. 논문은 저장소에 넣지 않는다(`paper/`는 `.git/info/exclude`).

- 원문 유지·이어 표시된 문단과 사유(넘침·수식·배경·겹침·미번역), 미번역 사유
- 그려진 번역이나 가림막이 다른 문단을 덮는 경우, 글자 잘림, 색 있는 그림을 덮는 가림막, 산문인데 원문으로 남은 문단
- 쪽 그리기 시간

모드는 `real`(사용자 프로필의 실제 계정, 응답과 요청 문단 전부 기록, `settings.json` 복원), `replay`(기록 재생), `mock`(길이 비율 지정), `stored`(앱에서 번역해 둔 저장소의 복사본을 열어 저장된 번역을 지금 코드로 그려 잰다. 모델을 부르지 않는다)이다. 실제 계정 측정은 사용량 한도를 쓴다. `replay`는 요청이 기록과 같으면 그 응답을 쓰고, 묶음·문맥이 바뀐 요청은 같은 원문 문단의 기록된 번역으로 문단마다 채운다(수식 식별자는 위치로 맞춘다). 원문이 바뀐 문단만 모의 응답으로 채워 따로 센다. 요청 문단을 기록하지 않은 예전 기록은 요청 단위로만 맞는다.

지켜야 할 조건:

- 번역 대상 문단은 번역·원문 유지(사유)·미번역(사유) 중 하나로 끝난다. 그 수는 번역 도구 줄의 `번역 결과 상태` 단추(아이콘과 이름, 좁으면 아이콘만)의 풍선말과 누르면 열리는 창에 나온다. 도구 줄에 숫자를 늘어놓지 않으며, 미번역이나 검토 필요가 있으면 단추에 빨간 점이 붙는다(`review.js`).
- 번역 문단의 가림막은 다른 문단의 상자를 덮지 않는다. 각 문단의 처리가 정해진 뒤 `settleMasks`가 겹치는 쪽 여백을 줄인다. 화면(`paint`)과 인쇄(`exportLayout`)가 같은 함수를 쓴다.
- 문단 안의 첨자 크기 조각(한두 단어)과 1~3글자 기호는 그 문단의 일부다(`scriptFragment`). 문단 상자 안의 글리프 하나도, 무엇으로 읽히든 그 문단의 일부다. 유니코드 대응표가 없는 수식 확장 글꼴(cmex)은 본문 크기의 ∑를 "P"(∏는 "Q", ∫는 "R")로 내보내고 줄 위로 띄워 놓는다. 그 밖에 상자가 겹치는 번역 문단은 원문을 유지한다(`layoutCollisions`).
- 상자는 빈 픽셀로만 오른쪽·아래로 넓힌다(`expandLayoutBlocks`). 원래 상자는 떨어져 있는데 넓힌 상자끼리 만나면, 위 상자는 아래 상자 위에서, 왼쪽 상자는 오른쪽 상자 앞에서 멈춘다. 넓히기 때문에 생긴 겹침으로 원문을 유지하지 않는다.
- 오른쪽·아래로 넓혀도 번역이 들어가지 않을 만큼 길 때만(제목 바로 위 가운데 정렬 안내문 등) 왼쪽, 이어서 위로 빈 픽셀만큼 넓힌다. 왼쪽은 주변 본문보다 안쪽에서 시작하는 상자만, 그 본문이 시작하는 곳까지 넓힌다(단 가장자리 문단은 단 사이 간격을 찾지 못한 스캔에서도 그대로). 그 밖에 옆 상자에서, 위쪽은 위 상자·쪽 위 여백·번역에 더 필요한 줄 수에서 멈춘다. 그렇게 넓힌 상자가 원래는 만나지 않던 상자와 만나면 왼쪽·위쪽 확장을 되돌린다. 가림막의 위·왼쪽 여백은 넓힌 뒤에도 원문 획을 찾아 가린다.
- 감사 도구의 `APP_AUDIT_SHOTS="P19:17,23"`(stored 모드)는 지정한 번역 쪽을 PNG로 저장한다. 측정의 겹침(`overlaps`)도 원문 블록의 줄 상자 기준으로 센다.
- 겹침으로 원문을 유지한 문단은 겹친 상대(글자·겹친 크기·두 상자 좌표)를 `collidedWith`로 남기고, `tests/translation-audit.cjs` 보고서의 `displaced`에 함께 기록한다.
- 유니코드 수학 글자(𝑆, 𝜇, 𝐾. Word·Typst·unicode-math PDF)가 3개 이상이면서 글자의 40% 이상이고, 산문 조건을 채우지 못한 짧은 조각은 수식이다(`formulaOnly`). 제목이나 산문 끝줄 속 기호 이름은 산문으로 둔다.
- 줄 조립: 한 기준선에서 간격이 1.6em 이하로 고른(차이 0.2em 이하) 단어 조각 3개 이상은 양쪽 맞춤으로 벌어진 한 줄이다. 인라인 수식으로 끊긴 줄의 뒷조각(같은 기준선, 문단 열 안)은 그 줄에 되붙인다. 단 사이 간격은 `columnGutters`가 계속 가른다.
- 줄 앞 굵은 제목 뒤에 같은 기준선으로 이어지는 조각은, 그 문단의 지금까지 줄이 짧더라도(제목 + 짧은 마지막 줄 하나) 같은 단의 다른 본문 오른쪽 끝까지 그 줄에 되붙인다("Label Smoothing" | "During training, … This" | "hurts perplexity, …"). 단 사이 간격 너머의 조각은 붙이지 않는다.
- 참고문헌 번호(`N.`, `[N]`)는 같은 기준선의 항목이 연도·숫자로 시작해도("2." | "2020 Antibacterial Agents …") 그 항목의 첫 줄에 붙는다.
- 줄 끝 뒤에 놓인 조각은 줄 첫머리가 아니라 줄 끝 조각의 기준선과 비교한다(`endBaseline`). OCR 줄은 한 줄 안에서도 기준선이 흔들린다("Qa =" | "gXh2").
- 어두운 단색 패널 위 밝은 글자(학술지의 "Article" 배지)는 패널 색 가림막에 흰 글자로 번역한다. 글자 가장자리의 섞인 색(패널 색과 흰색을 잇는 색)은 글자 수의 2배까지 허용한다. 작은 굵은 글자는 대부분 가장자리이고 그 양은 렌더러마다 다르다. 다른 색조(사진, 그래프)는 기존 한도를 유지한다.
- 상자 아래에 더하는 줄 간격 여유분은 그림으로 그려진 선(코드 상자 테두리, 표 선: 가로 60% 이상 칠해진 줄)에 닿으면 그 위에서 멈춘다.
- 2~6줄 블록은 줄 상자(`rows`)를 함께 남긴다. 원문으로 두는 블록(수식·코드)의 줄 상자 어느 것과도 겹치지 않는 문단은, 둘러싼 직사각형의 빈 모서리에 있을 뿐이므로 겹침이 아니다(수식 끝줄 옆에서 시작하는 문장, 짧은 코드 줄 옆 주석).
- 분수식의 좌변("ri =")이 분자 줄과 분모 줄 사이 가운데에 있으면 어느 줄에도 붙이지 않는다. 분자·분모는 각자 상자를 지킨다.
- 콜론으로 끝나는 항목 이름("Received:")은 같은 줄 두 번째 열의 값("March 27, 2023")과 글자 크기 2배 간격까지 잇는다.
- 유니코드 대응표 없는 수식 글꼴이 큰 괄호를 글자 조각("l", "o", … "m", "n", "Ä", "Å")으로 같은 x에 반 em 미만 간격으로 4개 이상 쌓아 내보내면, 그림으로 보고 텍스트에서 뺀다. 고유 코드가 있는 조각("⎧ ⎪ ⎨")은 수식으로 남긴다.
- 줄의 낱말 위에 기준선이 다르게 걸친 큰 글리프(다음 줄 수식의 "(")는 텍스트에는 남기되, 다음 줄 영역까지 그 줄의 상자를 늘리지 않는다.
- 낱말(소문자 4자 이상이나 대문자로 시작하는 낱말, 함수 이름과 첨자 제외)이 없고 수식 표시(숫자, 기호, 대소문자 섞임, 함수 이름)가 있는 짧은 블록("exp", "xi2 2 2", "FhT")은 수식 조각으로 원문을 유지한다. 수식 사이 접속어 하나("and")는 번역한다.
- 목차의 부록 번호("A.1", "D.2")와 왼쪽 열의 부록 글자("E")는 위 블록에 붙지 않고 아래 줄도 받지 않는다. 표의 소수("82.1")는 번호가 아니다.
- 문장 속 그림 수식(텍스트가 없는 간격, "for every subset B=[a,b] in …")은 자리표시 `⟦g:쪽:x:y:너비:높이⟧`로 문장에 남긴다. 번역 요청에서는 수식 표지처럼 보호하고(`protectedSpans`), 화면·이어지는 번역·섹션 보기는 쪽 픽셀에서 그 영역의 잉크를 잘라 줄 높이 대비 em 크기로 넣는다(`fillGraphics`). PDF 저장은 인쇄 창에서 쪽 이미지로 같은 영역을 자른다. 자리표시가 있는 문단은 원문 유지하지 않고 제자리에 번역한다.
- PDF 텍스트가 80자 미만이고 그림이 있는 쪽은 로컬 OCR로 읽는다(`ocrWords`, `ocrRuns`). OCR 줄의 낱말은 한 run으로 두고(1.5em 넘는 간격에서만 나눔), 신뢰도 55 미만 줄(수식·그림·잡음)은 그림으로 남긴다. PDF 텍스트와 겹치는 낱말(제목)은 버리고, 줄 머리의 "e"·"oe"·"°" 같은 글머리표 오인식은 "•"로 고친다. 두 글자 이상 낱말이 3개 미만인 줄은 그림 속 라벨로 보고 그림으로 남긴다. 다만 바로 위의 긴 줄(12em 이상) 바로 밑에서 그 줄의 왼쪽 끝이나 조금 안쪽(3.5em 이내)에서 시작하면 그 문단의 끝줄("… in two" / "steps:")로 보고 남긴다. 이런 끝줄은 윗줄의 글자 크기를 따르고, 기준선은 윗줄에서 1.6em 안으로 맞춘다(OCR은 짧은 줄의 높이를 그 낱말만으로 재고, 아래첨자·내림 글자가 기준선을 끌어내린다). 결과는 userData/ocr에 쪽별로 저장해 한 번만 읽는다.
- OCR 줄의 글자 크기는 쪽에서 가장 흔한 본문 줄에 맞춘다(`ocrRuns`). tesseract는 줄 높이(`rowHeight`)를 줄마다 따로 재서 같은 크기의 줄이 17~25px로 흩어지고, 크기가 바뀌는 곳마다 문단이 끊긴다. 낱말 높이의 중앙값(잉크 높이)이 가장 흔한 줄과 12% 이내로 같은 줄은 그 줄들의 줄 높이 중앙값을 쓴다. 잉크 높이가 다른 줄(슬라이드 제목)은 제 크기를 지킨다.
- OCR로 읽은 표는 원문 그대로 둔다(`ocrTableWords`). 슬라이드의 "step | code | what it does"나 학습 로그처럼 OCR은 표를 행마다 한 줄로, 칸 사이를 넓게 떼어 읽는다. 칸 사이가 1.5em 넘게 떨어진 칸 3개 이상의 행이 3줄 이상 이어지고, 칸 시작 위치 2곳 이상이 위아래로 맞으면 표로 본다.
  - 표가 시작된 뒤의 행은 낱말 시작 위치로 판정한다. 첫 낱말이 표의 첫 열에 있고, 낱말들이 표의 열 2곳 이상에서 시작하면 같은 표다. 고정폭 글꼴에서는 칸 사이가 낱말 사이만큼 좁아 두 칸이 한 칸으로 읽히기 때문이다. 다만 칸이 하나뿐이고 영어 낱말이 5개 이상인 행(문장)은 표에 넣지 않는다. 표 바로 위의 행도 같은 기준이면 표에 넣는다(칸이 적게 읽힌 첫 행).
  - 표로 보려면 글자 칸이 2개 이상인 행이 하나 있고, 행의 3분의 2 이상에 글자 칸이 하나라도 있어야 한다. 숫자 그림 격자나 차트 눈금을 읽은 행은 표가 아니다. 신뢰도 50 미만 낱말과 글자·숫자 없는 조각("_—", "|")은 칸으로 세지 않는다.
  - 칸 없는 행은 연속 한 줄까지 건너뛰고 표를 끊지 않는다.
  - 같은 OCR 줄에 들어온 문장은 표 칸이 아니라 남긴다. 글머리로 시작하는 문장("… | total | • Line 9: …")과, 그 바로 아래에서 같은 위치로 시작하는 끝줄("little higher than …")이 그렇다. 표로 본 행에서는 이런 문장만 남기고 나머지는 모두 뺀다.
- 줄 중간(칸 간격 뒤)의 글머리는 글자로 잘못 읽은 것(e·eo·oe·o·°·•)만 "•"로 바꾼다. `*`·`-`·`—`는 코드나 수식이다. 이런 글머리 뒤의 글은 낱말이 적어도 목록 항목으로 남긴다("• Example epoch 20: …").
- OCR로 읽은 수식은 그린 그대로 둔다(`ocrMath`). OCR은 수식을 망가뜨려 읽고("py(z|z)", φ를 "¢", 𝒩(0,I)를 "N(0,7)"), 모델에게 고치게 하면 수식을 일반 글자로 잘못 받아 적는다.
  - 수식으로 보는 낱말: 수식 기호·연산자·함수 괄호가 있는 낱말("q(z|x)", "N(0,I)"), 그리스 문자를 기호로 읽은 것("¢", "§"), a·A·I가 아닌 한 글자(변수), 프라임 붙은 글자, 신뢰도 40 미만의 1–2글자("9"로 읽힌 θ), 그리고 이들 옆의 신뢰도 60 미만 낱말.
  - 수식으로 시작하고 그 밖의 낱말이 2개 이하인 줄은 수식 줄이다. 상자 속 식이나 문장 아래 수식 줄 같은 것으로, 번역하지 않고 그림으로 둔다.
  - 문장 속 수식은 그림 수식 자리표시(`⟦g:쪽:x:y:폭:높이⟧`)가 된다. 요청에서는 보호 표식이라 모델이 쓰지 못하고, 화면과 PDF에는 그 자리의 원본 픽셀이 들어간다. OCR이 수식의 마지막 글리프(닫는 괄호, 마지막 ε)를 읽지 못하는 일이 많아, 자리표시는 줄 끝에서 최대 2em, 문장 중간에서 최대 0.6em 오른쪽으로 넓힌다. 다음 칸이나 다음 낱말 앞에서는 멈춘다.
  - 코드 줄과 쪽 번호를 모르는 호출에서는 자리표시를 만들지 않는다. 소문자 앞의 "|"는 l로 읽는다("|ast" → "last").
- 그림 수식 자르기(화면 `fillGraphics`, PDF `pdf-print.cjs`)는 자리표시 상자 위아래로 잉크가 이어지는 데까지만 넓힌다. 높이의 4분의 1 넘는 빈 띠가 나오면 멈춘다. 분수의 위아래는 따라가고, 줄 간격이 좁은 슬라이드의 아랫줄은 딸려 오지 않는다.
- OCR로 읽는 쪽에서는 PDF 글자로 남은 글머리 기호("•")를 빼고 OCR이 줄 머리에서 읽은 글머리를 쓴다. 그래야 글머리가 크기가 다른 따로 떨어진 조각이 되지 않는다. 줄 머리의 "®"·"©"도 글머리로 읽는다. 글머리 뒤의 글은 앞 문단의 끝줄로 보지 않고, 뒤에 글이 없는 글머리(제목 옆 장식선)는 버린다. 번호 목록("2. Encoder: …")은 낱말이 적어도 남긴다.
- 글머리 기호와 따로 놓인 항목 글은 항목이 숫자로 시작해도 합친다("• 3x3 filters …").
- OCR로 읽은 쪽은 `ocr: true`로 표시한다. 번역할 때 그 쪽 그림(`ocrPageImage`, PNG, 너비 최대 1600px)을 그 쪽 요청에 함께 보낸다. 모델이 OCR이 잘못 읽은 낱말을 그림을 보고 바로잡게 하려는 것이다. 수식은 보호 표식이라 모델이 쓰지 않는다(`PAGE_IMAGE_NOTE`, 문맥의 `pageImage` 해시가 캐시 키에 들어감). 이미지를 받지 못하는 연결에는 글자만 보낸다. 그림은 작업에만 두고 번역 파일에는 저장하지 않는다.
- 글자층이 조각난 스캔본은 글자층의 조각을 줄 단위로 이어 읽는다(`patchworkPage`, `joinLinePieces`, 결과 쪽은 `joined: true`). Acrobat Capture 같은 옛 도구는 쪽을 작은 그림 수십 장으로 자르고 그 뒤에 자기가 읽은 글자를 숨김 글자로 넣는다. 글자 폭이 스캔 그림과 달라 낱말 간격이 넓고 들쭉날쭉하며, 이 간격이 여러 줄에 걸쳐 세로로 이어져 단 간격처럼 보인다("solu-", "to a"가 따로 문단이 됨).
  - 판정은 쪽의 그리기 명령으로 한다: 그림 8장 이상, 숨김 글자(렌더링 모드 3) 표시 20회 이상, 숨김이 보이는 글자의 4배 이상. 문서의 첫 3쪽 중 하나가 해당할 때만 나머지 쪽을 본다. 쪽 그림 한 장 위에 숨김 글자를 둔 스캔본(searchable image), 그림이 있는 일반 PDF, 슬라이드는 해당하지 않고 그대로 둔다.
  - 잇기는 글자층의 줄 끝 표시(`hasEOL`)까지만 한다: 같은 기준선, 크기 차 25% 이내, 오른쪽으로 1.7em 이내의 간격. 이 쪽을 로컬 OCR로 다시 읽지 않는다. tesseract는 쪽마다 수 초가 걸리고, 좁은 단 사이를 건너 두 단을 한 줄로 읽으며, 수식을 자리표시로 바꿔 결과가 더 나빴다.
  - 글자 위의 윗줄·모자 기호(c̄, x̂)를 도구가 두 줄 사이의 별도 줄("-", "- -1")로 읽은 조각은 버린다: 글자가 없는 5자 이하, 기호 포함, 겹치는 긴 줄과 기준선이 0.25~0.8em 떨어진 조각. 문단 상자 안에 남으면 겹침으로 판정돼 그 문단 전체가 원문으로 남는다.
  - 1.7em보다 넓은 간격(3.5em까지)은 그 간격을 가로지르는 줄이 가까이 있을 때만 잇는다. 양쪽 맞춤이 심한 줄은 낱말 간격이 단 간격만큼 넓은데, 단 간격을 가로지르는 줄은 없기 때문이다. 증인이 되는 줄은 아직 아무 간격도 잇지 않은 상태의 줄로, 세 줄 이내에 있고 그 줄과 같은 곳에서 시작해 같은 곳에서 끝나야 한다(첫 줄 위 두 줄 거리의 머리글은 단 간격을 가로지른다). 조건 없이 넓히면 글자층이 단 사이에도 공백을 넣어 두 단이 이어진다.
  - 크기가 다르게 재진 조각도 같은 줄이면 잇고(차이 35% 이내), 줄은 글자가 더 많은 쪽의 크기를 갖는다("PLSR."은 8pt, 뒤 문장은 10.6pt로 재져 있다). 도구가 줄마다 크기를 따로 재서(한 글꼴이 10.6·11.5·12.8pt) 문단이 크기가 바뀌는 곳에서 끊기므로, 쪽에서 가장 흔한 크기의 15% 이내인 줄은 그 크기로 맞춘다.
  - 글자층의 글자 폭이 스캔보다 좁아 꽉 찬 줄도 단 끝에 못 미쳐 문단의 마지막 줄로 읽힌다. 같은 곳에서 시작하는 가까운 줄들의 가장 먼 끝에서 1.5em 이내로 끝나는 줄은 그 끝까지 닿은 것으로 본다.
  - 이 쪽도 `ocr: true`로 표시해 번역 요청에 쪽 그림을 함께 보낸다. 글자층이 옛 도구의 OCR 결과라 오독("anrow yector")이 남아 있기 때문이다.
  - 저장된 번역은 만들어진 때의 읽기와 대조한다(`canonicalFor`). 저장된 문단의 id·원문이 이어 읽기 전의 글자층(`extractPage(pdf, n, true)`)과 더 많이 맞으면 그것으로, 아니면 이어 읽은 결과로 대조한다. 저장 형식에는 아무것도 더하지 않으며, 옛 번역은 다시 번역하기 전까지 그대로 보인다.
- 글머리표·대시만 있는 줄(그림 위에 PDF 글자로 남은 슬라이드의 "•")은 제목이 아니다. 그래서 섹션 이름이 되지 않는다.
- 프로그램 코드 줄은 표 칸처럼 원문으로 두고 문단 잇기에서도 뺀다(`codeLine`). 코드 줄은 `def`·`class`·`return`·`import`·데코레이터로 시작하는 줄, `:`로 끝나는 for·if·while·with 줄, 대입 줄, 점으로 이은 호출 줄 가운데 한글이 없고 the·and·of 같은 영어 기능어가 3개 미만인 줄이다. `# …` 주석은 영어 문장이라 번역한다.
- 같은 쪽에서 위쪽 블록으로 문단이 이어지는 것(다음 단)은 그 블록이 문단 옆에 있을 때만 인정한다. 쪽 너비 줄의 끝이 그 위 오른쪽의 그림 라벨로 이어지지 않는다. Electron에서 tesseract.js는 로컬 언어 경로를 URL로 다루므로, 포함된 언어 데이터를 캐시 폴더에 먼저 풀어 둔다. 패키지에서는 tesseract 관련 모듈을 app.asar 밖(`asar.unpack`)에 둔다.
- 같은 기준선의 줄 조각 잇기는 도착 순서와 무관하다. 조각을 이은 줄이 이미 놓인 다른 조각에 닿으면 그것도 잇는다("times is denoted as T = {0, 1" + ", . . . , T" + "max} where …"). 수식 조각을 줄에 다시 넣은 뒤에도 한 번 더 잇는다. 글자 크기가 0.45배 넘게 다른 줄은 잇지 않는다(세 줄 높이의 첫 글자가 왼쪽 단 줄에 붙지 않게).
- 첫 글자 장식(drop cap, IEEE "S" + "URVIVAL …"): 옆 본문보다 1.67배 이상 큰 대문자 한 글자가 윗줄 높이에 붙어 있고 그 옆으로 들여 쓴 줄이 이어지면 그 글자를 첫 단어 앞에 붙인다. 글자 옆에 들여 쓴 줄과 그 아래 여백 줄은 같은 문단이다.
- 아래첨자와 그 뒤 문장이 첨자 크기의 한 조각으로 추출되면("L" + "total that is specifically …" 7pt), 글자당 너비가 쪽의 보통 본문과 같고 바로 앞에 더 큰 글자가 있을 때 그 글자의 크기·기준선으로 바로잡는다(`resizedRuns`). 그러지 않으면 한 줄이 다른 크기 문단으로 떨어져 넘친다.
- "Fig. 2." 같은 그림·표 제목 번호가 본문과 넓게 떨어져 있어도(3em 이내) 한 줄이다.
- 낱말 사이 공백: 같은 크기 조각 사이는 0.1em 넘게 떨어지면 공백이다(빡빡한 양쪽 맞춤의 0.15em 낱말 간격, "Where the diagonal"). 첨자, 대괄호·괄호 앞의 기울인 기호("P(T", "(i)")는 1px 기준을 유지한다. 스캔본 OCR 글자층처럼 앞 조각 상자가 다음 낱말 안으로 0.15em 넘게 들어가면 두 낱말이다(커닝 "V|AE-GAN"은 0.1em 미만).
- 참고문헌 번호가 따로 놓인 단("1", "2"…, Lancet)은 옆 줄이 저자명처럼 시작하면("Taitt HE.", "Donovan JL,", 두 낱말 이상 이름 "Van Calster B,", 단체 저자 "National Cancer Institute …,") 그 줄에 붙는다. 그 항목의 다음 줄들은 번호 아래로 들어간 줄로 이어지고, 다음 번호 줄이 새 항목을 연다. 산문 옆 줄 번호는 붙지 않는다. 번역에서 빠진 맨 앞 번호는 되살린다(`repairPages`).
- 상자를 넓힐 때 같은 단의 기준은 왼쪽 끝이 같은 문단이다. 두 단을 가로지르는 줄(저자 줄, 전폭 그림 설명)은 기준이 되지 않는다(`expandLayoutBlocks`·`pageTypography`).
- 두 단 쪽의 단 사이(`pageColumns`)는 넓은 산문 블록이 가장 많이 끝나는 곳(왼쪽 단)부터 가장 많이 시작하는 곳(오른쪽 단)까지다. 쪽 머리("LEE et al.: DYNAMIC-DEEPHIT …")나 단보다 넓은 표 제목이 있어도 움직이지 않는다. 같은 끝을 가진 블록이 둘 미만이면 왼쪽 단은 그 하나의 끝을, 오른쪽 단은 가장 왼쪽에서 시작하는 산문을 쓴다(그림이 많은 쪽, 예전 번역으로 항목이 번호만 남은 쪽). 단 안의 상자는 이 경계(왼쪽 단 끝, 오른쪽 단의 가장 흔한 끝)를 넘어 넓히지 않는다. 같은 단 기준 문단이 없는 상자는 조금(최대 6em) 넓히되 쪽 산문의 오른쪽 끝을 넘지 않는다.
- 상자를 오른쪽으로 넓힐 때, 오른쪽에 있는 넓은 블록은 다음 단으로 보고 그 앞에서 멈춘다. 표시 수식은 다음 단이 아니다. 한 단 쪽에서 들여 쓴 식(13)이 "F  Full VB" 아래에 있어도 제목은 줄 끝까지 넓어진다(그 행에 겹치는 블록은 여전히 막는다).
- 기호 설명표("Nomenclature", "Notation", "List of symbols", "Abbreviations" 제목)는 캡션 없는 표다. 제목 아래부터 각 단에서 첫 제목이나 문장 문단(마침표로 끝나는 8낱말 이상)이 나오기 전까지의 블록을 표처럼 원문 유지한다(`nomenclatureIds`). 기호 열과 설명 열이 한 줄로 이어져 상자가 겹치던 것을 막는다.
- 스캔본 그림의 테두리를 OCR이 글자로 읽은 조각("|~~~~~~~~"처럼 `| ~ _ = -` 등 선 모양 기호만 8자 이상)은 버린다. 단 사이를 건너 옆 단 줄 앞에 붙으면 그 줄이 문단에서 떨어져 나간다(Nomikos & MacGregor 7쪽).
- 단 간격(`columnGutters`)은 긴 조각 옆에서만 잰다. 한 단어씩 따로 놓인 양쪽 맞춤 줄이 간격을 끊어도, 위아래 두 간격 사이를 가로지르는 조각이 없으면 한 간격이다. 낱말마다 조각이 따로인 PDF(Elsevier, 스캔본 OCR 글자층)는 1em 미만으로 떨어진 조각을 한 줄 토막으로 묶어 잰다. 그래야 단 사이가 1em이 안 되는 줄도 다른 단 줄과 잇지 않는다.
- 글머리 기호는 어디에 있든 항목을 연다(`listItemStart`, `hangingLine`의 `bulletLine`). 기호는 `• ◦ ▪ ▫ ● ○ ■ □ ‣ ⁃`에 더해 삼각형·화살표 `▶ ► ▸ ▹ ▷ ➤ ➢ ➔`(Beamer 슬라이드)를 읽는다. 기호 없는 줄 아래(따옴 문장 뒤에 이어진 문장 다음)나 위 항목보다 들여 놓인 줄(슬라이드의 둘째 단계)이라도 기호로 시작하면 새 항목이다. 번호는 줄바꿈된 줄 머리의 연도일 수 있어 전처럼 자리로 가린다.
- 글머리 기호로 시작하는 문단은 목록 항목으로 그린다(`paragraphStyle`의 `bullet`·`hang`, `pdf-view.js`의 `fillList`, `pdf-print.cjs`의 `listed`).
  - 내어쓰기: 줄바꿈된 줄이 있으면 그 줄의 자리, 한 줄짜리 항목이면 기호와 글 사이 거리(`bulletGap`: 기호가 따로 놓인 조각일 때), 둘 다 없으면 1.4em. 기호는 내어쓰기 폭의 칸에 넣어, 정렬과 상관없이 항목의 글과 줄바꿈된 줄이 같은 자리에서 시작한다.
  - 항목은 양쪽 맞춤하지 않는다(`paragraphStyle`, `pageTypography`). 한글 낱말 몇 개가 한 줄에 흩어진다.
  - 번역이 길어 상자를 넓힐 때도 왼쪽으로는 넓히지 않는다(`expandLayoutBlocks`). 기호의 자리가 목록의 단계(들여쓰기)다.
  - 오늘의 여러 항목을 한 상자로 묶은 옛 번역(`reconcilePage`의 `items`)은 줄마다 한 항목으로 그리고, 줄 수와 기호 유무가 오늘 항목과 맞으면 항목마다 들여쓰기·내어쓰기·위 간격을 오늘 항목에서 가져온다. 기호 없는 줄은 위 항목의 글이 시작한 자리에서 잇는다. PDF 저장에는 `data-list`로 전달한다.
- 여백의 줄 번호는 본문으로 읽지 않는다(`marginLineNumbers`). 의견 수렴용 초안처럼 줄마다 번호가 붙은 문서에서, 한 열에 놓이고 아래로 1씩 커지는 정수 5개 이상이 본문 바깥쪽에 있으면 뺀다. 본문과 함께 읽으면 번호가 붙은 줄마다 따로 문단이 되어 서로 겹친다. 번호는 쪽 그림에 그대로 남는다. 1씩 커지지 않는 숫자 열(연도, 표의 칸)은 남긴다.
- 제목과 떨어져 놓인 절 번호는 제목에 붙인다(`paragraphs`). "3.3."과 "Projection to the model plane method"가 따로 조각나고 제목이 번호 아래로 줄바꿈되면("(PMP)") 번호가 제목 상자 안에 들어가 겹침으로 판정되고 제목이 원문으로 남는다. 줄바꿈되지 않은 제목은 겹치지 않으므로 그대로 둔다. 번호가 제목의 둘째 줄을 데리고 한 블록이 된 경우("3.6." 아래 "in process monitoring", 옆에 "The asymmetric role of SPE and T²")도 같다: 번호 줄을 제목 첫 줄 앞에 붙이고 나머지 줄을 제목 뒤에 잇는다.
- 같은 단에서 위 문단의 상자가 아래 문단의 첫 줄을 한 줄 높이 이내로 침범하면 위 문단을 아래 문단의 시작에서 끝낸다(`paragraphs`). 문장 속 수식의 큰 괄호가 줄 상자를 키워 두 문단이 겹치면 둘 다 원문으로 남는다. 수식 문단과 아래 문단이 위 문단의 마지막 줄 안에서 시작하는 경우는 건드리지 않는다. 좌우 두 단도 같다: 왼쪽 단 문단의 상자가 오른쪽 단을 한 글자 폭 이내로 침범하면 오른쪽 단의 시작에서 끝낸다.
- 다른 문단의 상자 안(넓이의 80% 이상)에 놓인 같은 크기의 조각은 그 문단에 합친다(`paragraphs`). 범례 기호가 줄을 끊은 그림 설명의 나머지 조각, 목록 항목의 첫 낱말이 그렇다. 줄은 위에서 아래로, 같은 줄 안에서는 왼쪽에서 오른쪽으로 다시 놓는다. 수식 문단과 제목·본문 사이는 합치지 않는다.
- 줄에서 잘려 나간 줄 끝은 그 줄로 되돌린다(`paragraphs`). 양쪽 맞춤 줄의 넓은 간격("… reconstructed" | "as")이나 PDF에 글자가 없는 기호("ε ⫫ X, var(Y) = …") 자리에서 줄이 둘로 잘리면, 잘린 끝들이 위아래로 모여 문단 안의 식처럼 읽힌다. 조각의 모든 줄이 한 문단의 줄과 기준선이 같고(0.35em 이내) 그 줄 끝에서 3.5em 이내로 이어지면 그 줄에 붙인다. 한 줄에 여러 조각이 왼쪽부터 차례로 붙을 수 있다. 문단의 단을 넘지 않는다: 단의 오른쪽 끝은 같은 왼쪽 끝에서 시작하고 폭이 1.3배 이내인 문단들의 오른쪽 끝이다(옆 단의 제목이 같은 기준선에 있어도 붙지 않는다).
- 분수의 분자·분모는 그 식의 줄에 넣는다(`paragraphs` 앞 단계). 식 줄의 기준선에서 0.25~0.95em 위아래에 있고, 식 줄의 왼쪽 2.5em부터 오른쪽 끝 1.5em 사이에서 시작하는, 낱말이 없는 14자 이하 조각("dA₃"/"dt", "FᵢₙA₃"/"V")이 해당한다. 따로 두면 식 아래의 글 줄과 한 문단이 된다("dP dt Substrate consumption (S):"). 범위는 식 줄을 읽은 그대로의 폭으로 재고(조각을 받은 뒤 넓어진 폭으로 재면 옆 단까지 닿는다), 같은 기준선의 다른 줄 바로 뒤에 붙은 조각(옆 단 식의 번호)은 받지 않는다. 큰 연산자와 그 한계("∑" 위의 "m")는 줄에서 더 떨어져 있으므로, 낱말이 없는 10자 이하 조각은 1.7em까지 받는다.
- 따로 놓인 식의 첫 글리프(큰 "∑"와 한계)가 바로 앞 문장 줄에 붙어 읽히면 떼어 낸다(`textLines` 끝). 낱말 줄의 끝에 있고 그 줄보다 0.45em 이상 낮으며, 1.2~3em 아래에 식 줄이 있고 그 식 줄의 범위 안에 있는 조각들이 해당한다. 떼어 낸 조각은 제 줄이 되고, 위 규칙으로 식이 받는다.
- 숫자로 된 표의 행이 문단으로 읽힌 것은 원문으로 둔다(`layoutBlocks`의 `figures`). 글자나 숫자가 있는 조각이 8개 이상이고 그 절반 이상이 숫자이며, 소문자 4자 이상의 낱말이 하나 이하인 블록("FID ↓ ACC ↑ F1 ↑ … 0.982±0.008 …")이다. 숫자가 섞인 문장은 낱말이 많아 해당하지 않는다.
- 수식 글꼴의 큰 괄호는 문장 줄의 기준선으로 읽는다(`hangingBrackets`). 확장 글꼴의 "{(", "[" 는 글리프가 기준선 아래로 매달려 있어 PDF가 줄보다 0.4~1.2em 위에 놓는다. 그 높이로 읽으면 괄호에서 줄이 끊겨 문장이 둘로 갈린다. 괄호만으로 된 조각 옆(0.8em 이내)에 그만큼 낮은 기준선의 글이 있고 그 기준선에 낱말(소문자 3자 이상)이 있을 때만 옮긴다. 제 기준선에 글이 붙어 있는 괄호("(Silverman")와 따로 놓인 식의 괄호는 그대로 둔다.
- 절 표시로 쓰인 큰 도형 글자("■ APPENDIX"의 ■, 본문 크기의 1.8배 이상)는 글로 읽지 않는다(`textLines`). 낱말이 아니어서 아래 식들과 한 블록으로 묶이고, 그 블록이 제목과 사이 문장을 덮는다.
- 문단 상자 안에 놓인 짧은 원문 유지 조각(14자 이하, 한 줄 높이, 문단 넓이의 10% 이하: 문장 속 수식의 "]ᵀ", 따로 떨어진 식 번호 "(8)")은 겹침으로 세지 않는다(`strayPiece`). 문단은 그 위에 번역되어 들어간다. 식(`kind: formula`이거나 등호·부등호·합·적분 기호가 있는 조각)은 예외로, 문단 줄 사이의 식은 계속 보이도록 문단을 원문으로 둔다.
- 옛 번역의 문단이 오늘의 여러 문단에 걸칠 때 옛 상자를 그대로 쓰는 규칙(`reconcilePage`)은, 그 상자가 오늘의 식이나 다른 옛 문단이 놓인 문단과 겹치면 쓰지 않고 오늘 문단들의 상자만 쓴다. 옛 문단이 식의 분수 조각까지 품고 있었거나(지금은 식과 함께 읽힌다), 옛 OCR 문단이 옆 문단 자리까지 걸쳐 있던 경우다.
- 목록 항목이 한 문단으로 읽혔던 옛 번역("▶ A. ▶ B의 앞" | "B의 뒤. ▶ C")은 다시 번역하지 않아도 항목마다 줄이 바뀐다. `repairPages`가 원문에 글머리 기호가 문장 중간에 있던 문단의 번역을 기호 앞에서 줄바꿈하고(`.translation-content`는 `white-space: pre-line`, PDF 저장은 `pre-wrap`), `reconcilePage`가 그 옛 문단들을 오늘의 항목들 위에 한 상자로 묶어 번역을 차례로 잇는다: 옛 문단이 다른 옛 문단이 놓인 오늘 문단의 15% 이상에 걸치면 함께 묶고, 그 옛 문단들 아래에 놓인 오늘의 빈 문단도 상자에 넣는다. 아무것도 놓이지 않은 오늘 문단이 옆 문단에 놓인 옛 문단 아래 절반 이상 깔려 있으면 그 옛 문단의 상자에 넣고 "누락"으로 세지 않는다.
- 참고문헌 목록의 옛 블록(목록이 한 문단으로 읽혔던 번역)이 오늘의 여러 항목 위에 놓이면, 옛 블록을 그리지 않고 오늘 항목들을 원문으로 둔다(`reconcilePage`). 새 번역에서 참고문헌을 원문으로 두는 것과 같은 모습이 되고, "문단 대응" 문제로 세지 않는다.
- 번역 결과 상태 창은 다시 번역해야만 풀리는 쪽을 따로 찾아 보여 주고(`problemPages`), "이 N쪽만 다시 번역" 버튼으로 그 쪽들만 한 작업으로 다시 번역한다(`ensureTranslation(true, {pageNumbers})`). 대상은 오늘의 문단 구조와 대조했을 때 번역이 없는 문단이 있는 쪽(응답 누락, 번역 당시 읽지 못한 문단: OCR 이전에 번역한 그림 슬라이드)과, 옛 문단이 오늘 문단과 맞지 않는 쪽이다. 창 위쪽의 개수는 저장된 기록만 세므로 이 목록과 다를 수 있다.
- 다른 블록과 겹치는 문단은 자리를 비울 수 있으면 원문으로 두지 않고, 그 블록의 자리만 비워 둔 채 번역을 그 주위에 놓는다(`collisionHoles`, 화면과 PDF 저장이 같은 규칙을 쓴다).
  - 문단 줄 사이의 식(문단 폭의 40% 이상인 `formula` 조각)은 그 줄들을 폭 전체로 비운다. 그 줄에서 문단이 가진 글자는 식의 좌변·분수 조각이기 때문이다. 식과 문단의 위(아래) 끝 사이에 글 한 줄이 온전히 들어가지 않으면 그 끝까지 비운다.
  - 번역되는 두 문단이 겹치면 넓은 쪽이 좁은 쪽의 자리를 비운다. 좁은 쪽은 그대로 놓인다.
  - 원문으로 두는 경우: 문장 속 수식의 짧은 조각(상자가 옆 낱말까지 걸쳐 있어 비우면 낱말이 반쯤 드러난다), 비울 넓이가 문단의 40%를 넘는 경우(남은 자리에 번역이 들어가지 않는다), 비울 곳이 4곳을 넘는 경우, 문단 대응이 불확실한 경우, 자리를 비워 줘야 할 넓은 문단이 비울 수 없는 경우. 단, 짧은 수식 조각이 문단의 옆 가장자리에 있고 폭의 5분의 1 이하만 겹치면 그 자리만 비운다(슬라이드의 "– Note." 옆에 그려진 분수).
  - 그리기: 비울 곳마다 위에서 아래로 "높이만큼의 빈 float + 가장자리에 붙은 float"를 넣어 글이 돌아가게 하고(`holeFloats`: 왼쪽·오른쪽 가장자리, 가운데나 폭 전체면 그 줄 전체), 배경 가림은 `clip-path`로 그 자리를 뚫는다(`holeClip`). PDF 저장에서는 `data-holes`와 인라인 `clip-path`로 전달하고 `pdf-print.cjs`가 글을 다시 채울 때마다 float를 넣는다. `clip-path` 값은 style 속성 안에 들어가므로 작은따옴표를 쓴다.
- 참고문헌 목록의 항목은 새 번역에서 원문으로 두고 요청하지 않는다(`bibliographyEntry`, `structureTranslationPages`가 `keepSource`를 붙인다). 번역된 제목·학술지명으로는 문헌을 찾을 수 없고, 목록은 논문 글자 수의 4~25%를 차지한다. 목록 제목("References", "Bibliography", "참고문헌") 아래에서 항목으로 읽히는 문단만 해당한다: "[12]"·"12."·"(12)"·"성, 이니셜"로 시작하거나, 연도와 함께 "et al."·학술지 표식("J.", "Trans.", "pp.", "doi")이 있는 문단. 목록 뒤에 제목 없이 이어진 부록 본문은 번역한다. 이미 저장된 번역의 참고문헌은 그대로 보인다(`keepSource`는 요청 때만 쓰이고 기록에는 원문과 같은 번역으로 남는다).
- 문단 조립: 0.6~3em 들여 쓴 한 줄 다음에 여백에서 시작하는 줄이 오면, 첫 줄이 그 줄만큼 오른쪽까지 가고 문장이 끝나지 않았을 때 같은 문단이다(`indentedFirst`).
- 내어쓰기 항목(저자-연도 참고문헌, 글머리 목록): 첫 줄 다음 줄들이 모두 0.6~3.5em 들어가 있고 앞 줄이 마침표로 끝났으면, 첫 줄 여백으로 돌아온 줄은 다음 항목이다(`paragraphStart`).
- 저자-연도 참고문헌("Azcarate, S.M., …, 2021.", "Eigenvector, 2022.")은 번호가 없어도 0.5~3.5em 들여 쓴 다음 줄들을 같은 항목으로 잇는다(`hangingLine`). 첫 줄만 따로 번역되면 항목 전체 번역이 한 줄 상자에 들어가 넘친다(Data fusion 15쪽). 한 줄로 끝난 항목(마침표) 다음에 같은 여백에서 저자-연도로 시작하는 줄은 다음 항목이다("Vaswani, …, 2017. … 30." / "Wang, Q., …").
- 크기만으로 제목이 되는 줄은 줄 수로 잰 중앙값보다 크고, 글자 수로 잰 본문 크기보다도 커야 한다(표 칸이 많은 쪽에서 본문 줄이 제목이 되지 않게). 소문자로 시작하거나 단어가 하이픈으로 끊긴 줄은 본문이다. 쪽 아래 각주도 글자 수로 잰 본문보다 작은 글씨다.
- "2. Methods"처럼 번호 뒤에 낱말만 있는 줄은 제목이지만, 소문자가 섞인 줄이 접속어·전치사("and", "of", "with" 등)로 끝나거나 낱말을 하이픈으로 끊으면("2. A second approach … de-") 다음 줄로 이어지는 목록 항목이다. 스캔본 OCR 글자층은 공백이 빠져 낱말 수가 적게 세지므로("secondapproach") 낱말 수만으로는 가리지 않는다. 대문자로만 된 제목("4. MULTIVARIATE SPC CHARTS FOR")은 두 줄로 나뉘어도 제목이다.
- 제목으로 본 한 줄 다음에 같은 크기의 소문자로 시작하는 줄이 바로 이어지면 그 줄은 제목이 아니었다. 이어지는 줄이 제목 줄 폭의 60% 이상이면 문단의 첫 줄이므로 문단으로 합친다("3. Thelastapproach … tohandle" / "missing data. …", 굵은 첫 문장 "… model is capable" / "of predicting …"). 짧으면 줄바꿈된 제목이다("4.3. Construction of … knowledge" / "graph"). 본문과 가장 흔한 줄 크기보다 1.3배 넘게 큰 제목(논문 제목)은 소문자 줄이 몇 줄이어도 한 제목으로 모은다.
- 큰 괄호·적분 조각(⎧ ⎪ ⎩ ⎡ ⌠, U+239B–23B3, U+2320–2321)과 위·아래 중괄호(︷ ︸ ⏞ ⏟, U+FE35–FE38, U+23DC–23E1)는 수식 문자다. 이런 줄은 위 문단에 붙지 않는다. 이런 조각이 있는 블록은 기능어가 없으면 3글자 이상 이름이 많아도 수식이다.
- 수식 판정에서 대소문자가 섞인 이름("ufT", "TPfT": 첨자가 붙은 기호)은 낱말로 세지 않는다. 등호·부등호와 식 번호 "(8)"가 있는 블록은 기능어가 없으면 수식이다(`formulaOnly`).
- 아래·위첨자로 표시된 짧은 글자(공백 없는 12자 이하: ŷ<sub>sp</sub>, t̂<sub>present</sub>)는 첨자 이름이라 낱말로 세지 않는다. 첨자에 공백이 들어 있으면(추출이 산문 낱말까지 첨자로 묶은 "x<sub>m;measured) available up to time</sub>") 그대로 센다. 수학 함수 이름(min, max, diag, exp, log 등)도 낱말 수에서 뺀다. 다만 산문 낱말로 시작하는 줄("where", "Let", "Substituting x₂ᵀ = … in (19):"처럼 다섯 글자 이상 낱말)은 이 완화를 적용하지 않고 산문으로 본다.
- 폭이 좁은 중괄호는 늘이는 조각 없이 "|{z}"(아래 중괄호), "z}|{"(위 중괄호)로 추출된다. 늘인 중괄호("zffl…}|ffl…{")와 같이 그려진 기호로 본다.
- Elsevier 수식 글꼴은 "≤"를 "6"으로 싣는다. 가운데 항에 글자가 있는 연쇄형("Δtmin 6 Δt 6 Δtmax", "(0 6 d 6 1)")만 ≤로 고친다(`repairMath`). "6 patients" 같은 숫자는 그대로다.
- 표시 수식에서 떨어져 나온 조각("min" 위의 "ΔtᵀΔt", 옆의 "st")은 같은 행에서 3em 이내이거나 바로 위아래에 붙어 있고, 수학 함수 이름 말고는 한 가지 대소문자로 된 세 글자 이상 낱말이 없으면 그 수식의 일부로 원문 유지한다. 수식을 잇는 낱말만 있는 블록("where", "and", "s.t.", "where where")도 같다. "where" 뒤에 수식만 있는 한 줄("where uᵀ = b₁ + b₂(Δt + t̂)ᵀ …")은 번역해도 "여기서 … 이다"뿐이므로 원문 그대로 두고 아래로 보내지 않는다.
- 수식 판정의 산문 증거: 번호 붙은 표시 수식("… where μ = W₄h + b₄ … (12)") 안에서는 "where", "and", "for", "with", "or", "as"를 기능어로 세지 않는다. 번호 없는 줄("Let Xᵢ = … where …", "covariates and ζ(a, b) = …")에서는 그대로 산문 증거다. 라틴 낱말 없이 그리스 기호·수학 함수 이름과 연산자만 있는 줄("1 + log((σθ,j)²) − (μθ,j)²")은 수식이다("α-synuclein"처럼 라틴 낱말이 있으면 아니다).
- 단위 앞 μ(μm, μg ml⁻¹, μM, μmol)는 기호로 세지 않는다. 그래프 축 이름 "Cell width (μm)"는 수식이 아니라 번역할 글이다. 번역 검토의 숫자 검사는 번역문에서 한글 뒤에 붙은 숫자("제19권", "약5배")도 남은 숫자로 센다.
- 수식 밀도(`mathDense`): 다섯 낱말 이상에 기능어가 있고 마침표로 끝나는 문장("μⱼ and σⱼ simply denote the j-th element of vectors μ and σ.")은 긴 문단과 같은 기준(기호 25%)으로 본다. 짧은 기준(8%)은 수식에 가까운 조각에만 쓴다.
- 관계식이 든 문장 줄(`sentenceLine`, `sentenceWords`): 강의 슬라이드는 "(2, 9) reaches r = 1.", "r = 2 never runs, and f", 제목 "No Input Reaches r = 2"처럼 간단한 식이 든 줄을 글머리 사이에 둔다. 이런 줄을 수식으로 읽으면 번역된 줄 사이에 원문으로 남고 문단이 둘로 끊긴다. 문장의 낱말(라틴 글자만, 이름의 일부·호출·색인·수학 이름·코드 예약어·연산자 바로 옆의 피연산자가 아닌 것)이 나란히 둘 있거나, 네 글자 이상의 낱말이 있고 줄이 문장 부호로 끝나거나, 글머리 기호 뒤에 낱말이 오면 산문이다(`formulaOnly`가 거짓). 그려진 괄호 조각, 번호 붙은 식(같은 기준선 오른쪽 끝의 "(12)"도: `equationNumber`), LaTeX 구간, 글리프가 깨진 줄은 종전 규칙 그대로다. "precision = TP / (TP + FP)", 코드 줄("stack = [(start(g), 0)]", "if d >= max_depth:")은 수식·코드로 남는다. `tests/slide-prose.test.cjs`가 실제 슬라이드 쪽의 글자 위치(`tests/fixtures/slide-runs.json`)로 확인한다.
- 가벼운 수식(`lightMath`): 첨자가 없고(rich에 `<sub>`·`<sup>` 없음) 합·근호·깨진 글리프가 없으며 문장 줄이고 기호가 글자의 25% 이하이면 짧은 글("Φ at point 6", "(10 < α + β, α < 3): their conjunction is Φ")도 제자리에서 번역한다. 이름 안의 밑줄("max_depth")은 첨자로 세지 않는다.
- 가운데 정렬 문장(`paragraphs`의 `centred`): 왼쪽 맞춤으로 이어지는 문단이 없을 때만, 윗줄과 양 끝이 같은 만큼(2em 이상) 들어가고 윗줄이 30자 이상이며 문장을 끝내지 않았고 이 줄이 소문자로 시작하면 한 문단이다(주소·메일 줄 제외). 따로 번역되면 줄마다 글자 크기가 달라졌다.
- 코드 목록의 주석과 docstring(`commentLine`, `docstringLine`): `# `·`// ` 뒤에 세 낱말 이상인 줄은 그 줄만으로 한 블록이고, 한 줄에서 닫힌 docstring 다음 줄은 새 블록이다. 표 머리의 "# Test"·"# params."와 주소가 이어지는 "//neurips.cc/…"는 주석이 아니다.
- 표의 칸은 그 위 머리글의 줄이 아니다(`paragraphs`의 `cell`·`rows`): 머리글이 한 줄일 때, (1) 낱말 없는 좁은 칸이 같은 행에 또 있으면("runs that reach r = 1" 아래 "x  y"), (2) 한 줄 반 이상 떨어진 한 낱말짜리 칸 오른쪽에 다른 칸이 있으면("the state at point 6 of the execution tree" 아래 "node | 6"), (3) 한 줄 반 이상 떨어진 두 줄이 각각 오른쪽에 짧은 칸을 둘 이상 가지면("f returns | 0 | 1 | 2" 아래 "an input (x, y) | …") 잇지 않는다. 촘촘하게 짠 논문 표는 종전처럼 열 단위로 읽는다. `flowChains`도 문단 왼쪽 절반 아래의, 폭 20% 미만이고 문장을 끝내지 않는 블록(표의 첫 열)은 이어지는 단으로 보지 않는다.
- 표시 수식 모으기(`paragraphs`): 연산자 이름("min", "max", "arg min", "s.t.")과 글자 없는 큰 괄호 줄은 수식 조각이다. 식 번호가 있는 행에서는 수식 바로 옆(1.5em 이내) 또는 행 상자 안의 세 단어 이하 한 줄("anomaly", "− αDis(X),")도 수식에 넣는다. 수식과 번호 사이에 네 단어 넘는 블록(다른 단의 줄)이 있으면 그 번호는 그 수식의 것이 아니다. 행렬 원소는 사이에 있어도 된다.
- 두 글자 이상의 단어가 없는 블록(행렬 원소 "s(1,1) . s(T,1)", 패널 글자)은 번역하지 않고 원문 그대로 둔다(`layoutBlocks`). 5pt(6.7px) 미만 글씨의 80자 이하 블록(도식 안 이름표)도 번역하면 읽을 수 없으므로 원문 그대로 둔다.
- 그림 이름표(`figureLabelIds`): 그림 제목 위, 그 위 산문 아래의 좁은(제목 폭의 40% 이하) 블록 중 줄마다 40자 이하이고 6줄 이하, 문장 부호로 끝나지 않는 것. 두 줄 이름표("Update / gate (ut)")와 범례 목록도 포함한다.
- 표 내용과 알고리즘 의사코드는 번역하지 않는다(`tableCellIds`). "Table N"·"TABLE II" 제목에서 시작해(대소문자 구분, "Table 3 shows"는 본문), 위아래 중 칸 같은 블록(좁거나 숫자가 많거나 본문보다 작은 글씨)이 절반 이상인 쪽을 고른다. 본문 크기의 제목, 다른 그림·표 제목, 표만큼 넓거나 한 단 너비(쪽의 35% 이상)인 본문 산문(쪽 너비 표 아래 2단 본문, Nature Chem. Biol.), 4줄(첫 칸 뒤에는 7줄)보다 큰 간격에서 멈추고, 찾은 칸과 같은 행의 블록도 넣는다. 제목(캡션)은 번역한다. 마지막 칸 아래 자기 행에 홀로 놓인 문장(5단어 이상, 기능어, 숫자 20% 미만: "Data are mean (SD) …", "[1] The best results …")은 표 주석으로 번역한다. 그 아래 쪽 번호는 상관없다.
- 마침표(또는 쌍점)로 끝난 그림·표 제목 바로 아래 줄이, 제목 폭 안에서 3em 이상 떨어진 다른 칸과 같은 기준선에 있으면 표의 머리행이다("Data type   Num. of variables   …"). 제목에 붙이지 않고 표 칸으로 원문 유지한다. 범례의 선 모양 표본("(-·-) … (-h-)")처럼 조각 사이가 좁으면 제목에 남는다.
- "Algorithm N" 아래의 단계는 산문처럼 보여도 의사코드다. 다른 제목(캡션), 번호 붙은 절 제목이나 본문보다 큰 제목, 2.5줄보다 큰 간격, 제목 왼쪽 끝에서 시작하는 제목 폭의 산문에서 멈춘다.
- 줄에서 떨어져 추출된 인라인 수식(근호와 그 윗줄, 첨자를 단 ∑, 첨자 크기의 "hdv×dmodel")은 그 조각이 세로로 30% 이상 겹치는 본문 줄에 x 순서대로 다시 넣는다(`textLines`). 문단 글자와 번역 요청에 기호가 남는다. 수식 기호나 괄호가 있는 20자·4단어 이하 조각, 또는 절반 이상이 첨자 크기인 조각만 넣고, 식 번호 "(1)"·숫자만인 조각(참고문헌 번호)은 넣지 않는다. 줄 왼쪽은 1.6em, 오른쪽은 0.8em 안의 조각만 넣어 다른 단·옆 여백 글은 붙지 않는다. 근호의 윗줄(결합 윗줄 문자)은 버린다.
- 그래도 문단 상자 안에 남은 짧은 수식 조각(∑, √̅, ")T"), 본문보다 작은 글씨의 세 단어 이하 조각, 문단 첫머리에서 떨어진 대문자("Ü"의 "U")는 그 문단의 일부다. 문단을 번역하면 번역이 그 조각을 덮는다. 수식 상자 안의 세 단어 이하 조각은 수식의 일부다. 예전 번역에서 이런 조각의 번역(20자 이하)은 긴 문단 번역에 붙이지 않는다(`reconcilePage`).
- 단을 채우는 본문 문단은 원문 줄 수와 관계없이 양쪽 맞춤으로 그린다(`pageTypography`). 마지막 줄은 왼쪽 맞춤이다.
- 맞춤(`fitBlock`, 인쇄는 `pdf-print.cjs`, 한도는 `MIN_FIT`·`MIN_FIT_LINE`·`TAIL_FIT` 공유): 먼저 글자를 80%까지 줄인다(제목·한 줄 상자는 65%). 그래도 넘치는 양이 2.5줄 이하면 줄 간격을 1.2로 좁히고 글자를 72%까지 줄여 제자리에 둔다. 그래도 넘치면 나누지 않고 50%(`HARD_FIT`)까지 더 줄인다. 50%에서 넘치는 양이 상자의 2.5배 이하면 상자를 아래로 키우고, 그보다 길면 상자에서 자르고 전체 번역을 메모 창으로 연다.
- **번역은 쪽을 넘어가지 않는다.** 번역 화면에서 쪽 아래에 이어 붙이던 `이어지는 번역`은 없앴다. 제자리에 그릴 수 없어 원문을 둔 문단(수식이 많음, 뒤에 그림이 있음, 상자가 겹침, 예전 번역과 문단 대응이 어긋남)은 원문을 그대로 두고, 그 문단에 마우스를 올리거나 Tab으로 고르면 번역이 쪽 배율과 무관한 크기의 메모 창으로 열린다(`pdf-view.js`의 `showTranslationNote`). 그 수와 사유는 쪽 위에 띄우지 않는다(예전의 쪽 안내는 작은 쪽을 크게 볼 때 본문을 가렸다): 번역 층의 `data-missing`·`data-retained`·`data-overflow`·`data-reasons`에 남고, 다시 번역할 쪽은 `번역 결과 상태`가 알려 준다. `이 페이지 다시 번역`은 쪽 오른쪽 아래의 작은 표시(22px, 쪽에 마우스를 올리면 흐리게 보임)이고 표시 자체에 마우스를 올리거나 초점이 가면 단추로 펼쳐진다. 확대되는 번역 층이 아니라 쪽 자체에 붙어 있어 쪽 크기·배율과 관계없이 화면에서 같은 크기다.
- **번역 문단에는 `title`을 두지 않는다.** 문단의 경고(숫자·인용 확인, 수식 보존 등)는 섹션 보기에서 문단 아래(`.quality-warning`)에, 화면 읽기에는 `aria-description`으로만 있다. `title`이면 브라우저 툴팁이 원문으로 둔 문단 옆에 열리는 번역 칸을 가린다(`tests/pdf-layout-smoke.cjs`).
- **숫자·인용 확인은 수식 그림 자리표시(`⟦g:…⟧`)를 세지 않는다**(`translation-quality.cjs`). 모델이 한 글자 기호를 글자로 써 넣으면 자리표시가 번역문에서 빠지는데, 그 안의 쪽·좌표 숫자가 빠진 숫자로 잡혀 슬라이드 덱마다 수십 문단에 거짓 경고가 붙었다. 이미 저장된 번역의 경고는 다시 번역해야 없어진다.
- PDF로 저장할 때도 본문은 원문과 쪽 수가 같다. 원문으로 둔 문단과 반 크기로도 들어가지 않는 문단의 번역은 `[n쪽]` 표시와 함께 문서 맨 끝의 `원문으로 둔 문단의 번역` 쪽에 모은다(`pdf-print.cjs`의 `limits.hard`).
- 저장할 때 화면이 보내는 배치(`exportLayout`)는 저장된 문단을 하나도 빠짐없이 한 번씩 가리킨다. 예전 번역이라 오늘의 문단과 맞지 않아 이름이 빠진 문단은 저장된 자리에 원문으로 두어, 한 문단 때문에 저장 전체가 실패하지 않게 한다.
- 한 줄짜리 상자(두 줄 높이 미만)가 넘치면 줄 간격을 1로 두고 다시 잰다. 한 줄은 행간이 필요 없고, 제목·이름표의 원문 글자 상자는 글자 크기보다 낮은 경우가 많다("References"가 77%로 줄던 것). 그래도 두 줄이 되면 원래 줄 간격으로 되돌린다. 화면(`fitBlock`)과 인쇄(`pdf-print.cjs`)가 같다.
- 짙은 단색 판(보라색 저장소 띠 등) 위의 밝은 글자: 판이 상자의 절반 이상이고 나머지가 밝은 글자와 소량의 중간 톤뿐이면, 판 색으로 가리고 번역은 흰 글자로 그린다(`backgroundSample`의 `ink`, 화면·저장 PDF 공통). 다른 색이 섞이면(사진·그래프) 원문을 유지한다.
- 글머리표("•", "◦", "▪" 등)가 항목 글과 떨어져 있어도 번호("1.")처럼 항목 표시로 붙이고, 항목마다 한 문단(내어쓰기)이다.
- 한국어 줄은 어절 사이에서만 나눈다(`word-break: keep-all`). 쪽 위·이어 표시·저장 PDF가 같은 규칙을 쓰도록 `typographyCss`에 둔다. 줄보다 긴 어절은 `overflow-wrap: anywhere`로 나뉜다. 자간을 벌리는 양쪽 맞춤(`text-justify: inter-character`)은 영문 용어까지 벌어져 쓰지 않는다.
- 기울어진 글자(여백의 다운로드 표시, arXiv 식별자, 회전된 축 제목)는 추출하지 않고 그려진 그대로 둔다(`extractPage`). 예전 번역에 남은 그 자리의 블록은 `reconcilePage`가 버린다.
- 가림막 색을 고르는 배경 표본(`backgroundSample`)에서 배경보다 어두운 픽셀은, 회색이거나 모두 한 색조(파란 링크 글자)이면서 상자의 35% 이하이고 진한 부분이 있으면 글자로 본다. 여러 색조(그래프·사진)나 옅은 한 색 판은 그대로 배경 후보로 남아 원문을 유지한다.
- 슬라이드의 옅은 판처럼 부드럽게 바뀌는 배경(229~241)은 색 구간 여러 칸에 나뉜다. 가장 흔한 색에서 각 채널 8단계 안의 색은 같은 배경으로 세고(72% 기준), 가림막은 그 평균색이다. 톤이 다른 두 판이 섞이면 여전히 원문 유지다.
- 상자 넓히기(`expandLayoutBlocks`)는 저장된 번역이 원문 상자 줄들의 80% 안에 들어갈 만하면(한글·한자 1em, 그 밖 0.55em로 어림) 하지 않는다. 가림막은 원문 글자 위에만 남는다(넓힌 단색 가림막은 음영 판 위에서 티가 나고, 그림 위라면 그림을 가린다). 넓힐 때는 가림막 색에서 4단계 안의 픽셀만 빈 곳으로 보고, 잉크(그림으로 그린 수식 등)에 막혀 멈추면 2단위 물러선다. 넓힌 쪽 변은 확인된 빈 곳에서 끝나므로 `maskPads`가 그 너머 잉크를 글자 삐침으로 보고 덮지 않는다(슬라이드 4쪽 식 윗부분이 가려지던 것).
- 그림으로 그린 인라인 수식("for every subset [B = [a, b]] in the domain …")에 끊긴 줄: 문장 중간에서 멈춘 줄 오른쪽에, 소문자로 시작하는 세 낱말 이상 산문 조각이 문단의 다른 줄이 차지하는 폭 안에 있고, 그 자리에서 시작하는 다른 산문(둘째 단)이 없으면 한 줄로 잇는다. 수식은 글자층에 없으므로 그 문단은 원문을 제자리에 두고 번역은 아래에 보인다(`inlineGraphic`).
- Elsevier 머리 띠의 "Contents lists available at …", "journal homepage: …" 줄(쪽 위 4분의 1)은 출판사 표시로 원문 그대로 둔다(`publisherMark`). 글자마다 띄어 추출된 경우("jo u rn al h om ep age :")도 공백을 빼고 맞춘다. 회색 띠 경계에 걸쳐 가림막 색을 하나로 정할 수 없다.
- 예전 번역의 조각이 지금 한 문단으로 합쳐질 때, 조각마다 같은 번역이 들어 있으면 한 번만 보인다.
- 예전 번역 블록이 지금 문단 밖으로 삐져나와도, 절반 이상이 그 문단 안에 있고 밖으로 나온 부분이 다른 문단과 겹치지 않으면(빈 여백이나 그림 위) 그 문단에 넣는다. 스캔본 그림 테두리("|~~~~")에 붙은 채 번역된 줄이 그렇다(Nomikos & MacGregor 7쪽). 밖으로 나온 부분이 다른 문단 위에 있으면 어느 쪽인지 알 수 없으므로 원문을 유지한다.
- 오늘의 배치가 원문으로 두는 블록(표 칸, 이름표, 수식)은 예전 배치가 번역했더라도 원문으로 둔다(`keepSource`). 예전 블록이 그런 칸까지 덮으면(머리행을 삼킨 표 제목) 지금 문단만의 상자로 대응한다. 조각들을 한 문단으로 합칠 때, 앞 조각 번역에 이미 들어 있거나 끝이 같은(공백 뺀 마지막 16자) 뒤 조각 번역은 한 번만 보인다(첫 줄이 항목 전체로 번역된 참고문헌). 16자 미만 조각은 그대로 둔다.
- 예전 번역 블록 하나가 지금의 같은 단 문단 여러 개를 덮으면(각 문단의 절반 이상), 그 문단들을 한 상자로 묶어 예전 번역을 그대로 보인다. 수식이 섞이거나 예전 블록끼리 겹치면 묶지 않고 원문을 유지한다. 다시 번역하면 지금의 문단 단위로 나뉜다. 번호 붙은 항목이 그 블록 안에서 시작하는데 블록 글자에 그 번호가 없으면(번호가 따로 놓인 참고문헌) 묶지 않는다. 이렇게 예전 번역 블록과 부딪혀 원문을 유지한 문단의 사유는 "문단 대응"으로 표시하고, 쪽 안내에 다시 번역하면 맞춰진다고 적는다.
- 번역 쪽에서 PDF 링크(arXiv의 인용·절 참조 상자 등)는 그 영역의 절반 이상이 번역된 블록에 덮이면 상자도 클릭 영역도 숨긴다(`unmatchLinks`, `.link-unmatched`). 글자가 옮겨지거나 한국어로 바뀌어 링크와 맞출 수 없기 때문이다. 원문으로 남은 블록(수식, 표, 참고문헌 등) 위의 링크와 원문 보기의 링크는 그대로 둔다.

응답 검증은 문단 단위다. 통과한 문단은 바로 쓰고, 실패한 문단만 첫 재요청에서 반씩, 다음에는 하나씩 다시 묻는다. 그래도 실패하면 사유와 함께 미번역으로 남긴다. 수식 식별자가 빠졌어도 원문 수식이 응답에 그대로 한 번 있으면 받아들인다. 프롬프트와 `PROMPT_VERSION`은 바꾸지 않았다.

#### 슬라이드와 도형 안의 글 (줄 끊김, 가운데, 색, 가림)

모두 `core/pdf-layout.js`에 있고 번역 요청은 늘지 않는다. 화면과 저장 PDF가 같은 값을 쓴다. 시험: `npm run test:slide-layout`, `tests/translation.test.cjs`.

- **일부러 끊은 줄은 따로**(`paragraphs`의 `forcedBreak`). 아랫줄의 첫 낱말이 윗줄 끝에 들어갈 자리가 있었는데도 줄이 바뀌었으면 그 줄은 제 문단이다(목차의 항목, 주소, 슬라이드의 꼬리표). 윗줄과 같은 왼쪽 끝에서 대문자나 항목 번호("2. …")로 시작하는 줄에만, 윗줄이 구 중간에서 끝나지 않을 때만 본다. 줄이 갈 수 있던 곳은 옆에서 시작하는 줄(다음 단, 칸)까지, 주변의 같은 끝 줄이 모두 꼬리표(네 낱말 이하)면 쪽의 오른쪽 여백까지, 아니면 그 줄들 가운데 가장 넓은 줄까지다(들쭉날쭉 조판한 본문은 제 줄들이 단의 너비를 말한다). 표 머리 아래의 값("Top-1 acc." / "82.1")은 항목이 아니다. 옆에서 시작하는 줄은 두 줄의 제 행에 있는 것만 본다(몇 줄 아래의 줄, 슬라이드의 바닥글은 옆이 아니다). 두 줄에 걸친 제목과 꼬리표 아래의 캡션("Table 3" / "Results of …", 그림의 굵은 제목 아래 설명)은 일부러 끊은 줄이어도 한 문단으로 둔다.
- **가운데 정렬**(`align: 'center'`). 여러 줄 문단은 줄들의 가운데가 같고 왼쪽 끝이 다르면, 한 줄 문단은 위나 아래의 한 줄과 가운데를 나누면(`centred`; 주변 줄과 왼쪽 끝이 같은 줄은 왼쪽 정렬이다), 또는 좌우의 빈 자리가 같고 양쪽이 다른 문단의 글이 아닌 잉크로 끝나면(틀 안의 한 줄, `expandLayoutBlocks`) 가운데다. 가운데 문단이 넓어질 때는 오른쪽에서 얻은 만큼만 왼쪽에서도 얻어 가운데를 지킨다.
- **글자색**(`backgroundSample`의 `ink` → `inkColor`). 밝은 단색 바탕에서 바탕과 가장 먼 표본이 획의 속이다. 그 색이 검정이 아니면 번역을 그 색으로 놓는다(흐린 항목, 파란 제목, 초록·회색 꼬리표). 검은 글 속의 다른 색 낱말은 검정이 가장 멀므로 문단은 검정이다. 어두운 판 위의 흰 글씨는 전과 같다.
- **문단 안에서 따로 세운 낱말**(`marks`). 굵지 않은 문단 속의 굵은 낱말과 고정폭이 아닌 문단 속의 고정폭 낱말(코드, 이름)은 줄을 이루는 조각의 글꼴에서 읽어(`pdf-view.js`의 `strong`·`mono`, `textLines`의 `faces`, `marksOf`) 문단에 `marks: [{kind, text, rect}]`로 붙인다. 문단의 글(`text`·`rich`)에는 태그를 넣지 않는다(수식·문단 판정이 그 글을 읽는다). 모델에 보낼 때만 그 낱말을 `<b>…</b>`·`<tt>…</tt>`로 감싸고(`translation-core.cjs`의 `tagMarks`; 수식 안은 건너뛴다), 번역 지시문이 짝을 지키게 한다(`TRANSLATION_INSTRUCTIONS`, `PROMPT_VERSION` v7). 답의 짝이 깨졌거나 보낸 것보다 많으면 그 태그만 걷어 낸다(`restoreUnit`, `wholeMarks`): 번역은 실패하지 않고 문단의 제 글꼴로 보인다. 태그는 첨자와 같은 길로 화면·저장 PDF에 그려진다(`pdf-text.js`의 `scriptTokens`). 굵은 낱말들이 한 색이면(빨간 "Red:") 그 색으로 놓는다(`markInk`; 꼬리표의 굵은 머리는 모델에 다시 알리지 않고 `kind: 'label'`로 자리만 둔다). 수식, 대부분이 굵은 문단, 한 문단에 일곱 개가 넘는 경우는 표시하지 않는다. 제목은 역할로 굵게 놓으므로 고정폭 낱말만 표시한다("Fuzzing `f`"). 고정폭은 한 글자 이름도 표시하고(`f`, `x`), 보낼 때 제 낱말로 선 자리만 감싼다(`tagMarks`: "of"의 f가 아니다). 고정폭은 글꼴의 제 이름으로만 본다(PDF.js가 글꼴 플래그에서 읽는 `monospace`는 일부 수식 글꼴에도 붙는다). 글꼴 이름은 그 글꼴이 처음 나오는 쪽에서만 읽는다(한 줄에 두 글꼴의 낱말이 나란히 있는 쪽; 글꼴은 문서 전체의 것이다). 기울임(`<i>`)은 본문 글꼴의 기울임만, 네 글자 이상의 낱말이 있을 때만 표시한다(수식 기울임 글꼴 `cmmi`·`…Math…`의 변수, "et al."은 아니다; `PROMPT_VERSION` v8). **색만 다르고 글꼴이 같은 낱말**(Beamer의 `\alert`)은 표시하지 못한다: PDF의 글자층에는 색이 없다. 이미 번역한 쪽은 다시 번역해야 표시가 붙는다.
- **슬라이드의 본문은 제목이 아니다**(`headingLine`의 `prose`). 크기로 보는 제목 판정(가장 흔한 줄 크기의 1.2배 넘고 여덟 낱말 이하이며 문장부호 없이 끝나는 줄)은 그 쪽이 그 크기로 문장을 조판하면 쓰지 않는다: 문장을 끝내거나 아홉 낱말 이상인 줄이 그 크기에 둘 이상이면 그 크기는 본문 크기다(`proseSize`). 슬라이드는 코드와 표 칸(10)이 가장 흔한 줄이고 본문(13.9)이 더 커서, 줄이 바뀌는 문장의 첫 줄("Red: it came from a")이 제목이 되어 통째로 굵어지고, 강조·색이 빠지고, 둘째 줄과 갈렸다. 참고문헌이 가장 흔한 줄인 논문 쪽에서 본문 줄이 제목으로 갈리던 것도 같이 풀린다. 글머리표로 시작하는 줄은 크기·굵기와 관계없이 제목이 아니다. 이름 붙은 제목·번호 제목·굵은 제목 규칙은 그대로다.
- **표의 붙은 칸**(`textLines`의 `cellEdge`). 한 줄에서 0.8em 안에 놓인 두 조각은 한 줄로 읽지만, 오른쪽 맞춤 열과 왼쪽 맞춤 열이 붙은 표("run" | "kept", "seed" | "(0, 0)")는 칸이 다르다. 다른 두 행 이상에서 왼쪽 조각이 끝나는 곳에서 끝나고 오른쪽 조각이 시작하는 곳에서 (제 간격을 두고) 시작하는 조각이 있으면 열의 경계로 본다. 왼쪽 조각에 낱말이 있고 둘 다 짧고(세 낱말·24자 이하) 간격이 낱말 사이보다 넓을 때만, 목록 표시·"Label:"·고정폭이 아닐 때만 본다. 낱말마다 조각인 양쪽 맞춤 본문은 행마다 끝이 달라 걸리지 않는다.
- **형제 글은 한 크기로**(`fitGroups`, `SIBLING_FIT`). 번역은 문단마다 제 상자에 맞춰 줄어들어, 한국어가 길어진 칸이나 글머리표 하나만 작아졌다. 한 수준의 목록 항목들(같은 왼쪽 끝, 2.5줄 안)과 가까이 놓인 짧은 꼬리표들(40자 이하·두 줄 이하, 위아래 세 줄·옆 10em 안: 표의 칸, 도형 안의 글)은 원문 크기와 역할이 같으면 한 무리이고, 무리는 그 가운데 가장 작은 맞춤 배율을 함께 쓴다. 다만 제 배율의 4분의 3 아래로는 내려가지 않는다(하나가 아주 길다고 표 전체가 작아지지 않는다). 나뉘었거나 상자가 자랐거나 잘린 문단은 제 배율을 지킨다. 본문 문단은 무리에 들지 않는다. 화면이 정한 배율(`fitScale`)을 저장 PDF도 쓴다.
- **그림과 글을 한 줄로 읽은 OCR 줄**(`ocrKept`). 그림 슬라이드에서 도형 옆의 글은 OCR이 도형의 획과 한 줄로 읽는다("LRaEs\" … data", "ee) (FETE Es pr dr … line 14 of the Step 1 cell."). 줄의 신뢰도는 획의 것이 되어(0) 문단의 마지막 줄이 버려져 번역 아래에 원문이 남았고, 줄 높이도 획의 것이 되어(20px 글이 44) 그 줄이 제목 크기로 놓였다. 한 줄의 낱말을 1.5em 넘는 간격에서 조각으로 나눠 조각마다 신뢰도를 보고, 낮은 조각은 버리고 남은 낱말로 줄의 신뢰도와 높이를 다시 잡는다. 한 조각뿐이거나 모두 잘 읽힌 줄은 그대로다. 기호가 많아 수식으로 본 줄("σ₀ is fixed: SIGMA0 = 0.1,")은 전처럼 그림으로 남는다.
- **목록 기호는 원문의 것**(`sourceMark`, `markSame`에서). 목록 기호는 번역문의 첫 글자로 그리는데, 모델이 다른 기호(• 대신 ●, 줄표, 가운뎃점)를 주거나 빼먹으면 한 목록의 항목들이 크기가 다른 기호로 서거나 하나만 기호 없이 섰다. 번역의 각 줄이 기호로 시작하면 원문 기호로 바꾸고, 항목 하나짜리 문단의 번역에 기호가 없으면 붙인다. 화면과 저장 PDF가 같은 번역을 읽는다.
- **확실히 읽은 기호는 글자로**(`ocrRuns`의 `plainSign`). OCR 쪽에서 수식으로 본 낱말은 쪽 그림에서 잘라 번역 줄에 그림으로 넣는다. 낱말 사이에 홀로 선 기호("θ = all weights"의 "=", "kl = -8.5 * …")와 낱말 뒤의 괄호 속 숫자("(line 7):")까지 그림이 되어, 번역 줄에서 글자보다 굵고 어긋난 작은 그림으로 보였다. 신뢰도 80 이상으로 읽은 연산 기호·그리스 글자·괄호 속 숫자만으로 된 수식 구간은 그 글자 그대로 둔다. 읽지 못한 기호(영어 OCR은 θ·μ·σ·x′를 읽지 못한다) 옆의 기호는 그 수식의 일부라 그림에 남는다.
- **기호 하나는 모델이 글자로**(`oneSymbol`, `SYMBOL_MARKERS_NOTE`). 영어 OCR은 θ·μ·σ·x′·→를 읽지 못해 그 자리는 쪽 그림에서 자른 그림이 된다. OCR로 읽은 쪽은 번역 요청에 쪽 그림이 함께 가므로, 너비가 높이의 1.3배 이하인 그림 자리(글자 하나, 프라임·첨자 하나까지)는 요청 문맥의 `symbolMarkers`로 알려 모델이 그 자리에 유니코드 글자를 쓰게 한다. 확실히 읽지 못하면 표시를 그대로 두라고 하고, 그러면 전처럼 그림이다. 여러 글자의 수식은 목록에 없고 표시가 빠지면 전처럼 그 문단을 거절한다(`restoreUnit`). 쪽 그림이 가지 않는 쪽(글자층이 있는 PDF)은 아무것도 바뀌지 않는다. 모델이 쓴 글자가 맞는지는 확인할 수 없다.
- **둘째 단계 항목의 줄표**(`textLines`의 `dashes`·`dashed`, `listItemStart`, `hangingLine`, `sourceMark`). 글과 떨어져 놓인 줄표(–, —)는, 같은 줄 왼쪽 3em 안에 아무것도 없고(표의 "–" 칸은 그 행의 칸이 있다) 그 쪽에 글머리표나 같은 왼쪽 끝의 다른 줄표가 있으면 슬라이드의 둘째 단계 표시다. 글자로 시작하는 글과 3em까지 떨어져 있어도 한 줄로 잇고, 그 줄(`dashed`)은 위 항목에 붙지 않는 자기 항목이며 아래 줄들은 그 글 밑에 매달린다. 번역문에 줄표가 없거나 다른 표시면 원문의 줄표로 맞춘다. 잇지 않으면 줄표가 윗문단 끝에 붙고("… 입력 특징 •") 하위 항목들이 한 문단으로 합쳐졌다. 글머리표와 줄표는 항목 글이 4em보다 짧아도("• Goal", "– etc.") 잇는다(번호는 4em 이상). 줄표는 –, — 말고도 ‒(U+2012, PowerPoint의 둘째 단계 표시), ―를 본다. 글머리표가 있는 쪽에서는 숫자로 시작하는 항목("‒ 28 x 28 pixels")도 받는다(표의 "– / 87.0"은 기호로 시작해 받지 않는다).
- **수식 그림의 크기**(`pdf-view.js`의 `fillGraphics`, `pdf-print.cjs`의 `fillGraphic`; 자를 픽셀은 둘 다 `graphicCrop`). 그림 자리표시의 상자는 읽힌 낱말의 잉크다(줄 높이로 넓히면 윗줄의 글자 끝이 함께 잘려 나온다). 번역문 안에서는 그림을 **그 문단의 글자 크기에 대한 em**으로 그려, 원문에서 글자 옆에 있던 크기 그대로 번역문의 맞춤 배율을 따른다. 문단 밖(구획 보기, 노트)에서는 자기 상자 높이가 1em이다. 한 글자짜리 기호인지(`oneSymbol`)도 문단 글자 크기로 본다(너비 1.5em, 높이 1.6em 이하).
- **수식 그림의 위아래**(`pdf-layout.js`의 `graphicCrop`: 화면의 `fillGraphics`와 저장 PDF의 `fillGraphic`이 함께 쓴다). 그림은 상자 위아래로 (1) 상자 가장자리의 잉크와 이어진 자기 획을 따라가고(아래로 내려간 꼬리, OCR 상자가 빠뜨린 가는 획), (2) 그다음 상자 높이의 1/4까지의 빈 띠를 건너 넓어진다(분수의 분자·분모). 다만 상자 옆(상자 높이만큼)에도 잉크가 있고 그것이 같은 줄 글자와 이어져 있지 않으면 지나가는 글줄이나 테두리 선이라 그 앞에서 멈춘다. 옆 잉크가 한 행에서 옆 자리의 7/10 넘게 차면 테두리의 가로선으로 본다. 자기 획도 상자 옆으로 빠져나가며 그런 잉크와 만나면 멈춘다(상자 안에 걸친 테두리 모서리). 줄 간격이 좁은 슬라이드에서는 빈 띠가 없어 윗줄 글자 끝이 함께 잘려 나왔다("nn.Sigmoid(): every" 아래의 "[0, 1],"). 옆 잉크만 보고 넓히지 않으면 g의 꼬리나 φ의 획 끝이 잘린다.
- **글자가 없는 글리프**(`pdf-text.js`의 `unreadGlyphs`, `pdf-view.js`의 `extractPage`가 run을 모은 직후 부른다). Word의 수식 글꼴로 만든 PDF에서 (1) 수학 알파벳 글자가 한 글리프에 두 번 들어 있으면("𝐗𝐗", "𝑥𝑥") 그 글꼴의 그런 글자가 그 쪽에서 쌍일 때(혼자인 글자 하나에 쌍이 넷 이상, 또는 쌍 하나뿐인 run이 한 글자 너비(0.8em 미만)일 때: 표 머리글의 "Best lag 𝑘𝑘∗". i·j·l·t·f·r처럼 좁은 글자는 너비로 판단하지 않는다) 하나로 줄이고, (2) 글자가 아예 없는 글리프(U+FFFD: 첨자용 작은 글리프·위에 얹는 악센트, 사설 영역 코드: 표의 고정폭 숫자)는 무엇인지 읽을 수 없으므로 그 run을 쪽 그림의 자리표시(`⟦g:…⟧`)로 바꿔 그려진 대로 보인다. 수식 run(세 글자 낱말이 없음), 네 글자 이하, 사설 영역 코드가 든 서른 글자 이하(표의 칸)는 통째로 바꾸고, 악센트 run은 그 아래 글자와 한 그림으로 합친다. 글줄 속의 한 글자와 기호 글꼴의 글머리표(U+F000~F0FF)는 전과 같이 둔다. 이 결함을 보이는 글꼴(수학 글자가 쌍이거나, 못 읽는 글리프가 둘 이상인 run이 있는 글꼴)의 run만 바꾼다. 보통 글꼴의 한 글자는 주변 글에서 ≤·∼로 읽어 내는 기존 복원(`repairMath`)에 맡긴다. 숫자를 추측해 글자로 바꾸지 않는다(틀린 숫자가 깨진 글자보다 나쁘다). 그런 글꼴에서 수학 글자로 쓴 낱말("do", "Fault")은 모든 글리프가 첫 글자로 읽혀 쌍을 줄여도 "𝑑𝑑", "𝐹𝐹𝐹𝐹𝐹"가 된다. 줄인 뒤에도 같은 글자가 이어지는 run은 읽을 수 없는 것으로 보고 그림으로 바꾼다.
- **수식으로 시작하는 줄**(`ocrRuns`의 `formula`). 수식으로 시작하고 낱말이 둘 이하인 줄은 수식의 줄이라 그림에 맡기지만, 바로 아래 같은 왼쪽 끝에 글줄이 있으면 그 문단의 첫 줄이다("σ₀ is fixed: SIGMA0 = 0.1," 아래 "line 14 of the Step 1 cell."). 빼 두면 문단이 둘째 줄부터 번역되고 첫 줄은 원문으로 남았다. 글줄 **아래**의 수식 줄은 그대로 수식이다(문장 밑의 별행 수식).
- **그림에서 읽은 쪽의 문단 잇기 금지**(`flowChains`의 `picture`). OCR로 읽은 쪽(슬라이드)에서는 문단이 다른 상자로 이어지지 않는다. OCR이 끝을 놓친 줄("… such as photos of faces or")이 300px 아래 도형 설명(소문자로 시작)을 문단의 끝으로 가져가, 그 설명에는 번역이 비어 있었다.
- **도형 획과 한 줄로 읽힌 줄의 기준선**(`ocrKept`). 신뢰도 낮은 조각을 뺀 줄은 OCR이 준 기준선도 버리고(획까지 지나도록 맞춘 선이라 기운다), 남은 낱말들의 아래 끝 중앙값으로 수평하게 둔다. 기울면 글머리표가 글과 다른 줄이 되어 문단 끝에 붙었다("… the same dimension •").
- **그림 속 표의 칸**(`ocrRuns`의 `cell`, `paragraphs`의 `forcedBreak`). 낱말 여섯 이하의 글이 같은 줄에서 양쪽 모두 1.5em 넘게 떨어진 다른 것(수식, 설명, 도형 획) 사이에 있으면 한 행의 칸이다. OCR이 준 줄 그대로를 본다(신뢰도가 낮아 버린 조각도 그 자리에 있었다). 위아래로 놓인 두 칸은 한 문단으로 잇지 않는다("one forward step" / "jump to step t−1" / "jump to step t"가 한 문장이 되었다). 한쪽에만 도형이 있는 글은 전과 같이 문단의 줄이다.
- **항목 없는 글머리표**(`ocrRuns`의 `lone`). 글머리표 뒤의 글이 남지 않으면(도형 획이 "- Ou 1 0 1"로 읽힌 줄) 표시도 버린다. 번역문에서 도형 한가운데에 점 하나로 남았다.
- **글머리표 자리의 못 읽은 표시**(`ocrRuns`의 `bulletColumns`, `inColumn`). 그 쪽에서 글머리표로 읽힌 표시들의 왼쪽 끝을 모아, 같은 자리(±0.3em)에 있는 작고(0.9em 이하) 뒤에 틈이 있는 표시는 신뢰도가 낮거나("®e") 기호로 읽혔어도("®") 글머리표로 본다. 수식으로 보면 그 줄이 그림으로 시작해 항목의 줄들이 서로 떨어졌다.
- **줄 끝의 못 읽은 기호**(`ocrTails`, `ocrTail`, `pdf-view.js`의 `inkOf`). 글줄(6em 이상)이 같은 문단의 바로 위아래 줄보다 1.2em 넘게 짧으면 그 오른쪽 자리에서 잉크를 찾는다("… of the Step 1 cell. θ"). 줄 끝에서 1.2em 안에 시작하고 너비 2.5em 이하, 높이 0.25em 이상이며 자리의 오른쪽 끝에 닿지 않는 잉크만 기호로 받아(끝까지 이어지면 그림이다), 그 줄의 못 읽은 낱말(신뢰도 0)로 넣는다. 그러면 수식 그림 자리표시가 되고, 한 글자라 모델이 글자로 써 넣을 수 있다. 보관된 OCR 결과는 고치지 않고 사본에 넣는다.
- **잘못 읽힌 수식 낱말**(`ocrMathWord`, `ocrMath`). 끝의 쉼표·마침표를 뺀 한두 글자가 신뢰도 40 미만이면 수식이다("gg,"로 읽힌 σ₀,). 신뢰도 60 미만이고 물음표로 끝나는데 뒤에 소문자 낱말이 이어지는 낱말도 수식이다("logo? on the same": log σ²). 글자로 두면 그 잘못 읽힌 글자가 번역문에 그대로 들어간다.
- **OCR이 건너뛴 줄**(`ocrGaps`, `ocrStrip`, `pdf-view.js`의 `ocrWords`·`stripOf`). 글줄(8em 이상) 아래 같은 단의 다음 글까지 1.15~2.6em이 비어 있으면 한 줄이 빠졌을 수 있다(바탕색 띠 위의 "log σ² on the same h"). 그 띠에 잉크가 있을 때만(1% 이상) 띠만 잘라 다시 읽고(쪽당 넷까지, 결과는 `…-sN` 키로 따로 보관), 윗줄 글자 크기의 0.6~1.5배 높이인 줄만 받는다(코드 칸의 작은 제목 줄은 받지 않는다). 다시 읽은 줄(`strip`)은 글머리표 자리와 첫 단계를 정하지 않는다.
- **둘째 수준 항목의 고리**. OCR이 고리(◦)를 "o"로 읽은 항목이 그 쪽의 바깥 항목들보다 0.8em 넘게 들어가 있으면 기호를 ◦로 둔다(`ocrRuns`; 안에서는 •로 다루고 끝에서 바꾼다).
- **나란한 틀 속의 한 줄**(`expandLayoutBlocks`의 `framed`). 좌우의 빈 자리가 다른 문단의 글에서 끝나면 틀 안의 글이 아니다. 옆에 문단이 있다는 것만으로는 빼지 않는다(각자 제 틀에 든 두 캡션).
- **가림이 선을 피한다**(`maskPads`의 `reach`). 상자 밖의 잉크 가운데 띠에서 띠로 이어져 0.75em 밖까지 가는 것은 글자의 삐침이 아니라 글 옆을 지나는 선이다(마름모의 변, 화살표, 틀의 모서리). 그 잉크는 그대로 두고 가림 여유를 거기까지 늘리지 않는다. 다른 문단 상자 안의 잉크는 그 문단의 글이라 이 판정에 들지 않는다. 글자의 삐침(상자 밖 위아래 몇 픽셀)은 전처럼 가린다.

### 번역 설정 팝업

클릭 직후 준비 상태와 취소 버튼을 표시한다. 캐시/이어하기와 인증을 확인한 후 모델 조회와 PDF 준비를 병렬 실행한다. 준비 중 중복 진입을 막고 취소·대상 변경 후 늦게 도착한 응답으로 팝업을 다시 열지 않는다.

PDF가 준비되면 팝업이 열려 있는 동안 전체 쪽 추출과 문단 구조 분석을 시작한다(`structuredPages`, 열린 PDF마다 한 번, 동시에 4쪽). `번역 시작`은 이 작업에 합류하고, `번역 중단`은 남은 추출을 기다리지 않는다. 쪽 추출 결과는 번역 화면의 배치 대조(`canonicalPage`)와 AI 요약·비교도 함께 쓴다. 저장된 번역을 다시 열거나 보기만 바꿀 때는 모델 목록도 요청하지 않는다(`test:ink`가 확인).

이 계정에서 마지막으로 받은 모델 목록(이전 실행 포함, 연결 해제 시 삭제)이 있으면 팝업은 새 목록을 기다리지 않고 바로 열리고, 새 목록이 오면 선택지를 바꾼다(고른 모델이 남아 있으면 유지). 시작할 때 모델 확인은 늘 주 프로세스가 새로 받은 목록으로 한다.

모델 목록은 인증 토큰별로 재사용한다. 1분 안에는 그대로 쓰고, 1시간 안에는 바로 답한 뒤 뒤에서 새로 받는다. 진행 중 요청은 공유하고, 응답 배열은 복사해서 제공하며, 실패는 캐시하지 않는다. 토큰 변경·만료 또는 연결 해제 후에는 이전 목록을 재사용하지 않는다. 번역 시작과 완료 저장 때 원문 파일 전체를 다시 읽어 해시를 검증한다(시작 때는 모델 확인과 동시에).

번역 중에는 첫 번역 쪽이 보일 때까지 0.1초마다, 그 뒤에는 0.25초마다 진행을 묻는다. 스트리밍 응답은 쪽마다 첫 완성 문단을 바로 공개하고, 이후 문단은 0.3초씩 모아 공개한다.

`npm run bench:translation-start`는 모델 목록 응답 지연(MODELS_MS)만 흉내 낸 모의 모델로 번역, 다시 번역, 앱 재시작 후 다시 번역의 시작 대기를 잰다. 실제 계정·실제 논문의 시간이 아니다.

### 번역 요청 사항

두 가지가 있다. **저장소 요청 사항**은 저장소마다 `translationRules`(2,000자 이하, `library.json`, 동기화 레코드 `rules:vault`)로 두고 `저장소 관리 → 번역`에서만 고친다. 번역을 시작할 때 저장된 값을 메인 프로세스가 작업에 싣는다. **이번 번역 요청 사항**은 번역 창의 접힌 칸에 적고, 시작 요청의 `extraRules`(2,000자 이하)로 보낸다. 메인 프로세스가 저장소 요청 사항 뒤에 `이번 번역에만: …`으로 붙여 그 작업에만 싣고(합쳐서 4,200자 이하), 어디에도 저장하지 않아 작업이 끝나면 사라진다. 다시 시작한 작업(재시작 후 이어 번역 포함)에는 저장소 요청 사항만 실린다. 번역 창에서는 **참고 이미지**(용어집·문체 예시 등, PNG로 바꿔 최대 3장, 붙여 넣기 가능)도 이번 번역에만 붙일 수 있다. 메인 프로세스가 작업에만 싣고 저장하지 않으며, 문맥에는 이미지의 해시(`referenceImages`)와 `REFERENCE_IMAGES_NOTE`가 들어가 캐시 키가 이미지에 따라 바뀐다. 이미지 자체는 요청마다 각 연결의 형식(`imageMessage`: ChatGPT·OpenAI `input_image`, Claude `image`, Gemini `inlineData`, OpenAI 호환 `image_url`, Ollama `images`)으로 본문 옆에 보낸다. 이미지를 볼 수 없는 모델은 요청이 실패하므로 창에 그 점과 사용량 증가를 알린다. 번역 창은 저장소 요청 사항을 읽기 전용으로 보여 준다. 청크 문맥에 `userRules`와 `userRulesNote`(`translation-policy.cjs`의 `USER_RULES_NOTE`: 뜻·누락·형식 규칙을 바꾸지 않는 범위의 선호)로 들어간다. 공통 지시문은 그대로라 `PROMPT_VERSION`을 올리지 않았다. 청크 캐시 키에 문맥이 들어가므로 요청 사항을 바꾸면 새로 번역하고, 요청 사항이 없으면 문맥과 캐시가 이전과 같다. 이미 저장된 번역은 다시 번역해야 반영된다. 실제 모델이 요청 사항을 얼마나 따르는지는 모의 모델 시험으로 확인할 수 없다.

### 잘림 · 거절 · 큰 스캔본 (1.1.9)

- **잘린 답과 거절**. 출력 길이 한도에서 잘린 답(`APP_REPLY_CUT`: OpenAI·ChatGPT `max_output_tokens`, Claude `max_tokens`, Gemini `MAX_TOKENS`, 호환·로컬 `length`)과 내용 정책 거절(`APP_REPLY_REFUSED`: Claude `refusal`, Gemini의 STOP 아닌 끝, 호환 `content_filter`, ChatGPT `content_filter`)은 형식 오류(`APP_REPLY_INVALID`)와 같이 다룬다: 받은 문단은 쓰고 나머지를 절반씩, 다음에는 하나씩 다시 묻는다. 끝까지 안 되는 문단만 미번역으로 남고 나머지는 저장된다. 예전에는 잘림이 요청 한도(429)로 읽혀 같은 묶음을 세 번 보낸 뒤 실패했고 그 작업의 동시 요청이 1로 떨어졌다. 진짜 요청 한도로 1이 된 뒤에는 10번 연달아 답을 받을 때마다 하나씩 다시 늘린다(연결의 동시 요청 수까지). AI 요청(`withRetries`)도 잘림은 다시 보내지 않는다.
- **`$` 금액**. 줄 안의 `$…$` 수식은 TeX·Pandoc 규칙으로 읽는다: 여는 `$` 다음이 공백이나 숫자면, 닫는 `$` 앞이 공백이거나 다음이 숫자면 수식이 아니다(`mathSpans`). "cost $5 million … from $41,000 to $48,500"이 수식 자리표시자가 되어 영어로 남던 것을 고쳤다. 모델에 보내는 글이 바뀌는 것이라 그 문단의 청크 캐시 열쇠가 저절로 바뀌어 그 문단만 다시 요청한다(`PROMPT_VERSION`은 지침 문구가 바뀔 때 올리는 값이라 그대로 두었다. 올리면 바뀌지 않은 청크까지 모두 다시 번역한다). 이미 저장한 번역의 그 문단은 `다시 번역`해야 바뀐다.
- **같은 수식이 두 번**. 모델이 자리표시자를 빼먹고 수식을 그대로 썼을 때 받아들이는 것은, 답에 원래 있던 그 수식의 사본 수만큼이다(`restoreUnit`). 앞의 자리표시자를 되돌린 사본을 뒤의 것으로 착각해 하나를 말없이 잃던 것을 고쳤다.
- **번역 PDF 저장의 쪽 그림**. 쪽마다 저장 한도(140MB)의 몫을 먼저 정하고, PNG가 몫을 넘으면 JPEG(품질 0.9→0.5, 크기 100%→40%)로 몫 안에 맞춘다(`exportImages`, 검사는 PNG·JPEG를 받음). 스캔본이 모든 쪽을 그린 뒤 "PDF 저장용 페이지 이미지를 확인할 수 없습니다"로 실패하던 것을 고쳤다.
- **스캔본 번역의 쪽 그림**. 번역이 끝난 쪽의 그림은 바로 놓는다. 화면은 그림을 기다리는 쪽이 12개 이상이면 다음 그림을 보내기 전에 기다린다(`translation-backlog`, `PICTURES_AHEAD`). 느린 모델에서 200쪽이 591MB로 쌓이던 것을 막는다.
- **OCR 캐시**. 보관한 OCR 결과의 이름에 쪽 그림의 해시를 넣는다(`ocr.cjs read`). 쪽을 지우거나 옮겨 다시 저장한 스캔본(/ID가 그대로)에서 N쪽에 예전 N쪽의 글자가 쓰이지 않는다. 화면의 메모리 캐시도 /ID가 아니라 열린 문서마다 둔다.
- **이어 하기**. 이어 하기용 묶음 기록은 이번 작업의 묶음을 모두 두고(책 분량이면 2,000개를 넘는다), 그 밖의 예전 묶음만 상한(2,000)을 넘을 때 뺀다.
- **사용자 교정**. 교정은 그 문단 원문의 지문(공백을 접은 글의 해시)을 함께 둔다. 업데이트로 문단 나누기가 바뀌어 번호(`p{n}-b{i}`)가 달라져도 원문이 같은 문단(같은 쪽 먼저)에 붙고, 그런 문단이 없으면 다른 문단에 붙이지 않는다(`corrections.unplaced`). 지문이 없는 예전 교정은 예전처럼 번호로 붙는다.
- **세 단 이상의 쪽**. 문단 순서는 쪽 가운데를 기준으로 왼쪽 단·오른쪽 단만 나눴기 때문에, 세 단 쪽에서는 1·2단이 둘 다 "왼쪽"이 되어 섞인 순서(P01, P04, P02, P05 …)로 모델에 갔다. 이제 한 영역(쪽 너비의 55%를 넘는 줄 사이)에서 단 크기 블록(쪽 너비의 15–45%)의 왼쪽 끝을 모아(쪽 너비의 18% 안은 같은 단: 가운데 정렬 제목·들여 쓴 문단) 셋 이상이고 이웃한 단끼리 나란히 놓이면 단마다 위에서부터 읽는다(`paragraphs`의 `columnStarts`). 단 위에 옆에 아무것도 없는 줄(쪽 가운데 절반보다 좁은 제목·저자 줄)은 먼저 읽는다. 아래쪽에는 같은 규칙을 쓰지 않는다: 1단이 다른 단보다 길게 내려가도 1단 끝은 2단보다 먼저다. 두 단 쪽은 예전 규칙 그대로다. 번호(`p{n}-b{i}`)는 순서대로 매기므로 세 단 쪽의 번호가 바뀐다: 그 쪽의 청크는 다시 요청하고, 교정은 원문 지문으로 따라간다. 시험: `tests/three-column-smoke.cjs`(CSS 단으로 인쇄한 2·3·4단 쪽을 앱의 추출로 읽음).

## 번역 LLM 연결


현재 우선 구현은 **ChatGPT 최초 인증 후 앱 내부 번역**이다. 번역 결과 파일을 외부 서비스에서 가져오는 흐름은 기본 제품 동작에서 제거했다. 0.2.0 구현·검증 범위를 따른다.

### 공급자·연결 구조

| 연결 방식 | 공급자 | 인증 | 과금 | 상태 |
| --- | --- | --- | --- | --- |
| 1. 웹 계정 연결 | GPT | 공식 ChatGPT 인증(OAuth) | 사용자 ChatGPT 요금제 사용량 | 구현·모의 연동 검증 완료, 실계정 확인 필요 |
| 2. API 연결 | GPT · Claude · Gemini | 사용자가 발급한 API 키 | 각 공급자 API 사용량 과금(사용자 부담) | 구현·모의 서버 검증 완료, 실제 키 확인 필요 |
| 3. 로컬 연결 | Ollama(기본) · OpenAI 호환 서버 | 없음(서버 주소) | 없음 | 구현·모의 서버 검증 완료, 실제 모델 확인 필요 |

연결 공통 계층(`desktop/llm.cjs`)에 등록된 연결은 `gpt-web`(ChatGPT 계정), `local`(로컬 모델), `gpt-api`·`claude-api`·`gemini-api`(API 키)이다. 번역·AI 도우미·그림 설명의 모델 목록은 지금 쓸 수 있는 연결의 모델을 연결별로 묶어 한 목록에 보여 준다. 번역 기록·체크포인트·AI 결과에는 `connection`을 남기며, 값이 없는 기존 기록은 `gpt-web`으로 본다. 페이지 재번역은 다른 연결·모델로도 할 수 있다. 각 페이지에 번역한 연결·모델(`translatedBy`)을 기록하고(값이 없는 기존 페이지는 기록 전체의 연결·모델로 채움), 기록 전체의 `connection`·`model`은 가장 최근 작업의 것이다. 재번역 창은 그 페이지를 번역한 모델을 먼저 고르고 알려 준다.

웹 계정 연결은 GPT만 제공한다. Claude·Gemini는 아래 확인 결과에 따라 API 연결로만 제공한다. 연결 방식 사이에 자동 전환은 없다. 특히 웹 계정 한도 초과 시 API 과금으로 넘어가지 않는다.

남은 검증 단계: 실제 논문의 번역 품질·수식·표·그림·레이아웃과 계정·키별 사용 권한을 공급자마다 실제 자료로 확인한다.

### 로컬 연결

`desktop/local-llm.cjs`. 기본은 꺼져 있다. 설정(LLM 연결)에서 켜고 서버 종류·주소·문맥 길이를 저장한다. 설정은 `settings.json`의 `llm.local`에 둔다.

1. Ollama를 설치하고 실행한다.
2. 번역에 쓸 모델을 내려받는다. 예: `ollama pull qwen2.5:14b`. 그림 설명에는 비전 모델(예: `gemma3:12b`)이 필요하다.
3. 앱의 LLM 연결 설정에서 로컬 모델을 켜고, 연결 확인으로 응답과 모델 수를 본 뒤 저장한다.

- **Ollama(기본, `http://127.0.0.1:11434`)**: 전용 API(`/api/tags`, `/api/show`, `/api/chat`)를 쓴다. 요청마다 문맥 길이(`num_ctx`, 기본 16384)를 보낸다. Ollama 기본 문맥(4096)은 번역 요청 1건(지침·절 문맥·본문·번역 결과, 약 5~6천 토큰)보다 짧아 앞부분이 잘릴 수 있기 때문이다. 문맥이 길수록 메모리를 더 쓴다. 번역·AI 요청에는 JSON 응답(`format: json`)을 요청한다. 모델 정보(`/api/show`)의 `capabilities`에 `thinking`이 있는 모델(Qwen3 등)에는 설정의 `추론(생각) 사용`(`llm.local.think`, 기본 꺼짐)에 따라 `think: false` 또는 `think: true`를 보낸다. 기본으로 끄는 것은 느린 PC에서는 생각 출력만으로 요청 시간 제한을 넘길 수 있기 때문이다. 번역·AI 도우미·그림 설명 모두 같고, 생각 내용은 화면에 보이지 않는다. OpenAI 호환 서버에는 보내지 않으므로 그 설정은 서버에서 한다. `capabilities`로 임베딩 전용 모델을 목록에서 빼고, 그림 설명에는 `vision` 모델만 보여 준다.
- **OpenAI 호환(LM Studio, llama.cpp 등, 기본 `http://127.0.0.1:1234/v1`)**: `/models`, `/chat/completions` 스트리밍을 쓴다. 문맥 길이는 서버에서 16K 이상으로 설정해야 한다. 앱의 문맥 길이 값은 AI 도우미가 보낼 글자 수를 정하는 데만 쓴다.
- 로컬 서버는 대개 요청을 하나씩 처리하므로 번역 요청을 동시에 하나만 보내고, 요청 시간 제한 10분은 답이 시작되기까지의 대기(모델 적재, 프롬프트 읽기)에만 건다. 답이 흘러오는 동안은 3분(`QUIET_LIMIT`) 동안 아무것도 오지 않을 때만 멈춘다. 느린 PC에서 아직 쓰는 답을 끊지 않는다. AI 도우미가 보내는 논문 글자 수는 문맥 길이에 맞춰 줄인다(16384이면 약 33,000자, ChatGPT·클라우드 API는 400,000자).
- 응답이 문맥 길이에 걸려 잘리면 완료로 저장하지 않고 문맥 길이를 늘리라고 안내한다. 추론 모델이 앞에 붙이는 `<think>` 구간은 버린다.
- 이 PC 주소(localhost, 127.0.0.0/8, ::1)가 아니면 논문 텍스트가 그 서버로 전송된다는 확인(http는 암호화되지 않음)을 받은 뒤에만 쓴다. 주소를 바꾸면 다시 확인한다.
- 로컬 모델로 번역하는 동안에는 로컬 설정을 바꿀 수 없다.

### API 연결

`desktop/api-llm.cjs`. 설정(LLM 연결)의 API 연결에서 공급자별 키를 저장한다. 키 발급: OpenAI(platform.openai.com/api-keys), Claude Console(console.anthropic.com/settings/keys), Google AI Studio(aistudio.google.com/apikey). 키 발급 버튼은 이 세 주소만 연다.

- **과금**: 요청마다 키의 계정에 사용량 요금이 청구된다. 설정과 모델 선택 안내에 표시한다. 금액 추정은 하지 않는다(모델별 가격을 API로 받을 수 없음). 연결 사이 자동 전환은 없다.
- **키 보관**: 공급자가 키로 모델 목록을 돌려줄 때만 저장한다(잘못된 키·연결 실패는 저장하지 않음). OS 보안 저장소로 암호화해 `llm-keys.json`에 두고, 보안 저장소가 없으면 이번 실행에만 메모리에 둔다. 키는 main 밖으로 나가지 않으며 화면에는 끝 네 자리만 보인다. 삭제하면 그 연결의 진행 중 번역을 멈춘다.
- **OpenAI API**: ChatGPT 계정 연결과 같은 Responses API(`store: false`)에 키로 요청한다. 모델 목록은 채팅 모델만(오디오·이미지·임베딩·검열 등 제외) 최신순으로 보인다. 키 확인에 모델 목록을 쓰므로 제한 키(restricted key)는 Models 읽기와 Responses 쓰기 권한이 있어야 한다.
- **Claude API**: 공식 `@anthropic-ai/sdk`로 요청한다(재시도는 앱 규칙을 따름). 모델 목록의 출력 상한을 넘지 않게 `max_tokens`를 정하고(최대 32,000), 이미지 지원 모델만 그림 설명에 보인다. 서버 측 거절 대체(`fallbacks: "default"`, 베타 `server-side-fallback-2026-07-01`)를 받는 모델(Claude Fable 5.2·5.1·5, Mythos 5.2·5.1, Opus 5.5·5, Sonnet 5.5. 공식 문서 "Refusals and fallback" 기준, 거절 분류기가 있는 모델 중 Haiku 5.5만 서버 측 대체가 없다)은 이를 켠다(`api-llm.cjs`의 `CLAUDE_FALLBACK`, `tests/api-llm.test.cjs`). 설정의 모델 선택은 계정의 모델 목록을 그대로 보이므로, 새 모델이 나오면 이 목록을 공식 문서와 대조해 넣는다(빠지면 거절에서 멈출 뿐이고, 받지 않는 모델을 넣으면 요청이 실패한다). 안전 정책으로 거절되면 같은 요청을 다른 Claude 모델이 이어 처리하며 그 모델 요금으로 청구된다. 거절로 끝나면 완료로 저장하지 않는다.
- **Gemini API**: 키는 주소가 아닌 `x-goog-api-key` 헤더로 보낸다. `generateContent`를 지원하는 Gemini 모델만 보인다. 번역·AI 요청은 JSON 응답(`responseMimeType`)을 요청하고, 추론 부분(`thought`)은 버린다. 안전·인용 검사로 중단되면 이유와 함께 알린다. 무료 등급 키는 Google 약관에 따라 입력 내용이 서비스 개선에 쓰일 수 있어 설정과 안내에 표시한다.
- 동시 요청은 3개, 429(한도)를 받으면 1개로 줄이고 `retry-after`(Gemini는 `retryDelay`)를 최대 60초까지 따른다. 재시도를 기다리는 동안 공급자가 알려 준 원인을 화면에 보여 준다. 출력 길이 한도에서 잘린 응답은 완료로 저장하지 않는다.
- 재시도로 해결되지 않는 오류(키 거부, 모델 없음, 크레딧 부족, Gemini 일일 한도 소진·요금 등급에서 쓸 수 없는 모델(한도 0))는 첫 번째에서 번역 전체를 멈추고 원인을 보여 준다. 나머지 페이지를 같은 오류로 계속 보내지 않는다. 문제를 해결한 뒤 실패 부분 재시도로 이어서 번역한다.
- 이 저장소의 시험은 모의 서버로 요청·응답 형식을 확인한다(Gemini 형식은 공식 discovery 문서 revision 20261028 기준). 실제 키로 연결·번역·요금 청구는 공급자별로 확인해야 한다.

### 기타 API 공급자 (OpenAI 호환)

설정의 `API 연결`의 `기타 공급자 추가`에서 OpenAI Chat Completions API를 제공하는 공급자를 최대 5개 연결한다(`desktop/api-llm.cjs`의 `CompatibleAPI`).

- **공급자 고르기**: 미리 넣은 공급자(OpenRouter, DeepSeek, Mistral, Groq, Upstage Solar, xAI Grok, Together AI)를 고르거나 `직접 입력`으로 이름과 주소(보통 `…/v1`)를 적는다.
- **주소 규칙**: `https://`만 받는다. `http://`는 이 컴퓨터 주소(127.0.0.1·localhost)만 허용한다. 계정 정보나 검색어가 붙은 주소는 받지 않는다.
- **키 확인**: `GET /models`로 공급자가 키를 받아들인 경우에만 저장한다. 있는 공급자를 고칠 때 키를 비워 두면 저장된 키로 확인하는데, 주소의 출처(scheme·호스트·포트)가 바뀌면 저장된 키를 보내지 않고 다시 입력하게 한다(`llm-provider-save`, 스모크: `tests/api-llm-smoke.cjs`). 임베딩·음성·이미지 등 채팅이 아닌 모델은 모델 목록에서 뺀다.
- **요청 방식**: `POST /chat/completions`를 `stream:true`로 보낸다. 추론 모델의 `<think>` 부분은 버린다. `finish_reason: length`는 잘림 오류로, `content_filter`는 차단 안내로 처리한다. 429·5xx는 기존 재시도 규칙을 따른다.
- **저장**: 키는 다른 API 키와 같은 암호화 저장소(`llm-keys.json`)에, 공급자 목록은 `settings.json`의 `llm.providers`에 둔다.
- **화면**: 각 공급자는 별도 연결로 번역·AI·그림 설명의 모델 목록에 이름으로 나온다. 프리셋이면 `키 발급` 페이지를 연다. `공급자 삭제`는 키와 설정을 함께 지운다.
- **확인 범위**: 실제 공급자 서버로는 이 세션에서 확인하지 못했다(외부 API 접속 제한). 모의 서버로만 시험했다.

설정 창은 오른쪽 아래 모서리로 폭을 조절하고, 폭은 이 PC에 기억한다. `ChatGPT 계정`·`로컬 모델`·`API 연결`은 접는 섹션이다. 마지막으로 사용한 연결 방식의 섹션만 펼친 채 열리고, 각 섹션 제목 옆에 상태 한 줄이 보인다.

### ChatGPT 기본 경로

`번역 또는 나란히 → 최초 Continue with ChatGPT → 시스템 브라우저에서 로그인·모델 사용 권한 승인 → 앱 복귀 → 모델 선택·텍스트 전송 안내 확인 → GPT 번역 → 앱에서 읽기 → 필요할 때 PDF 저장`.

사용자 비밀번호를 앱에서 수집하지 않는다. 토큰은 OS 보안 저장소를 이용해 main에서 보관하고 renderer·HTML·자료 저장소·Git에 노출하지 않는다. 보안 저장소를 사용할 수 없으면 이번 실행에만 유지한다고 안내한다. 정상 세션은 재사용·갱신하며 필요할 때만 재인증한다.

로그인 신원과 ChatGPT 앱 사용량 권한을 구분한다. 앱 지원 자격·사용자 요금제·모델·한도 조건을 만족해야 한다. 계정이나 한도가 지원되지 않으면 원인을 표시하며 일반 API 결제로 자동 전환하지 않는다.

### Claude·Gemini 웹 계정 연결 확인 결과 (2026-10)

두 공급자 모두 ChatGPT처럼 사용자 구독 계정 로그인으로 외부 앱의 모델 호출을 허용하는 공식 경로가 없다. API 연결로만 지원한다.

- **Claude**: 공식 도움말은 구독(Free·Pro·Max) 사용량을 Anthropic 자체 앱용으로 규정하고, 타사 도구와 타사 제품 개발자에게 Console API 키 또는 지원 클라우드 인증을 안내한다. 타사 트래픽을 구독 한도로 우회하는 사용은 금지된다. 재량 예외(사용 크레딧을 켠 유료 구독자의 일부 타사 도구 사용)는 크레딧으로 과금될 수 있으며 일반 앱이 신청해 쓰는 공개 로그인이 아니다. 2026년 Claude Code OAuth 토큰의 타사 사용 차단·금지가 보도됐다.
- **Gemini**: Google OAuth는 개발자 Cloud 프로젝트(쿼터 프로젝트·결제 계정) 기준으로 동작하며, Google AI Pro·Ultra 구독 사용량을 타사 앱 호출에 쓰는 공식 경로는 없다. Gemini CLI OAuth 토큰의 타사 재사용은 2026년부터 정책 위반으로 단속됐다. 타사 도구에서 Gemini API 키 사용은 약관 준수 범위에서 허용된다.
- 비공식 토큰 재사용·구독 로그인 모방은 사용자 계정 정지 위험이 있어 구현하지 않는다. 공급자 정책이 바뀌면 공식 문서로 다시 확인한 뒤 이 절을 갱신한다.
- 근거 등급: Claude는 공식 도움말 확인, 시기별 경과는 보도 자료. Gemini는 공식 개발자 포럼 답변과 공개 이슈·개발자 자료 중심이며 Google 공식 OAuth 문서 재확인이 필요하다. Drive OAuth는 LLM 인증과 별도다.

### 검증과 출처

현재 인증·갱신·SSE 프로토콜은 서명된 시험 토큰과 모의 응답으로 검증했다. 실제 계정의 로그인·등록·사용량 차감과 실제 번역 품질은 미검증이다. 구체적인 완료 기준은 CR-002와 구현 명세를 따른다.

- [ChatGPT 공식 인증](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
- [ChatGPT 모델 및 호출](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)
- [Claude 공식 타사 인증 안내](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account)
- [Gemini API OAuth](https://ai.google.dev/gemini-api/docs/oauth)
- [Gemini CLI 서비스 공지(타사 OAuth 사용 단속)](https://github.com/google-gemini/gemini-cli/discussions/22970)
- [Google AI 개발자 포럼: 타사 도구의 API 키 사용](https://discuss.ai.google.dev/t/inquiry-regarding-gemini-api-limits-fixed-subscriptions-third-party-integration-and-estimated-daily-costs/176212)

## 논문 항목과 저장 형식


파일 추가만으로 논문 항목을 자동 생성한다. 논문별 폴더를 사용자가 따로 만들 필요는 없다. 라이브러리에는 논문당 한 행을 표시하고, 파일 탐색 트리는 실제 폴더와 첨부 PDF를 보여준다.

### 연결 단위

| 데이터 | 연결 기준 | 동작 |
| --- | --- | --- |
| 제목·저자·연도·학술지·DOI | 논문 ID | 서지 탭 또는 논문 정보에서 편집 |
| 태그·읽기 상태·즐겨찾기 | 논문 ID | 여러 첨부파일에서 공통으로 사용 |
| 메모·요약 | 논문 ID | 첨부파일이나 대표 원문을 바꿔도 유지 |
| 첨부 PDF | 논문 ID + 첨부파일 ID | 원문·다른 버전·보충자료·번역 PDF 구분 |
| 페이지 주석 | 논문 ID + 첨부파일 ID + 원문 SHA-256 + 페이지 | 다른 파일에 섞이지 않으며 원문 변경 시 위치 확인 표시 |
| 생성 번역 | 첨부파일 ID에 연결된 캐시 + 원문 SHA-256 | 파일별 결과를 분리하고 모델·언어·번역 지침 버전을 기록 |
| 컬렉션 | 논문 ID 목록에 해당하는 멤버십 | 한 논문을 여러 컬렉션에 넣어도 파일을 복제하지 않음 |

PDF의 실제 경로는 첨부파일 속성이다. 파일명·폴더 위치와 논문 ID를 구분한다. 대표 원문 지정은 파일 이동이나 파일 교체가 아니라 대표 첨부 ID 변경이다.

### 화면

- **파일 추가**: 선택한 실제 폴더로 PDF를 추가하고 새 논문 항목을 만든다.
- **폴더로 옮기기(왼쪽 사이드바)**: 파일 트리의 PDF를 다른 폴더(맨 위 저장소 포함)로 끌어다 놓으면 실제 파일이 그 폴더로 옮겨진다(이름 유지, 옮기기 전 메타데이터 백업). 목록의 논문(체크한 여러 개 포함)을 폴더로 끌어다 놓으면 각 논문의 대표 원문이 옮겨진다. 끝나면 알림의 `되돌리기`로 원래 폴더로 돌린다. 같은 이름이 이미 있거나 번역 중이면 옮기지 않고 이유를 보여 준다. 사이드바 아이콘은 저장소를 상자, 폴더를 폴더, 즐겨찾기를 목록과 같은 별로 구분하고, 폴더 펼침 표시는 섹션 제목과 같은 삼각형이다.
- **변경할 때 저장소를 다시 읽지 않는다**(`storage.cjs`의 `scan`·`fileThere`·`createFolder`·`renameFolder`·`backups`). 기록된 PDF가 제자리에 있는지는 폴더에 한 번 물어 본다(`fileThere`: 링크가 아닌 일반 파일). 전에는 저장소를 읽을 때마다, 그리고 새 폴더·폴더 이름 바꾸기마다 모든 PDF를 열어 머리를 읽고 폴더 경로를 다시 확인했다(PDF 92개에 파일 작업 약 470번). 파일 열기가 느린 디스크(백신, 동기화 폴더)에서는 몇 초의 멈춤이 되었다. PDF인지는 읽는 곳(`resolveFile`)에서 확인한다. 새 폴더는 목록에 넣기만 하고, 이름을 바꾼 폴더는 목록과 지문 캐시에서 경로만 바꾼다(전체 다시 훑기·다시 해시 없음). 읽을 수 없는 백업(저장소를 git에 둘 때 충돌 표시가 남은 파일)은 한 번 읽고 기억한다: 변경마다 다시 읽어 파싱하고 있었다.
- **목록은 처음 200개만 그린다**(`renderer.js`의 `listRows`, `library.js`의 `more-rows`). 자료 2,000편인 저장소에서 변경·클릭·폴더 열기마다 2,000행을 다시 그려 한 번에 0.15~0.4초가 걸렸다(목록 HTML 1.5MB). 목록이 바뀌면(폴더, 검색, 거르기, 정렬) 다시 200개부터 그리고, 끝에 가까이 스크롤하거나 `더 보기`를 누르면 200개씩 더 그린다. 개수 표시와 `전체 선택`은 그리지 않은 것까지 모두를 센다. Shift로 범위를 고르는 것과 End 키는 그려진 행까지다.
- **끌어 놓을 자리의 표시**(`renderer.js`의 `dropZone`·dragover, `library.js`의 `dropTarget`, `style.css`의 `.pdf-drop-overlay`·`.pdf-drop-hint`): 끌어 놓으면 들어갈 **한 곳만** 표시한다(놓을 수 있는 모든 줄에 점선을 두르지 않는다). 폴더 줄은 연한 바탕과 가는 테두리로 표시하고(`drop-target`, 바깥 파일은 `file-drop-target`), 트리의 파일 위에서는 그 파일이 든 폴더 줄이 표시된다. 바깥에서 PDF를 끌어 올 때 목록·첨부 영역은 점선 틀과 가운데 안내 한 줄로 표시하되 아래 내용이 비쳐 보이고, 폴더 줄에서는 줄이 좁아 안내를 줄 **옆**에 한 줄로 띄운다(`.beside`). 높이 160px·너비 300px보다 작은 영역(열람 화면의 첨부 목록)은 카드 없이 틀이 영역을 덮고 글만 놓는다(`.compact`).
- **트리의 선택 표시**(`style.css`, 여러 개는 `library.css`의 `.multi-selected`): 고른 파일은 하나든 Ctrl·Shift로 여럿이든 연한 바탕(왼쪽 강조선 없음), 폴더만 고른 때는 폴더 줄에 연한 바탕. 파일을 고른 동안 그 폴더 줄은 같은 바탕을 쓰지 않고 강조색·굵은 글씨만 남긴다(파일과 폴더가 똑같이 칠해져 무엇을 골랐는지 흐려졌다).
- **첨부파일**: 첨부마다 한 줄(이름 · 역할 · 대표 원문)이며 줄을 누르면 연다. 파일이 없으면 줄에 `다시 연결`이 보인다. 그 밖의 작업은 줄의 `⋯` 메뉴에 있다: `대표 원문으로 지정`, `이동·이름 바꾸기…`, 대표 원문의 `파일 이름 정리 (저자_연도_제목)`, `첨부 제거…`. 머리글의 `+ PDF 첨부`로 다른 버전·보충자료·번역 PDF를 더한다. 논문 항목 전체에 대한 작업(`기존 논문 항목과 병합…`, `휴지통으로 이동…`)은 첨부 목록이 아니라 논문 제목 옆 `⋯`에 있다.
- **서지정보 자동 채우기**: 빈 칸만 채우고 입력한 값은 바꾸지 않는다(파일 이름 그대로인 제목은 빈 칸으로 본다). 새 PDF를 추가할 때, 그리고 저장소를 열 때 저자·연도가 비었거나 제목이 파일 이름인 항목마다 이 컴퓨터에서 한 번씩 백그라운드로 채운다(저장소 관리에서 끔). 찾는 순서는 다음과 같다.
  1. PDF의 DOI: XMP(prism:doi 등)·문서 정보(Subject 등)·첫 쪽의 doi.org 링크·첫 3쪽 본문. arXiv 번호(arXiv:2101.01234)는 DOI 10.48550/arXiv.… 로 본다. Crossref에서 찾고, 없으면 DataCite(arXiv·Zenodo 등)에서 찾는다.
  2. DOI가 없으면 PDF 제목(문서 정보의 제목, 없으면 첫 쪽에서 가장 큰 글자)과 첫 저자로 Crossref를 검색해, 제목이 거의 같고(단어 기준 일치도 0.9 이상) 연도가 1년 이내일 때만 받아들인다.
  3. 그래도 없으면 PDF 메타데이터에 적힌 제목·저자·출판 연도만 넣는다(프로그램·파일 이름 같은 값은 버린다). 첫 쪽 글자 배치로 짐작한 제목은 검색에만 쓰고 기록에 넣지 않는다.
  밖으로 보내는 것은 DOI, 또는 제목과 첫 저자뿐이다. 네트워크 오류가 나면 남은 항목은 다음에 저장소를 열 때 다시 시도한다. 조회 서비스가 너무 잦다고 답하면(429) 서비스가 말한 시간(2~15초)을 기다려 한 번 더 묻고, 그래도 거절되면 같은 방식으로 남은 항목을 미룬다. 논문 정보의 `자동 채우기`와 일괄 편집 막대의 `자동 채우기`로 손으로 다시 찾을 수 있다. 제목 검색으로 채운 항목은 알림에서 확인을 권한다.
- **서지 탭 → 편집**: 제목·저자·연도·학술지/학회·DOI를 저장한다. 제목 수정으로 실제 파일명을 변경하지 않는다. 검색은 서지정보와 모든 첨부파일 이름·위치 및 태그를 대상으로 한다.
- **컬렉션(선택 기능)**: 처음에는 꺼져 있고, 위쪽 막대의 `작업` 옆 컬렉션 버튼으로 켜고 끈다(사용자 설정에 기억). 끄면 사이드바·논문 정보·일괄 편집·저장소 관리의 컬렉션 표시가 모두 사라지지만 만든 컬렉션과 각 논문의 지정은 그대로 보관되어, 다시 켜면 돌아온다. 켜면 오른쪽 패널(라이브러리 논문 정보와 리더 패널) 맨 아래에, 왼쪽의 저장소 관리·설정처럼 고정된 `컬렉션` 줄이 생긴다. 이 줄에는 논문이 들어 있는 컬렉션만 칩으로 보이고, `×`로 바로 뺀다. `지정`을 누르면 위로 선택 창이 열린다. 창에는 검색칸, 모든 컬렉션(하위 컬렉션은 들여쓰기, 들어 있는 것은 ✓)이 있고, 누르면 바로 넣거나 뺀다(저장 버튼 없음). 맨 아래 입력칸에 새 이름을 쓰고 Enter를 누르면 최상위 컬렉션을 만들고 바로 넣는다(같은 이름이 있으면 그 컬렉션에 넣는다). 컬렉션이 많아도 패널이 길어지지 않는다. 목록의 논문을 왼쪽 컬렉션으로 끌어다 놓아도 넣을 수 있고, 체크한 논문을 끌면 체크한 논문 전체가 들어간다. 하위 컬렉션은 왼쪽 `+`로 만든다. 컬렉션은 실제 폴더를 만들지 않는다. 왼쪽 사이드바와 위쪽 막대에서 컬렉션은 저장소(폴더)와 구별되는 겹친 층 모양 아이콘으로 표시한다. 유료 판에서만 쓰게 될 경우를 위해 기능의 사용 가능 여부는 `desktop/features.cjs` 한 곳에서 정한다(기능별 등급 `tier`; 지금은 `free`). 사용할 수 없는 기능은 켤 수 없고, 메인 프로세스가 컬렉션을 바꾸는 요청(만들기·이름 변경·이동·넣기/빼기)을 거부한다.
- **태그**: 저장소 전체 목록으로 관리한다. 왼쪽 `+`로 만들고, 태그 메뉴(⋯·우클릭)에서 색·이름 변경(같은 이름이면 합치기)·삭제(영향 논문 수 안내, 되돌리기)를 한다. 논문을 태그로 끌어다 놓거나 `태그 지정` 창(일부 표시)으로 붙이고, 논문 정보의 태그 입력칸(칩 위)에서도 추가·제거한다. 논문 옆 칩의 이름을 눌러도 같은 태그 메뉴가 열린다. 태그 메뉴는 필기 도구의 색 패널(`inkSwatchPanelHtml`)을 그대로 쓰고(팔레트 두 줄·쓰는 색과 색상환), 그 아래에 `색 없음`·이름 변경·삭제를 둔다. 팔레트 밖의 색은 필기 도구처럼 색상환(시스템 색 고르기 창, RGB·HSL·HEX 전환)으로 고른다. `새 태그` 창의 색도 같은 패널(`tagSwatches`)이다. 태그를 눌러 그 자료만 볼 때는 위 줄 왼쪽(읽기 화면의 `라이브러리` 자리)에 `← 뒤로`가 생겨 태그를 누르기 전 목록(폴더·저장 검색·전체 자료)으로 돌아간다(`tagBack`). 태그를 바꾸면 태그가 보이는 곳(사이드바·논문 옆 편집기·목록)만 다시 그려(`applyTagSnapshot`) 읽던 쪽·패널·목록의 위치가 그대로다. 검증: `tests/tag-edit-smoke.cjs`(`npm run test:library`). 상세는 태그 관리 6절.
- **필터 줄**: 맨 앞 `전체 선택` 체크박스, 가운데 읽기 상태 필터, 끝에 `PDF 본문 검색` 스위치와 정렬. `전체 선택`은 지금 목록에 보이는 자료(폴더·검색·필터가 걸린 결과)를 모두 선택하거나 푼다. 일부만 선택돼 있으면 반쯤 채워진 상태로 보인다(`syncSelectAll`). 목록에서 Ctrl+A도 같은 동작이다. 선택 막대에는 `전체 선택`을 두지 않는다(같은 기능이 바로 위에 있다). 선택이 없을 때 막대 자리를 지키는 빈 요소(`.batch-bar[hidden]`)는 보이지 않아야 한다.
- **검색(Ctrl+K)이 보는 것**: 서지(제목·저자·연도·학술지·DOI·파일 이름·폴더·태그), 메모·요약, 주석, 그리고 PDF 위 텍스트 상자의 글과 노트북의 제목·텍스트 상자·출처 카드 인용문이다. PDF 본문은 `PDF 본문 검색` 스위치로 따로 찾는다.
- **검색 결과로 쪽 열기**(1.1.9). 주석·텍스트 상자 결과는 그 논문을 다시 열 때가 많은데, 원문 칸이 먼저 생기고 쪽들은 그 뒤에 놓이며, pdf.js는 처음 배율을 정할 때 문서를 한 번 더 첫 쪽에 둔다. 예전에는 칸이 보이자마자 쪽으로 가서, 쪽이 아직 없으면 아무 데도 가지 않았다: 1쪽에 머물고 그 쪽은 그려지지 않아 텍스트 상자의 깜박임도 없었다(`search-smoke`가 가끔 실패하던 까닭). 이제 그 쪽의 자리가 생긴 뒤 가고, 쪽이 그려질 때까지 다른 쪽에 가 있으면 다시 간다(`library.js`의 `goToPageDrawn`, 8초까지).
  - 텍스트 상자와 노트북 글은 `library.json`이 아니라 필기·노트북 파일에 있다. 그래서 main의 `desktop/content-index.cjs`가 자료별 조각(종류·첨부·면·쪽·상자 id·글, 노트북은 쪽·항목·높이)을 만들어 화면에 준다.
  - 화면은 저장소를 그린 뒤 전체를 한 번 받는다(`content-parts`). 필기(`ink-apply`)나 노트북 저장·삭제·되살리기 뒤에는 main이 그 자료(노트북은 전체)의 조각을 0.3초 모아 다시 보낸다. 노트북 새 창에서 고친 것도 같다.
  - 조각은 이 PC의 캐시(`userData/content-index/<저장소 id>.json`)에 파일별로 두고, 파일의 크기·수정 시각이 바뀐 것만 다시 읽는다. 동기화·보내기·백업 대상이 아니다.
  - 휴지통의 자료·첨부·노트북, 지운 텍스트 상자, 원문이 바뀌어 보이지 않는 상자는 들어가지 않는다. 손글씨 획과 하이라이트 인용문(PDF 본문과 겹침)도 넣지 않는다.
  - 찾기는 지금처럼 대소문자를 가리지 않는 문구 부분 일치다. 색인과 검색어를 모두 NFC로 맞춰 자모가 나뉜 한글도 찾는다(`searchText`).
  - **찾은 곳**(`library.js`의 `contentHits`·`contentHitsHtml`): 검색어가 있으면 자료 줄 아래에 그 자료에서 찾은 곳을 보인다. 메모(제목 포함)·요약 섹션·주석·텍스트 상자·노트북 글마다 종류와 쪽(`메모 · 제목`, `주석 3쪽`, `텍스트 상자 5쪽`, `번역 5쪽 텍스트 상자`, `노트북 ‘이름’ 2쪽`)과 찾은 글 앞 30자·뒤 50자를 보이고 찾은 글에 `<mark>`를 둔다. 처음 3곳만 보이고 `외 n곳`으로 나머지를 펼친다(`접기`). 서지에서만 찾았으면 줄이 없다. PDF 본문에서 찾은 것은 지금처럼 `PDF 본문 검색`의 줄이다.
  - **그 자리로**(`openContentHit`): 찾은 곳을 누르면 그 자료를 연다.
    - 메모·요약: 메모(요약) 탭에서 그 카드를 펼치고, 편집기에서 찾은 글을 고른다.
    - 주석: 주석 탭의 그 카드와 원문의 그 쪽.
    - 텍스트 상자: 원문(번역 면의 상자는 번역 보기)의 그 쪽으로 가서 상자를 1.8초 테두리로 보인다(`appInk.flashTextBox`). 지금 보이는 번역이 아닌 번역 판의 상자는 쪽만 보이고 그렇게 알린다.
    - 노트북: 노트북 보기에서 그 노트북·그 쪽·그 상자로 간다(화이트보드는 그 높이). 스크롤은 그 칸 안에서만 한다(`nbShowPage`·`scrollWithin`).
  - **읽는 화면의 `원문 검색`**은 PDF 본문 글자만 찾는다. 텍스트 상자는 넣지 않았다(PDF.js의 찾기 결과와 섞어 다음·이전을 오가게 하는 일이 커서 따로 둔다).
  - 검증: `tests/content-index.test.cjs`, `tests/search-smoke.cjs`(`npm run test:search`).
    - 두 자료의 메모·주석·텍스트 상자·노트북 글을 찾고, 찾은 곳 줄과 그 자리로 가기를 본다. 고친 직후, 다시 시작 뒤, 휴지통, 영어 800px도 본다.
    - 300편 저장소(텍스트 상자 100, 노트북 50)를 열 때 목록과 검색 조각이 `SEARCH_OPEN_MS`(기본 3초) 안에 온다. 이 PC에서는 목록 약 0.33초로 이 기능 전과 같았고, 검색 조각은 약 0.7초였다.
- **선택 막대**(`library.js`의 `batchBar`): 목록에서 자료를 체크하면 목록 위에 뜬다. `N개 선택`·`선택 해제` 다음에 묶음별로 놓는다: 파일(폴더로 이동, 파일 이름 정리) · 분류(태그 지정, 읽기 상태, 컬렉션에 추가) · 서지(자동 채우기, 인용 복사, 내보내기) · AI(AI 비교), 맨 끝에 `삭제…`. 다른 스크립트는 `<!--batch-file-->`·`<!--batch-ai-->` 자리에 버튼을 넣는다. 막대는 목록이 스크롤돼도 목록 영역 맨 위에 붙어 있고(`position:sticky`, 스크롤 영역은 `.library`. 위 여백 `--library-pad`만큼 올라가 영역 위쪽 가장자리에 닿으므로 처음 위치에서는 위의 필터 줄을 가리지 않고 스크롤 중에는 막대 위로 목록이 비치지 않는다), 폭이 좁아 줄이 넘어가면 둘째 줄부터도 첫 버튼 아래에서 시작한다(개수 | 버튼들 | 삭제의 세 칸). 색은 테마 변수(`--surface`·`--line`·`--ink`)만 써서 어두운 모드를 따른다. `삭제…`는 `휴지통으로 이동`(목록에서 숨김, PDF와 기록 유지, 저장소 관리에서 복구)과 `파일까지 삭제`(PDF와 기록 삭제, 복구 불가) 중에서 고르며, 한 항목이 실패해도 나머지는 이어서 처리하고 결과를 알린다(`removeSelected`). 검증: `npm run test:multi-select`.
- **읽기 상태**: 라이브러리에서는 논문 정보 위쪽의 `읽기 전 · 읽는 중 · 완독` 버튼으로 바꾼다(←/→로도 이동). 리더에서는 PDF 도구 줄(`목록`·필기 도구가 있는 줄)의 오른쪽 끝에 있다. 창 폭에 따라 다음 순서로 바뀐다: ① 한 줄에 다 들어가면 필기 도구 뒤 오른쪽 끝에 세 버튼, ② 조금 모자라면 현재 상태 하나만 보이는 버튼(누르면 세 상태 메뉴, ↑/↓·Enter·Esc), ③ 필기 도구가 어차피 두 줄로 내려갈 만큼 좁으면 첫 줄 `목록` 오른쪽에 세 버튼, ④ 그것도 모자라면 그 자리에 버튼 하나. 줄의 실제 폭과 필기 도구의 폭(추가한 색 포함)을 재서 고르므로 사이드바를 열고 닫아도 맞춰진다. 목록의 상태 표시를 누르면 논문을 열지 않고 다음 상태로 바뀐다(읽기 전 → 읽는 중 → 완독 → 읽기 전). 여러 논문은 체크 후 일괄 편집 막대의 `읽기 상태…`로 바꾼다.
- **주석 탭**: 현재 첨부파일에 페이지·인용문·주석을 기록한다. 파일을 다시 확인할 때 해시가 달라졌으면 위치 확인이 필요하다고 표시한다.
- **중복 자료 후보**: 현재 PDF 해시 또는 정규화한 DOI가 일치하는 논문을 제안한다. 자동 병합하지 않는다. 유지할 논문을 선택하고 병합 버튼을 눌러 반영한다.
- **기존 논문 항목과 병합**: 이미 각각 등록된 버전·보충자료 등은 논문 제목 옆 `⋯`의 `기존 논문 항목과 병합…`에서 항목을 직접 선택해 묶을 수 있다.

현재 첨부파일은 PDF만 지원한다. 페이지 주석은 인용문을 입력해 저장하는 방식이며 PDF 내 텍스트 선택·좌표 하이라이트 편집기는 후속 범위다. 서지정보 자동 조회·자동 DOI 추출, 빈 서지 항목 생성, 컬렉션 계층 구조는 이번 구현에 포함하지 않는다. 생성 번역은 한국어를 대상으로 하고 각 파일의 최신 완료 결과를 보관한다. 모델별 번역 이력 선택 UI와 자동 원문 버전 보관은 별도 범위다.

### 저장 형식 2

`.betanote/library.json`에 논문·첨부파일·컬렉션·주석을 저장한다. 메모·요약은 기존 논문 ID 키를 그대로 사용한다.

```json
{
  "version": 2,
  "id": "vault-id",
  "papers": [{
    "id": 42,
    "title": "논문 제목",
    "authors": "저자",
    "year": "2026",
    "journal": "학술지",
    "doi": "10.example/paper",
    "tags": ["연구"],
    "collectionIds": ["collection-id"],
    "primaryAttachmentId": "attachment-id",
    "attachments": [{
      "id": "attachment-id",
      "path": "연구/paper.pdf",
      "name": "paper.pdf",
      "role": "original",
      "sourceHash": "sha256",
      "cacheOwnerId": 42,
      "cacheKey": ""
    }]
  }],
  "notes": {"42-메모": "공통 메모"},
  "collections": [{"id": "collection-id", "name": "연구 주제"}],
  "annotations": [{
    "id": "annotation-id",
    "paperId": 42,
    "attachmentId": "attachment-id",
    "page": 1,
    "quote": "원문 인용",
    "body": "페이지 주석",
    "sourceHash": "sha256",
    "createdAt": "ISO timestamp",
    "kind": "figure | explain (선택)",
    "title": "카드 제목 (선택)",
    "model": "AI 모델 (선택)",
    "figure": {"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.4}
  }]
}
```

기록은 세 가지로 나눈다. **주석**은 본문의 자리(쪽·인용·그림 상자)에 연결된 기록이고, **메모**는 자료에 딸린 독립 기록이며, **요약**은 자료 전체에 대한 정리다. 주석 탭에는 일반 주석, 그림 설명(`kind: "figure"`, `figure`는 쪽 크기에 대한 비율 상자), AI 선택 설명(`kind: "explain"`, 선택한 문장이 `quote`)이 함께 쪽 순서로 보인다. 주석 카드는 메모 카드와 같다: 닫힌 카드는 쪽·제목·한 줄(첫 그림은 작은 그림), 누르면 제목 칸과 라이브 Markdown 편집기로 펼쳐지고, 입력이 멈추면 `editAnnotation`(`body`·`title`)으로 저장한다. 비운 본문은 저장하지 않는다(지우려면 휴지통). 그림 설명 주석은 원문의 그림 상자 오른쪽 위에 그림 핀을 두고, 핀을 누르면 주석 탭에서 그 카드가 열린다. 메모 핀(`#pin`)과 핀으로 메모를 만드는 방식은 메모 그대로다.

그림 설명은 예전에 메모(`notes`의 `[그림 설명 · …]` 머리 줄과 `#figure`)였다. 저장소를 열 때 `migrateFigureMemos`가 백업을 만든 뒤 그런 메모를 그림 설명 주석으로 옮기고 메모 키(`#title`·`#figure`·`#pin` 포함)를 지운다. 자료·파일을 찾을 수 없는 메모는 메모로 남는다. 노트북에 넣어 둔 그림 설명 메모는 노트북에 저장된 사본으로 보인다. AI 선택 설명도 예전 결과(`.betanote/ai`)는 그 자료를 열 때 원문이 같으면 주석으로 옮기고 AI 기록에서 지운다.

메모 옆 키는 `notes`에 함께 둔다(메모 목록에는 `#`가 든 키가 나오지 않는다). `<메모 키>#title`은 제목, `#figure`는 그림 설명 메모의 그림 상자, `#pin`은 메모 핀이다. 원문 쪽이면 `{"attachmentId","page","x","y"}`, 노트북 페이지면 `{"notebookId","pageId","x","y"}`이다(x·y는 쪽 너비·높이에 대한 비율). 메모는 원문·노트북을 나누지 않으며, 핀은 메모마다 하나다. 핀 없이 먼저 쓴 메모에도 나중에 핀을 꽂을 수 있다. 핀은 끌어서 옮긴다: 같은 쪽 안에서, 또는 같은 파일의 다른 쪽·같은 노트북의 다른 페이지 위에 놓으면 그 쪽으로 옮겨진다(`ink.js`; 끄는 동안 창 위에 핀의 사본이 포인터를 따라가고, 쪽 영역의 위아래 끝 가까이에서는 화면이 스크롤된다. 쪽 밖에 놓으면 원래 쪽의 가장 가까운 자리). 원문과 노트북 사이는 끌어 옮기지 않고 핀을 뺐다가 다시 꽂는다. `#made`는 자료의 첫 메모(`<id>-메모`, 키에 시각이 없다)를 만든 시각(밀리초)이며, 그 뒤 메모의 생성일은 키의 시각에서 읽는다(`memoMade`). Ctrl+7 메모 도구는 원문이나 노트북 페이지를 누른 자리에 새 메모의 핀을 꽂는다(제목은 원문 `N쪽 메모`, 노트북 `<노트북 제목> N쪽 메모`). 메모 도구의 핀 단추는 핀이 없으면 원문이나 노트북 페이지에서 누른 곳에 꽂고, 있으면 뺀다. 그림 설명 메모는 그림 핀이 그 메모의 핀이라 핀 단추를 두지 않는다. 메모 카드 머리에는 이동 아이콘이 하나 있다. 그림 설명·AI 설명 메모는 그림·AI 아이콘으로 그 메모가 나온 원문 쪽으로 간다. 핀이 있는 메모는 링크 아이콘으로 그 핀에 간다. 원문 핀이면 그 파일과 쪽을 열고, 번역 보기에서는 원문이 보이는 보기(번역이 있으면 동시보기)로 바꾼다. 노트북 핀이면 노트북 보기에서 그 노트북과 쪽을 연다. 핀이 화면 가운데 오게 하고, 반짝이는 효과는 두지 않는다(`goToMemoPin`, `nbGoToPin`). 메모를 지우면 옆 키도 함께 지운다. 자료를 병합할 때 겹치는 메모 본문은 이어 붙이고, 옆 키는 값이 하나뿐이므로 병합 대상의 값을 유지한다.

도구 줄은 `그림 설명` · `주석 추가` · `메모 추가` 순서다. `메모 추가`(맨 오른쪽, `data-action="memo-pin-new"`, 아이콘은 메모 카드의 핀 단추와 같은 메모 핀)는 새 메모의 핀을 기다리게 한다(`inkArmMemoPin('')`).
- 기다리는 동안 단추가 눌린 모양이고, 쪽 위 커서는 십자이며, 안내가 뜬다. 다시 누르거나 Esc를 누르면 그만 기다린다.
- 메모는 원문이나 노트북 쪽을 누를 때 비로소 만들어진다. 그 자리에 핀이 꽂히고, 메모 탭에서 열려 본문에 커서가 놓인다(패널이 닫혀 있으면 연다). 그래서 Esc로 그만두면 빈 메모가 남지 않는다.
- 핀을 기다리는 동안 노트북 쪽을 누른 경우도 받는다(`inkPinPlace`가 노트북 쪽의 좌표를 메모 도구처럼 계산). 예전에는 원문 쪽만 받아, 메모 카드의 핀 단추로 기다리다 노트북 쪽을 눌러도 아무 일이 없었다.
- 도구 줄이 좁아지면 `그림 설명`·`주석 추가`와 함께 아이콘만 남는다(`.reader-annotate`).
- 원문·번역·노트북 새 창에는 두지 않는다. 그 창들은 메모를 고치지 않는다.
- 검증: `tests/memo-add-smoke.cjs`(`npm run test:memo`).

오른쪽 사이드바의 탭은 `서지 · 첨부 · AI · 주석 · 메모 · 태그` 순서다(`AI` 탭의 저장 값은 `요약`). 메모가 없는 자료의 메모 탭은 비어 있다: 첫 메모 키(`<id>-메모`)는 제목이나 본문이 있거나 지금 쓰는 중일 때만 목록에 나오고, 메모가 하나도 없을 때 `새 메모`는 이 첫 메모 키에 쓴다(AI 결과 채택·주석 모아 보기도 이 키에 쓴다).

자료의 메모 순서는 `<자료 id>-메모#order`(메모 키의 JSON 배열)에 둔다. 메모를 끌어 옮기면 이 순서가 저장되고 보기가 `직접 정렬`이 된다. 메모 머리의 순서 목록(`직접 정렬`·`페이지순`·`작성일순`)은 이 PC의 보기 설정(`localStorage`의 `app-memo-sort`)이다. 페이지순은 원문 핀, 그림 상자(`#figure`), 첫 줄의 쪽 번호 순으로 쪽을 읽고, 쪽이 없는 메모는 끝에 둔다. 작성일은 메모 키의 시각이며 첫 메모(`<id>-메모`)는 가장 오래된 것으로 친다.

노트북 항목은 `text`·`image`·`source`에 더해 `memo`(`{"key","title","text"}`)가 있다. 메모 넣기로 페이지에 넣은 메모는 핀이 아니라 메모 탭과 같은 카드로 보인다. 닫힌 카드는 제목과 한 줄(첫 그림은 작은 그림)이고, 누르면 그 자리에서 펼쳐져 메모의 라이브 편집기로 바로 쓰며(Esc·접기 단추로 닫기), 끌면 옮긴다. 카드에는 메모 탭과 같은 AI·새 창·핀·넓게 편집 단추가 있고, ×는 페이지에서만 뺀다(메모는 남는다). 카드는 종이처럼 밝은 색이고 페이지 크기를 따라 커지되 글자는 10.5px 밑으로 줄지 않는다. 펼친 높이는 항목의 `h`이고, 새 카드는 그 자리에 있는 것 아래 빈 곳에 놓인다. 저장된 `w`·`h`·`title`·`text`는 PDF 내보내기(그 상자에 제목과 내용을 인쇄)와 메모가 지워진 뒤의 표시에 쓴다. 이 사본은 메모를 고칠 때마다 저장하지 않고, 노트북이 저장될 때와 내보내기 직전에 맞춘다. 텍스트 상자의 `@[이름]`은 메모로 이어지는 단추가 되고, 어떤 메모인지는 상자의 `mentions`(`[{"key","label"}]`, 최근 50개, 이름은 200자 이내)에 메모 키로 저장한다. 그래서 메모 제목·순서가 바뀌거나 메모가 지워져도 다른 메모로 잘못 이어지지 않는다. `mentions`에 없는 이름(손으로 쓴 것)은 같은 제목의 메모를 찾는다.

메모 넣기 목록 맨 위의 `새 메모 만들어 넣기`(`nbMemoCreate`)는 메모 탭의 새 메모와 같이 그 자료에 메모를 만들고(`newMemo`, 열쇠 `<번호>-메모-…`), 메모 넣기와 같은 자리(보이는 페이지, 겹치지 않는 높이)에 그 카드를 열어 넣고 본문에 커서를 둔다. 저장 형식은 그대로다(`memo` 항목과 `notes` 열쇠). Ctrl+Z 한 번이면 카드가 빠지고, 그때 메모가 아직 비어 있으면(본문·제목 없음) 메모도 지운다. 무언가 쓴 메모는 메모 탭에 남는다. 자료에 속하지 않은 노트북, 다른 자료의 노트북, 노트북 새 창에서는 항목이 꺼지고 이유를 title로 알린다. 검증: `tests/notebook-memo-smoke.cjs`(`npm run test:notebook`).

메모와 요약 탭의 네 섹션은 넓게 편집 창에서 AI를 쓴다(`desktop/insight.cjs`의 `memoAssist`). 제목 줄의 AI 단추는 넓게 편집 창을 AI 칸이 열린 채로 열고, 편집 창과 메모 새 창은 도구 막대의 AI 아이콘으로 같은 칸을 연다. `질문하기`는 사용자의 질문에 답을 받아 그 메모·섹션 끝에 질문(`**Q. …**`)과 함께 추가한다. 이때 그 메모·섹션 내용과 원문에서 선택한 부분(쪽 번호와 함께, 끌 수 있음), 그리고 열린 논문에서 질문과 선택한 부분에 맞는 문단(`passages`, 쪽 번호와 함께)을 보낸다. 문단은 AI 탭 질문과 같은 찾기(`paperPassages`: 가리킨 쪽·붙여 넣은 문장의 쪽, 질문 낱말, 낱말이 드물면 모델이 준 검색어)로 최대 24개·40,000자를 고른다(`PASSAGE_BUDGET`·`PASSAGE_LIMIT`). 선택한 부분도 찾기에 들어가므로 40자 이상이면 그 쪽과 앞뒤 쪽이 함께 간다. 렌더러(`editorAiSend`)는 메모의 자료가 지금 열린 자료일 때만 `insightBlocks()`로 문단을 넘기고, 열리지 않았거나 읽지 못하면 문단 없이 묻는다. 지시문(`MEMO_ASK`)은 논문(선택·문단)에서 먼저 찾아 쪽을 `(p. N)`으로 밝히고, 논문이 답하지 않으면 거기서 멈추지 말고 그 분야의 정설(교과서·표준 방법·잘 알려진 논문)로 답하되 논문에서 온 것이 아님을 밝히고 출처(저자·연도, 교과서, 표준)를 정직하게 아는 만큼 적으라고 한다. 참고문헌·쪽·인용을 지어내지 말고 출처가 불확실하면 그 분야의 일반 지식이라고 쓰게 한다. 예전 지시문은 "맥락만으로 답하고, 논문 나머지 없이 알 수 없으면 그렇다고 말하라"였고 논문 본문을 보내지 않아, 답의 대부분이 근거를 찾을 수 없다는 말로 끝났다. 질문에는 그림을 최대 3장 붙일 수 있다(질문 칸 왼쪽 아래 + 아이콘이나 붙여 넣기, 보내기는 오른쪽 아래 아이콘이나 Ctrl+Enter). 그림은 PNG로 바꿔 연결의 이미지 메시지(`imageMessage`)로 질문과 함께 보내고, 이미지를 받지 못하는 연결이면 보내지 않고 알린다. 답을 추가하면 그 그림도 질문 아래 `note-image`로 메모에 남는다. AI 칸은 `질문하기`·`고치기`, 질문 칸, 그 아래 오른쪽의 연결·모델 칩 순이다. 칩은 모델 이름과 연결을 보이고, 누르면 연결별 모델 목록(어디로 보내는지 안내 포함)이 떠서 고른다. 칩이 바꾸는 연결·모델 목록 두 개는 칸 안에 숨겨 두고 선택의 원본으로 쓴다. `고치기`는 작성된 내용 전체와 요청을 보내 다시 쓰며, 결과가 내용을 바꾸므로 자르지 않고 연결이 한 번에 받는 양(최대 40,000자)을 넘으면 보내지 않는다. 두 경우 모두 결과를 먼저 보여 주고 사용자가 고를 때만 바뀌며, 기다리는 중 칸이나 창을 닫으면 요청을 취소한다.

메모의 라이브 편집기(`live-editor.mjs`, 메모 탭·넓게 편집·노트북의 메모 카드·메모 새 창이 함께 씀)는 `live-scan.js`가 찾은 수식·그림·출처 머리·제목·목록·인라인 표시를 그 자리에 그리고, 커서가 들어간 것만 원문으로 보인다. 목록 줄(`- `·`* `·`+ `·`1. `·`1) `, 할 일 `- [ ] `·`- [x] `)은 문단 바로 다음 줄이어도 목록이며(읽기 화면 `renderMarkdown`과 같음), 커서가 그 줄에 없으면 글머리(깊이마다 `•`·`◦`·`▪`)·번호·체크 상자로 보이고 두 칸마다 한 단계 들여쓴다. 줄은 걸쳐 들여써서(줄 `padding-left`와 음수 `text-indent`, 글머리 자리 `--li-mark`는 글머리 약 1em, 번호는 자릿수만큼, 체크 상자 1.6em) 넘어간 줄이 첫 글자 아래에서 시작하고, 커서가 그 줄에 있어 원문이 보일 때는 원문 글머리가 같은 자리(그 이상)를 오른쪽 정렬로 차지해 글 바로 앞에 한 칸 띄워 붙고(들여쓰기 칸은 깊이 자리 안에 들어가 두 번 들여쓰지 않음), 글머리·번호 줄의 글은 움직이지 않는다(더 넓은 할 일 원문은 글을 조금 민다). 목록 줄 끝이나 가운데에서 Enter는 다음 항목을 시작한다(같은 들여쓰기·글머리, 번호는 다음 번호이고 뒤 번호도 이어 매김, 할 일은 `- [ ] `). 빈 항목에서 Enter는 목록을 끝내고, 들여쓴 빈 항목은 한 단계 내어 쓴다. 한 번의 Enter는 한 번의 Ctrl+Z로 돌아간다. 한글 조합 중 Enter는 입력기에 맡기고, 그 결과 항목 끝에 생긴 줄바꿈에는 같은 글머리를 붙인다(`listAfterBreak`). Tab·Shift+Tab은 원래처럼 두 칸 들여쓰기·내어쓰기다. 링크(`[글](https://…)`)는 라이브 보기에서 원문 그대로 보이고 그 안의 수식·코드는 다른 곳처럼 그려진다. 읽기 화면 `renderMarkdown`(`markdown.js`)은 코드·수식을 먼저 따로 두었다가 마지막에 되돌리는데, 링크 글 안의 코드·수식은 링크와 함께 두어지므로 되돌릴 때 안쪽까지 되돌린다(`tests/markdown.test.cjs`). 검증: `tests/live-scan.test.cjs`, `tests/memo-list-smoke.cjs`(`npm run test:memo`).

**라이브 보기의 표와 코드 블록**(1.1.9). 예전에는 스캐너가 코드 블록을 통째로 건너뛰고 표는 찾지 않아, 라이브 보기에 ```·`|`가 원문 그대로 보였다. 이제 `live-scan.js`가 읽기 화면(`markdown.js`)과 같은 규칙으로 찾는다: 코드 블록은 ```·~~~로 열어 같은 표시로 닫을 때까지(닫지 않으면 끝까지, 언어 이름은 `lang`), 표는 `|`가 있는 줄 다음에 대시 둘 이상의 구분 줄이 오고 그 아래 `|`가 있는 줄들. 둘 다 범위 하나(`codeBlock`·`table`, `text`는 그 원문)이고 그 안은 다른 표시를 찾지 않는다. 편집기는 커서가 밖에 있으면 블록 위젯(`BlockWidget`)으로 바꾸어 읽기 화면의 렌더러로 그린다(`create`의 `renderBlock`, 메모에서는 `renderNote`: 칸 안의 굵게·수식도 같게, 코드는 쓴 그대로). 커서가 안에 있으면 그 줄들을 원문으로(고정폭, `cm-table-source-line`·`cm-code-source-line`) 보인다. 메모 끝의 표·코드 블록은 그림처럼 커서 자리 줄을 둔다(`endsInBlock`). 시험: `tests/live-scan.test.cjs`, `memo-emphasis-smoke`(넓게 편집에서 표·``` text 블록·커서가 들어갈 때).

굵게(`**`·`__`)·기울임(`*`·`_`)·취소선(`~~`)·형광(`==`)은 `desktop/md-marks.js` 한 곳에서 짝을 찾는다. 읽기 화면(`markdown.js`, `<strong>`·`<em>`·`<del>`·`<mark>`)과 라이브(`live-scan.js`, `cm-strong`·`cm-em`·`cm-strike`·`cm-mark`)가 같은 결과를 쓰므로 두 화면이 늘 같다. 규칙은 다음과 같다.
- 표시는 글자 앞에서 열고 글자 뒤에서 닫는다. 공백 앞뒤에서는 열고 닫지 않는다. 그래서 `**굵게**는`, `는**굵게**`, `**정의:**다음`처럼 한국어 조사·문장 부호에 붙은 강조도 꾸민다.
- 두 글자 표시(`**`·`==`·`~~`)는 표시 바로 안쪽의 빈칸도 받는다(`** test**`, `**test **`, `== test ==`). 빈칸까지 고른 글에 굵게를 걸던 예전 서식 막대·단축키가 이렇게 저장했다.
  - 다만 양옆이 모두 빈칸인 표시는 반대쪽 표시가 글자에 붙어 있을 때만 짝이 된다(`2 ** 3 ** 4`, `a ** b ** c`는 글 그대로).
  - 줄 끝은 빈칸으로 치지 않는다.
  - `__`와 한 글자 표시(`*`·`_`)는 빈칸을 받지 않는다(`x * test * y`, `* 항목`, `***`는 강조가 아님).
- `*`·`_` 하나는 라틴 문자·숫자 바로 뒤에서 열지 않고, `_`는 그 앞에서 닫지도 않는다(`snake_case_name`, `2*3*4`는 글 그대로).
- 표시는 서로 안에 들어갈 수 있다(`**==형광 굵게==**`, `==**굵은 형광**==`, `**굵게 *기울임* 끝**`). 서식 막대와 Ctrl+B·Ctrl+I로 같은 글자에 두 가지를 걸면 이렇게 된다.
- `***굵은 기울임***`은 굵은 기울임이다. `***a** b*`, `***a* b**`처럼 따로 닫히면 나중에 닫히는 쪽이 바깥이다.
- 코드·수식 안의 표시는 표시가 아니다. 강조가 수식을 감쌀 수는 있다(`**$x$ 굵게**`). 예전 라이브는 수식·코드를 감싼 강조를 꾸미지 못했다(`**… 시점 $t$ 까지 …**`가 별표째 보임).

서식을 거는 쪽(`notes.js`의 `wrap`: Ctrl+B·Ctrl+I, 서식 막대의 굵게·기울임·취소선·형광·코드·수식)은 한 번의 되돌리기로 다음과 같이 한다.
- 고른 글 양끝의 빈칸은 표시 밖에 둔다(`abc **test** def`).
- 여러 줄을 고르면 줄마다 감싼다(빈 줄은 그대로).
- 이미 그 표시가 걸린 글(표시가 고른 글 바로 바깥에 있거나 고른 글 양끝에 있음)에 다시 누르면 푼다.
- `*`는 홀수 개일 때만 기울임으로 친다. 그래서 굵은 글에 기울임을 걸면 `***x***`가 되고, `***x***`에 굵게를 누르면 `*x*`가 된다.
- 아무것도 고르지 않았거나 빈칸만 골랐으면 표시와 안내 글(골라진 채)을 넣는다.

라이브 편집기의 커서는 편집기에 초점이 있을 때만 센다(`focusField`, CodeMirror `focusChangeEffect`).
- 아무도 누르지 않은 편집기(열려 있던 카드, 넓게 편집, 메모 새 창, 주석 카드)는 선택이 맨 앞(0)에 있어도 모든 것을 그린다. 예전에는 첫 줄의 그림·수식·강조가 원문으로 보였다(그림 메모가 `![…](note-image:…)` 글자로 보이던 버그).
- 그림·출처 머리·`$$` 블록으로 끝나는 메모에 앱이 커서를 끝에 둘 때(`focusEnd`: 빈 메모·새 메모·주석 열기·방금 저장한 그림 설명)는 편집기 안에만 빈 줄을 하나 덧붙여 커서를 그 그림 아래에 둔다. 이 줄은 무엇을 치면 그때 메모에 들어가고, 치지 않고 떠나면 다시 빠진다(저장 내용 그대로).
- 사용자가 그림 줄을 누르거나 방향키로 들어가면 지금처럼 원문이 보인다(고칠 수 있게). 그림을 원문 아래에 함께 보여 주는 방식은 택하지 않았다. 수식 블록도 커서가 들어가면 원문만 보이므로 같은 규칙을 따른다.
- 메모 그림은 읽힌 뒤 편집기가 줄 높이를 다시 잰다(`requestMeasure`).
- 붙여 넣은 그림은 원래대로 뒤에 줄바꿈이 붙어 커서가 그 아래에 놓인다.
- 그림 설명을 저장하면 주석 탭의 그 카드가 열리고 커서가 설명 끝에 놓인다(`appShowAnnotation(id,{focus:true})`).
- 검증: `tests/memo-picture-smoke.cjs`(`npm run test:memo`).

라이브는 커서가 강조 밖(다른 줄 포함)에 있으면 표시 기호를 숨기고, 커서가 들어가면 보인다. 서로 안에 든 표시는 가장 바깥 구간을 기준으로 함께 보이고 숨는다(`***x***`의 별 여섯 개가 한꺼번에). `md-marks.js`는 페이지에서 `markdown.js`보다 먼저 읽히고(`appMdMarks`), 라이브 편집기 묶음에는 `live-scan.js`를 거쳐 들어간다. 검증은 다음과 같다.
- `tests/live-scan.test.cjs`: 조건별 표, 그리고 같은 글에서 라이브 표시와 읽기 화면 태그가 같은지.
- `tests/markdown.test.cjs`
- `tests/memo-emphasis-smoke.cjs`(`npm run test:memo`): 메모 탭·넓게 편집·메모 새 창·노트북 메모 카드에서 계산된 굵기(600 이상)·기울임·형광 배경·취소선, 기호 숨김, 커서가 들어가면 기호 보임, Ctrl+B·Ctrl+I와 서식 막대, 접은 카드.

카드의 아이콘은 어디서나 `AI · 핀 · 넓게 편집 · 새 창 · 휴지통` 순서다. 열린 카드는 맨 앞에 접기가 붙고, 닫힌 카드는 줄에 `넓게 편집 · 새 창 · 휴지통 · ⋯`을 두고 AI와 핀(주석 카드는 AI)은 폭과 관계없이 `⋯` 아래에 둔다(메모 탭 메모와 주석 카드, `cardUnder`). 메모 탭 메모, 노트북 메모 카드(휴지통 대신 페이지에서 빼는 ×), 요약 섹션(`AI · 넓게 편집 · 새 창`), AI 탭 결과(`AI · 넓게 보기 · 새 창 · 휴지통`), 주석(`넓게 편집 · 휴지통`)이 같은 순서를 따른다.

**요약 탭과 AI 탭**(1.1.9). 오른쪽 패널의 탭은 `서지 · 첨부 · 요약 · AI · 주석 · 메모 · 태그`다. 1.1.8에서 `요약` 탭(저장 값 `요약`) 하나에 질문 칸, AI 요약, 네 요약 칸, AI 기록을 두고 이름만 `AI`로 보였는데, AI 탭을 대화로 바꾸면서 둘로 나눴다. `요약` 탭(저장 값 `요약`, 이름 `요약`)은 `AI 요약` · ⓘ · 연결·모델 칩(`insightPanel`), 네 요약 칸, 그 아래 `AI 요약 기록`(질문이 아닌 결과: AI 요약과 예전 선택 설명, `insightResultsPanel`)이다. `AI` 탭(저장 값 `AI`, 렌더러의 `panel`이 `<!--insight-chat-->` 자리를 두고 `insight.js`가 `insightChat`으로 채움)은 논문과의 대화다. 1.1.8까지 저장된 탭 값 `요약`은 요약 탭을 연다. 영어 이름은 `Info · Files · Summary · AI · Annotations · Memo · Tags`다(서지·첨부는 탭에서만 짧게: `tr('서지',null,'tab')`, 저장소 관리의 `Bibliography` 등 다른 곳은 그대로). 영어는 원래대로 한 줄에 다 들어가지 않으면 스크롤 대신 두 줄로 놓이고(`style.css`의 `:root[lang="en"]`), 두 줄째도 첫 탭 아래에서 시작하도록 왼쪽 정렬한다(한국어 줄의 양 끝 빈 칸은 쓰지 않음). 기본 패널 너비에서 한국어 7개는 한 줄(필요 219px/240px), 영어는 짧은 이름으로도 글자만 253px라 두 줄이다.

**AI 탭의 대화**(`insightChat`). 질문 하나와 그 답이 AI 기록 하나이고(`kind:'ask'`), 한 대화의 기록은 같은 `thread`를 가진다. 대화가 생기기 전의 질문 기록은 `thread`가 없어 그 하나가 한 대화다(`threadOf`: `thread`가 없으면 기록 id). 위에서부터 머리(대화 이름 = 첫 질문, `지난 대화` · `이 대화를 메모로 보내기` · `새 대화` · `새 창에서 보기`: 넓게 보기의 것과 같은 대화 창을 연다), 대화(오래된 것부터. 아직 질문이 없는 새 대화의 빈 자리에는 한 줄 안내만 있고, 무엇을 보내는지의 긴 안내는 두지 않는다), 대화(오래된 것부터, 질문은 오른쪽 말풍선 `chat-q`, 답은 그 아래 `chat-a`: 원문 진술/모델 해석 표시, 근거 쪽 단추, 출처, 모델·범위, `메모로` · 삭제), 패널 아래에 붙는 입력 상자와 칩(`chat-compose`, `position:sticky`)이다. 탭을 열면 마지막 대화를 보이고 끝으로 스크롤한다. `새 대화`는 아직 묻지 않은 빈 대화를 보이고(`insightState.thread`에 `''`), 첫 질문을 보낼 때 새 thread id(`crypto.randomUUID`)를 정한다(`chatAsk`). `지난 대화`는 대화를 마지막 질문이 최근인 순으로 보이고(첫 질문, 날짜, 질문 수) 고르면 그 대화를 보이며, 다음 질문은 그 대화에 이어진다. 쓰던 질문은 자료별로 남는다(`insightState.draft`, 탭을 옮겨도 남음). 메인 프로세스(`ai-run`)는 `payload.thread`가 있으면 그 자료의 AI 기록에서 그 대화의 앞선 질문·답을 꺼내(`insight.turnsOf`: 답은 문장과 쪽, 배경 지식은 `[background: 출처]`, 예전 후속 질문의 답) `ask`에 `history`로 넘기고, 새 기록에 `thread`를 남긴다. `ask`는 최근 8턴까지, 16,000자(작은 연결은 한 번 양의 4분의 1)까지 최신 것부터 담아 `conversation`으로 보낸다(오래된 것이 먼저 빠짐). 질문·대화가 차지한 만큼 논문 본문의 몫이 줄어든다. 지시문은 "conversation은 이 대화의 앞선 턴이고, 질문이 그것을 가리킬 수 있지만 논문에 대한 진술은 여전히 evidence에 근거한다"고 말한다.

**질문 칸은 패널의 맨 아래에 붙는다**(1.1.9). 질문 칸과 모델 칩(`.chat-compose`)은 대화가 그 밑으로 지나가도록 `position: sticky`다. `bottom: 0`이면 sticky는 스크롤 영역의 안쪽 여백 안에서 멈추므로 패널의 아래 여백(22px)만큼 떠서, 긴 답이 그 틈으로 칩 아래에 비쳐 보였다. 이제 그 여백만큼 내려 붙고(`bottom`·`margin-bottom`이 `-var(--panel-pad)`, 여백은 자기 `padding-bottom`으로 채움; 대화 길이와 스크롤 끝은 그대로), 칸 위 16px은 답이 흐려지며 들어간다. 시험: `ai-smoke`(창을 낮춰 대화가 넘칠 때 칸의 아래 끝이 패널의 아래 끝과 같다).

**쪽 그림과 함께 묻는다**(1.1.9). AI 탭 질문은 논문의 모든 쪽을 그림으로도 보낸다(웹의 Claude가 PDF를 쪽 그림 + 글자로 읽는 것과 같은 방식). 렌더러(`insightPageImages`)는 PDF.js로 쪽마다 흰 바탕 PNG를 약 115만 화소(편지·A4 쪽이면 약 900×1270px, Claude 기준 쪽당 약 1,568 그림 토큰, `core/pdf-view.js`의 `questionPageImage`)로 그리고, 자료 판(해시)마다 한 번만 만들어 열린 자료의 것만 기억한다(다른 자료의 그림은 아직 기억하지 않는다). **AI 탭을 열면 미리 만든다**(`insightPrefetch`): 그 자료의 문서 구조(`structuredPages`)와 쪽 그림을 화면에 아무것도 띄우지 않고 뒤에서 만들어, 첫 질문이 기다리지 않게 한다(자료마다 한 번, 쪽 사이에 잠깐 쉬어 입력이 끊기지 않게). 쪽 그림은 자료 판마다 작업 하나(`insightPageJob`)라서, 만드는 중에 질문하면 새로 만들지 않고 그 작업을 기다리며 "쪽 그림을 만드는 중 n/N쪽"을 보인다. 다른 자료로 옮기면 하던 작업은 멈춘다. 글자 전용 모델을 고른 때와 100쪽이 넘는 자료는 미리 만들지 않는다. 100쪽이 넘는 자료와, 연결의 모델 목록이 글자 전용(`vision:false`)으로 적은 모델은 글자만 보낸다. 메인 프로세스(`ai-run`)도 그 모델이 그림을 받고 연결에 `imageMessage`가 있을 때만 넘긴다. `ask`는 그림이 모든 쪽만큼(`pageImagesOf`: PNG 데이터 URL, 100장 이하, 한 장 4.5MB·모두 80MB 이하, 하나라도 어긋나면 하나도 보내지 않음 — 순서가 곧 쪽이므로) 있을 때 요청을 두 메시지로 나눈다: 첫째는 논문(`title`, `pageImages`: 장 수, `evidence`)과 쪽 그림(`imageMessage`), 둘째는 대화·가리킨 쪽·질문이다. 첫째 메시지가 질문마다 같으므로 캐시되고, Claude API는 그 끝에 캐시 표시를 단다(`respond`의 `options.cacheFirst`). Gemini는 차례가 번갈아야 해서 이 메시지들을 한 차례의 parts로 이어 보낸다. 지시문은 "pageImages는 쪽 순서대로 붙은 쪽 그림의 수이고, 수식·그림·표는 그림에서 읽되 그 쪽 블록의 id로 근거를 단다"고 말한다. 결과의 `coverage.pageImages`가 답 아래 `쪽 그림 n장`으로 보인다. 쪽 그림을 줄이거나 끄는 설정은 아직 없다(필요해지면 설정 창 `AI` 칸에 둔다).

**답의 수식은 LaTeX로 그린다**. 지시문은 수식을 `$...$`(전시 수식은 `$$...$$`) LaTeX로, JSON 안에서는 역슬래시를 두 번 쓰게 한다. 모델이 이스케이프하지 않고 쓴 답도 읽는다: JSON이 받지 않는 역슬래시(`\alpha`)는 두 번 써서 다시 읽고(`parseJson`), JSON이 제어 문자로 읽어 버린 것(`\frac`의 `\f`, `\beta`의 `\b`, `\theta`의 `\t`, `\rho`의 `\r`, `$...$` 안의 `\nabla`의 `\n`)은 문장에서 되돌린다(`latexEscapes`, `claims`). 화면은 답의 문장을 메모와 같은 표기 규칙으로 그린다(`markdown.js`의 `renderInlineMarkdown`: 굵게·기울임·코드·KaTeX 수식·`(p. n)` 쪽 링크, 줄바꿈은 한 줄로). AI 요약 기록의 문장도 같다. 메모로 보내면 `$...$` 그대로 들어가 메모에서도 그려진다.

**한 요청에 보내는 쪽 그림**. 연결마다 한 요청이 받는 양이 다르다(`imageBudget`: Claude API 24MB·100장(요청 32MB·그림 100장 한도), OpenAI API 40MB(요청 50MB), Gemini API 14MB(요청 20MB), ChatGPT 계정 20MB(공개된 한도 없음), 그 밖의 OpenAI 호환 15MB·50장, 로컬 모델 문맥 8192마다 1장·최대 10장). 크기는 data URL 길이(요청에 실리는 base64와 거의 같음)로 센다. 다 들어가면 모든 쪽, 넘치면 질문이 가리킨 쪽 → 붙여 넣은 문장의 쪽 → 질문 낱말이 나오는 문단의 쪽(많이 맞는 순) → 보낸 문단의 쪽 → 1쪽부터 순으로 채우고 쪽 번호 순으로 보낸다. 요청의 `pageImages`는 그림이 있는 쪽 번호 목록이다. 쪽 그림의 긴 변은 2000px 이하다(Claude는 그림이 20장을 넘으면 그보다 큰 그림을 거절한다). 모델이 그림을 거절하면 글만으로 한 번 다시 묻는다. 오류가 그림을 받지 않는다고 말했고(image·vision 등) 글만 보낸 요청이 답을 받았을 때만 그 모델은 앱을 다시 켤 때까지 글만 보낸다(`textOnlyModels`). 까닭을 말하지 않는 400·415·422는 한 번 글만으로 다시 묻되 기억하지 않는다(그림 탓이 아닐 수 있다). 요청이 크다고 거절하면(413, too large 등) 보낸 것의 절반으로 다시 묻고 그 뒤로도 그만큼만 보낸다(`imageCaps`). 키·한도·서버 오류는 그림 탓으로 보지 않는다(`imageRefusal`). 답의 범위 줄에 `질문과 가까운 쪽 그림 N장`, `이 모델은 그림을 받지 않아 글만 보냈습니다`가 나온다.

**한 번에 보내는 글의 양은 글자의 무게로 센다**(`textCost`). 예산은 영어 기준 글자 수(토큰당 약 4자)다. 한글·한자·가나는 글자 하나가 토큰 하나쯤이라 세 글자로 센다. 한글 논문이 연결이 받는 양을 넘치지 않게 하려는 것이며, 범위 표시의 글자 수(`coverage.chars`)는 실제 글자 수다.

**요청 시간과 진행 표시**(`main.cjs`의 `aiWatch`). AI 요청은 연결의 대기 시간(답이 시작되기까지; AI 탭 질문은 7분 이상) 안에 답이 시작되어야 하고, 그 뒤로는 3분 동안 아무것도 오지 않을 때만, 모두 30분이 넘으면 멈춘다. 다시 보낸 요청(`withRetries`)은 시작 대기를 처음부터 다시 재고, 다시 보내려 기다리는 동안은 재지 않는다. 다섯 가지 AI 요청이 모두 `aiCall` 하나로 이 감시 아래에서 나간다. 오는 글은 `ai-progress`로 화면에 보내고(0.25초마다), AI 탭은 쓰는 중인 답의 문장(`answerPreview`)과 받은 글자 수를 보인다. 시간이 다 되어 멈춘 질문은 다 쓴 문장만 남겨 답으로 저장하고 `시간이 다 되어 끊긴 답`으로 표시한다(`partialAnswer`, 기록의 `cut: true`). 취소는 오류가 아니다(`APP_AI_CANCELLED`, 질문은 칸으로 돌아간다). 요청 한도(429)와 잠깐의 서버 오류(5xx, 스트림 손상)는 두 번까지 기다렸다 다시 보낸다(`withRetries`, 공급자가 말한 대기 시간 또는 2초·8초; 키·일일 한도·크레딧처럼 기다려도 안 되는 것은 바로 알린다). 답 앞뒤에 모델이 붙인 말이나 코드 울타리는 떼고 읽는다(`parseJson`). AI 요청은 한 번에 하나라, 다른 자료에서 질문 중이면 새 질문을 보내지 않고 알리며 앞의 질문의 진행 표시와 `취소`는 그대로 둔다.

**프롬프트 캐시**. AI 탭 질문의 요청은 지시문 → 논문(`title`, `evidence`) → 대화 → 가리킨 쪽·붙여 넣은 문장 → 질문 순이다. 지시문과 논문이 질문마다 같으므로 앞부분이 같은 요청을 스스로 캐시하는 연결(OpenAI 등)은 두 번째 질문부터 그 부분을 싸고 빠르게 읽는다. Claude API는 캐시할 끝을 알려야 해서 `respond`의 `options.cachePrefix`(첫 메시지에서 논문 부분이 끝나는 글자 수)로 그 부분을 텍스트 블록으로 나누고 `cache_control: {type:'ephemeral'}`을 단다(너무 짧으면 캐시되지 않을 뿐 그대로 보내짐). 예전에는 질문이 논문보다 앞에 있어 질문마다 앞부분이 달라졌다.

**메모로 보내기**(`chatToMemo`). 답마다 `메모로`, 머리에 `이 대화를 메모로 보내기`가 있다. 보내는 글은 `[AI 질문 · 모델 · 날짜]` 머리 다음에 턴마다 `**Q.** 질문`과 답의 문장(`• 문장 [p.n] (모델 해석) — 출처`, 예전 후속 질문의 답)이다. 답의 글을 골라 두고 그 턴의 `메모로`를 누르면 고른 부분만 인용(`> `)으로 간다(누르는 순간의 선택을 읽음, `pointerdown`). 처음에는 새 메모(제목 `Q. 첫 질문`)가 되고 알림의 `메모 보기`로 간다. 같은 대화에서 이미 보낸 메모가 있으면(이번 실행 동안, `insightState.sentMemo`) 작은 메뉴가 떠서 `새 메모로`와 `‘그 메모’ 끝에 추가` 중에 고른다. 다른 메모와 요약 칸은 바꾸지 않는다.

**AI 결과를 두는 곳**(`adoptInsight`): 모든 결과 카드에 `메모로 저장`이 있어 결과 전체를 새 메모 하나로 둔다(제목은 `AI 요약`, `Q. 질문`, 선택 설명은 `n쪽 설명`; 요약은 부분 이름을 굵게). AI 요약은 연구 질문·방법·결과·한계 칸이 모두 비어 있으면 받는 즉시(그 자료가 아직 열려 있으면, `insightSend`) 그 칸에 들어가고 기여는 결과 칸에 들어가며 칸을 바로 다시 그린다(`refreshSummary`). 칸에 글이 하나라도 있으면 그대로 두고 알림으로 알린다. 요약 카드의 `요약 칸에 넣기`는 칸 뒤에 덧붙인다(글이 있는 칸, 받는 동안 다른 자료로 옮겨 가 자동으로 넣지 못한 요약도 이것으로 넣는다). 요약 칸에 넣은 것은 채택 기록(`aiAdopt`)에 남기지 않아 `메모로 저장 (n)`의 수는 메모로 저장한 횟수다. 어느 쪽도 있던 글을 바꾸지 않는다. 예전에는 한 단추(`노트로 채택`)가 요약은 요약 칸에, 기여만 첫 메모에, 질문은 첫 메모 끝에 넣어 결과마다 가는 곳이 달랐고 요약 칸도 다시 그려지지 않았다. 메모로 저장한 뒤 알림의 `메모 보기`가 메모 탭에서 그 메모를 연다. **두 AI의 구분**: AI 탭은 논문(원문) 전체를 보내고, 메모·주석·요약 칸 카드의 AI(✦)는 그 글(과 고른 원문)과 질문에 맞는 논문 문단만 보낸다. 두 곳의 안내(AI 탭 새 대화의 빈 자리, 메모 AI의 안내 줄)가 서로를 가리킨다. 위쪽에 원문 질문 상자와 `AI 요약`(1.1.2 전 이름 구조화 요약; 메모 머리말도 `[AI 요약 · 모델 · 날짜]`, 예전 머리말도 AI 머리말로 읽힌다), 네 섹션 아래에 질문·AI 요약 결과인 AI 기록이 있다. 요약 탭의 `선택 설명` 단추와 선택 막대의 `AI 설명`(E)은 없앴다. 문장에 대해 물으려면 그 문장을 고르고 `주석 추가`(N)를 누른 뒤 주석에서 AI에게 묻는다(예전 선택 설명 결과는 주석으로 그대로 남아 있다).

**원문 질문은 가리킨 쪽을 함께 보낸다**(`insight.cjs`의 `ask`·`questionFocus`). 질문에 쪽 번호(`3쪽`, `3페이지`, `p. 3`, `page 3`, `pp. 3-5`, `3~5쪽`, 최대 6쪽)가 있으면 그 쪽의 본문 전부를, 원문 문장을 붙여 넣었으면(본문과 40자 이상 이어지는 글이 겹침) 그 문단이 있는 쪽과 앞뒤 쪽의 본문을 보낸다. 예전 선택 설명이 고른 문장과 앞뒤 쪽을 보내던 것과 같은 범위다. 그 밖에 질문의 낱말로 찾은 문단이 더해진다(가리킨 쪽은 최대 40,000자). 답의 문장마다 근거 문단을 달고 앱이 확인하는 규칙은 그대로이며, 결과 카드에 포함한 쪽이 표시된다.

**한 번에 보내는 양**(`insight.cjs`의 `BUDGET`, `budgetOf`). 클라우드 연결(ChatGPT 계정, OpenAI·Claude·Gemini API)은 요청 하나에 논문 글자 400,000자(약 10만 토큰)까지 보낸다. 이 모델들의 컨텍스트는 20만 토큰 이상이라 여유가 있고, 100쪽 안팎의 논문이 한 번에 들어간다. 1.1.8까지는 120,000자(약 3만 토큰)여서 30쪽이 넘는 논문은 AI 요약이 중간까지만 됐다. 컨텍스트를 알 수 없는 OpenAI 호환 서비스는 120,000자(`CompatibleAPI.inputBudget`), 로컬 모델은 설정한 컨텍스트에서 계산한 양을 그대로 쓴다. 화면의 안내(`renderer.js`의 `budgetOf`)도 같은 값을 쓴다. 요약·질문의 요청 시간 제한은 7분 이상이다(긴 논문). **AI 요약이 한 번에 다 들어가지 않으면 참고문헌부터 뺀다**: 절 제목이 References·Bibliography·참고문헌 등인 문단을 빼고 남은 본문을 앞에서부터 담으며, 결과에 `참고문헌 제외`가 붙는다(`coverage.referencesLeft`). 그래도 넘치면 예전처럼 `일부만 처리`다. 한 번에 들어가는 논문은 참고문헌도 보낸다.

**AI 탭 질문은 논문 전체를 보낸다**(`ask`). 본문이 연결의 한 번 양(`budgetOf`, 기본 400,000자) 안이면 모든 문단을 절 이름과 함께 보내고 검색어 단계 없이 한 번에 묻는다(`coverage.whole`, 카드에 `전체 n쪽`). 가리킨 쪽·붙여 넣은 문장(`pagesAsked`·`quotedBlocks`)은 그대로 알린다. 더 길면 논문의 첫 부분(최대 4,000자, 작은 연결은 한 번 양의 4분의 1까지, `OPENING`)과 위의 찾기로 고른 문단(최대 40개, `ASK_LIMIT`)을 나머지 양까지 보낸다. 찾은 문단이 없어도 모델에 묻는다(예전에는 모델을 부르지 않고 "근거 부족"을 돌려주었다). 지시문(`ASK`)은 논문에서 먼저 찾아 근거 블록을 달고, 논문이 답하지 않으면 그 분야의 정설로 답해 `"basis":"model"`로 표시하고 `"source"`에 출처(모르면 "general knowledge of the field")를 적게 한다. `"insufficient"`는 이제 "논문 자체에는 답이 없다"는 뜻이다. `claims`는 `basis:"model"`인 문장의 `source`(300자)를 남기고, 카드는 `출처: …`로, 메모로 저장하면 ` — 출처`로 보인다. 답이 있는데 `insufficient`이면 카드에 "논문에는 직접적인 답이 없어, ‘모델 해석’ 부분은 그 분야의 일반 지식으로 답했습니다."를, 답이 없으면 예전 문구를 보인다. 요약·선택 설명·비교의 규칙(`rules`, 근거 없으면 추측하지 말 것)은 그대로다.

**AI 탭은 메모 AI와 같은 모양으로 묻는다**(1.1.9). 질문 칸(AI 탭 아래)은 메모 AI의 입력 상자(`note-ai-composer`: 칸, 그 아래 막대에 왼쪽 `⤢ 넓게 쓰기`, 오른쪽 보내기 아이콘)이고, 그 아래 오른쪽에 연결·모델 칩(`modelField('ask-model')`, `.insight-under`)이 있다. 질문과 `AI 요약`은 확인 창 없이 이 칩의 연결·모델로 바로 간다(`insightRun`: 연결 목록을 다시 읽고, 연결이 없으면 설정을 연다. 본문 문단을 준비한 뒤 `insightSend`). 어디로 무엇을 보내는지는 메모 AI처럼 칩 툴팁·목록 끝(`#ask-model-notice`, 저장소 AI 요청 사항 안내 포함)과 새 대화의 빈 자리에 있고, 보내는 동안 `취소`로 멈춘다. 예전에는 질문·요약마다 범위와 모델을 고르는 확인 창이 떴다. 칩의 목록은 탭을 그릴 때 조용히 읽고(15초에 한 번까지, 설정에서 연결을 더하거나 빼면 다음에 그릴 때 보인다), 아직 없으면 `모델 선택` 칩이 누를 때 읽는다(`insightModelsNow`). 고른 연결·모델은 패널을 다시 그려도 남고(`insightState.model`), 보내면 다음 기본값으로 기억한다(`rememberChoice`). 넓게 쓰기 창의 칩(`ask-model-wide`)과 패널의 칩은 같은 선택을 보인다.

**질문 길이는 한 규칙이다**(`insight.cjs`의 `QUESTION_LIMIT`·`questionOf`). AI 탭 질문, 메모·주석·요약 칸 AI의 질문·고치기 요청, 자료 비교의 질문, 그림 설명의 질문 모두 20,000자까지, 그리고 연결이 한 번에 받는 양의 절반까지 보낸다. 넘으면 자르지 않고 "질문이 너무 깁니다. 이 연결로는 n자까지 보낼 수 있습니다."로 알린다. 입력 칸에는 `maxlength`나 글자 수 표시가 없다. 질문은 그 연결의 양에서 제 몫을 차지하고 논문 본문은 나머지를 쓴다(AI 탭은 `budgetOf - 질문 길이`, 메모 AI의 논문 문단은 메모·선택·질문을 뺀 나머지까지, 비교는 질문을 뺀 양을 자료 수로 나눔). 예전에는 AI 탭 4,000자, 메모 AI 1,000자, 그림 2,000자, 비교 1,000자가 칸마다 달랐고, 메모 AI·비교는 넘는 부분을 말없이 잘랐다. 질문의 줄바꿈은 어디서나 남는다(공백 묶음·빈 줄 셋 이상만 줄임).

**질문 칸은 여러 줄이다**(`#insight-question`은 `textarea`). Enter는 보내고 Shift+Enter는 줄을 바꾸며(`aiSendKey`, 한글 조합 중 Enter는 입력기 몫), 칸은 글 높이만큼 커지다가(`growQuestion`) 약 10줄(`max-height:15em`)부터 스크롤한다. 패널을 다시 그려도(`refreshInsightPanel`) 같은 자료이면 쓰던 글과 커서가 남는다. 보낸 질문은 칸에서 지우고, 요청이 실패하면 칸이 비어 있을 때 되돌린다. 질문의 줄바꿈은 보낼 때도 남고(공백 묶음·빈 줄 셋 이상만 줄임) 카드의 `Q.`에도 줄대로 보인다(닫힌 카드의 한 줄과 메모 제목은 한 줄로 붙인다). 칸 옆 `⤢ 넓게 쓰기`(`insightQuestionWide`)는 대화를 앱 대화상자에서 크게 연다(`논문에 질문하기`, `insight-question-dialog`, 1.1.9). 위는 지금 대화(패널과 같은 `chatThreadInner`, 글자 15px)이고 아래는 패널과 같은 입력 상자와 칩이다. 답마다 있는 `⤢ 크게 보기`(`data-chat-wide`)는 같은 창을 그 답에서 연다(잠깐 표시, 창 안에서는 그 단추를 숨김). 메모의 넓게 편집처럼 모서리로 크기를 바꾸고 그 크기를 기억한다(`app-chat-wide-size`; 질문만 쓰던 때의 `app-question-size`는 쓰지 않아 처음에는 새 기본 크기 min(760px, 90vh)). 거기서 쓴 글은 입력마다 패널의 칸에도 들어가 닫아도(닫기·Esc) 초안이 남는다. Enter나 보내기 아이콘은 그 칩의 선택으로 패널에서처럼 보내고(`insightAskWide`) 창은 그대로 둔다: 진행 표시·취소·도착한 답이 그 창에 나온다(`refreshInsightPanel`이 `refreshChatWide`로 창의 대화도 다시 그리고, `ai-progress`는 두 곳의 진행 중 차례를 함께 고친다). 답을 쓰는 동안 창의 칸은 잠기고, 끝나면 다시 칸에 커서를 둔다. 창 안의 메모로·삭제·근거 쪽은 패널과 같다(근거 쪽은 창을 닫고 그 자리를 연다; 메모로의 작은 메뉴는 창 위에 뜬다). 닫으면 창의 대화를 치운다(닫힌 대화상자도 내용을 가지고 있어 차례가 두 번 있게 된다). 큰 창 제목 줄의 × 왼쪽 `새 창에서 보기`(`data-chat-window`, 다른 큰 화면처럼 위쪽, 줄을 따로 두지 않음)는 대화를 창 하나로 띄운다(`openChatWindow`, 메모·AI 결과의 새 창과 같은 `openViewWindow`, 대화마다 창 하나). 그 창은 패널이 다른 대화를 보여도 자기 대화를 지키고(`chatState(key, thread)`), 패널과 함께 다시 그려지며(`refreshChatWindows`, 새 대화로 연 창은 첫 질문이 생기면 그것이 제목) 쓰는 중인 답도 따라간다(`ai-progress`가 창의 진행 중 차례도 고친다). 창의 질문은 그 대화로 이어지고(`chatAsk(question, thread)`; 패널도 그 대화를 보인다) AI 탭에서 고른 모델로 보낸다. 창에는 앱이 없어 단추는 메인 화면이 듣는다: 근거 쪽은 앱에서 그 자리를 열고, 메모로는 새 메모(고른 글이 있으면 그 부분), 삭제·취소는 앱과 같다. 앱에서 다른 자료를 열었으면 창 안에 그렇다고 알린다(`chatWindowNote`, 앱의 알림은 앱 창에 뜨므로). 늦게 오는 닫힘이 그 뒤 열린 대화상자의 크기를 지우지 않도록, 닫힘 처리(`leaveQuestionWide`)는 넓게 쓰기 칸이 아직 열린 대화상자 안에 있으면 손대지 않는다.

**늦게 오는 닫힘.** 대화상자의 `close` 이벤트는 따로 줄을 서서 오므로, 한 창을 닫고 바로 다른 창을 열면(파일 주석 창의 `AI에게 묻기` → 넓은 편집 창) 앞 창의 `close`가 새 창이 열린 뒤에 도착할 수 있다. 넓은 편집 창(메모·주석)과 AI 결과 넓게 보기는 대화상자가 열려 있고 자기 편집 칸이 아직 그 안에 있으면 그 `close`를 앞 창의 것으로 보고 무시한다. 다시 열 때는 아직 남은 이전 편집기를 먼저 정리한다(`closeStaleEditors`). 예전에는 40ms를 기다린 뒤 편집 창을 열었는데, 느린 PC에서는 그보다 늦게 와 새 편집 창이 열리자마자 닫혔다.

**주석은 메모와 같은 도구를 쓴다.** 주석 카드의 AI 단추와 `넓게 편집`은 메모의 넓은 편집 창(제목, 서식 도구, 라이브·편집·나란히·미리보기, AI `질문하기`·`주석 고치기`)을 연다(`notes.js`의 `openAnnotationEditor`). 편집 칸을 주석에 연결해 쓰는 것이라 입력하면 카드의 칸과 같은 방식으로 저장된다. AI에게 물을 때는 주석이 달린 인용문과 쪽이 선택한 원문처럼 함께 간다. AI 답은 주석 끝에 추가하거나 주석을 바꾸며, 한 번 되돌릴 수 있다. `파일 주석` 창의 `AI에게 묻기`는 주석을 저장하고 바로 이 창을 AI 칸이 열린 채로 연다. 인용문이 있으면 주석 내용은 비워 둘 수 있다. AI 기록도 메모처럼 AI에게 이어서 물을 수 있다. 결과의 AI 단추는 넓게 보기 창을 AI 칸이 열린 채로 연다. 넓게 보기와 새 창에는 AI·새 창 아이콘이 있다. 같은 AI 칸(`notes.js`의 `bindEditorAi`, 대상은 `ed.aiTarget`)을 쓰되 `질문하기`만 있고, 결과의 질문·문장·주장과 앞서 물은 내용을 `earlierResult`로 보낸다(`memoAssist`의 `context: 'ai-result'`). 답을 `결과에 추가`하면 `.betanote/ai/<첨부 id>.json`의 그 결과에 `followUps: [{"at","model","text"}]`(Markdown, 최근 50개)로 쌓이고, 결과 본문 아래 `이어서 물은 질문`에 보인다. 새 창의 근거 쪽 번호와 `노트로 채택`은 그 결과의 자료가 열려 있을 때 앱에서 동작한다.

메모 새 창은 넓게 편집 창과 같은 편집기(`notes.js`의 `mountNoteEditor`: 제목, 서식 도구, 라이브·편집·나란히·미리보기, 수식 미리보기, 그림 붙여 넣기, AI)를 그 창의 문서에 띄운다. 창에서 쓴 내용은 입력이 멈추거나 앱으로 돌아올 때 앱의 편집기에 반영하고, 저장은 창의 타이머로 한다. 원문 메모 핀은 Ctrl+7(텍스트) 도구의 두 번째 방식 `메모`로 꽂는다. 원문을 누른 자리에 핀을 꽂고 새 메모를 열며, 노트북 페이지에서는 그 자리에 새 메모를 넣는다. 열린 메모의 제목 줄 아이콘으로 있는 메모의 핀을 꽂거나 뺀다.

그림 설명·AI 설명 메모의 첫 줄 `[그림 설명 · 파일 이름 · N페이지 · 모델]`에서 파일 이름의 대괄호는 괄호로 바꿔 쓴다(대괄호가 머리 줄을 끊어 메모가 그림 메모로 인식되지 않던 문제). 이전에 저장된 대괄호 이름도 인식하고, `#figure` 위치가 저장된 메모는 첫 줄과 상관없이 원문에 핀을 표시한다.

실제 ID는 새 첨부·컬렉션·주석에 UUID를 사용하고, 기존 논문 ID는 변경하지 않는다. API 응답에는 실제 디스크 경로 대신 표시용 폴더·파일명과 검증된 `app://pdf/.../attachment-ID` URL을 제공한다. 타 논문의 첨부 ID로 잘못 조회하면 거절한다.

번역 파일명은 기존 최초 원문 캐시 `translation-{paperId}.json`을 유지하며, 추가 첨부는 첨부별 키를 붙인다. cacheOwnerId/cacheKey는 최초 생성한 캐시 위치를 식별한다. 병합해도 이 값을 바꾸지 않아 기존 번역과 청크 체크포인트를 계속 읽을 수 있다. 원문 해시가 달라지면 기존 번역을 현재 원문에 적용하지 않는다.

### 기존 저장소 전환과 병합

1. 형식 1 메타데이터를 `.betanote/library.v1.backup.json`으로 먼저 복사한다. 기존 백업은 덮어쓰지 않는다.
2. 논문 ID·태그·읽기 상태·즐겨찾기·메모·요약을 보존한다. 기존 original/translated 파일 참조를 첨부파일 배열로 전환한다.
3. 디스크 PDF와 기존 번역 캐시를 이동하지 않고 형식 2 메타데이터를 저장한다. 형식 2를 지원하지 않는 이전 앱은 새 저장소를 열 수 없다.
4. 새 파일 검색은 이미 모든 논문의 첨부로 등록된 경로를 제외한다. 재시작·새로고침으로 첨부가 독립 논문으로 중복 생성되지 않는다.

컬렉션은 이 버전에서 숨긴다(`features.cjs`의 `hidden`): 켜기 단추와 모든 컬렉션 조작이 보이지 않고, 저장소에 있는 컬렉션과 소속은 그대로 남는다. 시험은 `APP_SHOW_HIDDEN_FEATURES=1`로 숨긴 기능을 켠다.

기기 간 동기화의 화면도 이 버전에서 숨긴다(`features.cjs`의 `sync`): 시작 화면의 `다른 기기의 저장소 가져오기 (동기화 폴더)`(`library.js`의 `welcome`)와 저장소 관리의 `동기화` 탭(탭을 만들기 직전에 그 구획을 뺀다. 구획 자체는 뒤의 번역·AI 구획이 자리를 잡는 기준이라 넣기는 한다). 저장소의 내용과 이미 연결해 둔 동기화 폴더 설정은 건드리지 않는다. 고를 충돌(`syncConflicts`, git이 합치지 못한 `library.json`을 열며 합친 것도 여기에 온다)이 남아 있으면 `동기화` 탭은 남기고 동기화 폴더 안내·연결·`지금 동기화`만 뺀다. 숨겨도 git 충돌 알림이 가리키는 곳이 있어야 하기 때문이다(`help-smoke`). 나중에 더 구현할 때 `hidden`을 빼면 다시 보인다. 시험은 같은 `APP_SHOW_HIDDEN_FEATURES=1`로 한다(`sync-smoke`, `language-smoke`의 탭 목록).

병합 시 선택한 논문 ID를 유지하고 첨부파일의 소속만 합친다. 태그·컬렉션은 합집합, 즐겨찾기는 OR로 처리하고 서지정보는 유지할 항목을 우선하되 빈 값은 보충한다. 원래 항목의 서지정보는 mergedFrom에 보관한다. 메모·요약이 양쪽에 있으면 출처 제목과 함께 이어 붙이며, 주석은 첨부 ID·원문 해시를 유지한 채 새 부모 ID로 연결한다. PDF 파일은 복사·이동·삭제하지 않는다. 번역 중인 항목은 작업을 완료하거나 중단한 뒤 병합한다. 메타데이터 저장 실패 시 항목과 메모의 메모리 변경을 되돌린다.

### 폴더 이름 바꾸기

파일 트리의 폴더 행 `⋯`, 우클릭, 또는 F2로 이름을 바꾼다. 디스크의 실제 폴더 이름을 바꾸고 그 아래(하위 폴더·휴지통 첨부 포함) 모든 첨부 경로를 함께 고친다. 바꾸기 전에 메타데이터를 백업하고, 저장에 실패하면 폴더 이름을 되돌린다. 저장소 최상위와 `translations`는 바꿀 수 없고 이름 규칙은 새 폴더와 같다. 번역 중에는 막는다. 첨부 ID·메모·번역·필기 연결은 경로가 아니라 ID에 묶여 있어 그대로다.

## 여러 PC에서 쓰는 자료 저장소




### 1. 요구사항과 설계 전제

사용자 요구: 폴더 기반으로 자료를 관리하며 어느 PC에서 프로그램을 열어도 같은 PDF와 관리 내용이 반영되어야 한다. PDF뿐 아니라 서지, 컬렉션, 태그, 주석, 메모, 요약, 저장된 번역을 이동 가능한 자료로 취급한다.

초기 지원 OS는 Windows와 Ubuntu 22.04 LTS이며, **앱에서 로컬 폴더 또는 Google Drive 폴더를 선택하는 자료 저장소**로 설계한다. 로컬 폴더와 Drive의 공통 데이터 형식을 유지하며 연결 세부 사항은 플랫폼 계획을 따른다. 동일 사용자의 여러 PC 사용이 이번 core 범위이며 여러 사용자의 실시간 공동 편집은 별도 범위다.

이 문서는 기존 문서의 ‘다중 PC 동기화는 후순위’ 제안을 대체한다. S-03의 개인 다중 PC 데이터 이동·충돌 처리는 core 요구사항이다. 44개 기능 선택과 코드 생성 보류는 유지한다.

### 2. 자료 저장소의 원본과 PC별 캐시

자료 저장소만 새 PC로 옮겨도 사용자 데이터가 재구성되어야 한다. 실행 중인 DB 파일을 여러 PC가 동기화하며 공유하지 않는다.

| Google Drive로 공유할 데이터 | 각 PC에만 저장할 데이터 |
| --- | --- |
| 원본 PDF와 첨부 관계, 파일 버전 | 검색 인덱스·로컬 SQLite 캐시 |
| 서지·컬렉션·태그 | 썸네일·재생성 가능한 렌더링 캐시 |
| 주석·노트·수동 요약과 수정 이력 | 장치별 창 크기·화면 배치·절대 경로 |
| 저장된 번역·사용자 교정·근거 위치 | API 키·로그인 토큰·장치 자격증명 |
| 자료 저장소 ID·자료 ID·형식 버전·삭제 기록 | 장치 ID·진행 중인 프로세스·임시 파일 |
| 명시적으로 저장한 번역 PDF | 다시 만들 수 있는 추출·임베딩 캐시 |

추출 캐시를 제외하더라도 번역·주석의 원문 연결을 복원할 수 있도록 원문 해시, 인용 텍스트, 좌표, 페이지, 파일 버전 등 필요한 앵커는 공유 데이터에 포함한다. 번역 결과는 재생성 가능한 임시 캐시로 취급하지 않는다.

예시 구조이며 파일명과 포맷은 구현 전 검증한다.

```text
ResearchStorage/
  Papers/                 사용자가 정리하는 PDF
  Notes/                  내보내거나 직접 편집할 수 있는 Markdown 노트
  Exports/                저장한 번역 PDF 등
  .research-storage/
    manifest.json         고정 자료 저장소 ID와 형식 버전
    records/              자료·관계·주석 등의 버전 레코드
    note-revisions/       노트 변경 이력 및 충돌 복구 자료
    translations/         저장된 번역과 교정본
```

관리 폴더와 숨김 파일이 실제 동기화되는지는 대상 OS·Drive 설정에서 검증해야 한다. 모든 PC가 동일한 절대 경로를 사용할 필요는 없다. 자료 저장소 내부 참조는 상대 경로와 안정적 ID를 사용한다.

### 3. 변경과 충돌의 처리

한 개의 큰 JSON이나 DB를 모든 PC가 덮어쓰면 서로 다른 논문의 편집까지 충돌할 수 있다. 자료별로 분리하고 변경 이력을 보존하는 방식을 권장한다.

- 각 수정은 고유한 revision ID, 대상 ID, 부모 revision, 삭제 여부, 장치 ID를 가진다. 시계 시각만으로 최신 값을 결정하지 않는다.
- 변경 레코드는 고유 파일에 저장하여 다른 장치의 같은 파일 덮어쓰기를 줄인다. 참조한 부모·첨부가 아직 도착하지 않았다면 적용을 보류한다.
- 논문 A와 논문 B의 독립 수정은 함께 반영한다. 같은 메모를 양쪽에서 수정하면 공통 부모를 기준으로 비교하고, 안전하게 합칠 수 없으면 두 버전을 보존한다.
- 태그의 동시 추가는 합칠 수 있지만 삭제·이름 변경·동시 수정은 명시적인 규칙이 필요하다. 무조건 집합 합치기를 적용하면 지운 태그가 되살아날 수 있다.
- 동시 삭제와 편집은 충돌로 처리한다. 삭제는 tombstone으로 기록하고 즉시 영구 제거하지 않는다.
- Markdown 외부 편집도 이전 원문 해시와 비교하여 수정으로 수집한다. 외부 편집본과 앱의 수정본이 경쟁하면 덮어쓰기 전에 충돌본을 남긴다.
- 로컬 원자적 파일 교체는 부분 쓰기 위험을 줄이지만, 클라우드가 여러 파일을 한 번에 전달한다는 보장은 아니다. 형식·길이·해시 검증 후 적용한다.

지금 구현(`sync.cjs`)이 지키는 것:

- 기록은 왔는데 동기화 폴더에 아직 없던 PDF(클라우드가 늦게 올린 것)는 동기화할 때마다 지문으로 다시 찾아 가져온다(`fetchMissingPdfs`). 이번에 들어온 기록의 PDF가 아직 없으면 그때만 알린다.
- 다른 PC가 지운 자료·첨부에 이 PC가 주석을 달아 두었으면 그 삭제는 받지 않는다. 자료(주석 달린 첨부, 메모·필기·AI·교정·번역 기록·노트북 포함)를 남기고 새 revision으로 올려 다른 PC도 되돌려 받게 한다. 다른 PC가 지운 컬렉션 아래에 이 PC가 만든 컬렉션은 맨 위로 옮긴다(`keepWhatIsAnnotated`). 어느 쪽도 동기화를 멈추지 않는다. 그 동기화의 결과 알림이 남긴 것을 한 줄씩 말한다(`keptPapers` 자료 n편, `restoredAttachments` 첨부 n개, `liftedCollections` 컬렉션 n개. 한 자료의 메모·필기 같은 딸린 기록은 세지 않는다). 지운 PC에 자료가 다시 나타나는 이유를 이 PC의 사용자가 알 수 있게, 이 알림은 보통보다 오래 보인다.
- 다른 PC에서 지운 필기 면은 이 PC에서도 파일을 지운다(`InkStore#removeState`).

이 방식은 실시간 공동 편집을 자동 제공하지 않는다. 충돌 검출·복구 UI와 실제 동기화 실험이 필요하다. 변경 파일 수 증가에 따른 목록 확인 비용도 측정한다. 이력 압축과 삭제 기록 정리는 장기간 오프라인인 PC의 복귀를 고려한 정책을 설계하기 전에는 자동 수행하지 않는다.

#### git으로 동기화한 저장소의 충돌 표시

저장소 폴더를 git으로 동기화하면 git이 합치지 못한 `.betanote` JSON 파일에 충돌 표시(`<<<<<<<`, `=======`, `>>>>>>>`, diff3의 `|||||||`)가 남을 수 있다(`desktop/storage.cjs`의 `conflictSides`).

- AI 기록(`.betanote/ai/*.json`, `comparisons.json` 포함)은 두 쪽을 따로 읽어 결과를 id로 합친다. 같은 id가 양쪽에 있으면 필드는 `updatedAt`, 없으면 `createdAt`이 늦은 쪽을 쓰고, 채택(`adoptions`)과 이어 묻기(`followUps`)는 양쪽 것을 (시각, 글) 기준으로 한 번씩 모두 둔다(이어 묻기는 지금처럼 최근 50개). 앱은 결과를 고칠 때 `updatedAt`을 쓰지 않으므로 같은 id는 보통 시각이 같다. 한쪽만 읽히면 그쪽만 쓴다(`readAiRecords`). 읽기만으로는 파일을 쓰지 않는다. 앱이 그 파일을 처음 다시 쓸 때(추가·채택·이어 묻기·삭제·비교 저장·동기화) 원래 파일을 바이트 그대로 `.betanote/backups/conflict-<파일>-<시각>.txt`로 한 번 복사한 뒤(`keepConflictCopy`) 합친 내용을 깨끗하게 쓴다. 이 사본은 메타데이터 백업의 이름도 `.json`도 아니어서 백업 복구 목록·복구 대화상자·정리에서 빠지고, 전체 백업(`backup.cjs`)에도 들어가지 않는다. 한쪽이 읽히지 않았거나 합친 결과가 개수 한도(자료별 200, 비교 100)를 넘어 잘리면 그 첫 쓰기 때 진단 기록에 개수와 저장소 기준 파일 이름만 남긴다. 두 쪽 다 읽히지 않으면 `APP_AI_RECORDS_UNREADABLE`로 어느 파일인지(저장소 기준 경로)만 알리고, 요약 탭은 AI 기록 자리에 그 안내를 보이며 질문 보내기·AI 요약을 막는다(main의 `ai-run`·`ai-compare`도 모델을 부르기 전에 거절한다). 동기화는 이때 멈추고 파일 경로를 알린다(건너뛰면 삭제로 퍼지므로).
- library.json(저장소 기록)은 두 쪽을 따로 읽어 동기화가 두 기기를 합치듯 기록 단위로 합친다(`readLibraryJson`, `desktop/sync.cjs`의 `joinLibrarySides`). 저장소를 열 때(`Library.open`), 보기만 할 때(`Library.peek`, 옮긴 폴더 다시 고르기의 확인), 백업을 만들 때 이 방법으로 읽는다.
  - 한쪽에만 있는 기록(자료, 메모, 주석, 컬렉션, 저장 검색, 태그 색, 동기화 충돌)은 그대로 둔다. 한쪽에서 지운 것은 되살아나며, 잃지는 않는다.
  - 양쪽에서 고친 자료는 `mergePaper`로 합친다(태그·컬렉션·첨부는 양쪽 것을 모두 둔다). 그 밖에 양쪽이 다르게 고친 필드나 기록은 이쪽(ours, HEAD) 값을 쓰고, 두 값을 동기화 충돌(`syncConflicts`)로 남긴다. 상대 기기 이름은 git 표시 뒤의 이름(`git (origin/main)`)이다. 그래서 저장소 관리의 동기화 탭에서 둘 중 하나를 고를 수 있다.
  - 두 쪽이 다른 저장소(id가 다름)이거나 한쪽이 JSON으로 읽히지 않으면 예전처럼 `APP_VAULT_DAMAGED`로 백업 복구를 권하고, 충돌 표시가 있었다고 적는다.
  - 저장소를 열 때는 합친 기록을 쓰기 전에 원래 파일을 AI 기록과 같은 방법으로 `.betanote/backups/conflict-library_json-<시각>.txt`에 바이트 그대로 복사한다. 화면은 합쳤다는 것, 다르게 고친 곳의 수, 사본 위치, 그리고 git에서 `library.json`을 add한 뒤 커밋해 병합을 마치라는 안내를 15초 동안 알린다(`snapshot.gitJoined`).
- 그 밖의 JSON 파일(노트북, 필기, 번역, 교정, 동기화 상태)은 자동으로 합치지 않는다. 읽을 수 없으면 `readJson`이 `APP_FILE_UNREADABLE`(일반 Error. 화면에는 문구만 보인다)로 파일 이름과 충돌 표시 여부를 알린다. 메시지와 진단 기록에 파일 내용은 넣지 않는다.

### 4. PDF 이동·교체·삭제

파일 경로는 논문의 영구 ID가 아니다. 앱 내부 이동은 ID를 유지한다. 탐색기에서 이동·이름 변경한 파일은 이전 정보와 필요한 경우의 내용 해시로 후보를 연결한다. 동일한 내용의 복사본이 여러 개면 자동 확정하지 않는다.

파일 내용을 교체하면 새 첨부 버전으로 기록한다. 기존 번역과 주석은 이전 버전을 가리키며 재검증 전 새 파일에 그대로 적용하지 않는다. 외부 교체 전 파일이 이미 사라졌다면 과거 원본 복원이 가능하다고 보장하지 않는다. 앱 내부 교체는 이전 버전을 보존하고, 외부 교체는 백업·별도 스냅샷 정책으로 보완한다.

파일이 안 보이는 것은 삭제, 미동기화, 접근 실패, 온라인 전용 상태일 수 있다. 확인되지 않은 누락으로 서지·메모를 삭제하지 않고 ‘원본 확인 필요’ 상태를 둔다. 삭제 감지와 영구 삭제는 별개다.

### 5. 실행과 저장 경험

기존 PC에서는 로컬 인덱스로 화면을 먼저 연 뒤 메타데이터 변경을 백그라운드에서 반영한다. 파일 알림은 빠른 갱신 수단이고, 놓친 변경은 점진적 목록 비교로 보완한다. 매번 전체 PDF의 내용을 읽거나 해시를 계산하지 않는다.

새 PC는 초기 동기화와 인덱스 구성이 필요하다. 메타데이터를 먼저 읽고 PDF가 준비되면 열도록 하며, 목록만 보이고 파일이 아직 없는 상태를 구별한다. 이미 준비된 자료부터 사용할 수 있게 한다. 오프라인 열람은 해당 PC에 내려받은 자료에 한한다.

프로그램이 보여줄 상태는 다음처럼 구분한다.

- **이 PC에 저장됨**: 로컬 자료 저장소 파일에 기록 완료.
- **로컬 변경 반영 중 / 파일 준비 필요**: 이 PC에서 확인 가능한 상태.
- **충돌 확인 필요**: 자동으로 결정할 수 없는 변경이 존재.
- **클라우드 전달 확인 불가**: 폴더 방식으로 다른 PC 수신 여부를 확인할 수 없는 경우.

Drive 동기화 클라이언트의 상태를 확인할 공식 수단이 없는 구성에서는 ‘모든 PC 동기화 완료’를 앱이 단정하지 않는다. 로컬 저장 직후 PC를 끄면 다른 PC에 아직 반영되지 않을 수 있다. 즉시 전달과 서버 확인까지 제품에서 보장해야 한다면 API 기반 동기화 또는 별도 동기화 서비스가 필요하다.

### 5-1. 지우기와 PDF 지문이 엇갈릴 때 (1.1.9)

- **다른 기기에서 지운 논문**. 동기화가 논문이나 첨부의 기록을 지우면, 그 PDF는 `movedCopies`에 적어 다음 폴더 읽기에서 새 논문으로 등록되지 않게 하고, 시스템 휴지통으로 보낸다(`SyncEngine`의 `discard`, main.cjs가 넘긴다; 성공하면 `movedCopies`에서 뺀다). 남은 첨부가 같은 파일을 가리키면 두다. 예전에는 파일이 남아 다음 읽기에서 새 논문이 되고 모든 기기로 되돌아갔다.
- **여기서 지운 논문에 다른 기기가 단 주석**. 주석이 들어왔는데 그 논문(또는 첨부)이 여기서 지워졌으면, 다른 기기가 가진 그 논문을 되살려 주석의 주인을 둔다(`keepWhatIsAnnotated`, 보고의 `keptPapers`·`restoredAttachments`). 어느 기기에도 그 논문이 없으면 주석도 지운다. 예전에는 주인 없는 주석이 들어와 "백업의 컬렉션·주석 연결을 확인하세요."로 동기화가 계속 멈췄다(반대 방향, 저쪽에서 지우고 이쪽에서 주석은 이미 됐다).
- **쓰는 중인 PDF의 지문**. 폴더를 읽을 때 `%%EOF`가 끝 근처에 없고 1분 안에 바뀐 PDF는 아직 쓰는 중으로 보고 지문을 뜨지 않고 다음 읽기로 미룬다(`stillWriting`, `scanDeferred`). 미룬 읽기가 있으면 main이 화면에 다시 읽게 한다(그 뒤 폴더가 안 바뀌어도): 저장소마다 하나씩만, 처음은 4초 뒤이고 여전히 쓰는 중이면 두 배씩 늘려 1분까지(`watchVault`). 긴 내려받기 동안 폴더 전체를 몇 초마다 읽지 않는다. 이미 잘못 뜬 지문은 동기화가 고친다: 처음 공유하는 PDF와, 다른 기기가 "이름과 내용이 다르다"고 표시한(`files/<지문>.bad`) PDF는 실제 지문을 다시 떠서 다르면 기록을 고치고 그 지문으로 공유하며 표시를 지운다(`publishFiles`). 받는 쪽은 내용이 이름과 다르면 표시를 남긴다(`fetchMissingPdfs`).
- **큰 값은 파일 하나씩**(기기 파일 형식 2). 64KB 이상인 값(번역, 긴 필기·노트북 기록)은 `values/<지문>.json`에 한 번만 쓰고 기기 파일은 그 이름만 적는다(`valueFile`). 별표 하나를 바꿔도 번역 수백 편을 다시 쓰던 것이 기기 파일만 다시 쓴다. 받을 때는 그 값이 필요할 때만 읽고 지문을 확인하며, 아직 오지 않았으면 다음 동기화로 미룬다. 형식 1(값을 기기 파일에 모두 담음)도 읽는다. 형식 1만 읽는 이전 앱은 형식 2 기기를 `건너뜀`으로 알리고 아무것도 가져가거나 지우지 않으므로, 모든 기기를 이 판으로 바꿔야 한다. 어느 기기도 적지 않은 값 파일은 쓴 지 7일 뒤 지운다(읽지 못한 기기 파일이 있으면 지우지 않음).

### 6. 잠금과 동기화 폴더

다른 PC에서 온 기록은 믿지 않는다. PDF 지문(`sourceHash`)은 `/^[a-f0-9]{64}$/`일 때만 공유 PDF 파일 이름으로 쓰고, 첨부의 경로는 저장소 안의 상대 경로(`..`·절대 경로·역슬래시 없음)일 때만 받는다(`desktop/sync.cjs`의 `SOURCE_HASH`·`insideVault`). AI 기록(`insight.cjs`의 `cleanRecord`)과 노트북(`notebook.cjs`의 `readableNotebook`)은 읽을 때 형식을 맞추고, 화면은 기록에서 온 값을 모두 이스케이프하거나 숫자·허용 값으로 바꿔 넣는다. 화면을 `file://` 대신 앱 전용 프로토콜(`app://`)에서 여는 것은 다음 단계로 남겼다.

저장소를 여는 PC는 `.betanote/writer.lock`(pid·호스트·부팅 시각·프로세스 시작 시각·토큰)을 만든다. 같은 PC의 잠금은 부팅 뒤 같은 pid가 살아 있어도, 그 프로세스의 시작 시각(Linux `/proc`)이 잠금에 적힌 것과 다르면 비정상 종료 뒤 pid를 다른 프로그램이 받은 것으로 보고 넘겨받는다. 그렇게 가릴 수 없으면(다른 운영체제, 예전 잠금) `APP_LOCKED_HERE`로 알려 여는 쪽이 `잠금 해제 후 열기`를 묻는다. 이 앱 자신이 쥔 잠금은 넘겨주지 않지만, 이 프로세스를 가리키는데 그 파일을 쥐고 있지 않은 잠금(열린 저장소 폴더를 복사해 따라온 것)은 남은 것으로 본다. Google Drive·OneDrive 같은 드라이브가 fsync나 하드 링크를 거부하면 배타적 생성으로 대신하고, 같은 폴더를 대소문자나 `\\?\` 앞붙이만 다르게 돌려주는 경우는 링크로 보지 않는다. 다른 호스트의 잠금이 동기화돼 온 경우(그 PC가 꺼졌거나 비정상 종료) 앱은 그 호스트 이름을 보여 주고, 사용자가 확인하면 잠금을 넘겨받아 연다(`lockVault(root,{takeOver:true})`). 확인 없이는 열지 않는다.

동기화 폴더는 `betanote-sync`를 담은 폴더다. 연결하거나 가져올 때 `betanote-sync` 자체, 그 안의 저장소 폴더, 한 단계 위 폴더(예: 내 드라이브)를 골라도 `syncBase`가 `betanote-sync`를 담은 폴더로 바꾼다. 아직 내려받지 않은(온라인 전용) 기기 파일만 있는 저장소도 가져오기 목록에 보인다. `betanote-sync`는 고른 폴더 아래 세 단계까지 찾는다. 동기화 폴더가 없고 클라우드 폴더에 저장소 자체(`.betanote/library.json`이 있는 폴더)가 있으면 그 저장소를 바로 여는 목록을 보인다(`vaultFolders`, 두 단계 아래까지). 둘 다 없으면 먼저 원래 기기에서 동기화 폴더를 연결하라고 안내한다.

## 한 곳에서 고치는 것들

같은 일을 하는 코드는 한 곳에만 둔다. 아래 표의 것을 고칠 때는 그 한 곳을 고치고, 쓰는 쪽에 같은 규칙을 다시 적지 않는다. 새로 비슷한 것이 필요하면 먼저 이 표에서 찾는다.

| 무엇 | 한 곳 | 쓰는 곳 |
| --- | --- | --- |
| 번역 문단을 그리는 법: 강조·첨자 태그, 수식 그림 자리표시, 목록 항목, 굵은 머리말 | `core/pdf-layout.js`의 `richInto`·`listInto`·`translationInto` | 화면(`pdf-view.js`), 저장 PDF(`pdf-print.cjs`) |
| 수식 그림으로 자를 픽셀 | `core/pdf-layout.js`의 `graphicCrop` | 화면, 저장 PDF |
| 저장 PDF 창에서 도는 스크립트 | `desktop/translation.cjs`의 `printScript` (`pdf-text.js`·`pdf-layout.js`를 그대로 넣는다) | `main.cjs`, `pdf-print-smoke` |
| 목록 항목을 여는 글머리표 | `core/pdf-layout.js`의 `BULLET_GLYPHS`와 그것으로 만든 패턴(`BULLET_ITEM`, `BULLET_ALONE` 등) | PDF 줄·문단 읽기, 번역문의 표시 맞춤, 목록 그리기 |
| 둘째 단계 줄표 | `core/pdf-layout.js`의 `DASH_GLYPHS` | 위와 같음 |
| 번역문의 태그 종류(`sub`·`sup`·`b`·`tt`·`i`) | `core/pdf-text.js`의 `INLINE_TAGS` | 태그 나누기·지우기·자르기, 숫자 확인 |
| 수식 그림 자리표시(`⟦g:쪽:x:y:너비:높이⟧`)의 모양과 만들기 | `core/pdf-text.js`의 `GRAPHIC_MARK`·`graphicToken` | 배치, 번역 보호, 숫자 확인, 그리기 |
| 메모 마크다운의 문법(코드 블록, 표, 그림, 구분선, 제목, 인용, 목록, 할 일, 링크, 주소, 쪽 참조, 이스케이프) | `desktop/md-marks.js`의 `syntax` | 읽기 보기(`markdown.js`), 라이브 편집기(`live-scan.js`) |
| 굵게·기울임·취소선·형광 | `desktop/md-marks.js`의 `marks` | 읽기 보기, 라이브 편집기 |
| AI 답변의 수식 표기 요청 | `desktop/llm.cjs`의 `MATH_NOTE`·`MATH_NOTE_JSON` | 그림 설명, 구절 설명, 요약, 비교, 질문 |
| 다른 표기로 온 수식 읽기 | `desktop/markdown.js`의 `normalizeMath` | 읽기 보기의 모든 렌더링 |
| 별행 수식(`$$…$$`)의 문장 끝 부호를 그리지 않기(수식 안 끝의 `.` `,`와 바로 뒤의 부호; `\right.`와 문장 속 `$…$.`는 그대로) | `desktop/markdown.js`의 `displayTex`·`afterDisplay` | 읽기 보기의 모든 렌더링 |
| 크기를 바꿀 수 있는 큰 대화상자(크기 기억, 닫을 때 정리) | `desktop/app.js`의 `sizedDialog`, CSS `.sized-dialog` | 넓은 메모 편집기, 주석 편집기, AI 대화 큰 화면, 주석 모아 보기 |
| 넓은 편집기(제목, 서식 줄, AI, `새 창에서 보기`, 라이브·편집·나란히·미리보기)와 그 새 창 | `desktop/notes.js`의 `noteEditorHtml`·`mountNoteEditor`. 서식 줄의 `새 창에서 보기`는 편집기의 `openWindow`를 부르고, 없으면 메모 창을 연다 | 메모(`openNoteEditor`·`openMemoWindow`), 주석(`openAnnotationEditor`·`openAnnotationNoteWindow`) |
| 열린 카드의 도구 순서: 접기 · AI · (핀) · 넓게 편집 · 새 창 · 휴지통 | 메모 카드와 주석 카드가 같은 순서를 쓴다(`memo-smoke`가 지킨다). 핀은 메모에만 있다 | 메모 탭, 주석 탭 |
| 대화상자 제목 줄의 도구(`새 창에서 보기`) | `desktop/app.js`의 `dialogHeadTool` | AI 대화 큰 화면, 주석 모아 보기 |
| 읽던 자리 재기·되돌리기 | `desktop/renderer.js`의 `readingPosition`·`restoreReadingPosition`·`placeAt` | 보기 전환, 너비 변경, 다시 열기 |
| 논문을 특정 쪽으로 넘기기 | `desktop/ink.js`의 `goToSourcePage` | `(p. 3)`·쪽 단추 클릭, 주석 모아 보기 창, 라이브 편집기 |
| 트리의 파일이 속한 폴더 줄 | `desktop/app.js`의 `treeFolderRow` | 바깥 파일 끌어 놓기, 자료 끌어 옮기기 |
| 폴더에 든 첨부인지 | `desktop/app.js`의 `inFolder`·`attachmentFolder` | 폴더 삭제 안내, 폴더를 다른 저장소로 옮기기 |
| 끌어 놓을 자리의 모양 | `library.css`의 `.drop-target`·`.file-drop-target` 한 규칙 | 폴더 줄, 컬렉션, 태그 |
| 초점 테두리 | `app.css` 첫 줄 | 모든 버튼·입력란 |
| 대화상자에서 Enter로 확정 | `desktop/app.js`의 `window` keydown 한 규칙(한 줄 입력란에서 Enter는 대화상자의 주 단추를 누른다. 닫기만 하는 주 단추, 검색란, 자기 Enter 동작이 있는 칸, 한글 조합 중은 제외) | 입력란이 있는 모든 대화상자 |
| 자료 목록에 그릴 행 수 | `desktop/renderer.js`의 `listRows`·`LIST_STEP`(처음 200개, 끝에 가까워지면 200개씩 더) | 서재 목록 |

아직 따로 있는 것(바꿀 때 양쪽을 함께 본다):

- 수식 `$…$`를 찾는 법: 읽기 보기는 정규식(`markdown.js`의 `inline`), 라이브 편집기는 글자 단위 훑기(`live-scan.js`의 `inline`). 결과가 같도록 `live-scan.test.cjs`가 지킨다.
- 인용문 안의 제목·목록, 역슬래시가 빠진 수식 표기는 읽기 보기에서만 그린다.
- 설정 대화상자의 너비 기억(`renderer.js`의 `llm-dialog`)은 너비만 기억하는 옛 형식이라 `sizedDialog`를 쓰지 않는다.
- OCR이 글머리표로 읽는 글자(`OCR_BULLET`: e, o, ° 등)는 `BULLET_GLYPHS`와 다른 목록이다(잘못 읽힌 모양을 모은 것).

## 다른 저장소로 복사·이동

고른 자료나 저장소 전체를 이 PC에서 보이는 다른 저장소로 복사하거나 옮긴다. 받는 저장소에 앱이 바로 쓴다. 꾸러미 파일을 거치지 않는다. 저장 형식 버전은 바뀌지 않았다. 더한 것은 합쳐진 자료의 `mergedFrom` 항목에 적는 선택 칸 `attachments`(보낸 첨부 번호, 아래 "받는 쪽에 이미 있는 자료") 하나이고, 이전 앱은 이 칸을 읽지 않고 그대로 둔다. 임시 자리와 작업 기록은 보내기가 끝나면 지워진다.

- **들어가는 곳**: 선택 막대 파일 묶음의 `다른 저장소로…`, 자료 `⋯` 메뉴의 `다른 저장소로…`(한 편), 저장소 관리 백업 탭의 `다른 저장소로 보내기`(`전체 복사…`·`전체 이동…`).
- **파일 트리에서**(`transfer.js`의 `transferFolder`·`tree-transfer`): 파일의 우클릭 메뉴에 `다른 저장소로 옮기기…`가 있고(여러 개를 고른 때는 고른 파일 모두), 폴더 메뉴(⋯·우클릭)에도 `다른 저장소로 옮기기…`가 있다. 같은 보내기 창이 `이동`을 고른 채로 열린다. 보내는 단위는 자료라, 그 폴더(하위 폴더 포함)에 PDF가 있는 자료가 통째로 간다(다른 폴더의 첨부도 함께). 폴더에서 시작한 이동이 끝나고 그 폴더 아래에 이 저장소의 파일이 하나도 남지 않으면(휴지통의 것 포함) 빈 폴더도 지운다(컴퓨터의 휴지통으로). 자료가 없는 폴더는 창을 열지 않고 알린다.
- **보내기 창**(`desktop/transfer.js`):
  - 받는 저장소: 최근 저장소(지금 저장소 제외) 또는 `폴더 선택…`. 이름 옆에 위치(부모 폴더, 홈은 `~`)를 보인다. 경로는 메인 프로세스만 알고, 화면은 메인이 그 폴더에 묶어 만든 열쇠(`recent:<uuid>`, `pick:<uuid>`)만 넘긴다. 저장소 번호가 같은 두 폴더(폴더와 그 사본)도 서로 다른 열쇠다. 같은 폴더이거나 한쪽이 다른 쪽 안에 있으면 거절하고(`APP_TRANSFER_SAME`), 거절되거나 고르지 않으면 앞서 고른 저장소로 돌아간다.
  - 복사/이동. 이미 보낸 자료가 있으면 그 수와 함께 `건너뛰기`(기본)/`보낸 쪽 내용으로 바꾸기`를 고른다.
  - 받는 폴더: `저장소 맨 위`(기본), 받는 저장소에 있는 폴더(계층을 들여쓰기로 보임, `translations`·숨은 폴더·저장소 폴더·링크 제외, `transfer-folders`가 읽기만 해서 줌), `새 폴더…`(이름 하나, 새 폴더 이름 규칙 `folderName`). 받는 저장소를 바꾸면 목록을 다시 받고 맨 위로 돌아간다. `보낸 쪽 폴더 구조 유지`(기본 켬, 이 PC에 `app-transfer-keep-folders`로 기억)는 켜면 받는 폴더 아래에 보낸 쪽 상대 경로 그대로, 끄면 파일 이름만 놓는다. 요약에 `받는 폴더: …` 한 줄이 보인다.
  - 요약: 보낼 자료 수, PDF 수와 크기, 받는 쪽에서 합칠 자료 수, 번역 중이라 뺄 자료 수, PDF가 없는 첨부 수.
  - 알아둘 점 한 줄씩: 이동이면 보낸 저장소에서 지워짐(PDF는 휴지통으로), 보낸 저장소가 동기화 중이면 다른 PC에서 삭제로 보임, 바꾸기면 받는 쪽에서 고친 내용이 사라짐, 아직 저장소가 아닌 폴더면 새로 만듦.
  - `보내기`는 화면이 가진 메모·필기를 먼저 저장한다(`desktopNotes()`, `appFlushAll`). 메모를 저장하지 못하면 보내지 않고 알린다. 진행 `n/N`을 보이고, 도는 동안 창은 Esc·×·바깥 클릭으로 닫히지 않으며 아래 화면은 쓸 수 없다. `취소`는 누른 순간부터(메모 저장·모으기·잠금 중에도) 받는 쪽 `library.json` 저장 전까지 된다(`APP_TRANSFER_CANCELLED`, 메인이 `transfer-run` 첫머리에 만든 `AbortController`를 단계마다 본다).
  - 결과 알림: 보낸 수, 건너뛴 자료의 이름과 이유(이미 있음 / 받는 쪽에서 합쳐 둔 자료), 번호를 바꾼 수, 보낸 쪽에서 지우지 못한 것. `열기`는 화면이 가진 것을 먼저 저장한 뒤 받는 저장소를 연다. 최근 목록은 [지금 저장소, 받는 저장소, …]가 된다.
  - 이동이 도는 동안(메인): 노트북·보기 창을 저장해 닫고, AI·그림 설명 요청을 멈춘다. 그 저장소의 필기·노트북 쓰기 요청(`ink-apply`, `notebook-*`)은 보내기가 끝날 때까지 기다린다(그 뒤 옮겨 간 자료에 대한 것은 지운 자료와 같이 거절된다). 다른 요청은 직렬 큐에서 기다린다. 읽던 자료가 옮겨 갔으면 화면은 목록으로 돌아간다.
- **IPC**(`main.cjs`): `transfer-targets`, `transfer-pick`, `transfer-preview`(읽기만. 보낼 자료의 기록과 파일 지문은 한 번 모아 1분 동안 다시 쓰고, 받는 저장소·선택은 매번 다시 계획), `transfer-run`(모으기부터 다시), `transfer-open`, `transfer-cancel`, 진행 알림 `transfer-progress`.

### 세 단계

`desktop/transfer.cjs`가 맡는다. 계획과 쓰기는 꾸러미 목록과 파일 읽는 함수만 받고, 보낸 저장소의 열린 상태나 IPC에 기대지 않는다.

1. **모으기**(`collectBundle`, 보낸 쪽, 쓰기 없음): 자료 기록과 함께 보낼 파일 목록을 만든다. 파일마다 크기와 SHA-256을 스트림으로 읽어 적는다. 번역 중인 자료는 뺀다(`except`).
2. **계획**(`planTransfer`, 받는 쪽, 쓰기 없음): 꾸러미를 먼저 검사한다(`checkBundle`): 번호(자료·첨부·노트북·캐시 열쇠·언어)와 파일 자리가 정해진 꼴인지, 주석이 보내는 자료의 첨부를 가리키는지. 꾸러미는 나중에 다른 PC에서 올 수 있는 자료라 맞지 않으면 아무것도 쓰지 않고 거절한다(`APP_TRANSFER_INVALID`). 그 뒤 받는 저장소의 `library.json`을 `Library.peek`으로 읽어(미리 보기) 또는 연 저장소로 다시(보내기) 자료마다 `new`·`merge`·`skip`·`replace`, 번호 바꾸기 표, 파일을 놓을 이름, 창에 보일 숫자를 정한다. 받는 쪽 PDF는 기록된 지문이 아니라 지금 파일의 지문을 조각으로 읽어 비교한다. 두 파일이 한 자리로 가는 계획은 거절한다.
3. **쓰기**(`applyTransfer`) 뒤 이동이면 **지우기**(`removeSent`). `runTransfer`가 둘을 잇고, 지우기는 이동이면서 쓰기와 확인이 끝난 뒤에만 한다.

### 보내는 것

| 기록 | 위치 | 비고 |
| --- | --- | --- |
| 자료 항목 | `library.json`의 `papers[]` | 서지·태그·읽기 상태·즐겨찾기·`mergedFrom`·휴지통 첨부(`trashedAt`) 포함 |
| 첨부 PDF | `attachments[].path` | 같은 상대 경로·폴더 구조로 놓는다 |
| 번역 PDF | `translations/` | 경로는 첨부에 적힌 그대로 |
| 메모·요약 | `notes`의 `<번호>-…` 열쇠와 `#title`·`#figure`·`#pin`·`#order` | 값 안의 번호도 고친다 |
| 주석 | `annotations[]` | 본문의 `note-image:` 그림도 함께 |
| 필기 | `.betanote/ink/<첨부>/` | |
| 번역 기록 | `.betanote/translation-<주인>[-<캐시 열쇠>][-lang-<언어>].json`, `.chunks.json` | 받는 쪽 주인 번호에 맞춰 이름을 바꾼다 |
| AI 결과·교정 | `.betanote/ai/<첨부>.json`, `.betanote/corrections/<첨부>.json` | |
| 노트북 | `.betanote/notebooks/<uuid>.json`(그 자료의 것), 그림 `notebooks/assets/<sha256>.png` | 항목 안의 자료·첨부·메모 열쇠도 고친다 |
| 메모 그림 | `.betanote/note-images/<이름>.png` | 보내는 메모·주석이 가리키는 것. 전체 백업·동기화에 들지 않으므로 여기서 챙긴다 |
| 태그 색 | `tagColors` | 받는 쪽에 없는 태그만 |
| 컬렉션 소속 | `collections`, `collectionIds` | 같은 이름·같은 위치의 컬렉션이 있으면 그것에, 없으면 만들어 넣는다 |

저장소 전체는 여기에 더해 휴지통에 든 자료, 모든 노트북(자료에 속하지 않은 것과 자료가 지워져 옛 번호가 남은 것 포함. 이 둘은 받는 쪽에서 어느 자료에도 속하지 않는다. 번역 중이라 뺀 자료의 노트북은 뺀다), 받는 쪽에 없는 저장된 검색·용어집 항목, 받는 쪽이 비어 있을 때의 번역 규칙을 보낸다. 보내지 않는 것: `ai/comparisons.json`, `syncConflicts`, `movedCopies`, 백업, 동기화 상태, 쓰기 잠금, 이 PC에만 있는 것(읽던 위치, 전문 검색 색인, OCR 결과).

### 번호 바꾸기

받는 쪽 기록과 겹치는 번호만 새로 만들고, 그 번호를 쓰는 곳을 모두 고친다. 겹치지 않으면 그대로 둔다(다시 보낼 때 알아보려는 것).

- **자료 번호**: `paper.id`, 메모 열쇠 접두사와 `#order` 값, 주석 `paperId`, 노트북 `paperId`·`source.paperId`·메모 항목 `key`·`mentions[].key`, 번역 기록의 주인(`cacheOwnerId`와 파일 이름).
- **첨부 번호**: 예전 형식 `original-<번호>`·`translated-<번호>`는 겹칠 수 있어, 받는 쪽에서는 늘 보낸 저장소 번호와 그 번호로 만든 UUID가 된다(보낼 때마다 같아, 다시 보내면 그 번호로 예전 사본을 알아본다). `attachments[].id`, `primaryAttachmentId`, 주석, `#figure`·`#pin`, 노트북 `source.attachmentId`, `ink/`·`ai/`·`corrections/`의 이름.
- **노트북·주석·컬렉션·저장된 검색**: 겹치면 새 UUID. 노트북의 번호는 파일 이름이다(파일 안에 적힌 번호는 자리로 쓰지 않는다). 저장된 검색이 가리키는 컬렉션도 받는 쪽 번호로 바꾼다. 부모가 오지 않는(고리를 이룬) 컬렉션은 맨 위에 만든다.
- **메모의 `#figure`**: 값은 `{attachmentId, page, rect}` JSON이며 그 첨부 번호를 바꾼다(`#pin`과 같다).
- **인용 키**: 번호가 바뀐 자료는 예전 기본 키(`beta<번호>`)를 인용 키 칸에 적어 원고의 인용이 끊기지 않게 한다. 직접 정한 키든 이렇게 적은 키든 받는 쪽에서 이미 쓰면(받는 쪽 자료의 기본 키 `beta<번호>`도 쓰는 것으로 센다) `importBibliography`처럼 글자를 붙인다(`citekeyAllocator`).
- **번역 기록 이름**: 받는 쪽에 들어가는 첨부마다(번역 기록이 아직 없어도) 받는 쪽 어느 첨부도 쓰지 않는 주인 번호·캐시 열쇠를 정해, 나중에 어느 쪽을 번역해도 다른 쪽 기록을 덮지 않는다.
- **받는 폴더**(`planTransfer`의 `{ folder, keepFolders }`): 새로 들어가는 PDF(새 자료, 합칠 때 새로 복사되는 PDF)만 받는 폴더 아래에 놓는다(구조 유지면 `받는 폴더/보낸 쪽 경로`, 아니면 `받는 폴더/파일 이름`). 맨 위이고 구조 유지면 예전과 같다. 번역 PDF는 자기 경로(번역 폴더) 그대로, 받는 쪽 파일을 다시 쓰는 PDF와 바꾸기의 PDF는 받는 쪽 자리 그대로다. 받는 폴더는 받는 쪽에서 검사한다(`receivingFolder`: 새 폴더 이름 규칙, `..`·절대 경로·저장소 폴더·`translations` 거절, `APP_TRANSFER_FOLDER`). 폴더는 보낼 때 만들어지며(길에 파일·링크가 있으면 `APP_TRANSFER_PLACE`), 저장 전에 멈추면 만든 폴더도 지운다.
- **파일 이름**: PDF 이름이 받는 쪽에 이미 있으면 `이름 (2).pdf`처럼 번호를 붙이고 덮어쓰지 않는다(`freeName`). 같은 이름의 메모 그림은 내용이 같으면 두고, 다르면 새 이름을 쓴다.

번호가 바뀐 자료 수는 결과에 알린다.

### 받는 쪽에 이미 있는 자료

- **예전에 보낸 사본**: 받는 쪽 자료에 같은 첨부 UUID가 있으면 예전 사본으로 본다(예전 형식 첨부 번호로는 알아보지 않는다). 창에서 고른다.
  - `건너뛰기`: 받는 쪽은 그대로, 결과에 `이미 있음`. 이동이어도 그 자료는 보낸 쪽에서 지우지 않는다.
  - `바꾸기`: 서지·메모·요약·주석·필기·번역 기록·AI·교정·그 자료의 노트북을 보낸 쪽 내용으로 바꾼다. PDF는 받는 쪽 경로 그대로 두고, 내용이 다르면 새 파일로 바꾸며 옛 파일은 휴지통으로 보낸다. 받는 쪽에만 있는 첨부와 그 기록은 남긴다.
- **같은 논문**: 예전 사본이 아니고 같은 PDF 지문(휴지통·번역이 아닌 첨부) 또는 같은 정규화 DOI(`doiKey`)를 가진 살아 있는 자료가 있으면 합친다. 받은 자료를 넣은 뒤 같은 트랜잭션에서 `mergeRecords`(`mergePapers`의 기록 부분)를 부르므로 병합 규칙은 같다. 받는 쪽 첨부에 지금 같은 내용의 파일이 있고(기록만 있고 파일이 없거나 내용이 다르면 복사한다) 작업이 없으면 같은 PDF를 다시 복사하지 않고 기록만 그 첨부로 옮긴다. 다른 언어 번역만 있어도 작업으로 센다(`attachmentWork`). 양쪽 다 작업이 있거나, 보낸 다른 첨부가 이미 그 첨부로 옮겨 붙었으면 복사해 둘 다 남긴다. 인용 키는 받는 쪽 것을 둔다. 합쳐진 자료의 `mergedFrom` 항목에 보낸 첨부 번호(`attachments`)를 적어, 다시 보낼 때 그 자료를 예전에 보낸 것으로 알아보고 건너뛴다. 이렇게 합쳐진 자료는 받는 쪽 자료가 섞여 있으므로 `바꾸기`를 골라도 바꾸지 않고 건너뛴다.
- **어느 자료에도 속하지 않는 노트북**(저장소 전체): 받는 쪽에 같은 번호가 있으면 예전에 보낸 것으로 보고 건너뛴다. `바꾸기`이고 받는 쪽 것도 어느 자료에도 속하지 않으면 바꾼다.
- **받는 쪽에서 합친 예전 사본**: 예전에 보낸 두 자료를 받는 쪽에서 한 자료로 병합했으면, `바꾸기`를 골라도 둘 다 바꾸지 않고 건너뛴다(하나가 다른 하나를 덮으므로. 결과에 이유를 알리고, 이동이면 보낸 쪽에 남긴다).
- **바꾸기에서 남는 것**: 번호가 바뀐 사본에 적어 둔 인용 키(보낸 쪽에 직접 정한 키가 없을 때), 받는 쪽에만 있는 첨부와 그 기록, 받는 쪽에서만 만든 그 자료의 노트북.
- **저장소 전체 이동**도 받는 저장소에 합친다(덮어쓰지 않는다).

### 쓰기 순서와 복구

1. 번역 중인 자료를 빼고, 밀린 저장을 기다린다. 받는 저장소를 열 때와 같이 잠근다(`lockVault`). 다른 앱·다른 PC가 쓰고 있으면 아무것도 쓰지 않고 알린다. 더 새 버전의 저장소(`APP_NEWER_VAULT`)나 손상된 메타데이터도 쓰지 않는다.
2. 받는 저장소 메타데이터를 백업한다(`다른 저장소에서 받기 전`).
3. 파일을 `.betanote/transfer-<uuid>/`에 복사하고(`COPYFILE_EXCL`, PDF를 메모리에 올리지 않음), 무엇을 어디로 옮길지 `.betanote/transfer-<uuid>.json`에 적는다. 이 자리는 `scan`에 걸리지 않는다. 복사한 파일마다 지문이 모을 때의 지문과 같은지 바로 본다(그 사이 바뀌었으면 여기서 멈춘다).
4. 저장 전에 모든 자리를 확보한다: 놓을 폴더를 만들고(길에 링크나 파일이 있으면 멈춘다, `APP_TRANSFER_PLACE`), 자리가 비었는지, 그 이름의 파일을 이 디스크에 만들 수 있는지(길이·글자) 빈 파일을 만들었다 지워 본다. 그리고 기록을 저장소를 열 때의 검사(`validateData`)에 통과시킨 뒤 `library.json`을 한 번에 저장한다.
5. 임시 자리의 파일을 제자리로 옮기고 임시 자리와 작업 기록을 지운다.
6. 확인(`verifyTransfer`): 받는 저장소가 `validateData`를 통과하고, 놓은 파일마다(받는 쪽 것을 다시 쓴 파일 포함) 지문이 보낸 쪽 지문과 같고, 새로 넣거나 바꾼 자료의 메모가 쓴 그대로 있다.

저장 전에 실패하거나 취소하면 이번에 만든 파일과 폴더만 지우고 기존 파일은 건드리지 않는다. 파일 오류는 경로 없이 이유(공간 부족, 권한, 사용 중 등)와 코드로 알린다. 받는 저장소의 기록이 그 사이 밖에서 바뀌면 `APP_TRANSFER_TARGET_CHANGED`로 알린다(열린 저장소를 다시 읽으라는 안내가 아니다). `library.json`을 저장한 직후 작업 기록에 `saved` 표시를 남겨, 기록이 그대로인 바꾸기(파일만 바뀜)도 다음에 열 때 옮기기를 마친다. 앱이 3~5 사이에 꺼지면 받는 저장소를 다음에 열 때(`Library.open`이 `scan` 전에 `recoverTransfers`를 부른다) 작업 기록을 보고, 저장 전이면 임시 파일을 지우고 저장 뒤면 남은 옮기기를 마친다. 작업 기록은 남이 쓸 수 있는 폴더(공유·동기화)에서 읽으므로 믿지 않는다: 임시 이름은 숫자, 자리는 보내기가 만드는 꼴만 받고, 길에 링크가 있으면 옮기지 않는다. 맞지 않는 작업 기록은 임시 자리와 함께 지운다. 버전을 모르는 작업 기록(나중 앱의 것)은 그대로 둔다. 옮기기가 실패해도 저장소는 열리고, 다음에 열 때 다시 마친다. PDF가 없는 첨부는 기록만 보내고, 밖에서 고쳐 `sourceHash`와 다른 PDF는 그대로 복사한다. 받는 쪽에서도 보낸 쪽과 같은 표시(`다시 연결`, 위치 확인)가 보인다.

### 이동

받는 쪽 확인이 끝난 뒤에만 보낸 쪽에서 지운다(`removeSent`). 보낸 저장소를 백업하고(`다른 저장소로 옮기기 전`), 자료 삭제(`deleteAttachments`)와 같이 PDF는 휴지통으로, 메모·주석·번역 기록·필기·AI·교정은 지운다. 보낸 노트북(받는 쪽에 예전 것이 있어 건너뛴 노트북은 남긴다)과 이제 아무도 가리키지 않는 메모 그림·노트북 그림도 지운다. 다른 언어 번역 기록도 지운다. 지우지 못한 것(사용 중인 그림 등)은 이름으로 알리고 이동은 끝난 것으로 둔다(받는 쪽은 이미 완전하다). 건너뛴 자료는 지우지 않는다. 저장소 전체 이동은 빈 저장소를 남기며, 저장소 폴더·`.betanote/`·백업·동기화 연결·`ai/comparisons.json`·PDF가 아닌 파일은 둔다. 선택한 자료만 옮길 때 남은 노트북이 옮겨 간 자료를 가리켜도 고치지 않는다(자료를 지웠을 때와 같은 모습).

### 동기화

새 기록 형식이 없으므로 받는 저장소가 동기화 중이면 다음 동기화가 새 자료를 올린다. 보낸 저장소에서 옮겨 간 자료는 다른 PC에 삭제로 전해지고, 기존 규칙대로 그 PC의 PDF 파일은 지우지 않는다. 저장소 전체 이동은 다른 PC에서 모든 자료가 지워진 것으로 보인다.

### 꾸러미 파일(B)을 위한 자리

모으기 결과는 형식 버전(`BUNDLE_VERSION`)을 담은 기록과 "어디서 읽을 수 있는 파일" 목록이고, 계획·쓰기는 이 목록과 읽는 함수(`sourceReader`의 `copy`·`read`)만 받는다. 나중에 꾸러미 파일 내보내기·가져오기를 만들 때는 같은 목록을 압축 파일 하나로 쓰고, 가져오기에서 그 파일을 읽는 함수를 넘겨 같은 계획·쓰기를 부르면 된다. 지금은 압축 형식과 화면이 없다.

검증: `tests/transfer.test.cjs`(모으기·계획·쓰기·복구·바꾸기·지우기), `tests/storage.test.cjs`(`mergeRecords`, `#order`), `npm run test:transfer`(화면에서 복사·다시 보내기·이동·전체 복사·사용 중인 저장소 거절, 영어 800px).

## 필기 레이어



필기 레이어의 범위는 **저장된 원문·번역에 필기 → 다시 열 때 재번역 없이 복원 → PDF 내보내기에서 필기 포함/불포함 선택**이다.

### 사용 흐름

1. 리더 상단 도구막대에서 `펜`·`형광펜`·`지우개`를 고른다. `읽기`(기본값)에서는 필기 레이어가 입력을 받지 않으므로 PDF.js 텍스트 선택·링크·스크롤이 그대로 동작한다.
2. 원문 화면, 그리고 번역이 완료된 번역 화면(원문 배치)에 쓴다. 섹션 보기와 번역 진행 중 화면에는 쓸 수 없고, 도구막대에 그 이유가 표시된다.
3. 저장 중·저장됨은 화면에 알리지 않는다(도구 줄의 `.ink-status`는 상태만 `data-state`·`data-touched`로 갖고 보이지 않는다). 실패하면 `필기 저장 실패 · 다시 시도`가 표시된다. 이때 입력은 화면과 대기열에 남고 3초마다 다시 저장을 시도한다.
4. 원문 도구의 `PDF 저장`과 번역 도구의 `PDF 저장`은 `필기 포함` 체크박스가 있는 대화상자를 연다. 처음에는 포함이 선택돼 있고, 이후에는 마지막 선택을 기억한다.

| 도구 | 동작 |
| --- | --- |
| 펜 | 색 4개와 추가한 색, 굵기 0.5~6pt. 펜 압력에 따라 구간마다 굵기가 바뀐다. 마우스는 압력 0.5로 기록한다. 펜 버튼 아래 막대가 지금 색이다 |
| 형광펜 | 반투명 자유 형광펜(곱하기 합성). 색 4개와 추가한 색, 굵기 4~24pt. 그린 뒤 약 0.5초 멈췄다 떼면 곧은 줄이 되고, 6° 안쪽이면 수평(또는 수직)으로 맞춘다 |
| 굵기 | 도구마다 굵기 세 가지(가늘게·보통·굵게; 펜 0.75·1.5·3, 형광펜 8·12·18). 점 크기가 굵기이고 색은 지금 색이다. 고른 굵기를 다시 누르면 막대가 열려 그 굵기를 조절하며, 바꾼 값은 기억한다. 예전 굵기 설정은 가장 가까운 칸으로 옮긴다 |
| 색 추가 | 색 줄 끝의 `+`는 텍스트 상자의 색 패널과 같은 패널을 그 아래에 연다(`inkSwatchPanelHtml`을 함께 쓰고 모양도 `.ink-text-pop`). 제목(펜 색·형광펜 색·도형 색), 텍스트 색과 같은 견본 네 줄(형광펜은 펜 색 줄 대신 형광펜 색 넷과 연보라), 그 도구가 최근 쓴 색 줄(고정 색·견본 제외, 오른쪽 클릭으로 지움, 텍스트 상자의 고른 색과 섞지 않음), 무지개 `다른 색`. 지금 색에 표시가 붙는다. 고른 색은 펜·형광펜마다 3개까지 더해지고(넷째를 더하면 가장 오래된 색이 빠진다) 바로 선택되며, 줄에 이미 있는 색(고정 4색 포함)은 선택만 된다. 고르면 패널이 닫힌다. Esc는 닫고 `+`로 돌아가며, 바깥을 누르면 닫히고, 방향키·Home·End로 견본 사이를 옮기고 Enter·Space로 고른다(텍스트 상자의 색 패널도 같은 `inkSwatchMove`를 쓰며, Esc는 패널을 닫고 글로 돌아간다). 도형은 펜 색을 쓴다. 더한 색은 설정과 함께 기억되고 도구 줄에서 오른쪽 클릭이나 `Delete`로 지운다. 검증: `tests/ink-color-smoke.cjs`(`npm run test:ink`) | 견본의 셋째·넷째 줄은 따뜻한 색(와인 `#9f1239`·산호 `#ff8a65`·연분홍 `#fecdd3`·살구 `#fed7aa`·갈색 `#92400e`)과 차가운 색(청록 `#0891b2`·짙은 청록 `#134e4a`·올리브 `#808000`·짙은 올리브 `#365314`·연한 연두 `#ecfccb`)이다. 형광펜 패널은 짙은 청록 자리에 `#1820e0`. 이 두 줄의 어느 견본도 같은 패널의 다른 견본과 CIEDE2000 15 이상 떨어진다(`tests/ink-color-smoke.cjs`, 첫 두 줄은 그대로). 이미 그린 획·상자·도형, 더해 둔 색과 최근 쓴 색은 저장된 색 그대로다.
| 지우개 | 닿은 선 전체를 지운다. 버튼을 다시 누르면 나오는 메뉴에서 닿은 부분만 지우는 부분 지우개로 바꾼다. 펜의 지우개 버튼으로도 지울 수 있다 |
| 도구·색 단축키 | `Ctrl`(Mac `Cmd`)+`1`~`7`이 도구 막대 순서대로 선택·펜·형광펜·지우개·도형·올가미·텍스트 상자를 고른다(메뉴는 열지 않음). 그 도구를 쓰는 중에 같은 키를 다시 누르면 버튼을 다시 누를 때처럼 다음 방식으로 넘어간다(선택 → 손 → 레이저, 지우개 → 부분 지우개, 사각형 → 타원 → 삼각형 → 직선 → 화살표). `Shift`+`1`~`9`는 지금 보이는 색 줄의 색을 순서대로 고른다(추가한 색 포함). 글 입력칸에 있을 때는 동작하지 않는다. 각 버튼 이름표에 키를 적는다 |
| Shift로 반듯하게 | 펜·형광펜을 Shift를 누른 채 그으면 자를 대고 긋듯 시작점에서 끝점까지 직선이 된다(도중에 누르면 그때부터 직선). 도형은 Shift를 누르면 사각형이 정사각형, 타원이 원, 삼각형이 정삼각형이 되고, 직선·화살표는 45° 단위로 맞춘다. 끌던 중에 Shift를 누르거나 떼면 미리보기가 바로 바뀐다. 노트북 페이지도 같다 |
| 실행 취소/다시 실행 | 버튼과 `Ctrl+Z`·`Ctrl+Shift+Z`·`Ctrl+Y`. 선 하나나 지우기 한 번 같은 작업 단위로 동작한다. 다른 논문으로 바꾸면 스택을 비운다 |
| 터치로 쓰기 | 펜이나 터치 화면이 확인될 때만 보인다(터치 지점을 알리는 기기이거나, 앱에 펜·터치 입력이 한 번 들어온 경우; 기억해 둔다). 그 전에는 손가락이 쓰지 않는다. 끄면(기본) 펜으로 쓰고 손가락으로 화면을 움직인다. 펜으로 쓰는 중에 닿은 터치는 무시한다 |
| 전체 화면 | F11(메뉴 `전체 화면`)로 들어가고, F11이나 Esc로 나온다. Esc는 화면이 먼저 쓴다: 메뉴·대화상자·텍스트 상자·선택·사이드바가 Esc를 쓰면 그 일만 하고, 아무도 쓰지 않은 Esc가 전체 화면을 끝낸다(`app.js`의 창 단위 `keydown`, `main.cjs`의 `leave-full-screen`). 노트북·원문/번역 새 창도 같다. 검증: `npm run test:escape` |
| 읽던 자리 | 읽던 자리는 창 위쪽 끝에 걸린 쪽과 그 쪽 안에서의 비율이다(`renderer.js`의 `readingPosition`, 보이는 창 기준). **너비나 배율이 바뀔 때**(사이드바 접기·펴기·끌기, 동시보기 가운데 막대, 창 크기, `−`·`+`·`너비 맞춤`) 쪽을 새 크기에 맞춘 뒤 그 자리로 되돌린다(`fitTranslatedPages` → `placeAt`). 배율을 뷰어에만 맡기면 누를 때마다 쪽의 일부만큼 밀려 몇 번 뒤에는 다른 쪽이 됐다. Ctrl+휠은 포인터 아래 자리를 지키고, 끝난 자리를 읽던 자리로 삼는다. 쪽 이동(`goToPage`)은 배율을 바꾼 직후라도 새 자리로 기억한다(`test:dual-scroll`). 자리는 사용자가 마지막으로 스크롤한 곳을 기억해 둔 것(`keptPlace`)이라, 여러 번 바뀌어도 밀리지 않는다. **다시 열 때**(자료를 다시 열거나 앱을 다시 시작) 이 기기에 적어 둔 기록(`app-read-…`의 `at`과 `mode`, `library.js`의 `rememberReading`)으로 같은 보기·같은 자리에서 시작한다(`resumePlace` → `restoreReadingPosition`). 번역 보기에서 스크롤한 자리도 적는다. 되돌리는 중에는 기록하지 않는다. **노트북 보기**에서는 옆의 원문이 위와 같이 유지되고, 노트북 쪽 목록은 자기 자리(쪽 id와 비율, `notebook.js`의 `nbPlaceNow`·`nbPlaceAt`)를 같은 방식으로 지킨다: 너비가 바뀌면 되돌리고(`nbListResize`), 기록의 `notebook`에 적어 다시 열 때 노트북 보기와 그 자리로 돌아온다(`nbResume`). 너비 변경과 함께 오는 스크롤(브라우저의 스크롤 앵커)은 사용자의 스크롤로 치지 않는다. `reading-place-smoke`가 지킨다 |
| 핀에서 카드로 | 쪽 위의 메모 핀·그림 핀·주석 핀을 누르면 그 카드가 펼쳐져 열린다(`openMemo(key)`, `appShowAnnotation(id)`). 펼친 카드는 머리줄이 보이게 둔다(`keepCardHead`): 카드가 목록 보이는 곳에 다 들어오면 그대로 두고, 더 길거나 머리줄이 가려져 있으면 카드 맨 위를 패널에 고정된 탭 줄 아래로 맞춘다(`showCardTop`) — 긴 글의 끝(커서 자리)으로 내려가지 않는다. 목록에서 접힌 카드를 눌러 펼칠 때는 머리줄이 누른 그 자리에 그대로 있고 아래로 펼쳐진다. |
| 카드 단추 넘침 | 메모·주석·AI 결과 카드의 머리 줄 단추(`.memo-actions`)는 패널이 좁아 다 들어가지 않으면 뒤에서부터 줄 끝의 `⋯`(`card-more`) 아래 목록(`card-overflow`, 아이콘 옆에 이름)으로 옮긴다. 펼친 카드와 접힌 카드 모두 같다(`notes.js`의 `cardActionsLayout`: 머리 줄이 넘치지 않고, 접힌 카드는 제목이 32px 이상 남을 때까지. `⋯`와 목록은 옮길 것이 있을 때만 만든다). 단추 자체를 옮기므로 누르는 동작은 그대로다. 열린 목록은 카드(메모·주석·AI 결과)로 기억해서(`cardOpenKey`) 패널이 다시 그려져도 열린 채로 있다. 목록은 `position:fixed`라 카드에 잘리지 않고, 고르거나 바깥을 누르거나 Esc·스크롤로 닫힌다. 패널을 다시 그리거나 폭이 바뀌면 다시 맞춘다. 노트북에 넣은 메모 카드는 글자 크기에 맞춰 줄어들므로 대상이 아니다. 좁아질 때 `⋯` 아래로 가는 순서는 `AI → 핀 → 휴지통 → 새 창 → 접기`이고 넓게 편집(넓게 보기)이 줄에 마지막까지 남는다(`cardRank`). 접힌 카드는 종류와 상관없이 `넓게 편집(넓게 보기) · 새 창 · (휴지통) · ⋯`이고 AI는 처음부터 `⋯` 아래다(메모·주석과 요약 탭의 요약 칸·AI 요약 기록 카드 모두, `cardUnder`). 목록 안의 순서는 줄에 있던 순서 그대로다(`data-card-order`). |
| 모델 기억 | 마지막으로 쓴 연결·모델은 번역과 AI가 따로 기억한다. 번역은 `llm.connection`·`llm.models`(번역을 시작할 때 `rememberModel`), AI(AI 탭 질문, 메모·주석 AI, 그림 설명, 자료 비교, 태그 추천)는 `llm.ai.{connection,models}`(보낼 때 `rememberChoice(choice,'ai')` → `ai-model-remember` → `rememberAiModel`)에 두고 둘 다 설정 파일에 남아 재시작 뒤에도 유지된다. 화면은 모델 칸의 id로 가른다(`renderer.js`의 `modelUse`: `gpt-model`만 번역, 나머지는 AI). AI가 아직 자기 기억이 없으면 번역의 것으로 시작하고(`modelMemory`), AI에서 고른 모델은 번역 창의 기본값을 바꾸지 않는다. AI 탭은 그 실행 동안 자기가 고른 모델을 계속 쓴다(`insightState.model`). |
| AI 질문 칸 | AI 질문 칸(AI 탭, 크게 보기의 대화 아래 칸, 메모·주석 편집기의 AI 패널, 대화 새 창)은 칸 테두리의 아랫줄을 끌어 높이를 바꾼다(모서리 손잡이는 없다: 아래 ‘질문 칸 높이’ 줄; `composerEdge`, 화면 높이의 70%까지). 고른 높이는 `app-ai-question-height`(localStorage)에 두고 모든 질문 칸이 함께 쓴다(`notes.js`의 `fitQuestion`·`questionDragged`). 입력에 따라 늘어나는 칸은 글 높이(열 줄까지)와 고른 높이 중 큰 쪽이다. 모서리 끌기는 화면에 포인터 이벤트를 주지 않으므로, 맞춰 준 높이(`fitHeight`)와 달라진 높이를 크기 변화 때·다시 맞추기 전·패널을 다시 그리기 전에 읽어 저장한다. 질문만 쓰는 크게 보기 칸은 대화상자를 채우므로 따로 끌지 않는다. |
| 내보내기 | 메모·주석·AI 결과·AI 대화의 크게 보기 제목 줄(새 창·닫기 왼쪽)과 각 새 창에 `내보내기` 단추가 있고, 메뉴에서 `PDF로 저장`·`마크다운으로 저장`을 고른다(`notes.js`의 `exportToolHtml`·`mountExport`, 본문은 `main.cjs`의 `note-export`). 화면은 제목과 마크다운만 넘기고 그림(`note-image:`)은 메인 프로세스가 저장소에서 읽는다. 마크다운은 제목을 `#` 제목으로 둔 `<이름>.md`와, 그림을 복사해 상대 경로로 이은 `<이름>-images` 폴더다. PDF는 읽기 보기와 같은 `markdown.js` 렌더링을 A4로 인쇄하며(`printHtml`), 숨은 인쇄 창은 첫 화면 아래 그림을 끌어오지 않으므로 그림의 `loading="lazy"`를 뺀다. 주석은 인용문(`>`)과 쪽 번호를 본문 앞에 붙이고, AI 대화는 질문·답변을 차례로 쓴다. 저장소 데이터는 바뀌지 않는다. 열린 주석 카드의 아래 테두리도 다른 세 변과 같은 강조색이다(`.memo-card.annotation.open`). |
| 저장소 이름 | 저장소 이름은 디스크의 저장소 폴더 이름이다. `저장소 이름 바꾸기…`(사이드바의 저장소 메뉴와 트리 맨 위 줄의 오른쪽 클릭)는 **폴더 이름을 같은 자리에서 바꾼다**(위치는 그대로, `main.cjs`의 `rename-vault`). 순서는 화면의 저장 대기분을 모두 쓰고 → 이 저장소의 노트북·보기 창과 진행 중인 번역을 멈추고 → 저장소를 닫아 잠금을 풀고 → 폴더 이름을 바꾸고 → 새 경로로 다시 연다. 저장소 id는 `library.json`에 있어 바뀌지 않으므로 읽던 자료·탭·보기·읽던 자리, 트리 상태, 최근 저장소 항목이 그대로 이어진다. 이름은 80자 이내의 폴더 이름이어야 하고(`\ / : * ? " < > |` 등은 받지 않는다), 같은 자리에 같은 이름의 폴더·파일이 있으면 받지 않는다(대소문자만 바꾸는 것은 된다). 드라이브 자체인 저장소는 바꿀 수 없다. 다른 프로그램이 폴더 안 파일을 잡고 있어 이름 바꾸기가 거절되면(`EPERM`·`EACCES`·`EBUSY`는 몇 번 다시 해 본다) 진단 기록에 `vault-rename`을 남기고 원래 폴더로 다시 열어 아무것도 바뀌지 않은 상태로 돌아간다. 새 경로로 여는 데 실패하면 이름을 되돌리고 원래 폴더로 연다. 이전 판이 `library.json`의 `name`에 따로 적어 둔 표시 이름은 계속 읽어 보여 주되(`storage.cjs`의 `Library.name`), 이름을 바꾸면 지워져 폴더 이름과 하나가 된다. 사이드바, 최근 저장소, 보내기·백업·서지 내보내기의 이름이 모두 이 이름을 쓴다. 클라우드 드라이브·git 작업 폴더에서는 그쪽 프로그램이 새 폴더 이름을 새 폴더로 볼 수 있다 |
| 저장소 열기 | 열 때 만드는 자동 백업은 사본을 쓰고 바로 돌아오고, 오래된 사본 정리는 그 뒤에 따로 돈다(`storage.cjs`의 `backupsTidied`). 정리는 사본을 모두 한 번씩 읽어야 해서(각각 `library.json` 전체) 클라우드 드라이브에서는 오래 걸릴 수 있는데, 전에는 열기가 그것을 기다렸다. 여는 동안 시작 화면에 `'이름' 저장소를 여는 중…`이 보인다(`state.opening`). 3초 넘게 걸린 열기는 단계별 시간(잠금, 기록 읽기와 폴더 훑기, 스냅숏)을 진단 기록에 `slow-open`으로 남긴다(`main.cjs`의 `connect`) |
| 사이드바 단추 | 사이드바 단추는 한쪽에 하나만 보이고 그림(패널 모양)은 어디서나 같다. 사이드바가 열려 있으면 그 사이드바의 머리 줄에 있고(`sidebarToggle`, 누르면 닫힘; 왼쪽은 로고 옆, 오른쪽은 자료 제목 줄의 끝이며 단추만 있는 줄은 두지 않는다), 닫혀 있으면 상단 막대의 그쪽 끝에 있다(`sidebarOpener`, 누르면 열림). 이름(풍선말)이 지금 할 일(열기·닫기·고정)을 말한다. 닫힌 사이드바는 상단 막대의 단추에 마우스를 올리면 잠깐 열리고, 그동안에도 단추는 상단 막대의 것 하나다(누르면 고정). 화살표 그림은 쓰지 않는다 |
| 도구 막대 | 보기 전환(원문·번역·동시보기·노트북)은 상단 막대에서 쪽 영역의 가운데 위에 놓이고(오른쪽 패널이 열려 있으면 패널 폭의 절반만큼 왼쪽. 상단 막대에 저장소 이름·화면 이름 표시는 두지 않는다. 검색·작업은 그 오른쪽. 저장소 연결·전환은 사이드바의 저장소 이름 메뉴에 있다), `← 라이브러리`는 상단 막대에서 보기 전환 바로 왼쪽에 있고 함께 움직인다(좁은 창에서는 화살표만). 그 아래 줄은 필기 도구가 왼쪽 끝에서 시작한다. 도구 순서는 선택·펜·형광펜·지우개·도형·올가미·메모다. 도구 묶음 뒤로 선택 강조, 색, 굵기, 실행 취소가 가는 세로줄로 나뉘어 놓인다. 고른 도구는 흰 바탕에 강조색 아이콘이고, 고른 색은 흰 틈을 둔 강조색 고리로 표시한다(색 위에 마우스를 올려도 색이 바뀌지 않는다). 창이 좁으면 필기 도구 막대 전체가 아랫줄로 내려간다. 도구나 방식을 바꿔도 막대 폭이 그대로라 페이지가 움직이지 않는다(안내 문구는 남는 폭만 쓰고 줄여 보이며, 올리면 전체가 뜬다). 도구는 아이콘 버튼이고, 마우스를 올리거나 키보드로 옮기면 이름이 뜬다. 쓰는 동안 커서는 고른 도구 모양이고(펜·형광펜은 현재 색), 찍히는 자리는 도구 끝이다 |
| 창 제목 줄의 도구 | 대화 상자 제목 줄 오른쪽 끝에는 `새 창에서 보기`와 닫기(×)가 나란히 있다(`app.js`의 `modal`·`dialogHeadTool`). 둘은 같은 30px 칸, 같은 18px 선 아이콘(굵기 1.6), 같은 색·올렸을 때 바탕이고 한 줄에 맞춘다(닫기는 글자 `×`가 아니라 아이콘 `close`). 넓게 편집(메모·요약 섹션·주석)과 AI 결과 넓게 보기의 `새 창에서 보기`도 도구 모음 줄이 아니라 여기에 있다(`notes.js`의 `editorWindowTool`, `insight.js`): AI 대화·주석 모아 보기와 같은 자리다. 새 창 안에는 이 단추가 없다 |
| 제목 고치기 | 제목은 보이는 그 자리에서 눌러 고친다. 넓게 편집(메모·주석)과 AI 결과 넓게 보기는 대화 상자 제목 줄이 곧 제목 칸이다(`notes.js`의 `dialogTitleField`: 제목 아래에 같은 제목을 한 번 더 적는 칸은 두지 않는다. 비어 있으면 기본 이름이 보인다). 열린 메모 카드의 머리는 주석 카드처럼 한 줄이다(제목 칸이 남는 폭을 쓰고 단추는 줄을 바꾸지 않는다). AI 탭의 대화 이름과 AI 요약 기록의 이름도 고칠 수 있다: 대화 이름은 그 대화 첫 질문 기록의 `title`, 기록 이름은 그 기록의 `title`에 적고(`insight.cjs`의 `InsightStore.rename`, `ai-rename`; 200자, 비우면 지워져 첫 질문·종류 이름으로 돌아간다), 칸을 떠나거나 Enter를 누를 때 저장한다. `title`이 없는 예전 기록은 그대로 읽는다. 메모·주석의 새 창(`openMemoWindow`·`openAnnotationNoteWindow`)도 제목은 제목 칸 한 곳이다: 그 위에서 같은 이름을 한 번 더 보이던 창 안의 줄은 감추고(메모·주석이 지워졌다는 안내를 낼 때만 다시 보인다), 비어 있는 칸에는 기본 이름이 보인다. 운영체제의 창 제목 표시줄은 그대로 그 이름을 따른다 |
| AI 단추 | AI 단추는 반짝이 아이콘만으로는 AI로 읽히지 않아 이름을 함께 적는다(`.ai-pill`): 넓게 편집·새 창·AI 결과 보기의 도구 모음 줄에서는 옅은 강조색 알약 바탕에 `AI에게 묻기`. 메모·주석·요약 섹션·AI 요약 기록 카드의 머리줄에서는 아이콘만 둔다(글자를 붙이니 카드마다 너무 눈에 띄었다) |
| 동시보기 나눔 막대 | 두 쪽 사이 8px 틈 가운데에 3×32px 회색 손잡이 하나(`.split-handle span`). 마우스를 올리거나 끄는 중, 키보드로 옮겨 왔을 때는 강조색으로 48px까지 길어진다. 잡는 영역은 보이는 틈보다 좌우 4px씩 넓다(`::before`). 끌기 · 방향키(2%씩) · Home/End · 더블클릭(반반)은 그대로다. 동시보기의 두 문서는 각자 세로 스크롤바를 보이고 왼쪽 여백 없이 창 왼쪽 끝에서 시작한다(손잡이는 두 창 사이 틈의 가운데에 있다) |
| 선택·손·레이저, 도형 | 손과 레이저 포인터는 선택 버튼에, 도형(사각형·타원·삼각형·직선·화살표)은 도형 버튼에 묶여 버튼 아래 작은 메뉴에서 고른다. 도형 메뉴는 도형을 고를 때 열리고, 읽기·지우개 메뉴는 그 버튼을 다시 누를 때 열린다. 선택 버튼은 마지막에 고른 쪽을 보여 준다. 도형은 꼭짓점을 잇는 곧은 선으로 그린다(펜 획의 곡선 다듬기를 쓰지 않아 사각형 모서리가 둥글어지지 않는다). 삼각형은 끈 상자 위 가운데가 꼭짓점이고, 화살표는 끝점에 머리가 있다 |
| 레이저 포인터 | 빨간 빛 선이 그리는 동안 보이고 손을 떼면 1초 안에 사라진다. 저장하지 않는다(화면을 보여 주며 설명할 때) |
| 선택 도구로 옮기기 | 선택 도구(예전 이름 읽기)로 펜 선·도형을 누르면 그 선 하나가 선택되고(상자와 막대가 뜸) 같은 누름으로 끌면 옮겨진다(올가미 이동과 같은 동작: 새 id와 `from`, 실행 취소 한 번). 이미 선택에 든 선을 누르면 그 선택 전체가 옮겨진다. 누르는 판정은 지우개와 같은 거리(`inkStrokeReach`: 화면 기준 약 8px + 선 굵기/2, 확대해도 같음)이고, 위에 그려진 선이 먼저다. 선 위에서는 커서가 손 모양이다. 형광펜과 문장 표시(형광·밑줄 `mark`)는 글 위에 놓여 잡으면 그 자리에서 글자를 고를 수 없으므로 잡지 않는다(올가미로 옮긴다). 텍스트 상자가 선보다 먼저다. 선이 없는 곳을 누르면 선택이 풀리고 글자 고르기는 그대로다(선을 끌 때는 글자가 골라지지 않는다). 손가락은 화면을 움직이고(선택은 남는다), 링크·핀·단추는 그대로 누르며, 보기 전용 창과 원문이 바뀐 필기에서는 잡지 않는다. 누르기만 하면(약 4px 안) 옮기지 않고 고르기만 한다. 끄는 중 Esc나 실행 취소는 이동을 취소한다. 노트북도 같다(`nbStrokeAt`; 상자는 지금처럼 따로 끈다). 선택은 창 전체에서 하나다(`inkSelectOnly`): PDF 필기 선택, PDF 텍스트 상자, 노트북 선택·상자 중 하나를 고르면 나머지는 풀려, Delete·`Ctrl+D`·색은 마지막에 고른 것에만 작용한다 |
| 다른 쪽으로 옮기기 | 올가미 선택, 선택 도구로 끈 선, 선택 도구로 끈 텍스트 상자·노트북 상자는 놓은 쪽(포인터 아래 쪽, 쪽 밖이면 가장 가까운 쪽)으로 옮겨진다. 화면 위치를 거쳐 그 쪽의 좌표로 바꾸고, 고른 것 전체의 상자가 그 쪽 안에 들어가도록 밀어 넣는다(쪽보다 크면 왼쪽·위를 맞춘다). 그래서 옮긴 것이 쪽 밖으로 나가 보이지 않는 일이 없다. PDF는 `inkDrop`(필기의 `page`가 바뀜, 각 쪽의 `viewport`로 변환), 노트북은 `nbDrop`(쪽의 `strokes`·`items` 소속이 바뀜, 크기는 pt로 유지). 실행 취소 한 번에 두 쪽이 함께 돌아온다. 끄는 동안 내용이 놓일 자리에 그려지고(PDF는 그 쪽의 미리보기 캔버스에 필기와 점선 상자, 노트북은 그 쪽 캔버스와 상자), 원래 자리에서는 감춘다(`inkHide`) |
| 옆 창으로 옮기기 | 같은 끌기를 옆 창 위에서 놓으면 그 창으로 옮겨진다(`inkDrop`이 포인터 아래 창을 고른다: `inkPaneAt`, 노트북 쪽은 `appInk.nb.at`). **원문 ↔ 번역**(동시보기): 두 창은 필기를 따로 저장하므로 한쪽에서 지우고 다른 쪽에 새 id로 더한다(`inkTransfer`, 되돌리기 기록 `transfer` 하나). 놓인 쪽의 좌표로 바꾸고 그 쪽 안에 밀어 넣는 것은 다른 쪽으로 옮기기와 같다. 원문이 바뀐 필기(`stale`)나 아직 쪽이 그려지지 않은 창은 받지 않는다. **PDF → 노트북**(노트북 보기의 왼쪽 PDF): 펜·형광펜 선과 도형은 노트북 쪽의 획(`id`·`tool`·`color`·`width`·`points`·`shape`만), 텍스트 상자는 텍스트 항목(글·크기·색·굵게 등·채움·테두리)이 된다(`inkForNotebook`). 크기는 pt로 유지하고 놓은 자리에서 쪽 안에 들어가게 한다. 글 위의 형광·밑줄(`mark`)은 그 글에 속하므로 PDF에 남는다. 노트북 쪽 변경(`nbChange`의 `extra`)과 PDF 쪽 삭제가 되돌리기 한 번으로 묶인다. 끄는 동안 노트북 쪽 캔버스에 선이 그려지고 텍스트 상자는 점선 상자(`.nb-ghost`)로 보인다. **노트북 → PDF**: 노트북 쪽의 올가미 선택·선택 도구로 끈 선·텍스트 상자를 왼쪽 PDF 위에서 놓으면 그 쪽의 필기가 된다(`appInk.pdf`: `at`이 포인터 아래 PDF 쪽을, `make`가 획과 텍스트 상자를 PDF 필기로, `job`이 더하기와 되돌리기를 만든다. 노트북 쪽은 `nbSendToPdf`). 메모 카드·그림·출처 카드는 노트북의 것이라 남는다. 끄는 동안 PDF 쪽 미리보기 캔버스에 그려지고 노트북 쪽에서는 감춘다. 보기 전용 창으로는 옮기지 않는다. 포인터 아래 창은 상자 비교로 찾는다(`elementsFromPoint`는 글자 조각을 모두 훑어 이동마다 프레임의 절반을 썼다) |
| 복사·붙여넣기 | `Ctrl+C`는 고른 것(PDF: 올가미 선택·선택 도구로 누른 선과 도형·텍스트 상자, 노트북: 선택·누른 텍스트 상자)을, `Ctrl+V`는 그것을 포인터 아래의 PDF 쪽이나 노트북 쪽에 가운데를 맞춰 붙인다(포인터가 어느 쪽 위도 아니면 보고 있는 쪽 가운데). 붙인 것이 선택되고 되돌리기 한 번이다. 클립보드에는 자체 형식(`application/x-app-ink`: 노트북 모양의 획과 텍스트 항목, 상자 왼쪽 위 기준 pt)과 텍스트 상자의 글(`text/plain`)을 함께 넣는다. `copy`·`paste` 이벤트로 처리하며(`ink.js`, 노트북 쪽 복사는 `notebook.js`), 글자를 고른 상태·입력 칸·편집 중인 상자·대화상자에서는 원래 복사·붙여넣기가 그대로 동작한다. 글 위의 형광·밑줄, 노트북의 메모 카드·그림·출처 카드는 복사하지 않는다. PDF에 붙이기는 `appInk.pdf.make`, 노트북에 붙이기는 `appInk.nb.paste` |
| 끄는 손 커서 | 끄는 동안의 쥔 손 커서는 포인터를 잡은 요소 하나의 `ink-grabbing` 클래스(잡은 요소가 없는 텍스트 상자 끌기는 창을 덮는 `.ink-grab-sheet`)로 보인다(`inkGrabbing`). `<body>`에 클래스를 붙이면 모든 쪽의 글자 조각이 스타일을 다시 받아, 끌기 시작과 끝마다 0.4~0.8초 멈췄다 |
| 올가미·손 | 올가미로 둘러 고르고, 안쪽을 끌어 옮긴다. 올가미로 고른 상자 위에 마우스를 올리면 커서가 손 모양(끄는 동안 쥔 손)으로 바뀌고, 상자 밖에서는 다시 올가미 모양이다. 손은 올가미로 고른 것을 페이지 어디서 끌어도 옮기고, 선택이 없으면 화면을 움직인다. 올가미 선택은 손이나 선택 도구로 바꾸면 남고(손은 페이지 어디서든, 선택 도구는 그 안의 펜 선을 눌러 그것을 옮긴다), 쓰는 도구를 고르거나 Esc를 누르면 사라진다(키보드가 글 칸에 남아 있어도. 노트북도 같다: `inkSelectionForTool`). 선택 도구로 아무것도 잡지 않은 곳을 누르면 선택이 풀린다. 선택 위 작은 막대에서 `복제`(조금 옆에 복사하고 그것을 선택, `Ctrl+D`)와 `삭제`(`Delete`)를 한다. 노트북 페이지에서도 같은 도구를 모두 쓴다. 올가미는 필기와 상자(텍스트·그림·출처 카드)를 함께 골라 옮기고, 모서리로 크기를 바꾸고(상자 글자 크기도), 복제·삭제·색 바꾸기를 한다. 손은 선택이 있으면 그것을 옮기고 없으면 페이지를 움직인다. 부분 지우개, 레이저, 그리고 멈추기도 같다. 메모 도구는 누른 곳의 텍스트 상자에 쓰거나 그 자리에 새 상자를 만든다(노트북 형식은 바뀌지 않는다). 위쪽 끝의 선택은 막대가 아래에 뜬다 |
| 그리고 멈추기 | 펜으로 그린 뒤 펜을 약 0.5초 멈췄다 떼면 직선·사각형·삼각형·타원에 가까운 획이 반듯한 도형으로 바뀐다(삼각형은 모서리 셋이 뚜렷하고 모든 점이 변 가까이 있을 때; 변 중간에서 시작해도 된다)(저장은 도형 도구와 같은 도형 획, 실행 취소 한 번에 사라짐). 맞지 않으면 그린 그대로 둔다. 멈춘 시간은 펜이 움직임을 멈춘 점부터 잰다(떼는 순간에도 점이 하나 더해지므로) |
| 올가미 크기·색 | 올가미 선택 상자 오른쪽 아래 손잡이를 끌면 왼쪽 위를 기준으로 비율을 지켜 크기가 바뀐다(선 굵기·메모 글자 크기도 함께). 선택이 있는 동안(올가미·손·선택 도구) 색을 누르면 펜 색 대신 선택한 필기의 색이 바뀐다. 선택이 없을 때 색이나 굵기를 누르면 펜으로 바뀌고, 그때 남은 선택은 풀린다. 둘 다 원래 획을 새 획으로 바꾸는 실행 취소 한 단계다 |
| 쪽 썸네일 | 원문 도구 줄의 `쪽` 버튼이 원문 왼쪽에 썸네일 띠를 연다. 보이는 썸네일만 그리고, 현재 쪽을 표시하며, 누르면 그 쪽으로 이동한다(↩로 돌아옴). 열림 여부를 기억한다 |
| 주석 모아 보기 | 주석 탭의 `모아 보기`가 파일 주석, 선택 문장 강조(인용문), 텍스트 상자(이전 이름 페이지 메모), 형광펜 표시(쪽별 개수)를 쪽 순서로 보여 준다. 각 줄은 그 쪽으로 이동한다. `메모에 추가`는 논문 메모 뒤에 날짜 제목과 함께 `(p. 3) "인용문" — 메모` 형식으로 덧붙이고 기존 메모는 바꾸지 않는다 본문에 그림이 든 주석(그림 설명)은 메모처럼 그림과 글을 그대로 보여 주고(`renderNote`), 그림이 없는 주석은 한 줄로 이어서 보여 준다. 종류 표시는 밑줄·강조·텍스트 상자·형광펜에만 붙고, 주석은 그 자리에 줄 끝까지 닿는 제목 칸을 두고 본문은 그 아래 줄에 둔다(`data-annot-title`: 주석 카드의 제목 칸과 같은 저장 경로 `queueAnnotationSave`·`flushAnnotation`). 사용자가 붙인 제목이 굵게 보이고, 붙이지 않은 주석은 비어 있다(자동 제목 `N쪽`은 쪽 단추와 겹친다). 여기서 제목을 고치면 주석 탭의 카드에도 바로 반영되고(`inkCollectionTitled`), 칸을 떠나거나 Enter를 누르면 바로 저장한다. 새 창의 목록에서도 같다. |
| 요약·메모 모아 보기 | 새 창의 목록은 읽기 좋은 폭(860px)까지만 넓어지고 창이 더 넓으면 가운데에 놓여 남는 여백이 좌우 같다(주석 모아 보기 창도 같다). 요약·메모·주석 탭의 머리 줄에는 같은 모아 보기 아이콘(`paths.collect`, `collectButton`: 겹친 카드 세 장에 +)이 있다. 요약은 네 부분을, 메모는 그 자료의 메모를 탭의 정렬 순서대로, 제목(메모는 날짜도)과 본문을 한 화면에 그려 보여 준다(`notes.js`의 `openNoteCollection`·`noteCollectionHtml`). 읽기 전용이고, 주석 모아 보기와 같은 큰 대화상자(크기 기억 `app-annotations-wide-size`)와 `새 창에서 보기`를 쓴다. |
| 탭 머리 줄의 도구 | 오른쪽 패널 일곱 탭의 머리 줄 단추는 모두 같은 아이콘 단추다(`.head-tool`: 테두리 없음, 28px 칸, 18px 아이콘 — AI 탭의 크기, 이름은 `title`·`aria-label`). 켜진 것(`aria-pressed`·`aria-expanded`가 `true`)은 파란색이다. 서지: `자동 채우기 · 인용 복사 · 편집 · 제목으로 파일 이름`(`paths.bibFill`·`bibCite`·`bibEdit`·`bibRename`), 첨부: `PDF 첨부`(`attach`), 요약: `AI 요약 · 모아 보기`, AI: `지난 대화 · 메모로 보내기 · 새 대화 · 새 창`, 주석: `그림 영역 상자 · 주석 밑줄 · 모아 보기`, 메모: `순서 · 모아 보기 · 새 메모`, 태그: `AI 추천 · 태그 지정`(`tag`). 모아 보기 아이콘은 겹친 카드 세 장에 +(`paths.collect`). 태그 입력 칸의 `추가`와 첨부 줄의 `다시 연결`은 머리 줄 도구가 아니어서 글자 단추다. 요약 탭과 태그 탭의 AI 도구만은 넓게 편집 창의 것과 같은 이름 붙은 알약 단추(`ai-pill`)이고, 이름은 하는 일대로 `AI 요약`·`AI 추천`이다. |
| 탭 머리 줄의 이름 | 머리 줄은 어느 탭이나 서지 탭처럼 이름을 `h3`(13px, 굵게)로 시작하고 개수는 그 옆의 작은 회색 글자(`.count`)다: `서지정보`, `첨부파일 1`, `요약 0/4`, `주석 3 (그림 1 · AI 2)`, `메모 2`, `태그 0`, 요약 탭 아래의 `AI 요약 기록 1`. AI 탭은 대화 제목이 그 자리다. |
| AI 대화·결과 제목 고치기 | AI 탭의 대화 제목과 AI 결과 카드의 제목 칸은 제목을 붙이지 않았으면 비어 있고 질문(기본 이름)이 placeholder로 보인다. 칸을 누르면 그 이름이 선택된 채로 들어와 고쳐 쓸 수 있고, 그대로 두고 나가면 다시 비어 제목으로 저장하지 않는다(`insight.js`의 focusin·focusout, `insightRename`). |
| 메모 순서 고르기 | 메모 탭의 순서 아이콘(`paths.memoSort`, 메모가 둘 이상일 때)을 누르면 그 아래에 순서 목록(`.head-menu`, 고정 위치)이 열리고 지금 순서가 표시된다. 고르면 `app-memo-sort`에 저장하고 닫는다. 다른 곳 누름·Esc·스크롤로도 닫힌다(`notes.js` `memoSortClose`). |
| AI 요약 요청 | 요약 탭의 AI 요약 아이콘(`insight.js` `insightSummaryButton`, `ai-summary-open`)은 바로 보내지 않고 요청 칸을 연다(`insightPanel`의 `insight-summary-form`): 요청 사항(선택), ⓘ, 보내기(Enter), 그 아래 연결·모델 칩. 보내기(`ai-summary`)를 눌러야 요청이 나간다. 요청 사항은 `payload.request`로 가서 `insight.cjs` `summarize`가 논문과 함께 데이터(`request`)로 보내고, 지시문에는 그 한 문장만 덧붙는다(요청이 없으면 지시문과 보내는 내용이 전과 같다). 결과 기록에도 `request`로 남는다. 보내면 요청 칸은 닫히고, 쓰던 요청은 요약이 끝날 때까지 자료별로 남아 있다(`insightState.summaryRequest`). |
| 질문 칸 높이 | AI 질문 칸(`.note-ai-composer`의 textarea)에는 모서리 손잡이가 없다. 칸 테두리의 아랫줄(아래 7px)에 포인터를 올리면 위아래 화살표가 되고 줄이 파랗게 바뀌며, 거기서 끌어 높이를 바꾼다(`notes.js` `composerEdge`, 36px~창 높이의 70%). 높이는 전처럼 `app-ai-question-height`에 기억한다. 창을 가득 채우는 넓게 쓰기 칸은 해당 없다. |
| 선택 도구 막대·단축키 | 선택 도구로 원문·번역(원문 배치)의 문장을 고르면 선택 위에 `밑줄 긋기 U`·`하이라이트 H`·`주석 추가 N`·`복사 Ctrl+C`가 한 줄로 놓인 막대가 바로 뜬다(선택이 풀리거나 스크롤·Esc·사용 후 사라짐). 선택이 있을 때 `U`·`H`·`N` 키가 같은 일을 한다(키 위치로 판정해 한글 자판에서도 동작, 입력 칸·편집기·대화상자에서는 제외). `AI 설명`은 AI 탭을 열고 그 문장과 쪽으로 `선택 설명`을 시작한다(보내기 전 확인 창은 같다). 이 막대는 글상자 서식 막대(`.ink-text-bar`)와 다른 `.ink-select-bar`이다 |
| 강조·밑줄 지우기 | 선 전체 지우개도 강조·밑줄(`mark`)을 줄 상자에 닿으면 지운다(실행 취소 한 번에 복구). 부분 지우개는 이전과 같다 |
| 형광펜 색·최근 색 | 형광펜 고정 4색은 노랑 `#fffc00`·연두 `#00f600`·분홍 `#ff3fbf`·하늘 `#00f4f6`다. 흰 종이에 곱하기·불투명도 0.35로 칠하면(보이는 색 = 1 − 0.35×(1 − 값), 채널별) 예시의 파스텔 `#fffea6`·`#a6fca6`·`#ffbce9`·`#a6fbfc`로 보이도록 고른 값이다(이전 `#fde047`·`#4ade80`·`#f472b6`·`#60a5fa`, 그 전 노랑 `#facc15`). 1.1.9에서 분홍을 조금 연하고 더 분홍빛인 `#ff3fbf`로 바꾸고, 예전 분홍 `#cc00ee`(보이는 색 `#eda6f9`)는 `보라`라는 이름으로 `+` 패널 둘째 줄 끝에 둔다. 예전 분홍을 고른 채로 올라오면 그 색을 색 줄의 추가한 색으로 넣어 그대로 쓴다(`inkState.custom`, 3개까지). 이미 그은 획·하이라이트는 그은 색 그대로이고, 저장된 선택이 이전 고정색이면 같은 이름의 새 색으로 읽는다(사용자가 그 색을 추가해 둔 경우는 그대로). 형광펜 `+` 패널은 첫 줄에 이전 4색과 주황 `#f1a118`, 둘째 줄에 고정 4색과 보라 `#cc00ee`(예전 분홍), 셋째·넷째 줄에 텍스트의 밝은 색 줄(넷째 줄의 진한 남색 대신 보라 `#1820e0`)을 둔다. 주황 `#f1a118`·보라 `#1820e0`도 같은 식으로 `#fadeae`·`#aeb1f4`로 보인다. 견본은 칠하기 전의 값 그대로 보인다. 최근 쓴 색은 펜·형광펜 각 6개(고른·추가·지운 색)를 기억하고, `+` 패널의 마지막 줄에 넷까지 보인다 |
| 선택 문장 우클릭 | 원문·번역(원문 배치)에서 문장을 고르고 우클릭하면 선택 막대와 같은 가로 한 줄 메뉴가 뜬다(←→·↑↓·Esc). 밑줄은 선택 강조와 같은 `mark` 획에 `style: 'underline'`을 더한 것으로 펜 색을 쓰고, PDF 내보내기에서 원문은 표준 `/Underline` 주석, 번역은 글자 아래 선이 된다. `주석 추가`는 쪽·인용문을 채운 주석 창을 연다 |
| 주석 위치 표시 | 원문에서 고른 문장으로 만든 주석은 그 줄 상자(`rects`, PDF 좌표)를 함께 저장하고, 원문 쪽에 점선 밑줄과 끝의 주황 핀으로 표시된다. 위치 없는 주석은 쪽 오른쪽 위에 핀만 둔다. 핀에 마우스를 올리면 인용문·내용이 뜨고, 누르면 주석 탭에서 그 주석을 보여 준다 |
| `Esc` | 열린 굵기 막대를 닫고, 그다음에는 선택 도구로 돌아간다 |

출처 메모: `주석 추가`는 PDF 도구 줄의 읽기 상태 왼쪽에 따로 놓여 오른쪽 패널을 열지 않아도 쓸 수 있다(창이 좁아 읽기 상태가 한 버튼으로 줄면 아이콘만 남는다). 저장하면 쪽 번호와 함께 알림이 뜨고, 목록은 주석 탭에 있다. 주석 탭에는 `모아 보기`만 둔다. 누르면 현재 보이는 원문 페이지와 선택한 텍스트가 페이지·인용문 칸에 미리 채워진다. 주석의 `n페이지 ↗`는 PDF.js 보기를 해당 페이지로 이동시킨다. 기존 코드는 더 이상 존재하지 않는 iframe을 찾아서 이동하지 못했다.

### 데이터와 좌표

- 좌표는 PDF 기본 사용자 공간에 저장한다. 회전·확대 전 단위이고 CropBox 원점을 포함한다. 화면에서는 PDF.js `viewport.convertToPdfPoint`/`convertToViewportPoint`로 바꾸고, 페이지마다 `view`(CropBox)·`/Rotate`·`/UserUnit`을 함께 기록한다. 페이지 번호는 0부터 센다.
- 스트로크는 `{id, page, tool, color, width(pt), points:[x,y,압력,ms]…, device}` 형식이다. 원래 입력점을 보존하고, 화면 표시에만 중간점 곡선을 쓴다. 도형 획에는 `shape`(`line`·`rect`·`ellipse`·`triangle`·`arrow`)가 붙고, 화면·내보내기 모두 꼭짓점을 곧은 선으로 잇는다.
- 저장 위치는 `.betanote/ink/<첨부 ID>/`다. `library.json`과 분리돼 있어서 펜을 쓸 때마다 전체 저장소를 다시 쓰지 않는다.
  - `<표면>.log`: 작업 한 묶음마다 한 줄씩 추가하고 `fsync`한다. 줄마다 순번, 원문 해시, 체크섬이 있다.
  - `<표면>.json`: 400줄마다 만드는 스냅샷이다. 스냅샷을 쓴 뒤 로그를 비운다.
  - 다시 열 때는 스냅샷 이후의 로그를 재생한다. 끊긴 마지막 줄은 버리고, 이미 반영된 순번은 건너뛴다. 작업은 반복 적용해도 결과가 같다(추가·삭제 표시·복구).
  - 지우기는 `deletedAt` 표시로 남는다. 실행 취소하면 같은 선이 복구된다.
- 표면은 `original`(첨부의 원문 해시에 묶임)과 `t-<번역 revision>`이다. 번역 revision은 저장된 번역 기록(원문 해시·모델·지침 버전·언어·생성 시각·페이지)의 SHA-256 앞 24자다.
- 번역에 첫 필기를 하면 그 번역 기록을 `base-<revision>.json`으로 복사해 둔다. 다시 번역해 캐시가 바뀌어도 이 바탕과 필기는 남는다. 번역 화면의 `필기한 이전 번역` 선택 상자로 다시 볼 수 있고, 그 상태로 PDF를 내보낼 수 있다. 이전 바탕을 보는 동안에는 다시 번역 버튼을 숨긴다.
- 원문 PDF 내용이 바뀌면(해시 불일치) 필기는 보관하되 표시·수정하지 않고 안내만 띄운다. 다른 버전으로 위치를 옮기는 기능은 설계대로 별도 작업이다.
- 앱을 종료할 때 메인 프로세스는 이미 받은 필기 쓰기가 끝날 때까지 기다린 뒤 저장소 잠금을 푼다.

### 내보내기

| 대상 | 필기 포함 | 필기 불포함 |
| --- | --- | --- |
| 원문 PDF | 원본에 표준 `/Ink` 주석을 추가한다(`pdf-lib`). 각 주석에는 외형 스트림(/AP), `/NM betanote-<id>`, `/T βnote`, 인쇄 플래그가 있다. 원문 텍스트·벡터는 그대로이고, 다른 뷰어에서 주석을 숨기거나 지울 수 있다 | 원본 파일과 바이트 단위로 같다 |
| 번역 PDF | 기존 HTML 인쇄 경로에서 페이지마다 SVG 벡터 레이어를 합성한다 | 기존 출력과 같다 |

선택 문장 강조(`mark`)는 선택이 준 줄 상자(`rects`)를 그대로 저장한다. 선택 안에 통째로 든 줄은 상자가 둘(요소 상자와 글자 상자)이고 이웃 줄의 상자도 조금 겹치므로, 그릴 때는 `core/ink-marks.cjs`의 `highlightBoxes`로 다른 상자 안에 든 상자를 빼고(줄마다 하나) 남은 상자를 한 도형으로 한 번만 칠한다. 화면(캔버스 `Path2D` 한 번 `fill`), 원문 PDF(`/Highlight`의 QuadPoints와 외형 스트림의 `re … f` 한 번), 번역 인쇄(SVG `path` 하나) 모두 같다. 반투명·곱하기라 상자마다 따로 칠하면 겹친 곳이 진해진다(가운데 줄이 진하던 문제, `tests/highlight-smoke.cjs`).

두 옵션 모두 내보내는 순간 메인 프로세스가 디스크에 저장된 필기를 읽어서 만든다. 내보내기 전에 화면의 미저장 입력을 먼저 저장하고, 저장에 실패하면 내보내지 않는다. 번역 재요청·AI 호출·번역 캐시 변경은 없다. 원본 PDF 경로에는 덮어쓸 수 없다.

### 그림 영역 상자·주석 밑줄

오른쪽 메뉴 주석 탭의 `모아 보기` 왼쪽에 있는 켜기/끄기 아이콘 단추 두 개(켜져 있으면 파란색, 슬라이드 스위치는 없다; 그림 설명·주석 추가와 같은 아이콘; `desktop/ink.js` `markToggle`, `desktop/notes.js`의 주석 탭)를 켜면 원문 위에 그림 설명이 있는 영역(그림 주석의 `figure`, 그림 메모의 `#figure` 위치)에 파란 대시 상자, 문장 주석(`rects`)의 줄마다 주황 대시 밑줄을 그린다(`inkAnnotationMarks`, 핀 아래 층). 선은 1.5pt(펜 기본 굵기)이고 쪽 확대와 함께 커진다. 처음엔 꺼짐이고, 켠 상태는 이 PC의 `localStorage`(`betanote-marks`)에만 둔다. 저장 형식은 바뀌지 않으며 위치가 없는 옛 항목은 그리지 않는다. 한 줄의 상자들은 `core/ink-marks.cjs`의 `joinLineBoxes`로 합쳐 한 줄만 긋는다(화면과 PDF가 같은 함수). 줄 판정은 합친 상자가 아니라 받은 상자끼리 한다. 두 상자가 높은 쪽 높이의 절반 이상 세로로 겹치고 가로로 낮은 쪽 높이의 절반 안에 있으면 같은 줄이다(두 줄 높이의 드롭캡은 어느 줄에도 붙지 않는다). 밑줄은 그 줄 상자 전체 너비로, 줄 너비의 절반 이상을 덮는 상자 가운데 가장 깊은 아래 끝에 긋는다(선택이 한 줄에 글자 몸통 상자와 글자 전체 상자를 함께 주어도 p·y·g 아래로 간다). 그런 상자가 없으면 줄 너비를 가장 많이 차지하는 아래 끝을 쓰고, 같으면 더 깊은 쪽을 쓴다. 그래서 좁은 아래첨자·위첨자·큰 기호 상자는 밑줄 높이를 움직이지 않는다. 유한한 숫자 4개가 아닌 상자는 뺀다.

원문 PDF를 **필기 포함**으로 저장하면 켜진 표시도 같은 모양의 인쇄 주석으로 들어간다(`inkShownMarks` → main `cleanMarks` → `desktop/ink.cjs` `inkedOriginal`; 상자 `/Square`, 밑줄 `/Line`, `[4 3]` 대시). 위치는 필기와 같은 `viewportTransform`을 거꾸로 써서 정한다. 쪽 정보가 오지 않았거나 모양이 맞지 않으면 그 쪽을 PDF.js 규칙으로 직접 읽는다(`pageGeometry`): 상자는 숫자 4개를 바로 세운 것만 쓰고(MediaBox가 없거나 이상하면 US Letter, CropBox가 이상하면 MediaBox), CropBox∩MediaBox, 90° 단위 회전(아니면 0), 양수 UserUnit(아니면 1)이다. pdf-lib 조회가 예외를 내는 값(숫자 아닌 `/UserUnit`·`/Rotate` 등)도 예외 없이 이 규칙으로 대체하고, 그래도 읽지 못한 쪽은 그 표시만 뺀다(저장 전체는 실패하지 않는다). 값이 유한하지 않거나 쪽 단위로 1e6을 넘는 표시도 하나만 뺀다. 저장 알림은 넣은 상자·밑줄 수를 함께 적는다. 실제로 넣은 것이 있을 때만 이름에 `-필기`가 붙고, 아무것도 넣지 못하면(필기 포함을 끈 경우 포함) 원본과 바이트까지 같다. 번역 PDF와 번역 창에는 넣지 않는다.

### 되돌리기 기록, 지우개, 지운 획

- **노트북의 되돌리기**(`nbChange`, `nbSnap`, `nbDiff`, `nbApply`). 바뀐 쪽만 기록한다. 쪽은 그 필드와, 같은 획 객체를 가리키는 획 배열(획은 제자리에서 바꾸지 않고 새 객체로 바꾼다: 색 바꾸기도 `{...st,color}`), 복사한 항목(상자는 제자리에서 고친다)으로 남는다. 쪽을 더하거나 빼거나 옮기면 모든 쪽을 남긴다. 예전에는 바뀔 때마다 노트북 전체를 글로 두 번 떠서 기록했다(5쪽 3.1MB 노트북에서 획 하나 24ms → 0.1ms, 되돌리기 500개의 메모리도 그만큼). 펜을 뗄 때 저장은 다른 변경처럼 400ms 묶는다(창을 닫을 때는 바로 저장). 저장은 노트북을 그대로 넘긴다(`invoke`가 그 자리에서 복사한다).
- **지우개**. 노트북의 획 지우개는 PDF 쪽과 같이 선분까지 본다(`appInk.strokeReach`). 부분 지우개(PDF·노트북)는 닿은 점과, 두 끝이 닿지 않아도 지나간 선분의 두 끝을 뺀다(`inkPartialHits`): 도형·Shift 직선·곧게 편 형광펜은 꼭짓점만 점이라 가운데를 지나가도 지운다.
- **확대·다시 그리기와 선택**. 쪽이 다시 그려지면(확대, 스크롤 뒤 다시 그림) 선택 상자를 그 쪽의 새 크기로 다시 재어 보인다(`inkSelectionRefit`). 텍스트 상자 선택 표시도 다시 붙인다. Delete와 색이 보이지 않는 선택에 작용하지 않게 하려는 것이다.
- **노트북 → PDF로 옮기는 긴 글**. PDF 쪽 텍스트 상자는 2,000자까지다(`ink.cjs`). 넘는 상자는 노트북에 두고 알리며, 나머지만 옮긴다(예전에는 묶음 전체가 저장에서 거절되어 노트북에서 뺀 것까지 잃었다). 붙여넣기도 넘는 글은 만들지 않는다.
- **필기를 읽지 못했을 때, 동기화 뒤**. 읽기에 실패한 필기 문서는 기억하지 않아 논문을 다시 열면 다시 읽고, 그동안은 그 위에 쓰지 않게 한다(보이지 않는 필기 위에 쓰는 것을 막음). 동기화가 끝나면 저장할 것이 없는 필기 문서는 다시 읽어 다른 기기의 필기가 보인다(`appInk.reloadAll`).
- **지운 획**. 지운 획은 표시(`deletedAt`)로 남아 되돌리기와 동기화가 쓴다. 지운 지 30일이 지난 표시는 파일을 통째로 다시 쓸 때(`compact`) 뺀다(`ERASED_KEPT_DAYS`). 필기 수가 상한(100,000)에 닿으면 새 필기를 거절하기 전에 지운 획 표시를 모두 빼고 다시 쓴다.
- **긴 메모의 입력**(`live-editor.mjs`). 50,000자 이상인 메모는 키를 누르거나 커서를 옮길 때마다 메모 전체를 다시 읽지 않는다. 보이는 표시는 편집을 따라 옮기고, 150ms 동안 입력이 멎으면 다시 계산한다. 찾은 표기(`scan`)는 문서마다 기억한다(커서만 옮기면 다시 읽지 않음). 600KB 메모에서 입력 한 번 83ms → 7.5ms, 커서 이동 7ms.
- **Esc와 한글 조합**. 조합 중의 Esc(`isComposing`, keyCode 229)는 입력기의 것이라, 앱의 어떤 Esc 처리도 받지 않게 창에서 먼저 멈춘다(`app.js`). 메모 접기나 상자 닫기로 이어지지 않는다.
- **메모 읽기 화면의 목록과 표기**(`markdown.js`). 항목 사이에 빈 줄이 있어도 한 목록이고(`1. 2. 3.`), `3.`으로 시작한 목록은 `<ol start="3">`이다. `\*`처럼 역슬래시 뒤의 표기 글자는 그 글자 그대로다. 표의 칸은 `` ` `` 코드 안이나 `\|`의 `|`에서 나뉘지 않는다.

### 측정하지 못한 것과 남은 제약

- 실제 펜 기기에서 필기감, 지연(입력→페인트 p95 25ms, 펜끝→표시 50ms 목표), 팜 리젝션을 측정하지 않았다. 압력·coalesced events 처리는 구현했지만 기기 검증은 하지 않았다(K-02).
- 한 획을 쓰는 도중에는 저장하지 않는다. 펜을 떼는 순간 로그에 기록되므로, 강제 종료 때 잃을 수 있는 것은 쓰는 중이던 획 하나다.
- 번역 화면의 섹션 보기에는 필기하지 않는다. 후속 범위다.
- 이전 번역 바탕은 번역 기록과 현재 배치 코드로 다시 그린다. 앱 업데이트로 배치 규칙이 바뀌면 번역 글자 위치가 조금 달라질 수 있다. 필기 좌표 자체는 PDF 페이지 좌표라서 바뀌지 않는다.
- 메타데이터 백업에는 필기가 들어가지 않는다. 필기와 번역 바탕은 `저장소 관리`의 전체 백업에 포함된다.
- 이후 같은 브랜치에서 선택 문장 강조, 페이지 메모, 도형, 올가미, 부분 지우개, 노트북, 전체 백업, 기기 간 동기화를 추가했다(40번).
- 암호화된 PDF에는 필기를 합칠 수 없다. 이때는 불포함 저장을 안내한다.

### 원문·번역 PDF의 텍스트 상자

텍스트 상자(필기의 `text` 획)는 노트북 상자처럼 선택 도구로 다룬다. 누르면 선택되어 테두리와 ×가 보이고, 끌면 옮겨지며(놓을 때 한 번의 실행 취소 단계), 곧바로 한 번 더 누르거나 두 번 누르면 편집이 열린다. 선택한 상자는 ×나 Delete(또는 Backspace)로 지우고 Esc나 다른 곳을 누르면 선택이 풀린다. 텍스트 도구로 누르면 바로 편집이 열린다. 편집 막대의 휴지통으로도 지운다.

편집을 열고 닫아도 글자가 움직이지 않는다(1px 안). 쪽은 상자의 글을 캔버스에 줄마다 위에서부터(`textBaseline top`, 줄 간격 1.3) 그리고, 편집기(textarea)는 1.3 줄 상자에 놓는다. 두 방식의 기준선 높이가 다르고(글꼴의 ascent·descent가 줄 간격을 나누는 만큼, 24pt에서 약 7px, 72pt에서 약 20px 아래), 공백 폭도 다르다(캔버스 0.224em, DOM 0.28em). 그래서 편집기 쪽을 그려진 글자에 맞춘다(`inkTextFit`, 글꼴마다 한 번 재어 기억). 편집기 글을 그 차이만큼 올리고(`top`), 공백을 그만큼 좁힌다(`word-spacing`). 기울임의 마지막 글자 꼬리와 내림 글자는 편집기 상자 오른쪽·아래로 나가므로, 그만큼 여백을 주되 음수 여백으로 상자 크기에는 넣지 않는다. 그리는 쪽(화면·인쇄)은 바꾸지 않았다. 노트북 상자는 읽을 때와 편집할 때 같은 textarea라서 움직이지 않는다. 검증: `npm run test:textbox`의 위치 비교(빨간 글자 가장자리, 편집 전·중·후, 100%·200%).

### 텍스트 상자의 배경과 테두리

PDF 쪽의 텍스트 상자와 노트북 텍스트 상자는 같은 서식 막대(`ink.js`의 `inkTextBar*`, 노트북은 `appInk.textBar.open`)를 쓰고, 같은 선택 필드로 배경과 테두리를 저장한다. 필드가 없으면 무색이다.

| 필드 | 값 | 없으면 |
| --- | --- | --- |
| `fill` | `'#rrggbb'`(불투명) | 배경 없음 |
| `border` | `{ color: '#rrggbb', width: 0.5~6(pt, 페이지 단위), style: 'solid' \| 'dashed' \| 'dotted' }`(세 키만) | 테두리 없음 |

- 검사와 정리는 `core/ink-marks.cjs`의 `validTextLook`·`cleanTextLook` 한 곳이다. PDF는 `ink.cjs`의 `validStroke`가 잘못된 값을 거절하고 `cleanStroke`가 소문자로 정리해 남긴다(필기 로그, 압축, 동기화 병합 모두). 노트북은 `notebook.cjs`의 `validItem`이 거절하고 항목을 그대로 저장한다.
- 새 상자는 언제나 배경·테두리 없이 시작한다. 배경·테두리는 마지막 선택을 기억하지 않는다. 글자색과 글자 크기는 서식 막대에서 고른 마지막 값을 이 PC에 기억해(`app-ink`의 `textColor`·`textSize`, 크기는 6~72, 0.5pt 단위) PDF와 노트북의 새 상자가 그 값으로 시작한다(`appInk.textBar.color`·`size`). 기억된 크기가 없거나 잘못되면 24pt다. 상자를 여는 것이나 올가미로 크기를 바꾸는 것은 기억하지 않는다.
- **글자 크기 칸**(1.1.9). 서식 막대의 크기는 직접 넣는 칸과 `▾` 목록(8–72의 16개, 지금 크기 표시)이다. 목록은 드롭다운 목록처럼 칸 바로 아래에 칸 너비 이상으로 한 줄에 하나씩 놓이고, 길면 그 안에서 스크롤하며 지금 크기가 보이게 열린다. 제목·안내문·꼬리는 없다. 칸의 툴팁도 `글자 크기 (pt)`뿐이다. 겉모양은 1.1.8까지의 크기 선택 상자(`select`)와 같다. 폭 56px인 한 칸의 왼쪽에 숫자, 오른쪽에 작은 화살표가 있다. 숫자를 누르면 그 자리에서 고쳐 쓰고, 화살표를 누르면 목록이 열린다. 칸 안에 커서가 있으면 칸 전체에 파란 테두리가 생긴다. 칸에는 6–72 사이 크기를 0.5pt 단위로 넣는다("10.5", "10,5", "12pt"도 읽음, `inkSizeValue`). Enter나 칸을 떠나면 적용, Esc는 상자의 크기로 되돌리고(칸 값을 먼저 되돌려 늦은 change가 적용하지 않게), ↑ ↓는 목록의 다음 크기로 바로 적용한다. 숫자가 아니면 알리고 그대로 두며, 범위 밖은 끝값으로 맞추고 알린다. 범위를 넓히지 않은 까닭: 저장·동기화 검사(`ink.cjs validStroke`, `notebook.cjs`)가 6–72만 받아, 넓히면 아직 올리지 않은 다른 기기가 그 기록을 거절한다. PDF와 노트북 상자는 같은 막대(`appInk.textBar`)를 쓴다.
- **PDF 상자의 크기**: 글자는 저장된 점(`points[0..1]`)에서 시작하고, 그 둘레에 안쪽 여백(글자 크기의 1/4 pt)과 그 바깥의 테두리가 붙는다(`textBoxFrame`). 그래서 테두리를 굵게 해도 글자는 움직이지 않고 테두리가 글자를 덮지 않는다. 글자 폭은 상자를 마칠 때 재어 `w`(pt)로 저장한다(이전 판에서 정렬용으로 이미 저장하던 필드). 화면(`inkPaint`), 편집기(`inkTextLayout`), 누르기·지우개·선택 영역(`inkBox`), 번역 PDF 인쇄(`ink.cjs`의 `overlaySvg`: 글자 앞의 `rect` 둘, `stroke-dasharray`)가 모두 같은 크기를 쓴다. `w`가 없는 예전 상자는 화면처럼 글자 수로 폭을 어림한다(예전 상자에는 배경·테두리가 없으므로 실제로 쓰이지 않는다).
- 글자 폭은 한 규칙이다(`ink.js`의 `inkTextWidth`): 저장된 `w`, 없으면 지금 잰 가장 긴 줄(인쇄는 잴 수 없어 글자 수로 어림하지만 `w` 없는 상자에는 배경·테두리가 없다). 올가미로 크기를 바꾸면 글자 크기는 6~72pt로 반올림되고, `w`와 테두리 굵기는 실제로 바뀐 비율(새 크기/옛 크기)을 따른다. 노트북 상자는 상자와 함께 테두리 굵기도 배율대로(0.5~6pt) 바뀐다(`nbMovedItem`).
- 인쇄(`overlaySvg`)는 화면(`inkDrawPage`)과 같은 순서로 그린다: 형광펜 먼저, 나머지는 만든 순서. 배경이 있는 상자 뒤에 그은 선은 상자 위에 보인다.
- 디스크에서 읽은 필기·노트북은 읽을 때 검사하지 않으므로, HTML·SVG·style에 넣는 곳(서식 막대·패널, `nbTextStyle`, `overlaySvg`, `notebookHtml`)이 색을 `#rrggbb`일 때만 쓰고(`hexColor`) 배경·테두리는 검사를 통과할 때만 그린다(`textLook`).
- 노트북 상자의 되돌리기 단계는 편집 한 번(열기부터 마치기까지)이다(`nbTextStepStart`·`nbTextStepEnd`). 시스템 색 고르기 창이 잠시 포커스를 가져가도 글자색·배경·테두리의 '다른 색'이 같은 단계에 든다.
- 선: 파선은 굵기의 3배를 긋고 2배를 띄우며, 점선은 둥근 끝으로 굵기의 2배마다 점을 찍는다(`textBorderDash`). 노트북은 CSS `border`(`dashed`·`dotted`)를 쓴다.
- **노트북 상자의 크기**: 상자 크기(`w`·`h`)는 그대로이고, 테두리는 그 안쪽에 그린다(`box-sizing:border-box`). 화면(`nbTextStyle`, 굵기는 글자처럼 페이지 배율을 따름)과 내보내기(`notebook.cjs`의 `.text`: `background-color`, `border:<굵기>pt <선> <색>`)가 같다.
- 편집 중 표시는 저장된 테두리와 별개다. PDF 편집기의 파란 선과 노트북의 편집 중·마우스 올림 표시는 상자 바깥의 `outline`이다. 예전의 크림색 배경(상자와 편집기)은 없앴다. 편집기 배경은 그 상자의 배경색이고 없으면 투명이다.
- 화면: 서식 막대의 목록 단추 뒤에 `상자 모양` 단추(지금 배경·테두리를 미리 보여 줌). 누르면 패널이 열린다. 배경(없음, 연한 색 7, 다른 색), 테두리 색(없음, 색 7, 다른 색), 굵기(0.5·1·1.5·2·3·4·6pt), 선 모양(실선·파선·점선)이 있다. 고른 뒤에도 패널은 열려 있고 단추를 다시 누르거나 Esc나 바깥을 누르면 닫힌다. 테두리가 없을 때 굵기나 선 모양을 고르면 글자 색 테두리가 생긴다(굵기 1pt, 실선이 기본). 배경·테두리 바꾸기는 다른 서식처럼 상자를 마칠 때 한 번에 저장되고, Ctrl+Z 한 번으로 되돌린다.
- 원문 PDF에 필기를 합치는 내보내기(Text 주석)는 배경·테두리를 그리지 않는다(메모 아이콘 그대로).
- **이전 판과의 호환**: 형식 버전은 올리지 않는다. 필드를 더한 것뿐이고, 이전 판은 이 필드를 읽지 않고 무색 상자로 보여 줄 뿐 다른 내용을 잘못 읽지 않는다. 필기의 형식 버전을 올리면 이전 판은 필기 파일 전체를 빈 것으로 여기므로 그 편이 더 나쁘다. 노트북은 이전 판도 항목을 그대로 저장하므로 필드가 남는다. PDF 필기는 이전 판이 그 상자를 다시 편집하거나 동기화 병합으로 필기를 받아 저장하면 그 상자의 배경·테두리가 빠진다(`cleanStroke`가 모르는 필드를 버림). 굵게·정렬·`w`를 더했을 때와 같다. 여러 PC를 쓰면 모두 같은 판으로 맞춘다.
- 검증: `tests/ink.test.cjs`(필드 보존·잘못된 값 거절·병합 보존, 인쇄의 `rect`와 `stroke-dasharray`), `tests/notebook.test.cjs`(`validItem`과 내보내기 HTML), `npm run test:textbox`(PDF·노트북 상자: 새 상자는 무색인지 화소로, 패널로 배경·테두리를 정하고 되돌리기·다시 실행, 다시 시작한 뒤에도 남는지).

### 쪽의 왼쪽 정렬, 동시보기 스크롤, 키보드 스크롤

- 원문·번역 쪽과 노트북 쪽은 좌우 여백 없이 창(pane)의 왼쪽 끝에서 시작한다(`style.css`의 `.translated-pages`, `library.css`의 `.nb-pages`). 너비 맞춤에서 쪽의 왼쪽 선이 위의 흰 헤더·도구 줄의 왼쪽 선과 한 줄이 되고, 오른쪽은 스크롤 막대에 닿는다. 너비 맞춤의 폭은 컨테이너의 실제 좌우 여백을 읽어 계산한다(`pdf-view.js`의 `fit`, `fitTranslatedPages`). 숫자를 따로 적지 않는다.
- 동시보기에서 쪽과 쪽 사이의 틈을 지날 때 다른 창은 자기 쪽에서 같은 거리만큼 떨어진 곳에 맞춘다(`pairedScroll`). 틈에서 다음 쪽의 맨 위로 건너뛰지 않는다.
- 키보드 스크롤(`renderer.js`의 끝): PageDown/PageUp과 Space/Shift+Space는 보이는 높이의 약 90%, ↓/↑는 60px, →/←는 쪽이 창보다 넓을 때만 가로로 60px, Home/End는 맨 위/맨 아래로 움직인다. 움직이는 곳은 마지막으로 누르거나 마우스를 올린 읽기 영역(원문, 번역, 노트북 쪽, 자료 목록)이고, 없으면 보이는 첫 영역(원문 → 번역 → 노트북 → 자료 목록)이다. 새 창(원문·번역·노트북)에서도 같다. 동시보기의 다른 창은 휠과 같이 스크롤 이벤트로 따라온다. 글 칸·편집기, 메뉴·목록 상자·탭, 열린 대화상자와 메뉴, Ctrl·Alt·Meta, Shift+방향키에서는 하지 않고, 키를 먼저 쓴 처리(메뉴, 읽기 상태, 구분선, 도구 단추)가 있으면 그것이 우선한다. Space는 단추·링크 등에 포커스가 있으면 그것의 몫이다. 처리한 키는 브라우저 기본 스크롤을 막아 포커스가 있는 창이 두 번 움직이지 않는다. 단축키 목록(F1·`?`)에 적었다.
- 검증: `npm run test:pdf-layout`(쪽 왼쪽 선과 헤더 왼쪽 선), `npm run test:notebook`, `npm run test:ink`(동시보기 스크롤), `npm run test:key-scroll`(키보드 스크롤).

### 원문·번역 새 창

원문과 번역 머리의 새 창 아이콘은 그 창을 앱의 읽기 화면 그대로 별도 창에 띄운다(`main.cjs`의 `view-window`, `renderer.js`의 `originalViewWindow`). 같은 화면(`dist/index.html?viewWindow=original|translation&vault=…&paper=…&attachment=…&page=…`)을 그 창 하나만으로 그린 것이다. 원문은 목차·쪽 이동·확대·너비 맞춤·검색, 번역은 쪽 이동과 섹션 보기가 본 창과 같고, 본문 선택·복사와 기존 필기·표시의 표시도 같다. 지금 읽던 쪽에서 열린다(번역 창은 첫 쪽들이 그려지며 다시 맞춰지므로 3초간 그 쪽을 유지하고, 읽는 사람이 움직이면 그만둔다). 브라우저의 PDF 보기나 화면을 복사한 창으로 열지 않는다. 자료(첨부)와 종류마다 창 하나이고, 다시 누르면 그 창이 앞으로 온다. 저장소를 닫거나 바꾸면 함께 닫힌다.

번역 창은 저장된 번역을 보여 준다. 번역 중인 쪽은 저장된 뒤 창을 다시 열면 보인다. 저장된 번역이 없으면 본 창에서 번역하라고 알린다.

이 창은 보기 전용이다. `VIEW_WINDOW_CHANNELS`(열린 저장소 읽기 `window-snapshot`, 원문 읽기 `read-original`·`original-hash`, 저장된 번역 읽기 `translation-cached`, 필기 읽기 `ink-load`·`ink-surfaces`, 테마)만 부를 수 있어 저장소에 쓰거나 모델을 부르는 요청은 주 프로세스가 거절한다. 화면에서도 쓰는 도구를 내지 않는다: 선택 메뉴는 복사만 있고(`inkTextAction`), 필기 도구는 잡히지 않으며(`inkSetTool`), 다시 번역·PDF 저장·번역 결과 상태는 숨기고 `ensureTranslation`·서지 자동 채우기·번역 교정(두 번 누르기)은 하지 않는다. 읽던 자리(`rememberReading`)도 본 창이 정한 대로 둔다. 메모의 새 창은 전과 같이 본 창이 채우는 빈 창이다(`openViewWindow`).

### 노트북 화면의 배치

- **도구 줄**(`notebook.js`의 `nbRender`): 페이지에 넣는 것(텍스트 상자·출처 카드·그림·메모) 네 개와, 가는 선 뒤의 `페이지 추가` 하나. 모두 아이콘이다. 선택 상자와 글자 버튼을 두지 않는다.
- **쪽 번호**: 도구 줄에 PDF 창과 같은 모양으로 둔다(`‹ 1 의 3 ›`). 보이는 맨 위 쪽을 따라 바뀌고, 화살표나 숫자 입력으로 그 쪽으로 간다(`nbPageNav`·`nbGoToPage`). PDF 창의 쪽 칸은 클래스로 찾아 채우므로 노트북은 이름을 따로 쓴다(`nb-page-*`).
- **높이**: 헤더와 도구 줄의 높이·바탕은 원문 PDF 창과 같아, 두 창의 첫 쪽이 한 선에서 시작한다.
- **페이지 추가**: 누르면 작은 창이 뜬다. 양식(줄·격자·빈, 종이 모양의 견본으로 고름)과 크기를 정하고 `페이지 추가`, 또는 `PDF에서 가져오기…`. 마지막에 고른 양식과 크기를 기억해 다음에 그대로 보여 준다(`nbNewPageChoice`, `betanote-nb-template`·`betanote-nb-size`).
- **쪽마다**: 위에 관리 줄을 두지 않는다. 쪽 오른쪽 위 모서리의 `⋯`에 그 쪽의 양식 바꾸기, 복제, 위·아래로 옮기기, 삭제가 있다. 쪽 사이 간격은 PDF 쪽과 같다(12px).
- **마지막 쪽 아래 `+`**(`nbAddSameHtml`): 마지막 쪽 아래의 자리는 이 버튼이 들어갈 만큼(40px)뿐이고 버튼은 그 자리의 위아래 가운데에 놓인다. 목록을 끝까지 내렸을 때만(`.nb-at-end`, `nbPageNav`) 보이고, 끝에서 벗어나면 사라져 눌리지 않는다(늘 그려 둠. Tab으로 닿으면 보이고 Enter로 누름. 쪽들이 목록의 마지막 div로 남도록 문단 요소). 마지막 쪽이 화면보다 짧으면 그 쪽을 화면 위까지 올릴 수 있게 자리가 더 늘고(`--nb-end-space`), 버튼은 늘어난 자리의 가운데에 놓인다. 마지막 쪽과 같은 양식·크기의 빈 쪽을 끝에 더하고 그 쪽을 보인다. PDF에서 가져온 쪽 뒤에서는 배경 없이 같은 크기의 빈(blank) 쪽, 화이트보드 뒤에서는 같은 폭의 새 화이트보드(한 시트)다. 내용은 옮기지 않는다. 한 번의 Ctrl+Z로 빠지고, 500쪽에서는 꺼지며 이유를 보인다. 노트북 새 창에서도 같고, 내보낸 PDF에는 없다.
- **노트북 칸만 스크롤한다**
  - 쪽을 더한 뒤(`+`, 페이지 추가, 크기 직접 입력, PDF 쪽 넣기)와 쪽 번호 이동은 `nbShowPage`로 `.nb-pages`의 `scrollTop`만 정한다.
  - 메모 핀으로 갈 때는 `scrollWithin`(`renderer.js`)으로 스크롤하는 칸(`overflow` auto·scroll)만 움직인다.
  - `scrollIntoView`를 쓰지 않는다. 칸이 끝까지 가도 모자라면 그 둘레의 잘리는 상자(`.notebook-pane`·`.reader-layout`·`.main`, `overflow:hidden`)까지 스크롤해, 읽기 화면 전체가 위로 밀리고 아래에 빈 띠가 생긴다(마지막 쪽 아래 `+` 뒤에 보고된 버그).
  - 안전장치: 그 상자들(`.main`·`.reader-layout`·`.pdf-pane`)이 무엇 때문이든 스크롤되면 바로 0으로 되돌린다(`renderer.js`의 문서 `scroll` 듣기).
  - 검증: `tests/notebook-scroll-smoke.cjs`(`npm run test:notebook`). 2000×1060과 1300×900에서 원문·노트북·긴 메모를 함께 열고 아래 조작을 한 뒤, 둘레 상자가 하나도 스크롤되지 않았는지, 칸들의 아래 끝이 그대로인지, 새 쪽·핀이 칸 안에 보이는지 본다.
    - `+`(마우스·Enter), 페이지 추가
    - 화이트보드가 늘어남, End·PageDown
    - 핀으로 이동, 새 메모 만들어 넣기
- **노트북 메뉴**: 헤더의 `⋯`(본 창에서만)에 `이름 바꾸기…`와 `노트북 삭제…`가 있다. 삭제는 노트북 이름과 쪽 수를 보이고 확인한 뒤 휴지통으로 옮긴다(파일에 `trashedAt`, 기존 `NotebookStore.remove`). 열려 있던 그 노트북의 새 창은 저장하고 닫는다. 목록에서 빠지면 그 자료의 다른 노트북을, 없으면 `노트북 선택…`을 보인다. 알림의 `되돌리기`로 바로 되살린다. 페이지에 넣은 메모 카드의 메모는 메모 탭에 그대로 있다. 그 노트북을 가리키는 메모 핀은 그대로 두고, 누르면 "핀이 꽂힌 노트북이 휴지통에 있습니다"라고 알린다.
- **노트북 휴지통**: 저장소 관리 › 휴지통의 `노트북` 묶음이 이름·자료(또는 프로젝트)·지운 때를 보인다. `되살리기`(`notebook-restore`, `trashedAt`을 지움)와 `완전히 삭제…`(`notebook-purge`, 확인 뒤 파일을 지우고, 휴지통의 것을 포함한 다른 노트북이 쓰지 않는 그 노트북의 그림만 `notebooks/assets`에서 지움)가 있다. 동기화는 휴지통 표시도 노트북 기록으로 옮기고, 완전 삭제는 다른 기기의 파일도 지운다. 저장소 보내기와 전체 백업은 휴지통의 노트북도 그대로 옮긴다(받는 쪽에서도 휴지통에 있다). 검증: `tests/notebook.test.cjs`, `tests/notebook-delete-smoke.cjs`.
- **화이트보드**(`board: true`인 쪽): 페이지 추가 창의 `화이트보드 — 아래로 계속 늘어남`(마지막 선택을 기억)으로 만든다. 폭은 고른 크기의 폭이고, 높이는 그 폭의 A4 비율 한 장(시트, `nbSheet`: A4 폭이면 842pt)으로 시작한다. 일반 쪽과 한 노트북에 섞이고, 쪽에 놓는 것·필기 도구·올가미·되돌리기·복제·순서·삭제·쪽 번호·키보드 스크롤이 일반 쪽과 같다.
  - **늘어남**(`nbGrow`): 바꾼 것(놓기·옮기기·필기·붙여넣기·복제·메모 넣기, 모두 `nbChange`)의 결과 항목이나 획의 아래 끝이 보드 아래에서 200pt(`NB_BOARD_ROOM`) 안에 들면, 그 바깥이 될 때까지 한 시트씩 늘린다. 늘어남은 그 변경과 한 번의 되돌리기로 묶인다. 늘어난 보드는 쪽을 다시 그리지 않고 그 자리에서 높이·항목·핀 자리와 띠만 고친다(`nbBoardResized`): 늘어난 바로 뒤 시작한 획, 아래쪽에 놓아 편집 중인 상자, 크기를 바꾸는 중인 상자가 그대로 이어진다. `새 메모 만들어 넣기`도 늘어남을 거친다. 지워도 줄지 않고, `⋯`의 `빈 아래쪽 잘라내기`(`nbTrimBoard`)가 맨 아래 내용에서 200pt 아래까지(적어도 한 시트)로 줄인다. 가장 긴 길이는 A4 100장, 84,200pt(`BOARD_MAX`)다. 닿으면 한 번 알리고, 그 아래로 가는 항목과 획은 그 끝으로 올라온다. 잘라내기는 그 쪽의 메모 핀도 내용으로 센다. 긴 보드에서 도구 줄로 만드는 상자·카드·그림·메모와 붙여넣는 그림은 지금 보이는 곳에 놓인다(`nbViewTop`). 그림 상자는 항목 크기 상한(4000pt) 안으로 줄인다.
  - **쪽당 한도**: 한 쪽은 획 20,000개·항목 2,000개까지다(`validNotebook`, 화이트보드도 같음). 한도를 넘는 변경은 받지 않고 알린다(`nbChange`, 일반 쪽도). 저장이 거절되어 그 뒤 쓴 것을 잃는 일이 없다.
  - **배율**: 쪽의 배율은 반올림된 `clientWidth`가 아니라 실제 폭(`getBoundingClientRect`)으로 잰다. 폭이 정수 px가 아닐 때 긴 보드 아래쪽에서 잉크가 쓴 자리와 어긋나지 않는다. 창 높이만 바뀌어도 띠를 다시 잡고, 레이저도 띠 위에 그린다.
  - **그리기**: 필기는 보드 높이의 캔버스 하나가 아니라 보이는 곳과 그 위아래로 한 화면씩의 띠(`nbBand`, 쪽의 CSS 픽셀)에 그린다. 띠에 걸치는 획만 그리고(획 상자는 획마다 기억), 스크롤이 띠 가장자리에서 1/4 화면 안으로 오면 띠를 옮겨 다시 그린다(`nbBoardsFollow`). 그리는 중인 획·도형·올가미의 미리보기도 같은 띠 위의 자리(`.nb-band`)에 그린다. 일반 쪽은 전과 같이 쪽 전체 캔버스다. 40,000pt 보드에서 캔버스는 쪽 높이의 1/13쯤이다(`tests/notebook-board-smoke.cjs`).
  - **핀**: 메모 핀의 `y`는 쪽 높이에 대한 비율이다. 화이트보드에서는 가장 긴 길이(84,200pt)에 대한 비율로 둬서, 보드가 늘거나 잘려도 핀이 그 자리에 있다(`nbPinDown`·`nbPinStored`).
  - **PDF**(`notebook.cjs`의 `boardSheets`·`notebookHtml`): 보드를 시트 크기 쪽들로 나눈다(쪽 크기는 늘 시트). 한 쪽은 가능한 한 항목 사이에서 끝난다. 그 시트의 아래 절반 안에서, 어떤 항목이나 획(획 폭만큼 넓힌 위아래)도 가로지르지 않는 가장 낮은 곳에서 끊는다. 그런 곳이 없으면(시트보다 긴 상자, 아래 절반을 덮은 필기) 시트 높이에서 자르고, 걸친 것은 두 쪽에 나뉘어 보인다. 맨 아래 내용 뒤의 빈 시트는 내보내지 않는다(빈 보드는 빈 쪽 하나). 줄·격자는 보드 전체에 이어 그린 것을 쪽마다 잘라 보여 이어진다. 일반 쪽의 내보내기는 그대로다.
  - **저장 형식과 호환**: 쪽의 선택 필드 `board: true`만 더했다(노트북 JSON에는 형식 버전이 없고 새로 두지 않았다). 그 쪽에서만 높이 상한이 84,200pt이고 항목 `y`가 높이+2000pt까지다. 일반 쪽의 제한(144~2000pt, 항목 −2000~4000)은 그대로다. 화이트보드 쪽에는 PDF 배경이 없다. 이전 판 앱은 노트북을 열 때 검사하지 않으므로 화이트보드가 든 노트북도 연다(화이트보드는 긴 일반 쪽으로 보인다). 저장할 때만 검사한다. 높이가 2000pt를 넘은 화이트보드나 4000pt 아래의 항목이 있으면 "노트북 페이지를 확인하세요."로 저장이 거절되고, 그 노트북에서 고친 것은 그 앱을 닫을 때 사라진다(파일은 그대로라 동기화로 새 판의 내용을 덮지는 않는다). 아직 2000pt 이하인 화이트보드는 이전 판에서 저장되며, 그때 `board`가 빠져 일반 쪽이 된다. 새 판 쪽에서 막을 길은 없어(이전 판은 이 표시를 모른다), 릴리스 안내에 "노트북에 화이트보드를 쓰기 전에 동기화하는 모든 PC를 새 판으로"를 적는다(`docs/release/name-change.md`). 저장소 보내기와 전체 백업은 노트북 파일을 그대로 옮긴다.
- 검증: `npm run test:notebook`, `npm run test:memo`, `npm run test:board`, `tests/notebook-board.test.cjs`.

### 노트북 새 창

원문·번역·노트북 머리의 오른쪽 끝에는 메모와 같은 새 창 아이콘이 있다(번역은 번역 중이거나 실패 안내가 있는 동안 숨긴다). 노트북 머리는 노트북 선택, 새 노트북(+), 저장 메뉴(노트북 PDF 저장 · 노트 Markdown 저장), 새 창 아이콘 순서다. 노트북의 새 창은 같은 화면(`dist/index.html?notebookWindow=1&vault=…&paper=…&notebook=…`)을 노트북과 필기 도구만으로 띄운 별도 창이다(`main.cjs`의 `notebook-window`). 이 창은 `NOTEBOOK_WINDOW_CHANNELS`(열린 저장소 읽기 `window-snapshot`, 노트북 읽기·쓰기, 테마)만 부를 수 있고 저장소를 열거나 닫거나 메모를 저장하지 못한다. 메모는 본 창만 저장하므로 노트북 창의 메모 카드는 읽기만 한다. 창을 열면 본 창은 동시보기로 돌아가 두 창이 한 노트북을 함께 고치지 않는다. 창은 닫기 전에 노트북을 저장하고, 닫히면 본 창이 그 노트북을 다시 읽는다. 앱을 닫으면 노트북 창부터 닫는다.

노트북의 상자(텍스트·그림·출처·메모 카드)는 선택 도구로 끌어 옮기고(다른 쪽 위에 놓으면 그 쪽으로), 오른쪽 아래 모서리로 크기를 바꾼다. 모서리는 상자에 마우스를 올리거나 상자를 눌러 선택했을 때만 보인다. 모서리와 ×는 펜·형광펜을 고른 동안과 텍스트를 쓰는 중에도 동작한다. 마지막에 누른 상자는 테두리로 표시되고 Delete(또는 Backspace)로 지운다.

## Linux 설치 패키지 (.deb)

`scripts/archive.py`는 Linux 폴더를 `tar.gz`로 묶은 뒤 같은 폴더로 Debian 꾸러미(`<id>_<버전>_amd64.deb`)도 만든다(`build_deb`, `dpkg-deb`가 있을 때만. 없으면 건너뛰고 `tar.gz`만 남는다).

- 꾸러미 안: 앱은 `/opt/<id>/`, 실행 링크는 `/usr/bin/<id>`, 앱 목록 항목은 `/usr/share/applications/<id>.desktop`(PDF 연결 프로그램으로는 등록하지 않는다: 앱이 시작할 때 받은 파일을 열지 않는다), 아이콘은 `/usr/share/icons/hicolor/<N>x<N>/apps/<id>.png`(`brand/png`의 8개 크기), 라이선스는 `/usr/share/doc/<id>/copyright`.
- 설치 뒤(`postinst`) `chrome-sandbox`를 set-uid로 바꾸고 앱 목록·아이콘 캐시를 갱신한다. 제거 뒤(`postrm`)에도 갱신한다. 사용자 설정(`~/.config`)과 저장소 폴더는 건드리지 않는다.
- 의존성은 Ubuntu 24.04에서 이름이 바뀐 라이브러리를 두 이름으로 적는다(`libasound2 | libasound2t64` 등). 22.04와 24.04에서 같은 꾸러미를 쓴다.
- 릴리스 워크플로는 올리기 전에 `ubuntu-24.04`에서 설치 → 덮어 설치 → 제거를 하고, 앱 목록 항목이 올바른지(`desktop-file-validate`)와 제거 뒤 남지 않는지를 본다.
- 이름·버전·설명·관리자 표기는 이름 파일과 `package.json`에서 온다(`--dry-run`의 `deb`·`control`·`desktop`, `tests/app-name.test.cjs`).

## Microsoft Store 패키지

Windows의 서명 경고 없이 배포하는 길로 Microsoft Store에 올릴 MSIX 패키지를 만든다. 스토어가 올린 패키지를 서명하므로 여기서는 서명하지 않는다.

- `scripts/msix.mjs`: 패키징된 Windows 앱 폴더(`release/betanote-win32-x64`, `npm run package:win`)에 `AppxManifest.xml`을 쓰고 스토어 로고(`brand/msix`)를 `Assets/`로 복사한다. 버전은 `package.json`의 세 자리에 `.0`을 붙인다(스토어가 넷째 자리를 쓴다).
- `.github/workflows/msix.yml`(`Build Microsoft Store package`): Windows 러너에서 앱을 패키징하고 `MakePri`로 `resources.pri`를, `MakeAppx`로 `.msix`를 만들어 실행의 아티팩트(`msix`)로 남긴다. 릴리스에는 붙이지 않는다. 손으로 시작하거나, 패키지 관련 파일이 바뀐 `main` 푸시로 시작한다. push로 도는 실행은 공개 저장소에서만 빌드한다(`mac.yml`과 `release.yml`의 `mac` 작업도 같다. 비공개 저장소에서 태그로 만든 릴리스에는 macOS 파일이 붙지 않는다): 비공개 저장소에서는 macOS 러너 1분이 10분, Windows 러너 1분이 2분으로 계정의 Actions 한도에서 빠지므로, 작업의 `if`가 `workflow_dispatch`이거나 저장소가 공개일 때만 참이다. 비공개 저장소에서 빌드를 보려면 직접 실행한다.
- 패키지의 신원은 이름 파일(`core/app-name.json`)의 `store`에 둔다. Partner Center에서 예약한 앱의 제품 ID 페이지에 나오는 값이고 비밀이 아니다(모든 패키지에 들어간다): `name`(Package/Identity/Name), `publisher`(`CN=…`), `publisherDisplayName`, `displayName`(예약한 이름). 저장소 변수 `MSIX_IDENTITY_NAME`·`MSIX_PUBLISHER`·`MSIX_PUBLISHER_DISPLAY_NAME`·`MSIX_DISPLAY_NAME`가 있으면 그 값이 대신 쓰인다.
- 앱은 전체 신뢰(`runFullTrust`) 데스크톱 앱으로 들어간다. 패키지로 설치된 앱에서의 동작(설정 폴더 위치, 보안 저장소, 저장소 폴더 접근, 새 창)은 실기기에서 확인해야 한다.

## 열어 둔 저장소의 폴더가 사라졌을 때

저장소를 열어 둔 채 탐색기에서 그 폴더의 이름을 바꾸거나 옮기거나, 드라이브가 빠지면 `library.json`이 있던 자리가 없어진다. 이것은 "다른 프로그램이 바꿨다"와 다르다(다시 읽을 것이 그 자리에 없다).

- `Library.gone()`(`storage.cjs`)이 저장소 폴더 자체가 없는지를 본다. 주 프로세스는 저장이 거절됐을 때(`APP_EXTERNAL_CHANGE`)와 창이 다시 앞에 왔을 때의 확인(`vault-check`)에 그 여부(`gone`)를 함께 알린다.
- 창은 `저장소 폴더를 찾을 수 없습니다`를 보이고 `폴더 다시 고르기`(`vault-relocate`)를 제안한다. 고른 폴더는 아무것도 만들기 전에 들여다보고, 같은 저장소(`library.json`의 `id`)일 때만 받는다. 받으면 여느 저장소처럼 연결하고(`connect`: 새 자리를 잠그고 열고 최근 목록에 올린다. 폴더와 함께 옮겨진 이 앱 자신의 잠금은 남은 것으로 보고 정리한다), 창이 아직 저장하지 못한 메모는 다시 읽기와 같은 방식으로 합친다(`mergePendingNotes`). 최근 목록에서 옛 자리는 뺀다.
- 사라진 저장소를 닫을 때는 종료 백업을 쓰지 않는다(옛 이름의 빈 폴더가 다시 생기지 않게).

## 새 버전 알림

앱은 새 릴리스가 나왔는지 알리기만 하고 설치하지 않는다(`desktop/update-check.cjs`, `main.cjs`의 `checkForUpdate`, `help.js`의 `showUpdate`).

- **무엇을 묻나**: `package.json`의 저장소(`repository.url`)에 대한 GitHub의 최신 릴리스 주소 하나(`releaseFeed`). 자료·사용 기록·기기 정보는 보내지 않는다. 답에서 태그(`v1.2.3`)와 릴리스 페이지 주소만 읽고, 초안·시험판·`https://github.com/`로 시작하지 않는 주소는 버린다.
- **언제**: 주 창이 뜬 뒤(마지막 확인 뒤 30분 안에 다시 켠 경우는 묻지 않는다), 켜 둔 동안 6시간마다, 설정 → 알림·도움말의 `지금 확인`을 누를 때(`UPDATE_EVERY`, `settings.json`의 `updateCheckedAt`). 1.1.2까지는 시작할 때 하루에 한 번까지만 물어, 같은 날 나온 릴리스를 다음 날 시작할 때까지 알리지 못했다. 찾은 최신 릴리스는 `updateLatest`에 남겨, `나중에`로 미룬 알림은 묻지 않는 시작에도 다시 알린다. 답을 받지 못한 확인은 세지 않아 다음에 다시 묻는다. 실패는 조용히 넘어가고, `지금 확인`은 실패를 알린다. 스모크는 `APP_UPDATE_EVERY_MS`로 켜 둔 동안의 간격을 줄인다.
- **하지 않는 경우**: Microsoft Store 패키지(`process.windowsStore`: 스토어가 업데이트한다), 설정 → 알림·도움말의 `새 버전 확인`을 끈 경우(`features.updateCheck`; `지금 확인`은 그래도 묻는다), `APP_UPDATE_FEED=off`(스모크는 모두 이 값으로 돈다. 다른 값이면 그 주소를 읽는다: `tests/update-smoke.cjs`의 자체 서버). 패키지된 앱은 `off`와 이 컴퓨터 주소(127.0.0.1·localhost·[::1])만 받고 다른 주소는 무시한다(`updateFeedOverride`). 밖에서 정한 환경 변수가 새 버전 알림을 다른 서버로 돌리지 못하게 하려는 것이다.
- **알림**: 실행 중인 판보다 높은 버전이고 건너뛴 버전(`updateSkipped`)이 아니면 실행마다 버전당 한 번 알린다(`지금 확인`은 건너뛴 버전도 바로 알리고, 최신이면 그렇다고 말한다). 다른 대화상자나 첫 실행 언어 카드가 떠 있으면 기다린다. `내려받기`는 릴리스 페이지를 브라우저로 열고, `이 버전 건너뛰기`는 그 버전을 다시 알리지 않는다.
- 확인 한 번으로 설치까지 하는 자동 업데이트는 서명된 설치 프로그램이 있어야 한다(지금은 없다).

## 좁은 창의 도구 줄

원문·번역 창의 도구 줄(`.pdf-pane-tools`), 노트북의 도구 줄(`.nb-tools`), 노트북 창 머리줄(이름 옆의 `새 노트북`·`저장`·노트북 메뉴·새 창 버튼)은 창이 좁아도 잘리거나 옆으로 밀리지 않는다(`renderer.js`의 `toolRowLayout`).

- 줄에 들어가지 않는 도구는 줄 끝에서부터 `⋯`(도구 더 보기) 아래의 패널로 옮긴다. 복사하지 않고 그 요소를 옮기며, 패널은 줄 요소 안에 둔다. 그래서 `.nb-tools .nb-tool`, 쪽 번호 입력, 검색 칸을 찾는 코드와 위임된 `data-action` 처리가 그대로 동작한다.
- `PDF 저장`(`gpt-export`, `ink-export-original`)과 번역 결과 상태(`.translation-quality`), 노트북 머리줄의 제목·노트북 선택·저장 상태는 늘 줄에 남는다(`TOOL_ROW_KEPT`). 도구 더 보기는 세로 점 세 개(⋮), 노트북 메뉴(이름 바꾸기·삭제)는 톱니바퀴, 쪽 메뉴는 가로 점 세 개(⋯)로 그려 서로 구별한다.
- 패널에서는 이름을 함께 보인다. 이름 없는 아이콘 버튼은 `aria-label`의 ` — ` 앞부분을 붙였다가 줄로 돌아갈 때 뗀다.
- 줄의 폭이나 자식이 바뀌면 다시 배치한다. 열려 있던 패널은 담긴 것이 있는 한 열린 채로 둔다. 줄이 새로 그려져도(번역이 끝날 때 등) 같은 자리(원문·번역 창, 노트북 도구 줄·머리줄)의 새 줄에서 열린 채로 이어진다(`toolOpenKey`). 사람이 닫거나 그 줄이 화면에서 사라지면 잊는다. 패널 안에서 초점이 있던 칸(쪽 번호·검색)은 다시 배치된 뒤에도 초점을 유지한다. 패널은 바깥을 누르거나 Esc를 누르면 닫히고, 패널 안의 명령(`data-action` 버튼)을 고르면 닫힌다(그 명령이 메뉴를 열었으면 그대로 둔다). 쪽 번호·검색·확대는 닫지 않는다.
- 패널은 자기 창 안에 머문다(창은 밖으로 나간 것을 자르고, 분할 손잡이와 양쪽 패널이 그 위에 놓인다). 아주 좁은 창에서는 패널 안의 이름이 줄을 바꾼다.
- 시험은 패널 안의 도구를 쓰기 전에 `tests/tool-row.cjs`의 `toolShown(page, selector)`로 사람처럼 `⋯`를 먼저 연다.

## 제목 줄은 화면이 그린다 (Windows·Linux, 1.1.9)

메인 창은 시스템 제목 줄과 메뉴 줄을 두지 않고, 화면이 그린 제목 줄 하나에 메뉴·제목·창 단추를 둔다(VS Code·Slack 방식). `main.cjs`의 `customTitleBar`(macOS는 메뉴가 시스템 막대에 있어 그대로, `APP_NATIVE_TITLEBAR=1`이면 예전 시스템 제목 줄)는 창을 `titleBarStyle: 'hidden'`으로 만든다. 창 단추(최소화·최대화/이전 크기로·닫기)도 화면이 제목 줄 안에 그린다(`window-control`, 최대화 상태는 `window-maximized`). Electron의 `titleBarOverlay`는 쓰지 않는다: Linux에서 그 단추는 배경색 지정이 먹지 않는 흰 상자로 제목 줄을 덮어 보였다. 화면 없이 도는 시험(`--ozone-platform=headless`)에서는 예전 시스템 제목 줄로 연다. 다른 시험들은 창 크기를 앱 높이에 맞춰 재어 두었고(쪽의 비율 자리에 그리기 등), 제목 줄만큼 짧아지면 그 자리가 창 밖으로 나간다. 제목 줄 시험만 `APP_TEST_TITLEBAR=1`로 켠다(가상 X11 화면에서 밝은·다크 테마 모양을 확인).

- **메뉴는 앱 메뉴 그대로**. 제목 줄(`desktop/titlebar.js`)은 메뉴를 따로 갖지 않는다. 메뉴 이름은 앱 메뉴의 최상위 이름(`menu-items`, `&` 글자 빼고)이고, 누르면 그 하위 메뉴를 단추 바로 아래에 띄운다(`menu-popup` → `submenu.popup({x, y})`, 닫히면 `menu-closed`). 그래서 항목·단축키 표시·체크·사용 가능 여부와 하는 일이 메뉴 줄 때와 같고, 메뉴가 다시 만들어지면(언어, 최근 저장소) 이름도 다시 읽는다(`menu-changed`). 메뉴 단축키(Ctrl+O 등)는 Electron이 메뉴 줄을 그리지 않는 창에도 등록한다(시험 도구의 키는 화면에 바로 들어가 메뉴 단축키에 닿지 않아, 이 컨테이너에서는 확인하지 못했다).
- **키보드**. Alt만 눌렀다 떼면 메뉴로 가고(다시 누르면 나옴), ← →로 옮기고 Enter·↓로 연다. Alt와 메뉴 글자(파일(&F) → Alt+F)는 그 메뉴를 연다. 대화상자가 열려 있으면 하지 않는다.
- **창 끌기·색·전체 화면**. 제목 줄은 창을 끄는 자리(`-webkit-app-region: drag`, 메뉴 단추는 아님)이고, 가운데에 창 제목을 보인다. 창 단추는 제목 줄의 배경·글자색(테마)을 그대로 쓰고, 닫기는 마우스를 올리면 빨갛다. 전체 화면에서는 제목 줄을 숨긴다(`window-full-screen`). 앱 화면은 제목 줄 아래에서 시작한다(`--titlebar-h`, `.shell` 높이). 노트북·원문 새 창 등 다른 창은 예전 그대로다.
- 시험: `npm run test:titlebar`.

## 화면은 app://ui (1.1.9)

창(메인·노트북·원문/번역 새 창)과 PDF 인쇄 창은 `file://`이 아니라 `app://ui/`에서 연다(`desktop/ui-protocol.cjs`). `file://` 화면에서는 CSP의 `'self'`가 컴퓨터의 모든 파일이라, 화면에 끼어든 `<script src="file:///…">`가 동기화 폴더 같은 곳의 스크립트를 실행하고 `fetch('file:///…')`로 아무 파일이나 읽을 수 있었다. `app://ui`는 앱 파일만 가진 한 출처라 둘 다 막힌다(`tests/app-protocol-smoke.cjs`).

- **주소**. `app://ui/<경로>`는 `dist/`의 파일(GET·HEAD만, `..`·숨은 파일·`\`·`:` 없는 경로만, Electron의 fs로 읽어 app.asar 안에서도). 형식은 확장자로 정한다(`.mjs`·`.js`는 `text/javascript`, `.wasm`은 `application/wasm`; 모듈 스크립트·워커·wasm이 형식을 본다). `app://ui/print/<토큰>`은 인쇄 창에 줄 HTML을 메모리에 들고 있다가 인쇄가 끝나면 놓는다(`printPage`, 예전에는 임시 폴더의 파일). 인쇄 HTML의 글꼴은 `app://ui/fonts/files/…`이고 CSP는 `font-src 'self'`. `app://pdf/…`·`app://note-image/…`는 예전 그대로.
- **창 이동 검사**. 메인 창은 `app://ui/index.html`만, 노트북·새 창은 그 주소에 질의만 다른 것(`isUiPage`)만 허용한다. Node의 `URL`은 사용자 지정 스킴에 origin을 주지 않으므로 스킴과 호스트를 비교한다.
- **화면 설정 옮기기**. 화면이 localStorage에 둔 것(테마, 패널 크기, 정렬, 마지막 노트북 등 `app-*` 키)은 출처에 묶인다. 1.1.8 이전에서 올라온 설치(설정 파일이 이미 있던 경우)는 처음 한 번 메인 창이 빈 `file://` 페이지를 열어 키를 읽고 `app://ui/blank`에서 아직 없는 키만 쓴 뒤 화면으로 간다(`moveLocalStorage`; `file://` 쪽은 이전 판을 위해 남긴다). 마치면 설정의 `screenOrigin: 'app'`. 새 설치는 옮길 것이 없어 바로 표시만 한다. 두 번째 창을 쓰지 않는 까닭: 시작할 때 창이 둘이면 Playwright의 `firstWindow()`가 그 창을 잡을 수 있고, 창을 `destroy()`한 바로 뒤 만든 창은 로드에 실패할 수 있다(`ERR_FAILED`; 인쇄 창도 그래서 `close()` 뒤 닫힘을 기다린다).
- **fuse**. `GrantFileProtocolExtraPrivileges`는 켜 둔다. `app://ui` 화면은 이 fuse와 상관없이 `file://`을 읽지 못하지만(봉인한 꾸러미로 확인), 끄면 `file://` 페이지의 localStorage 접근이 `SecurityError`가 되어 위 옮기기를 할 수 없다. 옮길 설치가 남지 않는 판에서 끄면 된다(그 판으로 1.1.8 이하에서 바로 올라온 설치는 화면 설정만 기본값으로 돌아간다).
- 시험: `npm run test:app-protocol`(릴리스 워크플로는 패키지된 Linux 앱으로), `tests/ui-protocol.test.cjs`, `tests/pdf-print-smoke.cjs`(인쇄 페이지가 번들 글꼴을 불러오는지).

## 열 수 없는 PDF, 번역 실패 화면, 키보드와 좁은 창 (1.1.9)

- **열 수 없는 PDF**. PDF.js가 암호를 묻거나(`onPassword`) 형식 오류를 내면 `documentFor`가 한국어 오류(`APP_PDF_LOCKED`, `APP_PDF_BROKEN`)로 바꾼다(`core/pdf-view.js`의 `unopenedPdf`). 가져온 직후 화면이 새 PDF를 한 번씩 열어 보고(`checkImportedPdfs`: 여는 데 파일 전체를 읽으므로 처음 20개, 15초까지. 나머지는 열 때 알린다) 열 수 없는 것을 까닭과 함께 알린다. 목록에는 남겨 사용자가 지우거나 바꾼다. 원문 칸은 그 안내를 보이고, 번역 칸은 `이 PDF는 번역할 수 없습니다`로 시작 단추를 내지 않으며, `ensureTranslation`도 모델을 묻기 전에 멈춘다(`unopenablePdfs`, 첨부의 실제 id로 기억).
- **번역 실패·중단 화면**. 직접 중단(`cancelled`)과 실패(`failed`)를 나눈다. 번역 칸 가운데는 `번역을 중단했습니다` + `이어서 번역`, 또는 `번역하지 못했습니다` + 까닭(본문 크기) + `실패 부분 재시도`. 머리줄 상태는 실패면 빨갛고 굵게. `번역 중단`을 누르면 작업 상태를 곧바로 `cancelled`로 하고, 열린 `번역 작업` 창도 다시 그린다(상태 줄: 진행 중·중단함·실패·완료). 본문을 읽는 단계(`extracting`)에도 창에 `번역 중단`이 있다.
- **오류 문구**. `shownError`도 Electron의 "Error invoking remote method '…': Error: "를 뗀다. 빈 파일은 `빈 파일입니다`(예전 "100MB 이하…"). 휴지통으로 옮기면 `되돌리기`가 있는 알림(하나·여럿). `그래도 추가`는 이름이 겹치면 "이름 (2).pdf"로 저장한다(`importFiles`의 `freeName`; 보통 가져오기는 예전처럼 `APP_NAME_TAKEN`). API 키 단추는 `확인하고 저장`·`확인하고 바꾸기`이고 확인 중과 실패를 행 아래(`.api-result`)에 보인다. 번역 결과 언어 선택지가 하나뿐이면 미리 골라 둔다(시작할 때 저장, 본체는 여전히 언어 없는 번역을 거절).
- **열람 화면 오른쪽 패널의 머리**(`renderer.js`의 `panel`, `library.css`의 `.reader-panel>.panel-head`). 접기 단추, 자료 제목, 첨부 선택, 탭 줄을 `.panel-head`로 묶어 패널 위에 붙여 둔다(`position:sticky`). 스크롤은 전과 같이 패널 전체가 하고(AI 대화의 끝 따라가기, 입력 칸 고정이 패널을 스크롤 영역으로 쓴다), 머리는 패널의 안쪽 여백까지 덮어 아래 내용이 옆이나 위로 비치지 않는다. 탭 줄을 가리키는 선택자는 `.reader-panel .tabs`다(머리 안으로 들어가 직계 자식이 아니다).
- **AI 답변의 수식 표기**(`llm.cjs`의 `MATH_NOTE`·`MATH_NOTE_JSON`, `markdown.js`의 `normalizeMath`). 화면은 `$...$`와 `$$...$$`를 수식으로 읽는다. 이 규칙을 한 문장으로 두고 답을 받는 모든 요청에 같은 말로 넣는다: 그림 설명(`figureInstructions`), 선택 구절 설명·요약·비교(`insight.cjs`의 `rules`), 논문 질문(`ASK`), 메모 질문(`MEMO_ASK`). 전에는 질문 요청에만 있었고 그림 설명은 "plain-text"로만 청해서 `\( \)`, `\[ \]`, 대괄호, 비슷하게 생긴 글자로 답이 왔다. JSON으로 받는 요청은 역슬래시를 겹쳐 쓰라는 말을 덧붙인다. 그래도 다르게 온 표기는 그릴 때 `$`로 읽는다(`renderMarkdown`·`renderInlineMarkdown`이 먼저 `normalizeMath`를 거친다): `\[ \]`·`\( \)`, ```` ```latex ```` 블록, 둘러싼 것 없는 `\begin{align}` 같은 환경, 그리고 역슬래시가 빠진 `[ \frac{a}{b} ]`(한 줄 전체)·`( \sigma_0 )`·`[ \hat{x} ]`(문장 안). 마지막 셋은 안에 LaTeX 명령(역슬래시+글자)이 있고 괄호 안쪽에 공백이 있을 때만 바꾼다. 코드(다른 언어의 블록, `` `코드` ``), 링크, 할 일 상자, 보통 괄호는 그대로다. 저장된 글은 바꾸지 않는다. 이미 `$…$`·`$$…$$` 안에 있는 수식은 코드와 같이 따로 떼어 두고 건드리지 않는다: 그 안의 `( x \mid y )`, `[ \hat{x} ]`를 백슬래시가 빠진 수식으로 읽어 달러 기호를 한 번 더 넣으면 수식이 깨져 붉게 보였다(AI 패널의 결과 미리보기와 읽기 보기. 라이브 편집기는 `live-scan.js`로 읽어 멀쩡했다).
- **이어 묻는 질문에 글 안의 그림을 함께 보낸다**(`main.cjs`의 `ai-memo`, `insight.cjs`의 `memoAssist`·`NOTE_IMAGES`). 그림 설명(주석)과 그림이 든 메모의 글에는 그림이 `![…](note-image:<이름>)`이라는 글자로만 들어 있어, 그 주석·메모의 AI(✦)로 이어 물으면 모델은 그림을 보지 못하고 이전 설명 글만 보고 답했다. 질문(`ask`)을 보낼 때 글 안의 `note-image` 그림을 저장소에서 읽어(첫 그림과 가장 최근 그림, 최대 2장, 3.3MB 이하) 질문에 붙인 그림보다 앞에 함께 보내고, 지시문 끝에 앞의 몇 장이 글 자체의 그림인지 한 문장을 덧붙인다(기본 지시문은 그대로). 그림을 받지 않는 연결에는 보내지 않고, 모델이 그림을 거절하면(사용자가 직접 붙인 그림이 없을 때만) 글만으로 한 번 더 묻는다. 고치기(`edit`)에는 보내지 않는다.
- **라이브 편집기가 그리는 문법**(`live-scan.js`, `live-editor.mjs`). 읽기 보기(`markdown.js`)가 그리는 것은 라이브에서도 그린다. 제목·목록·표·코드 블록·수식·그림·강조에 더해, 구분선(`---`, `***`, `___`, 띄어 쓴 `- - -`: 목록보다 먼저 본다), 인용문(`>`: 왼쪽 막대, 표시는 숨김), 링크(`[이름](https://…)`: 이름만 링크로 보이고 대괄호와 주소는 숨김), 풀어 쓴 주소, 쪽 참조 `(p. 3)`, 역슬래시로 살린 표시(`\*`: 역슬래시 숨김, 강조로 읽지 않음), `\( \)`·`\[ \]` 수식(한 줄 안, 여러 줄 블록). 커서가 그 자리에 있으면 전과 같이 원문이 보인다. 링크·주소·쪽 참조는 클릭하면 커서가 놓이고, Ctrl/Cmd+클릭으로 따라간다(`options.openLink`·`openPage`, `notes.js`). 읽기 보기와 다른 점: 인용문 안의 제목·목록은 라이브에서 글로 보이고, 역슬래시가 빠진 `[ \frac{a}{b} ]` 같은 표기는 라이브에서 수식으로 바꾸지 않는다.
- **주석 모아 보기**(`ink.js`의 `inkCollectAnnotations`·`inkCollectionHtml`·`openAnnotationWindow`). 큰 대화상자로 열린다(모서리로 크기 조절, 사용자가 바꾼 크기는 `app-annotations-wide-size`에 기억). 제목 줄의 `새 창에서 보기`는 목록을 별도 창(`openViewWindow`)으로 연다. 창의 목록은 열 때 모은 것이고, 쪽 단추는 앱에서 열려 있는 그 자료를 해당 쪽으로 넘긴다(다른 자료가 열려 있으면 창에서 알린다). 주석의 글은 메모처럼 읽는다(강조와 수식: 주석으로 남긴 AI 설명). 인용한 원문은 그대로 보인다.
- **초점 테두리**(`app.css` 첫 줄). 버튼·입력란·선택 상자의 초점 테두리(2px)는 요소의 가장자리 **안쪽**에 그린다(`outline-offset:-2px`). 3px 띄워 바깥에 그리면(모두 5px) 옆의 이름표나 이웃 버튼을 덮고, 스크롤되거나 넘침을 자르는 영역(사이드바, 탭 줄, 첨부 목록)에서 잘린다. 채워진 `.primary` 버튼은 흰 테두리를 4px 안쪽에, 체크 상자·라디오·슬라이더는 작아서 1px 바깥에 둔다. 이름표와 입력란이 한 줄에 붙어 있던 `폴더 이름 바꾸기`·`검색 저장`은 `새 폴더`처럼 입력란을 아래 줄에 전체 너비로 둔다.
- **키보드**. 서재 화면의 첫 Tab 자리는 `자료 목록으로 건너뛰기`(셸 맨 앞)이고 누르면 목록의 행으로 간다. 목록은 한 행(포커스 → 선택 → 첫 행 순)만 Tab을 받고 그 행 안의 단추·체크 상자도 그 행일 때만 Tab에 든다. ↑ ↓ Home End PageUp PageDown으로 행을 옮긴다(`library.js`의 `rovingRows`, 목록이 다시 그려지면 `#app`의 MutationObserver가 다시 붙인다).
- **좁은 창**. 거르기 줄은 언어와 상관없이 줄을 넘긴다. 목록이 640px보다 좁으면(컨테이너 질의, `.library`) 일괄 편집 막대가 개수·삭제를 첫 줄에, 작업 단추를 그 아래 전체 너비에 두고 단추를 조금 줄인다(1024×640, 두 사이드바: 178px → 108px). 단축키 창은 `min(760px, 94vw)`.
- **다크 테마 대비**. 밝은 테마 색이 박힌 PDF 도구 이름(`#4e5968`, 2.3:1)과 별표(`#a15c07`, 2.4:1)는 다크에서 테마 색(`--muted`, `--orange`)을 쓴다(4.5:1 이상). 시험: `npm run test:keyboard-layout`.

## 진단 기록과 오류 안내

문의를 받았을 때 원인을 찾을 수 있도록, 무엇이 실패했는지를 이 컴퓨터에만 남긴다(`desktop/diagnostics.cjs`). 어디로도 보내지 않고, 앱이 정상일 때는 화면에 아무것도 보이지 않는다.

- **기록하는 것**: 주 프로세스의 미처리 예외·거절(`uncaught`, `rejection`), 실패한 요청과 그 이름(`request`, `register()`에서. 취소와 저장소 외부 변경은 제외). 요청이 Node의 파일 오류(`ENOENT: … realpath '/…'`처럼 호출과 전체 경로를 담은 것)로 끝나면 기록에는 그대로 남기고, 창에는 이유와 코드만 보낸다(`file-error.cjs`의 `plainFileError`, 다른 저장소로 보내기의 `fileError`도 같은 이유 문구를 쓴다, `tests/file-error.test.cjs`), 화면이 스스로 잡지 못한 오류(`page`, `app.js`의 `error`·`unhandledrejection` → `page-error`, 분당 30개까지), 화면 프로세스가 죽거나 멈춘 일(`window-gone`, `window-frozen`), 하던 일을 계속하며 넘어간 실패(화면은 `quietError(kind, error)`로: 스니펫 읽기 `snippet`, 질문의 그림 저장 `question-picture`, 서지 단서 `pdf-clues`, 그림 설명 표시 `figure-answer`. 주 프로세스는 `onProblem`으로: 동기화 폴더에 PDF 올리기 `sync-publish`, 저장소·테마 폴더 감시 `vault-watch`·`theme-watch`). 아무것도 하지 않는 `catch`는 화면 설정(`localStorage`)이나 없어도 되는 JSON 값을 읽는 경우가 아니면 중괄호 안에 이유를 적는다(`tests/empty-catch.test.cjs`). 한 줄에 시각, 종류, 오류 이름·메시지, 스택 여덟 줄.
- **기록하지 않는 것**: 논문 본문, 메모, 폴더 경로와 파일 이름, 키와 토큰, 메일 주소. 쓰기 전에 `scrub`이 지운다: 열린 저장소·홈·userData 경로는 `<vault>`·`<home>`·`<userData>`로, 그 뒤와 그 밖의 경로는 파일 종류만(`….pdf`) 남기고, 키와 토큰은 세 겹으로 가린다: ① 앱이 메모리에 가진 API 키와 ChatGPT 토큰은 글자 그대로 찾아 지우고(`heldSecrets`), ② `key=`·`api_key:`·`token=`·`password=`처럼 이름이 붙은 값과 ③ 알려진 모양(`sk-…`, `AIza…`, `gh?_…`, `ya29.…`, `Bearer …`, JWT, 숫자가 섞인 32자 이상의 문자열)을 가린다. 80자 넘는 따옴표 안 글도 가린다. 요청의 인자는 기록하지 않는다(이름과 오류만). 앱 자신의 코드 파일 이름(`storage.cjs:54`)은 남긴다.
- **크기**: 파일 하나 512KB, 세 개(1.5MB)까지. 넘으면 가장 오래된 파일부터 지운다. 같은 오류는 다섯 번까지 쓰고 그 뒤로는 세기만 한다(100번째에 한 줄).
- **사용자가 접하는 곳**: 도움말 메뉴의 `진단 정보 복사`(앱·Electron 버전, 운영체제, 최근 30줄을 클립보드에)와 `로그 폴더 열기`뿐이다. 로그를 보는 화면이나 오류 개수 표시는 두지 않는다.
- **오류 안내**: 주 창의 화면이 죽으면 자료가 안전함을 알리고 `다시 불러오기`를 제안한다(쓰던 것이 써진 뒤 다시 불러온다). 멈추면 `기다리기`와 `다시 불러오기`를 묻는다. 노트북 창과 보기 창은 기록만 한다.
- 기록을 쓰지 못해도 앱은 멈추지 않는다(`write`는 던지지 않는다).

## 사용자 테마와 CSS 스니펫



### 구현된 범위 (desktop/themes.cjs, desktop/appearance.js)

- **위치**: 앱 사용자 데이터 폴더의 `themes/<id>/manifest.json + <css>`와 `snippets/*.css`. `설정 → 모양 → 테마 폴더 열기`가 폴더를 열고, 처음이면 예시 테마 `example-warm`과 스니펫 `note-serif.css`를 만든다.
- **설정 → 모양**: 화면 모드(밝게·어둡게·시스템 설정 따르기), 테마(기본 + 설치된 테마, 오류가 있는 테마는 이유와 함께 고를 수 없게 표시), 스니펫 켜기·끄기, `사용자 스타일 모두 끄기`, `다시 읽기`. 선택은 기기별(localStorage)이다. 실행 옵션 `--disable-custom-styles`로 시작하면 사용자 스타일을 쓰지 않는다.
- **자동 반영**: 두 폴더를 감시해 저장 후 0.3초 안에 다시 읽는다. 스타일만 교체하므로 메모 입력·PDF 위치는 그대로다.
- **검사**: manifest의 `id`(폴더 이름과 같고 영문 소문자·숫자·`-`·`_`), `name`, `themeApiVersion: 1`, `modes`(light/dark), `css`(폴더 안 .css 이름). CSS는 1MB 이하, 심볼릭 링크 파일·폴더는 읽지 않는다. `@import`와 `data:`가 아닌 `url()`·`image-set()`·`src()`는 지우고, 페이지 CSP도 외부 요청을 막는다. 거르기 전에 글자를 이스케이프한 것(`@\69mport`, `u\72l(`, `"\66ile:"`)을 풀어 읽는다. 글자가 아닌 이스케이프(`.sm\:flex`, `\201C`)는 그대로 두고, 이름에 이스케이프가 남은 함수나 @규칙은 통째로 뺀다(`sanitizeCss`). 스크립트는 읽지 않는다.
- **모드**: 테마가 지원하지 않는 모드에서는 그 테마를 빼고 기본 모양을 쓴다(스니펫은 유지).
- **공개 변수**: 아래 `--kn-*`를 `[data-kn-ui][data-kn-mode="light|dark"]`에 적는다. 앱은 적용 후 계산값을 읽어 내부 변수로 넘긴다.

| 공개 변수 | 쓰이는 곳 |
| --- | --- |
| --kn-background | 앱 배경 |
| --kn-surface, --kn-surface-secondary | 카드·패널, 보조 표면 |
| --kn-text, --kn-text-muted | 본문 글자, 보조 글자 |
| --kn-border | 경계선 |
| --kn-accent, --kn-accent-hover | 강조색(버튼·선택), 버튼 호버 |
| --kn-selection, --kn-hover | 선택 배경, 호버 배경 |
| --kn-reader-background | PDF 뒤 배경 |
| --kn-font-ui, --kn-font-notes | 앱 글꼴, 메모 글꼴 |

- **부분 선택자**: `[data-kn-part="paper-row"]`(라이브러리 행), `[data-kn-part="note"]`(메모·요약 칸).
- **보호 표면**: 설정·LLM 연결·과금 안내 창(`.llm-dialog`)은 기본 색 변수로 되돌린다.


### 1. 목표와 참고 범위

사용자가 코드를 작성해 앱의 색상·글꼴·간격·모서리·일부 화면 구성을 바꿀 수 있도록 한다. 앱 소스를 수정하거나 다시 빌드하지 않아도 테마를 설치·변경한다. 코드를 작성하지 않는 사용자는 기본 테마 선택만으로 사용할 수 있어야 한다.

전체 테마와 부분 수정(CSS 스니펫)을 나누고, CSS 변수로 외형을 조절한다. 파일 경로·토큰·설정 규격은 βnote의 자체 계약이다.

| 종류 | 목적 | 적용 방식 |
| --- | --- | --- |
| 기본 제공 테마 | 블루 기본 테마·밝게/어둡게/시스템 설정 | 앱에 포함, 변경 없이 즉시 사용 |
| 사용자 테마 | 앱 전반의 색상·타이포그래피·간격 변경 | manifest.json + theme.css 설치, 한 번에 하나 선택 |
| CSS 스니펫 | 목록 간격·메모 글꼴 등 부분 조절 | 여러 .css 파일을 개별 켜기/끄기, 순서 지정 |

### 2. 파일과 설치 규격

기본 설치 위치는 OS별 사용자 설정 디렉터리 아래 `BetaNote/themes/`와 `BetaNote/snippets/`다. 절대 경로는 앱의 `폴더 열기` 버튼으로 안내하며 플랫폼마다 직접 입력하도록 요구하지 않는다.

```text
BetaNote/
  themes/
    my-blue/
      manifest.json
      theme.css
      assets/             선택: 로컬 폰트·이미지
  snippets/
    compact-library.css
    note-font.css
```

테마 manifest의 제안 규격:

```json
{
  "id": "my-blue",
  "name": "My Blue",
  "version": "1.0.0",
  "author": "사용자",
  "minAppVersion": "0.1.0",
  "themeApiVersion": 1,
  "modes": ["light", "dark"],
  "css": "theme.css"
}
```

예시 앱 버전은 규격 설명용이며 현재 배포 버전을 의미하지 않는다. 파일명과 이름은 별개이며 `id`로 선택을 유지한다. 미지원 테마 API·동일 ID·누락 CSS·잘못된 manifest는 적용 전에 안내한다. 한 모드만 지원하면 다른 모드는 기본 테마로 돌아가며 지원하지 않는 모드를 지원됨으로 표시하지 않는다.

초기 설치는 폴더 선택 또는 로컬 테마 패키지 가져오기다. 가져온 파일을 설정 디렉터리로 복사하며 사용자 원본 파일을 수정하지 않는다. 압축 패키지는 경로 이탈·심볼릭 링크·중복 경로·과도한 압축 해제 크기를 검사한다. 커뮤니티 탐색·온라인 자동 업데이트는 후속 검토하며 기본 설치의 필수 조건이 아니다.

### 3. 공개 스타일 계약과 작성 예

앱 UI에 `--kn-` 접두사의 의미 기반 CSS 변수를 공개한다. 내부 컴포넌트 클래스명보다 변수를 우선 사용하며, 필요한 화면은 안정적인 `data-kn-part` 속성으로 접근한다. 라이브러리 구현·React 내부 DOM 구조에 의존하는 선택자는 호환성을 보장하지 않는다.

| 분류 | 공개 변수 예 |
| --- | --- |
| 배경·표면 | --kn-background, --kn-surface, --kn-surface-secondary |
| 글자·경계 | --kn-text, --kn-text-muted, --kn-border |
| 상호작용 | --kn-accent, --kn-on-accent, --kn-accent-hover, --kn-selection, --kn-focus-ring |
| 형태·배치 | --kn-radius-card, --kn-radius-control, --kn-list-row-gap |
| 글꼴 | --kn-font-ui, --kn-font-notes |

테마 CSS 예시:

```css
[data-kn-ui][data-kn-mode="light"] {
  --kn-background: #f2f4f6;
  --kn-surface: #ffffff;
  --kn-text: #191f28;
  --kn-text-muted: #6b7684;
  --kn-border: #e5e8eb;
  --kn-accent: #1b64da;
  --kn-on-accent: #ffffff;
  --kn-selection: #e8f3ff;
  --kn-radius-card: 16px;
}

[data-kn-ui][data-kn-mode="dark"] {
  --kn-background: #17171c;
  --kn-surface: #202027;
  --kn-text: #f2f4f6;
  --kn-text-muted: #b0b8c1;
  --kn-border: #36363c;
  --kn-accent: #1b64da;
  --kn-on-accent: #ffffff;
  --kn-selection: #23354c;
}
```

부분 수정용 CSS 스니펫 예시:

```css
[data-kn-ui] [data-kn-part="paper-row"] {
  padding-block: 12px;
}

[data-kn-ui] {
  --kn-font-notes: "Noto Sans KR", sans-serif;
}
```

위 코드는 향후 공개 계약의 설계 예시다. 현재 화면의 `--bg`, `--accent`, `body.dark` 등은 내부용이므로 그대로 호환된다고 표시하지 않는다. 구현 시 공개 토큰으로 정리하고 기본 테마도 같은 계약을 사용한다.

### 4. 적용과 사용자 흐름

`설정 → 모양 → 테마`에서 기본/사용자 테마 선택, 밝게/어둡게/시스템, 테마 폴더 열기, 가져오기, 다시 읽기, 기본값 복원을 제공한다. `CSS 스니펫`에서는 목록·파일 열기·활성화 토글·적용 순서·오류 상태를 제공한다.

1. 새 테마 템플릿을 복사하거나 기존 테마를 가져온다.
2. 외부 편집기에서 CSS를 작성하고 미리보기에서 목록·리더·메모·설정을 확인한다.
3. 저장한 파일은 변경 감지 후 짧게 묶어 다시 읽는다. 파일을 읽는 중이거나 덮어쓰기 중이면 마지막 정상 버전을 유지한다. 오류·대량 파일 변경으로 화면 전체를 다시 로드하지 않는다.
4. `적용`하면 기존 메모 입력·PDF 페이지·확대·스크롤을 유지한 채 스타일만 교체한다. 스니펫 순서 변경도 같은 원칙이다.
5. 테마 파일이 삭제되거나 형식·호환성 오류가 있으면 기본 테마로 복귀하고 원인과 파일 위치를 알려준다. 잘못된 CSS 선언의 일부 무시는 CSS의 기본 동작임을 고려해, 구문 검사만으로 시각적 정상 상태를 보장하지 않는다.

일반 우선순위는 기본 스타일 → 선택 테마 → 지정 순서의 스니펫 → 사용자 UI 글자 크기·동작 감소 등 앱 접근성 설정이다. 실제 CSS 우선순위가 선택자·중요도에 따라 달라지므로 허용 규격과 cascade layer 정책을 공개하고, 단순 파일 순서만으로 무조건 덮어쓰기를 보장하지 않는다. 접근성 필수 컨트롤은 아래 보호 영역 규칙을 따른다.

### 5. PDF·데이터·복구 경계

- 테마는 앱 UI 외형만 바꾼다. 원문 PDF 내용·그림·표·수식·내보낸 번역 PDF에 CSS를 주입하지 않는다. 앱의 선택 경계·툴바는 변경할 수 있다. PDF 색상 반전과 출력 PDF 서식은 별도 기능이다.
- 사용자 지정 태그 색상은 자료 데이터다. 테마는 태그의 글자 대비·테두리·컨테이너를 조절할 수 있으나 저장된 색상값을 바꾸거나 모든 태그를 강조색으로 덮지 않는다.
- 테마에 JavaScript·플러그인 실행·임의 명령 실행 권한을 제공하지 않는다. CSS·로컬 허용 자산만 로드한다. `@import`·외부 URL·추적 요청은 허용하지 않고 상대 자산 경로도 설치 폴더 안으로 제한한다. CSS 파서와 앱 자산 프로토콜·CSP로 검증하며 정규식 하나만으로 판정하지 않는다.
- 로그인·권한·비용 확인·복구 UI는 사용자 스타일의 적용 범위 밖인 보호된 표면으로 구현한다. 테마가 버튼·전송 안내를 숨겨 동의를 바꾸거나 복구 진입을 막지 않게 한다. 보호된 표면은 상속 토큰도 초기화한다.
- 전역 `사용자 스타일 모두 끄기`와 시작 옵션 `--disable-custom-styles`를 제공한다. 직전 정상 테마·활성 스니펫 순서를 기록하고 화면을 읽을 수 없을 때도 기본 모양으로 실행할 수 있어야 한다. 이 옵션은 향후 구현 계약이며 현재 앱이 지원하지 않는다.

### 6. 여러 PC와 호환성

기본 선택·활성화·글자 크기·패널 폭은 장치별 설정이다. 사용자가 요청하면 테마와 스니펫을 패키지로 내보내 다른 PC에 설치할 수 있다. 자동 동기화를 원하면 `.research-storage/themes/`, `.research-storage/snippets/`에 공유 파일을 보관하는 선택 기능을 둔다. 자격증명·절대 경로·실행 상태는 포함하지 않는다.

공유 파일을 새 PC에서 받았다고 자동 활성화하지 않는다. 사용자 선택 후 해당 장치에서 적용하며, 업데이트도 새 버전을 미리 확인하고 기존 버전을 보존한다. 동기화 충돌은 파일을 보존해 고르게 하고 깨진 CSS를 즉시 적용하지 않는다. 테마 API 버전과 최소 앱 버전을 검사하고 제거 예정 토큰은 대체 이름·이행 기간을 문서화한다.

Windows·Ubuntu 22.04에서 파일 변경 감지·UTF-8·경로 대소문자·로컬 글꼴 차이를 검증한다. 향후 Galaxy Tab·iPad는 파일 감시와 편집기 접근이 다르므로 패키지 가져오기·적용·복구 기능을 우선 재사용한다.

## 언어 설정

화면·AI 답변·번역 결과의 언어를 따로 정한다. 지금 화면은 한국어와 영어, AI 답변은 8개 언어(한국어, English, 中文(简体), 日本語, Français, Deutsch, Español, Italiano), 번역 결과는 한국어 하나다. 어느 언어로 무엇을 고를 수 있는지는 `core/languages.cjs`의 `LANGUAGES`(언어마다 `ui`·`ai`·`translation` 표시와 자기 언어 이름·영어 이름)가 정한다.

| 위치 | 역할 |
| --- | --- |
| `core/i18n.js` | `tr(text, values?, context?)`, `trIn(code, text, values?, context?)`, `setUiLanguage`, `uiLanguage`, `uiLocale`. 화면에서는 `tr`과 `appI18n` 전역 |
| `core/i18n-en.js` | 한국어 원문 → 영어 표(화면별로 묶음) |
| `core/languages.cjs` | 언어 목록과 운영체제 언어 태그 읽기(`matchLanguage`: `ko-KR`, `ko_KR`, `zh-Hans-CN`) |
| `core/memo-labels.cjs` | 앱이 메모·주석에 써 넣는 글(8개 언어)과 그 글을 다시 읽는 규칙 |
| `desktop/language.cjs` | 설정 값 정리, 기본값, 무엇으로 풀리는지(`aiLanguage`, `translationLanguage`, `languageInfo`), 운영체제 언어(`systemLanguagesFrom`) |
| `desktop/appearance.js` | 설정 > 언어의 세 목록. 시작 화면의 화면 언어 목록은 `renderer.js` |

### 처음 실행할 때 묻기, 시작 화면의 전환 버튼

- 새 설치는 첫 실행의 시작 화면에서 화면 언어를 한 번 묻는다(`renderer.js`의 `languageFirst`). 질문은 두 언어로 함께 적고(`trIn`), 각 언어는 자기 이름으로 보인다. 운영체제 언어를 미리 골라 두고 초점은 `시작하기`에 있어 Enter 하나로 넘어간다. 고르기 전에는 저장소 연결 등 다른 것이 보이지 않는다.
- "아직 묻지 않음"은 설정 파일의 `languageAsk: true`다(`language.cjs`의 `languageAskAtStart`). 설정 파일이 없던 새 설치의 첫 실행에 생기고, 화면 언어를 고르면(`set-language`에 `ui`. 지금 언어와 같아도) 같은 쓰기에서 지워진다. 고르지 않고 닫으면 다음 실행에 다시 묻는다. 이미 쓰던 설치(그 키가 없는 설정 파일)와 `APP_UI_LANG`으로 언어를 정한 실행(시험·개발)은 묻지 않는다. 창은 `appApi.language.askUi`로 안다.
- 저장하지 못하면 이유를 알리고 그 실행은 시작 화면으로 넘어간다(다음 실행에 다시 묻는다).
- 시작 화면 오른쪽 위에는 화면 언어마다 버튼이 하나씩 있다(`welcomeLanguage`, `[data-welcome-language]`). 누르면 설정의 화면 언어 목록과 같은 길(`appearance.js`의 `chooseLanguage`)로 바뀐다.

### 세 설정과 기본값

`settings.json`의 `language: { ui, translation, ai }`에 둔다. `translation`·`ai`의 `null`은 "화면 언어와 같게"다.

- **화면 언어**(메뉴·화면): 고른 언어. 새로 설치하면 운영체제 언어가 한국어일 때 한국어, 아니면 영어. 이미 쓰던 설치(설정 파일은 있는데 `language`가 없음)는 한국어. 바꾸면 메모를 저장한 뒤 모든 창을 다시 불러온다.
- **AI 답변 언어**: 고른 언어, 없으면 화면 언어.
- **번역 결과 언어**: 고른 언어, 없으면 화면 언어. 화면 언어가 번역 결과로 쓸 수 없는 언어(영어)이면 운영체제 언어를 보고, 그것도 아니면 처음 번역할 때 번역 창에서 한 번 묻고 기억한다(지금 고를 수 있는 값은 한국어뿐, "다른 언어는 준비 중" 안내). 묻기 전에는 메인의 `translation-start`가 번역을 시작하지 않는다(`APP_TRANSLATION_LANGUAGE`). 한국어 화면에서는 묻지 않는다. 영어 화면의 설정 목록에서 빈 값은 실제 동작대로 "Ask when translating" 또는 "Automatic (언어)"로 보인다.
- 설정은 저장에 성공한 뒤에만 쓰이고, AI·번역 언어의 변경은 열려 있는 모든 창에 `language-changed`로 전해진다. 창은 리스너를 단 뒤 `betanote.readLanguage()`로 한 번 더 읽어 그 사이의 변경을 놓치지 않는다.

### 메모 AI의 답변 언어

- **빠른 요청 단추**(질문하기의 미리 둔 문구, "선택한 부분을 설명해 줘"): AI 답변 언어. 문구를 고치지 않고 보냈고 AI 답변 언어가 화면 언어와 다를 때만 지침 끝에 ` For this request, answer in <언어> instead.`를 붙인다.
- **직접 쓴 질문**(빠른 요청 문구를 고친 것 포함): 질문한 언어(지침 "Write in the language of the question").
- **메모 다듬기**: 메모의 언어(다듬기 쪽 빠른 요청 포함).

### 화면 글: `tr()`와 영어 표

- 화면에 보이는 한국어는 `tr('한국어 원문', {값})`으로 감싸고 같은 커밋에서 `core/i18n-en.js`에 영어를 적는다. 표에 없는 글은 한국어로 보인다.
- 값은 `{name}` 자리에 넣는다. 수에 따라 영어가 달라지면 `{n}`을 넘기고 영어 쪽을 `{ one, other }`로 적는다(`n === 1`이 one). 같은 한국어가 자리에 따라 다른 영어가 되면 세 번째 인자로 문맥을 준다(표의 열쇠는 `원문\u0004문맥`).
- 다른 언어로 써야 하는 글(저장 PDF 등)은 `trIn(code, …)`을 쓴다. 표가 없는 언어는 영어로 떨어진다.
- 메인 프로세스의 글은 쓸 때 `tr()`로 읽는다(모듈을 읽을 때 정한 글은 언어가 바뀌어도 그대로이므로 함수·getter로 둔다). preload는 `tr`를 쓸 수 없어 `⟦코드⟧` 오류를 보내고 화면이 이름을 붙인다.
- HTML에 넣는 값은 지금처럼 `esc`한다. 요소는 화면 글자가 아니라 속성·클래스로 찾는다. 영어는 창 폭 800px에서 넘치지 않는지 본다(`tests/language-smoke.cjs`).
- `// i18n:keep — 이유`는 옮기지 않는 한국어에만 줄 끝에 단다: 저장·비교하는 값, 모델에게 보내는 글, 한국어를 읽는 정규식, 언어 자기 이름처럼 옮기지 않는 글, 예시 자료, `core/memo-labels.cjs`의 원문. 화면에 보여도 옮기지 않는 글(언어 자기 이름)은 감싸지 않고 이 표시를 단다.
- 검사: `tests/i18n-lint.test.cjs`가 감싼 글마다 영어가 있는지, 옮긴 파일에 감싸지 않은 한국어가 없는지 본다. `tests/i18n-pending.json`은 아직 옮기지 않은 파일 목록이며 지금은 비어 있다. `tests/core-boundary.test.cjs`가 `core/`의 경계를 지킨다.

### 저장 값은 한국어

읽기 상태(`읽기 전`·`읽는 중`·`완독`), 기본 목록 이름, 메모 열쇠(`<id>-메모`), 그림·AI 설명 머리말의 종류 같은 저장 값은 언어와 상관없이 한국어로 저장하고 비교한다. 화면에 보일 때만 `valueLabel`·`navLabel`(`desktop/app.js`), `headLabel`(`desktop/notes.js`)로 이름을 붙인다. 화면 언어가 다른 두 PC가 같은 저장소를 써도 값이 섞이지 않는다.

### 앱이 메모에 써 넣는 글

AI 결과를 메모에 넣을 때의 머리말, 그림 설명 머리말, 주석 모음, 그림 이름, 저장소를 다시 읽을 때 저장하지 못한 메모를 합치며 넣는 표시(`mergePendingNotes`)는 `core/memo-labels.cjs`의 `memoLabel(name, language, values)`로 쓴다. 쓰는 언어는 AI 답변 언어이고, AI 결과를 넣을 때는 그 결과의 `language`(없으면 한국어)다. 한국어로 쓰는 글은 이전과 바이트까지 같다. 쓴 글은 그대로 두며 화면에서는 어느 언어로 쓴 머리말이든 읽어 화면 언어로 이름을 붙인다.

- 다시 읽는 단어(`explain`, `figure`, `selection`, `contribution`, `page`, `pageShort`)는 메모가 쓰인 뒤 그냥 바꾸지 않는다. 바꿀 때는 옛 단어를 `READ_TOO`에 남겨 계속 읽히게 한다(예: 스페인어 `aportación`).
- `tests/memo-labels.test.cjs`가 옛 인식 규칙과 같은 결과인지, 그림 메모 이동(`Library.migrateFigureMemos`)이 그대로인지 본다.

### AI 지시문과 번역 지시문

- AI 지시문(`desktop/insight.cjs`의 요약·선택 설명·질문·비교·태그, `desktop/llm.cjs`의 `figureInstructions`)은 답변 언어의 영어 이름을 넣는다(`Write in Japanese.`). 언어가 한국어이거나 앱이 모르는 코드이면 지시문은 이전과 **바이트까지 같다**(`tests/ai-language.test.cjs`가 이전 문자열을 박아 두고 비교한다). 지시문을 고칠 때는 이 시험의 문자열도 함께 고친다.
- 선택 설명의 번역 칸: 한국어는 그대로 번역을 받는다. 다른 언어는 선택한 글이 이미 그 언어가 아닐 때만 받고, 선택한 글을 베낀 답은 비운다.
- 저장되는 AI 결과(`.betanote/ai/<첨부>.json`, `comparisons.json`)에는 `language`가 붙는다. 없으면 한국어로 읽는다. 이전 버전도 이 필드가 든 결과를 읽고 동기화한다.
- 질문 검색은 한글·라틴 문자가 없는 질문(일본어·중국어)에서 모델에게 검색어를 받고, 다른 언어의 쪽 표기(第3页, 3ページ, Seite 3 등)도 읽는다. 한국어·영어 질문의 결과는 그대로다.
- **번역 지시문(`TRANSLATION_INSTRUCTIONS`), `PROMPT_VERSION`, 번역 대상(`TARGET`), 번역 캐시 열쇠는 언어 설정과 상관없다.** 화면 언어나 번역 결과 언어를 바꿔도 기존 번역 캐시가 그대로 맞는다.

### 저장 PDF의 글

번역을 PDF로 저장할 때 들어가는 앱의 글(번역 경고 등)은 화면 언어가 아니라 번역 언어로 쓴다(`printText(language)`, `exportHtml(…, language)`, `warningText(text, language)`가 `trIn`을 쓴다). 저장된 번역 경고는 한국어로 저장되고 보일 때 이름이 붙는다.

### 시험용 환경 변수

- `APP_UI_LANG=ko|en`: 이번 실행의 화면 언어. 저장하지 않는다. `tests/app-executable.cjs`가 다른 스모크에 `ko`를 준다.
- `APP_OS_LANGUAGES=ko-KR,en-US`(쉼표 목록, 빈 값은 언어 없음): 운영체제 언어 대신 쓴다. `tests/language-smoke.cjs`가 모든 실행에 준다.

### 언어를 더하는 순서

- **화면 언어**: `core/languages.cjs`에서 그 언어의 `ui`를 켠다. `core/i18n.js`의 `setUiLanguage`·`tr`·`uiLocale`은 지금 `ko`와 `en`만 받으므로 그 언어를 받게 고친다. `core/i18n-<코드>.js` 표를 만들어 `scripts/build.mjs`가 화면에 싣고 `desktop/main.cjs`가 `require`하게 하고(지금은 `core/i18n-en.js` 한 줄), `tests/i18n-lint.test.cjs`가 그 표도 보게 한 뒤 `tests/language-smoke.cjs`에 그 화면의 점검을 더한다. 메모에 쓰는 글은 이미 8개 언어가 있다.
- **번역 결과 언어**: [번역 언어를 추가하는 절차](#번역-언어를-추가하는-절차)를 마친 언어만 `translation`을 켠다. 목록에 둘 이상이 생기면 번역 창의 묻는 줄과 설정 목록은 그대로 늘어나지만, 번역 창의 "다른 언어는 준비 중입니다."와 "본문을 한국어로 번역합니다."(`desktop/renderer.js`)는 고쳐야 한다.
- 2단계에서 번역 결과 언어를 더할 순서: 중국어 간체 → 일본어 → 중국어 번체 → 프랑스어 → 독일어 → 스페인어 → 이탈리아어.

## 메뉴 막대

`main.cjs`의 `buildMenu()`가 만든다: 파일 · 편집 · 보기 · 자료 · 도움말. 번역·AI 메뉴는 이 버전에서 두지 않는다(번역과 AI는 화면의 도구 줄과 요약 탭에서 쓴다).

- 메뉴 명령은 `menu-command`로 화면에 보내고, `desktop/help.js`의 `menuCommands`가 화면에 있는 같은 단추를 누르거나 같은 동작을 부른다. 메뉴에 항목을 더할 때는 화면에 그 동작이 먼저 있어야 한다.
- 대화상자가 열려 있으면 명령을 실행하지 않고 먼저 닫으라고 알린다. 저장소나 자료가 필요한 명령은 없을 때 그렇게 알린다.
- 화면이 직접 처리하는 단축키(Ctrl+K, Ctrl+F, F1)는 메뉴에 표시만 하고 다시 등록하지 않는다(`registerAccelerator:false`). 메뉴가 등록하는 단축키는 Ctrl+O, Ctrl+Shift+O, Ctrl+S, Ctrl+쉼표, F5, Ctrl+Q다.
- 새로 고침과 개발자 도구는 개발 실행에서만 보인다. 새로 고침은 진행 중인 번역을 멈추기 때문이다.
- `최근 저장소` 하위 메뉴는 저장소를 열거나 최근 목록에서 지울 때 다시 만든다.

### 저장소 AI 요청 사항

저장소마다 AI 답변에 함께 보낼 요청(예: "수식은 LaTeX($…$)로 써 주세요")을 둔다. 번역 요청 사항(`translationRules`)과 따로다.

- **저장**: `library.json`의 선택 필드 `aiRules`(문자열, 앞뒤 빈칸을 빼고 줄바꿈은 `\n`, 2,000자 이하, 비우면 필드를 지움). `Library.setAiRules`가 검증·저장하고 `snapshot().aiRules`로 보인다. IPC `ai-rules-save`(`appApi.aiRulesSave`). 저장 형식 버전은 그대로다. 이전 판도 `validateData`가 모르는 맨 위 필드를 지우지 않으므로 이 필드를 그대로 두고 저장한다(번역 요청 사항이 처음 들어올 때와 같음). 전체 백업·복원은 `library.json` 그대로 담는다.
- **화면**: `저장소 관리`의 탭 줄에서 `번역` 다음 `AI` 탭(`VM_TABS`의 `ai`). 그 안에 `AI 요청 사항` 카드(`.ai-rules-section`)가 있고, 설명·글 칸(2,000자)·`요청 사항 저장`이 있다. 요청이 있으면 탭에 점이 붙는다. 영어 800px에서도 탭 줄이 창 안에 든다.
- **적용하는 요청**(`insight.withAiRules(client, rules)`: 메인 프로세스가 요청마다 그 저장소의 값으로 감싼다):
  - 메모·주석·요약 섹션의 AI(`memoAssist`, 질문하기·고치기)
  - AI 요약(`summarize`), 원문 질문(`ask`, 검색어를 받는 보조 요청 포함), 선택 설명(`explain`, 남아 있는 경로)
  - AI 비교(`compare`)
  - 그림 설명(각 연결의 `explainFigure`: ChatGPT·OpenAI·Claude·호환·로컬은 `respond`, Gemini는 `generate`를 거치므로 둘 다 감싼다)
- **빼는 요청**: AI 태그 추천(`suggestTags`, 답이 정해진 목록), 번역(번역 요청 사항을 따로 쓴다). 번역 지시문·`PROMPT_VERSION`·번역 캐시 열쇠는 바뀌지 않는다.
- **붙이는 자리와 문구**: 앱의 지시문(system/instructions) 뒤에 빈 줄을 두고 `AI_RULES_NOTE`("The reader's standing requests … Follow them where they fit; the instructions above (the shape of the answer, evidence, its language) come first when they disagree.")와 `<reader requests>` … `</reader requests>` 사이의 요청 글을 붙인다. 요청이 없으면 클라이언트를 그대로 돌려주어 보내는 요청이 이전과 바이트까지 같다(`tests/ai-language.test.cjs`, `tests/ai-rules.test.cjs`).
- **알림**: 요청이 있는 동안 위 기능의 모델 안내(메모 AI 칸, 요약·질문·비교 창, 그림 설명 창의 "…로 보냅니다")에 "저장소의 AI 요청 사항도 함께 보냅니다."가 붙는다(`aiRulesNotice`).
- **결과 재사용**: AI 결과는 요청할 때마다 새로 묻고 캐시하지 않는다. 저장된 결과에 어떤 요청 사항으로 만들었는지는 적지 않는다.
- **동기화**: 레코드 `airules:vault`(번역 요청 사항의 `rules:vault`와 따로)로 오가고, 양쪽에서 바꾸면 충돌로 남아 `resolveConflict`로 고른다.
  - 각 기기는 기기 파일에 아는 레코드 종류(`kinds`)를 적는다.
  - 이전 판 앱은 `airules`를 몰라 자기 기록에서 빠진 것을 삭제로 올리는데, `kinds`에 `airules`가 없는 기기에서 온 이 삭제는 받지 않는다(`LATER_KINDS`). 그래서 같은 동기화 폴더에 이전 판 기기가 있어도 요청 사항이 지워지지 않는다.
- **저장소 보내기**(`transfer.cjs`): 저장소 전체 복사에서 받는 쪽에 AI 요청 사항이 없을 때만 가져온다(번역 요청 사항과 같은 규칙).
- **수식 표시**: 답의 `$…$`·`$$…$$`는 메모·주석(읽기와 라이브), 그림 설명 결과, 메모에 넣은 AI 결과에서 KaTeX로 그려진다. 요약·질문·비교 결과 카드의 항목 글은 지금 글자 그대로(`esc`) 보이고 수식을 그리지 않는다.
- 검증: `tests/ai-rules.test.cjs`, `tests/sync.test.cjs`, `tests/transfer.test.cjs`, `tests/ai-rules-smoke.cjs`(`npm run test:ai`).

## AI 태그 추천

자료의 태그 칸에 있는 `AI 추천`(`desktop/tags.js`, `insight.cjs`의 `suggestTags`, IPC `ai-tags`).

- 보내는 것: 제목, 본문 앞부분 최대 12,000자(초록·서론), 저장소의 태그 이름, 이 자료의 현재 태그. 다른 AI 도구와 같이 범위와 모델을 확인한 뒤에만 보낸다.
- 저장소에 이미 있는 태그를 먼저 쓰게 한다. 대소문자·띄어쓰기·하이픈만 다른 이름은 저장소의 표기로 바꾸고 `기존 태그`로 표시한다.
- 문장, 쉼표로 묶은 목록, 40자를 넘는 이름, 이미 지정한 태그는 버린다. 최대 8개.
- 응답은 추천일 뿐이다. 사용자가 고른 태그만 `batch-update`의 `addTags`로 추가한다. 추천 결과는 저장하지 않는다.
- 자료를 추가할 때 자동으로 보내지 않는다. 본문 전송과 요금이 사용자 확인 없이 일어나지 않게 하기 위해서다.

## AI 입력 화면

연결·모델은 메모 AI, 번역 창, AI 탭(질문 칸 아래, 요약·질문), 자료 비교, 그림 설명 모두 같은 칩(`modelField`)이다. 칩은 모델 이름과 연결을 보이고, 누르면 연결별 모델 목록이 뜬다. 어디로 보내는지 안내는 목록 끝과 칩 툴팁에 있다. 실제 연결·모델 목록 두 개는 숨긴 채 선택의 원본으로 남고, 칩에서 고르면 그 목록을 바꾸고 `change`를 보내 기존 처리가 그대로 돈다. 모델 목록을 받지 못한 연결(더 이상 맞지 않는 API 키 등)은 칩과 목록에서 빠질 뿐 안내 문구를 띄우지 않는다(예전에는 칩 아래와 목록 끝에 "Claude API: … 키가 올바르지 않거나 …"가 늘 보였다). 키는 저장할 때 `설정 › API 연결`에서 확인한다. 쓸 수 있는 연결이 하나도 없으면 보낼 때 그 까닭을 알린다(`readyModelGroups`).

번역 창의 "이번 번역 요청 사항"은 메모 AI와 같은 입력 상자다. 첨부 그림이 위, 입력 칸이 가운데, 그림 첨부(+)가 아래에 있고, 붙여 넣기도 된다. AI 탭의 질문 칸도 보내기 아이콘이 든 같은 상자다.

그림 설명 창의 질문도 같은 입력 상자(보내기 아이콘, Enter로 보내고 Shift+Enter로 줄바꿈. 한글 조합을 끝내는 Enter는 보내지 않는다: `aiSendKey`)이고, 칩은 상자 아래에 있다. 칩 목록은 칩이 든 영역이 스크롤될 때만 닫힌다. 질문을 비우고 보내면 그림을 설명한다. 답은 AI 기록과 같은 카드로 보이고, `주석에 추가`를 누르면 그림 상자와 함께 그림 설명 주석이 된다.

번역 요청 사항(저장소 요청과 이번 요청을 합친 `userRules`)과 참고 이미지는 요청마다 문맥으로 간다. `USER_RULES_NOTE`는 번역하지 않을 부분을 요청할 수 있다고 적는다. 그 부분은 원문을 그대로 돌려받는데, 참고 이미지가 표시한 부분도 마찬가지다. 요청이나 참고 이미지가 있으면 원문을 그대로 돌려준 답을 번역 실패로 거절하지 않는다(`checkReply`).
