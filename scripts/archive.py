"""Archive tested portable applications and record the exact source revision.

Every name comes from the app's name file (core/app-name.json): the folders, archives and executables are named after
its id, the release notes after its name. `--dry-run` prints those names and the release notes as JSON without
reading or writing release/.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# What changed in this release (the same whatever the app is called).
CHANGES = """## 1.1.15에서 달라진 것

- 동시보기 스크롤이 부드러워졌습니다. 휠을 굴리면 원문과 번역이 같은 프레임에 함께 움직여, 움직이는 동안 두 쪽이 서로 어긋나지 않습니다(마우스 휠의 한 칸은 몇 프레임에 걸쳐 부드럽게, 트랙패드는 움직이는 대로).
- 번역 쪽을 쉬는 동안 미리 만들어 둡니다. 읽는 쪽 앞뒤 몇 쪽을 준비해 두어, 다음 쪽으로 넘어갈 때의 끊김이 줄었습니다. 한 번 본 번역 쪽은 다시 돌아와도 새로 만들지 않습니다.
- 원문 · 번역의 `−` · `+` · `너비 맞춤`을 눌러도 읽던 쪽과 자리가 그대로입니다. 전에는 누를 때마다 조금씩 밀려 다른 쪽으로 가곤 했습니다. Ctrl+휠로 확대 · 축소한 뒤에는 그 자리를 지킵니다.
- 동시보기 가운데의 회색 손잡이 막대를 없앴습니다. 두 문서 사이 틈에 마우스를 올리면 강조선이 보이고, 그대로 끌어 크기를 조절합니다.
- 노트북을 새 창으로 열고 필기가 많은 쪽을 스크롤할 때의 끊김을 고쳤습니다(화면 근처의 쪽만 필기를 그립니다).
- AI 답변에서 별행 수식 끝에 마침표가 따로 찍히던 것을 고쳤습니다. `$$…$$.`처럼 끝에 마침표가 붙은 수식이 뒤 문단까지 수식으로 읽혀 오류로 보이던 것도 고쳤습니다.
- AI 답변을 메모 · 주석에 추가하거나 바꾸면 그 메모 · 주석이 맨 위부터 보입니다. AI 탭의 `메모로 보내기` 뒤 `메모 보기`도 그 메모의 머리부터 보여 줍니다.
- 태그 지정, AI 태그 추천 추가, 여러 자료에 태그 추가 때도 읽던 자리와 목록 위치를 지킵니다.
- 목록 그리기 · 정렬과 여러 PDF 가져오기가 빨라졌습니다.
- 설치 크기를 줄였습니다(실행 중에 쓰지 않는 파일을 패키지에서 뺌. Linux 폴더 기준 약 485MB → 331MB).

## 1.1.14에서 달라진 것

- 메모 핀을 끌어 같은 파일의 다른 쪽(노트북에서는 다른 페이지)으로 옮길 수 있습니다. 끄는 동안 핀이 포인터를 따라오고, 쪽 영역의 위아래 끝에서는 화면이 스크롤됩니다.
- 자료의 첫 메모에도 생성일이 보입니다(이번 버전부터 만든 첫 메모부터).
- 요약 · 메모 탭에도 `모아 보기`가 생겼습니다. 요약은 네 부분을, 메모는 탭의 정렬 순서대로 제목 · 날짜 · 본문을 한 화면에 보여 주고, 큰 창과 새 창으로 엽니다.
- `주석 모아 보기`에서 그림이 든 주석(그림 설명)의 그림이 보이고, 주석 제목을 바로 고칠 수 있습니다(주석 탭의 카드에도 곧바로 반영). 주석에는 종류 표시 대신 제목이 나옵니다.
- `AI 요약`을 누르면 요청 칸이 열립니다. 바라는 점(예: "방법 위주로")을 적고 모델을 고른 뒤 보내기를 눌러야 요약하며, 요청 사항은 결과 기록에 함께 남습니다.
- AI 질문 칸(AI 탭 · 크게 보기 · 편집기 AI · 대화 새 창)의 높이를 칸의 아랫줄을 끌어 바꿉니다. 고른 높이는 모든 질문 칸이 함께 쓰고, 다시 켜도 남습니다.
- AI 기능(질문, 메모 · 주석 AI, 그림 설명, 자료 비교, 태그 추천)에서 마지막으로 고른 연결 · 모델을 번역과 따로 기억합니다. AI에서 모델을 바꿔도 번역의 기본값은 그대로입니다.
- AI 탭의 빈 대화에 나오던 긴 안내문을 뺐습니다.
- 메모 · 주석 · AI 결과 · 요약 카드의 머리 줄을 정리했습니다. 접힌 카드에도 `넓게 편집` · `새 창` · `휴지통`이 있고, AI와 핀은 줄 끝 `⋯` 아래에 있습니다. 패널이 좁아 단추가 다 들어가지 않으면 뒤에서부터 `⋯` 아래로 옮기고(`넓게 편집`이 마지막까지 남음), 넓어지면 줄로 돌아옵니다.
- 쪽의 메모 · 그림 · 주석 핀을 누르면 그 카드가 펼쳐지고, 카드가 길어도 맨 위(머리 줄)부터 보입니다. 목록에서 카드를 눌러 펼쳐도 머리 줄이 누른 자리에 그대로 있습니다.
- 오른쪽 패널 일곱 탭의 머리 줄 도구를 같은 모양의 아이콘 단추로 맞췄습니다(이름은 마우스를 올리면 보임). 탭 이름은 굵게, 개수는 작은 회색으로 씁니다. 요약 · 태그 탭의 AI 단추는 `AI 요약` · `AI 추천`입니다. AI 대화 · 결과의 제목은 눌러서 고칩니다.
- 태그: 논문 옆 태그 편집기에서 추가 칸이 칩 위로 왔고, 칩의 이름을 누르면 태그 메뉴(색 · 이름 바꾸기 · 삭제)가 열립니다. 태그 메뉴와 새 태그 창의 색 고르기는 필기 도구와 같은 색 패널(팔레트 두 줄과 색상환)입니다.
- 태그의 색 · 이름을 바꾸거나 지울 때 화면 전체가 다시 그려져 읽던 쪽과 패널이 맨 위로 가던 것을 고쳤습니다.
- 태그를 눌러 그 자료만 볼 때 위 줄 왼쪽에 `← 뒤로`가 생겨, 태그를 누르기 전 목록(폴더 · 저장한 검색 · 전체 자료)으로 돌아갑니다.

## 1.1.13에서 달라진 것

- 동시보기에서 왼쪽 문서의 세로 스크롤바와 왼쪽 끝선이 다시 보입니다. 1.1.12에서 가운데 손잡이를 두 쪽의 한가운데에 맞추려고 왼쪽 스크롤바를 숨겼던 것을 되돌렸습니다. 손잡이는 두 창 사이 틈의 가운데에 있습니다.

## 1.1.12에서 달라진 것

- 메모 · 주석 · AI 결과 · AI 대화를 PDF나 마크다운으로 저장합니다. 크게 보기와 새 창의 제목 줄에 있는 `내보내기`에서 고릅니다. 마크다운은 그림을 옆의 `<이름>-images` 폴더에 복사해 함께 저장합니다.
- 사이드바를 열고 닫거나 창 크기 · 나눔 위치를 바꿔도 읽던 곳이 그대로 있습니다(원문 · 번역 · 동시보기 · 노트북 보기). 앱을 다시 켜면 마지막 보기의 같은 자리에서 시작합니다(예전에는 원문의 쪽 첫머리만). 번역 칸이 다 그려진 뒤 첫 쪽으로 돌아가던 것도 고쳤습니다.
- 저장소 이름을 바꿀 수 있습니다(저장소 메뉴, 또는 폴더 트리 맨 윗줄의 오른쪽 클릭). 디스크의 폴더 이름도 함께 바뀌고, 읽던 논문은 그 자리에서 다시 열립니다. 쓸 수 없는 이름이거나 바꾸지 못하면 원래대로 둡니다.
- 저장소를 열 때 오래된 자동 백업을 정리하느라 기다리던 것을 뒤에서 하도록 바꿨습니다(클라우드 드라이브에서 특히 느렸습니다). 시작 화면에 어느 저장소를 여는 중인지 보입니다.
- 자료가 많은 저장소에서 목록이 빨라졌습니다. 처음 200개를 그리고 끝까지 내리면(또는 `더 보기`) 다음 200개를 그립니다(2,000개 저장소에서 한 번 그리는 데 155 ms → 약 20 ms). 개수와 `전체 선택`은 모든 자료를 셉니다.
- 주석도 메모처럼 `새 창에서 보기`로 따로 열 수 있습니다. `주석 모아 보기`는 크기를 바꿀 수 있는 큰 창으로 열리고, 새 창에서도 볼 수 있습니다.
- AI 대화와 AI 기록에 이름을 붙일 수 있습니다. 큰 편집 창(메모 · 주석 · AI 결과)의 제목은 창의 제목 줄에서 바로 고칩니다. AI 대화 머리의 (i) 자리에 `새 창에서 보기`가 있습니다.
- 그림 설명이나 메모에서 이어 물으면 그 노트의 그림도 함께 보냅니다(그림을 받는 모델만). 예전에는 글만 가서 그림을 보지 않고 답했습니다.
- AI가 수식을 한 가지 방식($ … $, $$ … $$)으로 쓰도록 모든 요청에 알립니다. 다른 방식으로 와도(\\( \\), \\[ \\], 백슬래시가 빠진 괄호 등) 수식으로 그립니다. 이미 $ 안에 있는 수식이 빨갛게 깨지던 것도 고쳤습니다.
- 메모의 라이브 편집에서도 읽기 보기처럼 구분선(---), 인용(>), 링크, 쪽 참조 (p. 3), \\( \\) · \\[ \\] 수식이 그려집니다. Ctrl/Cmd+클릭으로 링크를 엽니다.
- 사이드바 단추를 한쪽에 하나만 둡니다(열려 있으면 사이드바 머리, 닫혀 있으면 위 막대). 오른쪽 사이드바 단추는 제목 줄 끝으로 옮겼습니다.
- 동시보기의 가운데 손잡이를 얇게 하고 두 쪽의 한가운데에 놓았습니다. 두 문서가 같은 폭으로 그려집니다.
- 읽기 도구 이름을 `그림 설명` · `주석 추가` · `메모 추가`로 바꿨고, 도구 막대의 AI 단추에 `AI에게 묻기`라고 씁니다.
- 대화 창의 한 줄짜리 입력 칸에서 Enter를 누르면 어느 창에서나 주 단추가 눌립니다(예전에는 세 창에서만).
- 번역 문단을 화면과 저장한 PDF가 같은 코드로 그립니다. 두 곳의 목록 · 굵은 머리 · 그림 자르기가 조금씩 다르던 것을 맞췄습니다.
- 열린 주석 카드의 아래 테두리가 회색으로 남던 것을 고쳤습니다.

## 1.1.11에서 달라진 것

- 왼쪽 폴더 트리에서 파일(여러 개를 골라도)이나 폴더의 메뉴에 `다른 저장소로 옮기기…`가 생겼습니다. 보내기 창이 `이동`으로 열리고, 폴더를 옮기면 자료가 다 빠진 그 폴더도 함께 옮겨집니다.
- 큰 저장소에서 파일을 더하거나 폴더를 만들고 이름을 바꿀 때마다 몇 초씩 멈추던 것을 고쳤습니다. 저장소의 PDF를 모두 열어 앞부분을 다시 읽던 것을, 파일이 제자리에 있는지만 확인하도록 바꿨습니다(PDF 92편 저장소에서 파일 작업 약 470번 → PDF마다 한 번).
- git이 충돌 표시를 남겨 읽을 수 없는 백업 파일을 변경 때마다 다시 읽던 것을 한 번만 읽습니다.
- Word와 수식 글꼴로 만든 논문에서 글자가 두 번씩 나오던 것(𝐗𝐗, 𝑥𝑥, 표 머리의 "𝑘𝑘∗")을 한 글자로 읽습니다.
- PDF가 글자를 알려 주지 않는 글리프(아래 첨자 · 악센트의 작은 글리프, 표의 숫자 글꼴 등)는 깨진 글자 대신 원문에 그려진 모양 그대로 보여 줍니다.
- 포커스 테두리(키보드로 옮길 때 보이는 파란 테두리)가 옆의 글자나 단추를 덮거나 스크롤 칸에서 잘리던 것을 고쳤습니다. 이제 단추 · 칸 안쪽에 그려집니다.
- `폴더 이름 바꾸기`와 `검색 저장` 창의 입력 칸을 이름표 아래 전체 폭으로 놓았습니다. 보내기 창에서 숨겨져야 할 `새 폴더 이름` 칸이 보이던 것도 고쳤습니다.
- 기기 간 동기화(시작 화면의 `다른 기기의 저장소 가져오기`, 저장소 관리의 `동기화` 탭)는 더 다듬는 동안 잠시 숨깁니다. 이미 동기화 폴더에 연결된 저장소의 설정은 그대로 남습니다. git 충돌을 합치며 생긴, 양쪽에서 다르게 고친 곳이 있으면 `동기화` 탭에 그 목록만 나와 예전처럼 고를 수 있습니다.

## 1.1.10에서 달라진 것

- Windows · Linux: 자료 목록 화면 왼쪽 위, 제목 줄의 `파일` 메뉴 위에 파란 상자 테두리가 보이던 것을 고쳤습니다(키보드로 쓰는 `자료 목록으로 건너뛰기` 링크의 가장자리였습니다). 이제 키보드로 그 링크에 왔을 때만 제목 줄 아래에 보입니다.
- 왼쪽 폴더 트리에서 Ctrl · Shift로 여러 파일을 고르면 왼쪽에 굵은 파란 막대가 생기던 것을 없앴습니다. 하나를 고를 때처럼 연한 바탕만 칠해집니다.
- 릴리스 노트의 버전별 "달라진 것"을 접어 두었습니다. 이번 버전은 펼쳐 있고, 이전 버전은 제목을 누르면 열립니다.

## 1.1.9에서 달라진 것

- AI가 한 번에 보는 논문 양을 늘렸습니다(120,000자 → 400,000자, ChatGPT 계정과 OpenAI · Claude · Gemini API). 긴 논문의 AI 요약이 중간까지만 되던 것이 이제 100쪽 안팎까지 한 번에 됩니다. 그래도 넘치면 참고문헌을 먼저 빼고 요약합니다. 다른 OpenAI 호환 서비스와 로컬 모델은 지금 양을 그대로 씁니다.
- AI 탭 질문에 논문의 모든 쪽을 그림으로도 함께 보냅니다(웹의 Claude가 PDF를 읽는 방식과 같음, 100쪽까지, 그림을 받는 모델에만). 수식 · 그래프 · 표 · 그림으로 된 수식과 스캔된 쪽도 보고 답합니다. 쪽 그림은 AI 탭을 열 때 미리 만들어 두어 첫 질문이 기다리지 않고, 같은 논문에 이어 물을 때는 캐시로 비용이 줄어듭니다. 한 요청에 들어가는 그림의 양은 연결마다 다르게 맞춥니다(Claude API 24MB · 100장, OpenAI API 40MB, Gemini API 14MB, ChatGPT 계정 20MB, 그 밖의 서비스 15MB · 50장, 로컬 모델은 문맥 크기에 따라 1–10장). 다 들어가지 않으면 질문이 가리키는 쪽과 질문의 낱말이 나오는 쪽부터 보내고, 모델이 그림을 받지 않는다고 거절하면 글만 다시 보냅니다(그 모델은 앱을 다시 켤 때까지 글만). 요청이 너무 크다고 거절하면 절반만 다시 보냅니다.
- AI 답변의 수식을 LaTeX로 그려 보여 줍니다(메모와 같은 KaTeX). 메모로 보내도 수식으로 보입니다.
- 영어 화면의 오른쪽 패널 탭 이름을 짧게 했습니다(Info · Files · Summary · AI · Annotations · Memo · Tags). 패널에 한 줄로 다 들어가지 않을 때 두 줄째도 왼쪽부터 놓입니다.
- 오른쪽 패널에 `요약` 탭과 `AI` 탭을 따로 둡니다. `요약` 탭에는 네 요약 칸과 `AI 요약`(그리고 AI 요약 기록)이, `AI` 탭에는 논문과의 대화가 있습니다.
- `AI` 탭이 채팅처럼 이어집니다. 질문할 때마다 이 대화의 앞선 질문과 답을 함께 보내 "그건 왜 그런가요?"처럼 이어서 물을 수 있습니다. `새 대화`로 새로 시작하고, `지난 대화`에서 예전 대화를 다시 열어 이어 갈 수 있습니다.
- 대화에서 남기고 싶은 답은 `메모로`를 눌러 메모로 보냅니다. 답의 글을 골라 누르면 고른 부분만 가고, 머리의 단추로 대화 전체를 한 메모로 보낼 수도 있습니다. 같은 대화에서 보낸 메모가 있으면 그 메모 끝에 이어 붙일 수 있습니다.
- 같은 논문에 여러 번 물을 때 비용과 시간이 줄도록 요청 순서를 바꿨습니다(지시문과 논문이 앞, 질문이 뒤). OpenAI 등은 같은 앞부분을 스스로 캐시하고, Claude API 연결은 논문 부분에 캐시 표시를 붙입니다.
- AI 탭의 질문은 논문이 한 번에 들어가면 **본문 전체**를 보냅니다(예전에는 질문의 낱말로 찾은 문단 최대 12개). 더 긴 논문은 첫 부분(제목 · 초록)과 질문에 맞는 문단을 연결이 받는 만큼 보냅니다.
- 논문에 답이 없을 때 "근거가 부족합니다"로 끝내지 않고, 그 분야의 일반 지식(교과서 · 표준 방법 · 잘 알려진 논문)으로 답합니다. 그런 문장은 `모델 해석`으로 표시하고 `출처:`에 어디서 온 지식인지 적습니다. 지어낸 참고문헌 · 쪽 번호 · 인용은 쓰지 않도록 했고, 논문에서 찾은 문장에는 예전처럼 근거 쪽이 붙습니다.
- 메모 · 주석 · 요약 칸의 AI 질문(✦)도 열린 논문에서 질문과 고른 원문에 맞는 문단을 쪽 번호와 함께 보냅니다(예전에는 그 글과 고른 원문만). 답은 논문의 쪽을 (p. N)으로 밝히고, 논문에 없는 부분은 일반 지식이라고 밝히며 출처를 적습니다.
- AI 탭의 질문 칸을 메모 AI와 같은 모양으로 바꿨습니다. 칸 아래에 `⤢ 넓게 쓰기`와 보내기, 그 아래에 연결·모델 칩이 있고, 질문과 `AI 요약`은 확인 창 없이 이 칩의 모델로 바로 보냅니다(보내는 동안 `취소`로 멈춤). 어디로 보내는지는 칩에 마우스를 올리면 보입니다.
- `⤢ 넓게 쓰기`는 메모의 넓게 편집처럼 큰 창에서 질문을 씁니다. 같은 입력 상자와 칩이 있고, 창은 끌어서 크기를 바꿀 수 있고 그 크기를 기억하며, 닫아도 쓰던 질문이 칸에 남습니다.
- 질문 길이 제한을 하나로 맞췄습니다. AI 탭(4,000자), 메모 AI(1,000자), 그림 설명(2,000자), 자료 비교(1,000자)로 칸마다 달랐고 메모 AI와 비교는 넘는 부분을 말없이 잘랐습니다. 이제 모두 20,000자(연결이 한 번에 받는 양의 절반까지)이고, 넘으면 자르지 않고 알립니다. 질문의 줄바꿈도 그대로 보냅니다.
- AI 탭의 질문 칸이 여러 줄을 받습니다. Enter로 보내고 Shift+Enter로 줄을 바꾸며, 칸은 글에 맞춰 커집니다. 쓰던 질문은 패널이 다시 그려져도 남고, 보내지 못하면 칸에 돌아옵니다.
- 설정 → 알림·도움말에 `라이선스`를 두었습니다. 앱의 라이선스(AGPL-3.0), 서드파티 고지, 상업 라이선스 안내, Electron · Chromium 고지를 앱 안에서 봅니다. macOS 앱과 MSIX에도 이 파일들이 들어갑니다(예전에는 Windows · Linux 압축 파일에만).
- 보안: 동기화 폴더로 들어온 AI 기록 · 노트북 · 필기 파일은 읽을 때 형식을 확인하고, 화면에 넣는 값은 모두 글자로만 넣습니다. 다른 PC에서 온 PDF 지문이 지문 모양이 아니면 파일 이름으로 쓰지 않습니다. 사용자 테마 CSS에서 숨겨 쓴 `@import`와 `image-set()`의 바깥 주소도 거릅니다. 기타 공급자의 주소를 바꾸면 저장된 키를 새 주소로 보내지 않고 다시 입력하게 합니다.
- AI 답이 쓰이는 동안 AI 탭에 받은 글자 수와 지금까지 쓴 문장이 보입니다(예전에는 몇 분 동안 `답변을 쓰는 중…`만). 시간이 다 되어 멈추면 다 쓴 문장은 남깁니다. `취소`는 더 이상 영어 오류("This operation was aborted")를 띄우지 않고, 질문은 칸으로 돌아갑니다.
- 요청 한도(429)나 잠깐의 서버 오류는 두 번까지 기다렸다 다시 보냅니다(번역처럼). 모델이 JSON 앞뒤에 말을 붙여도 답을 읽습니다.
- 로컬 모델: 10분 제한은 답이 시작되기까지만 걸고, 답이 오는 동안은 3분 넘게 아무것도 오지 않을 때만 멈춥니다. 느린 PC에서 아직 쓰는 답이 끊기지 않습니다.
- 한글 · 한자 · 가나 논문은 글자 하나를 영어 세 글자로 세어 연결이 받는 양을 넘치지 않게 보냅니다.
- 다른 자료에서 AI 질문을 하는 중에 또 물으면 알리고 보내지 않습니다(예전에는 앞 질문의 진행 표시와 취소 단추가 사라졌습니다).
- "3쪽 분량으로 요약"처럼 길이를 말한 쪽 수를 그 쪽에 대한 질문으로 읽지 않습니다. "References and Notes", "参考文献", "Literaturverzeichnis" 등도 참고문헌으로 알아봅니다. AI 태그 추천이 저장소의 태그가 300개를 넘어도 모든 태그와 맞춰 봅니다.
- 노트북: 필기가 많은 노트북에서 펜을 뗄 때마다 멈칫하던 것을 고쳤습니다. 되돌리기는 바뀐 쪽만 기억하고(획 하나 24ms → 0.1ms, 메모리도 그만큼 적게), 펜을 뗄 때의 저장은 0.4초씩 묶습니다.
- 지우개: 도형 · Shift 직선 · 곧게 편 형광펜의 가운데를 지나가도 지웁니다(예전에는 꼭짓점을 맞혀야 했습니다). 노트북의 획 지우개도 PDF처럼 선분을 봅니다.
- 올가미 · 텍스트 상자로 고른 뒤 확대해도 선택 상자가 남아 보입니다(예전에는 사라진 채 Delete · 색이 그 획에 작용했습니다).
- 2,000자가 넘는 노트북 텍스트 상자를 PDF로 끌면 노트북에 남기고 알립니다(예전에는 함께 옮긴 필기까지 잃을 수 있었습니다).
- 필기를 한 번 읽지 못하면 그 세션 내내 빈 채로 남던 것: 논문을 다시 열면 다시 읽고, 그동안은 그 위에 쓰지 않게 합니다. 동기화 뒤 열린 논문의 필기를 다시 읽어 다른 기기의 필기가 보입니다.
- 지운 획의 표시는 30일 뒤 정리하고, 필기 수 상한에 닿으면 지운 획부터 정리해 새 필기가 버려지지 않게 했습니다.
- 메모: 읽기 화면에서 항목 사이에 빈 줄이 있는 번호 목록이 모두 "1."로 보이던 것, `3.`으로 시작한 목록이 1부터 나오던 것을 고쳤습니다. `\\*`는 별표 그대로, 표 칸 안의 `` `x|y` ``는 칸을 나누지 않습니다. 아주 긴 메모(5만 자 이상)에서 입력이 느리던 것을 고쳤습니다(600KB 메모에서 키 하나 83ms → 7.5ms).
- 한글을 조합하는 중에 누른 Esc가 메모 접기나 상자 닫기로 이어지지 않습니다.
- 동기화: 한 PC에서 지운 논문이 다른 PC의 폴더 읽기에서 다시 등록되어 모든 PC로 되살아나던 것을 고쳤습니다(그 PDF는 시스템 휴지통으로 갑니다). 다른 PC가 주석을 단 논문을 이 PC에서 지운 채 동기화하면 계속 실패하던 것도 고쳤습니다(그 논문이 주석과 함께 돌아옵니다).
- 동기화: 내려받거나 클라우드가 올리는 중인 PDF는 다 쓰일 때까지 등록을 미룹니다. 예전에 반쪽 상태로 뜬 지문은 다음 동기화에서 바로잡혀, 다른 PC에 "논문.pdf 없음"이 계속 뜨던 것이 풀립니다.
- 동기화: 번역 같은 큰 기록은 따로 한 번만 올려, 별표 하나를 바꿔도 저장소 전체를 다시 올리던 것을 고쳤습니다. **동기화하는 PC는 모두 이 판으로 바꿔 주세요.** 이전 판은 이 판의 기록을 `건너뜀`으로 알리고 가져가지 않습니다.
- 자동 채우기: 자기 DOI가 없는 논문(학회 논문, 프리프린트)에 본문에서 처음 나온 인용 문헌의 서지가 들어가던 것을 고쳤습니다. 본문에서만 찾은 DOI는 그 기록의 제목이 이 논문의 제목과 맞을 때만 씁니다.
- 검색: 목록 검색이 낱말마다 찾습니다("vaswani 2017"). 본문 검색이 줄 끝에서 나뉜 낱말("represen-tations")과 조각난 낱말("self-atten tion")도 찾습니다.
- BibTeX 가져오기: 항목 하나의 구문 오류나 긴 키워드 때문에 파일 전체를 거절하던 것을 고쳐, 그 항목만 인용 키와 함께 건너뛰고 나머지를 가져옵니다. 한 번에 5,000개 · 20MB까지 가져오고, DBLP 키(`/`)와 한글 인용 키를 그대로 두며, `and others`를 저자로 넣지 않습니다.
- 3,000편 안팎의 큰 저장소에서 편집할 때마다 약 1초씩 걸리던 것을 줄였습니다. 메모를 모두 합쳐 500만 자를 넘으면 모든 메모 저장이 실패하던 상한을 3,000만 자로 올리고, 넘으면 그 까닭을 알립니다. 제목순 정렬에서 "논문 2"가 "논문 10" 앞에 옵니다.
- 번역: 같은 묶음이 출력 길이 한도에 걸리거나 안전 정책으로 거절되면 그 논문의 번역이 끝내 저장되지 않던 것을 고쳤습니다. 이제 묶음을 나눠 다시 묻고, 끝까지 안 되는 문단만 원문으로 남기고 저장합니다. 요청 한도에 걸린 뒤 동시 요청 수가 다시 늘어납니다.
- 번역: "$5 million … $41,000"처럼 달러 금액이 든 문장을 수식으로 읽어 영어로 남기던 것을 고쳤습니다(경제 · 정책 논문). 같은 수식이 한 문단에 두 번 나올 때 모델이 하나를 빠뜨리면 알아챕니다.
- 번역 PDF 저장: 스캔본이나 그림이 많은 슬라이드가 모든 쪽 그림을 만든 뒤 한도에 걸려 실패하던 것을, 쪽마다 몫을 정해 그 안에 맞추도록 고쳤습니다.
- 스캔본 번역: 모델이 느릴 때 쪽 그림이 쌓여 메모리를 많이 쓰던 것(200쪽에 591MB)을 막았습니다. 쪽을 지우거나 옮겨 다시 저장한 스캔본에 예전 OCR 글자가 쓰이지 않습니다. 책 분량 문서의 이어 하기가 앞부분을 다시 번역하지 않습니다.
- 번역 교정: 업데이트로 문단 나누기가 바뀌어도 교정이 그 문단에 붙고, 그 문단이 없으면 다른 문단에 붙지 않습니다(이번 판부터 저장한 교정).
- 보안: 릴리스하는 앱은 다른 프로그램이 이 앱의 이름으로 코드를 실행하는 데 쓸 수 있는 개발용 스위치(`ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS`, `--inspect`)를 끄고, 앱 코드는 app.asar에서만 읽습니다(Electron fuses).
- 번역: 세 단으로 짜인 쪽에서 1단과 2단의 문단이 섞인 순서로 모델에 가서 앞뒤 문맥이 어긋나던 것을 고쳤습니다. 이제 단마다 위에서부터 차례로 읽습니다(네 단도 같음). 이미 번역한 세 단 논문은 다시 번역하면 순서가 바로잡힙니다.
- 동기화: macOS · Linux에서 Windows가 받지 않는 글자(`:` `?` `*` 등)가 든 이름으로 저장한 PDF가 Windows에서 "없음"으로 남던 것을 고쳤습니다. Windows에서는 그 글자를 모양이 같은 전각 글자로 바꾼 이름(`BERT： Pre-training？.pdf`)으로 저장해 열고, 다른 PC에는 원래 이름 그대로 보입니다.
- 검색: 결과 목록에서 주석이나 PDF 위 텍스트 상자를 누르면 가끔 그 쪽으로 가지 않고 첫 쪽에 머물던 것을 고쳤습니다(논문을 새로 여는 중에 쪽으로 가려 하던 탓).
- 텍스트 상자(PDF · 노트북): 글자 크기를 칸에 직접 넣을 수 있습니다(6–72pt, 10.5처럼 0.5pt 단위). `▾`를 누르면 예전처럼 칸 아래로 펼쳐지는 목록에서 고르고, 칸에서 ↑ ↓로 목록의 다음 크기로 바꿉니다.
- 형광펜: 분홍을 조금 연한 분홍으로 바꿨습니다. 예전 분홍은 `보라`로 `+` 색 패널 둘째 줄 끝에 있고, 주황은 첫째 줄 끝으로 옮겼습니다. 예전 분홍을 쓰고 있었다면 그 색은 색 줄에 남아 그대로 쓸 수 있습니다.
- Windows · Linux: 메뉴(파일 · 편집 · 보기 · 자료 · 도움말)가 창 맨 위 제목 줄로 올라가 줄 하나만큼 화면이 넓어졌습니다. 메뉴의 항목과 단축키는 그대로이고, Alt나 Alt+F 같은 글자로도 엽니다. 최소화 · 최대화 · 닫기 단추도 같은 줄에 테마 색으로 있습니다.
- 메모 라이브 보기: 표와 ``` 코드 블록이 원문 기호 그대로 보이던 것을 고쳤습니다. 읽기 보기처럼 표와 코드 상자로 보이고, 커서를 넣으면 원문을 고칠 수 있습니다.
- git으로 동기화하는 저장소: git이 합치지 못해 `library.json`에 충돌 표시(`<<<<<<<` · `=======` · `>>>>>>>`)가 남으면 저장소가 열리지 않던 것을 고쳤습니다. 저장소를 열 때 두 쪽을 기록마다 합칩니다. 어느 한쪽에서 더한 자료 · 메모 · 컬렉션은 모두 남고, 양쪽에서 다르게 고친 곳은 저장소 관리의 `동기화` 탭에서 둘 중 하나를 고릅니다. git이 남긴 원래 파일은 `backups` 폴더에 보관합니다. git에서는 `library.json`을 add한 뒤 커밋하면 병합이 끝납니다.
- git으로 동기화하는 저장소: 컴퓨터마다 따로 만드는 파일(백업 · 동기화 상태 · 번역 진행 중 파일)이 git에 올라가 pull할 때마다 충돌이 나던 것을 막습니다. 앱이 저장소의 숨김 폴더에 있는 `.gitignore`에 이 파일들을 적습니다. 이미 git에 올라가 있으면 저장소를 열 때 한 번 알리고, git에서만 빼는 명령을 복사해 줍니다(이 컴퓨터의 파일은 그대로 남습니다).
- AI 탭: `⤢ 넓게 쓰기`가 대화를 크게 여는 창이 되었습니다. 위에 지금 대화가, 아래에 질문 칸이 있고, 거기서 보내면 창이 닫히지 않고 답이 그 창에 나옵니다. 답마다 있는 `⤢ 크게 보기`로 지난 답도 메모로 옮기지 않고 큰 글씨로 볼 수 있습니다. 큰 창의 `새 창에서 보기`로 대화를 따로 창에 띄워 두 번째 화면에 둘 수 있고, 그 창에서도 이어서 묻고 답을 받습니다.
- AI 탭: 대화가 길어지면 질문 칸과 모델 칩 아래로 답 글이 비쳐 보이던 것을 고쳤습니다. 질문 칸이 패널 맨 아래까지 덮고, 그 위로 지나가는 답은 부드럽게 흐려집니다.
- 보안: 앱 화면을 `file://` 대신 앱 전용 주소(`app://ui`)에서 엽니다. 화면에 원치 않는 내용이 끼어드는 일이 생겨도 그 내용이 컴퓨터의 다른 파일을 읽거나 다른 폴더의 스크립트를 실행하지 못합니다. 테마 · 패널 크기 · 정렬 같은 화면 설정은 처음 켤 때 한 번 그대로 옮겨 옵니다.
- 암호가 걸리거나 손상된 PDF는 추가할 때 바로 알리고, 열면 "No password given" 대신 무엇이 문제인지 한국어로 알리며, 번역을 시작하지 않습니다.
- 번역 화면: 직접 중단한 번역은 "번역을 중단했습니다"와 `이어서 번역`으로, 실패한 번역은 "번역하지 못했습니다"와 까닭(읽을 수 있는 크기로), `실패 부분 재시도`로 보입니다. `번역 작업` 창은 중단하면 바로 "중단함"이 됩니다.
- 휴지통으로 옮기면 알림에 `되돌리기`가 있습니다. 내용이 같은 PDF를 `그래도 추가`할 때 이름이 겹치면 "이름 (2).pdf"로 저장합니다. 빈 파일은 "빈 파일입니다"로 알립니다. 알림에 "Error invoking remote method…"가 붙지 않습니다.
- API 키 단추는 `확인하고 저장`이며, 확인 중과 실패를 행 아래에 크게 보입니다. 영어 화면에서 번역 결과 언어가 하나뿐이면 미리 골라 둡니다.
- 키보드: 서재의 첫 Tab 자리가 `자료 목록으로 건너뛰기`이고, 목록은 한 행만 Tab을 받으며 ↑ ↓ Home End로 행을 옮깁니다(예전에는 행마다 Tab 4번).
- 작은 창(1024×640)에서 목록 거르기 줄이 넘치지 않고, 일괄 편집 막대가 다섯 줄에서 세 줄로 줄었습니다. 단축키 창이 잘리지 않습니다. 다크 테마에서 읽기 화면의 도구 이름(2.3:1)과 별표(2.4:1)를 읽기 쉬운 대비로 바꿨습니다.

## 1.1.8에서 달라진 것

- 오른쪽 패널의 `요약` 탭 이름을 `AI`로 바꿨습니다.
- AI 결과를 두는 곳을 정리했습니다. 모든 결과에 `메모로 저장`이 있어 늘 새 메모 하나로 저장되고, 알림의 `메모 보기`로 바로 갑니다. AI 요약은 연구 질문 · 방법 · 결과 · 한계 칸이 모두 비어 있으면 받는 즉시 그 칸에 들어갑니다. 칸에 글이 있으면 그대로 두고, `요약 칸에 넣기`로 넣을 수 있습니다.
- AI 탭의 AI(논문 전체에 묻기)와 메모 카드의 AI(그 메모만 두고 묻기 · 고치기)가 무엇을 보내는지 두 곳의 안내에 적었습니다.
- 고친 것: `노트로 채택`이 AI 요약은 요약 칸에, 기여만 메모에 넣어 메모에 갈 때도 안 갈 때도 있던 것. 요약 칸에 넣은 뒤 칸이 바로 바뀌지 않던 것. 파일 주석 창에서 `AI에게 묻기`를 누르면 넓은 편집 창이 열렸다가 바로 닫히던 것(PC에 따라 나타남).

## 1.1.7에서 달라진 것

- macOS용을 **베타**로 처음 냅니다(Apple 실리콘 · 인텔). 자동 시험은 맥 빌드 서버에서 통과했지만 실제 맥에서 사람이 써 본 적이 없고, Apple 서명·공증이 없어 처음 열 때 경고가 뜹니다. 문제를 겪으면 이슈로 알려 주세요.
- 노트북의 펜 선 · 도형 · 텍스트 상자를 끌어 왼쪽 PDF 위에 놓으면 그 쪽의 필기가 됩니다(1.1.5의 PDF → 노트북의 반대 방향). 메모 카드 · 그림 · 출처 카드는 노트북에 남습니다.
- 글자를 고르면 뜨는 막대에서 `밑줄 긋기`와 `하이라이트`의 색이 아이콘(U · A 아래의 막대)에 보입니다. 아이콘을 누르면 색을 고르고, 글자를 누르면 지금 색으로 바로 긋습니다. 따로 있던 색 점은 없앴습니다.
- 고른 펜 선 · 도형 · 텍스트 상자를 `Ctrl+C`로 복사해 `Ctrl+V`로 붙여 넣습니다. 포인터가 있는 PDF 쪽이나 노트북 쪽에 붙고, PDF와 노트북 사이에서도 됩니다.
- 노트북의 `노트북 저장됨` 표시를 없앴습니다. 저장 중과 저장 실패만 알립니다.
- 고친 것: 텍스트 상자 · 펜 선 · 도형을 끌기 시작할 때와 놓을 때 화면이 잠깐 멈추던 것. 노트북으로 옮겼다 되돌린 텍스트 상자의 오른쪽에 빈 자리가 생기던 것.

## 1.1.6에서 달라진 것

- 고친 것: 텍스트 상자 · 펜 선 · 도형 · 올가미 선택을 끌어 옮길 때 움직임이 굼뜨던 것(1.1.5에서 생긴 문제). 끄는 동안 포인터 아래 창을 찾는 방식이 무거웠습니다.

## 1.1.5에서 달라진 것

- 필기를 옆 창으로 끌어 옮깁니다. 동시보기에서는 원문의 펜 선 · 도형 · 텍스트 상자를 끌어 번역 쪽에 놓으면 그쪽으로 옮겨지고(반대로도 됩니다), 노트북 화면에서는 왼쪽 PDF의 펜 선 · 도형 · 텍스트 상자를 노트북 종이에 놓을 수 있습니다. 실행 취소 한 번으로 양쪽이 함께 돌아옵니다.
- 고친 것: 색 줄 끝의 `+`를 누르면 색 견본이 한 줄로 길게 늘어서 창 밖까지 나가던 것(1.1.4에서 생긴 문제).

## 1.1.4에서 달라진 것

- 글자를 고르면 뜨는 막대에서 밑줄과 하이라이트의 색을 고릅니다. `밑줄 긋기` · `하이라이트` 옆의 색 점을 누르면 도구 줄의 펜 · 형광펜 색이 열리고, 고른 색으로 바로 그어지며 그 도구의 색으로 남습니다.
- 상단 막대 양쪽 끝의 사이드바 단추가 사이드바가 열려 있어도 늘 그 자리에 있습니다. 누르면 그쪽 사이드바가 닫히거나 열립니다.
- 고친 것: 영어 화면의 좁은 창에서 숨겨 둔 번역 결과 숫자가 잘린 글자로 남던 것.

## 1.1.3에서 달라진 것

- 강의 슬라이드 번역: "(2, 9) reaches r = 1."처럼 간단한 식이 든 문장이 수식으로 분류되어 영어로 남고 문단이 끊기던 것을 고쳤습니다. 가운데 정렬된 두 줄 문장은 한 문단으로, 코드 상자의 주석과 docstring은 줄마다 따로, 표의 칸은 머리글과 따로 번역합니다. 이미 번역한 쪽은 `이 페이지 다시 번역`을 눌러야 새 방식이 적용됩니다.
- 번역 쪽 위에 뜨던 `원문 유지 N개 · 사유` 안내를 없앴습니다(작은 쪽을 크게 볼 때 본문을 가렸습니다). 원문으로 둔 문단에 마우스를 올리면 번역이 열리는 것은 그대로입니다.
- `이 페이지 다시 번역`은 쪽 오른쪽 아래의 작은 표시가 되어, 그 표시에 마우스를 올릴 때만 단추로 펼쳐집니다. 쪽 크기나 배율과 관계없이 같은 크기입니다.
- 번역 도구 줄의 `번역됨 · 검토 필요 · 원문 유지 · 미번역` 숫자는 `번역 결과 상태` 단추의 풍선말과 창으로 옮겼습니다. 미번역이나 검토 필요가 있으면 단추에 빨간 점이 붙습니다.
- 고친 것: 여러 줄을 골라 밑줄을 그으면 첫 줄과 마지막 줄을 뺀 줄마다 밑줄이 두 줄씩 그어지던 문제(화면 · PDF 저장 · 인쇄). 이미 그은 밑줄도 한 줄로 보입니다.
- 새 버전 알림: 하루에 한 번이 아니라 앱을 켤 때마다(30분 안에 다시 켠 경우 제외), 켜 둔 동안에는 6시간마다 확인합니다. 설정 → 알림·도움말의 `지금 확인`으로 바로 확인할 수 있고, `나중에`로 미룬 알림은 다음에 켤 때 다시 나옵니다.

## 1.1.2에서 달라진 것

- 요약 탭의 `구조화 요약`을 `AI 요약`으로 이름을 바꿨습니다(연구 질문 · 방법 · 결과 · 한계로 나눠 요약하는 기능은 같습니다). 메모에 넣을 때의 머리말도 `[AI 요약 · 모델 · 날짜]`가 되고, 예전 머리말이 붙은 메모는 그대로 읽힙니다.

## 1.1.1에서 달라진 것

- 선택 도구(예전 이름 `읽기`)로 펜 선 · 도형 · 텍스트 상자를 바로 끌어 옮깁니다. 누르기만 하면 선택되어 복제 · 삭제 막대가 나오고, 색을 누르면 그 색으로 바뀝니다. 형광펜과 문장 형광 · 밑줄은 그 위에서 글자를 고를 수 있도록 지금처럼 올가미로 고른 뒤 옮깁니다.
- 올가미로 고른 묶음은 선택 도구로 바꿔도 남아, 그 안의 선 하나를 끌면 함께 옮겨집니다. 선택은 창 전체에서 하나라 Delete는 마지막에 고른 것만 지웁니다.
- 고친 것: 올가미로 고른 필기 · 텍스트 상자를 다른 쪽으로 끌어 놓으면 원래 쪽 바깥으로 옮겨져 보이지 않던 문제. 이제 놓은 쪽으로 옮겨지고 그 쪽 안에 들어가며, 끄는 동안에도 내용이 보입니다(원문 · 번역 · 노트북, 실행 취소 한 번에 되돌아옴).

## 1.1.0에서 달라진 것

- 처음 실행할 때 화면 언어(한국어 · English)를 한 번 묻고, 시작 화면 오른쪽 위의 버튼으로 언제든 바꿉니다.
- 서지정보의 `제목으로 파일 이름`: 자료의 PDF 파일 이름을 `제목.pdf`로 바꿉니다(메모·번역·필기 연결은 그대로).
- AI 질문을 Enter로 보냅니다. 줄바꿈은 Shift+Enter입니다.
- 열어 둔 저장소의 폴더 이름을 바꾸거나 옮겼을 때: "다른 프로그램에서 변경"이 아니라 폴더를 찾을 수 없다고 알리고, `폴더 다시 고르기`로 재시작 없이 이어서 씁니다.
- Ubuntu·Debian용 설치 패키지(`.deb`): 설치하면 앱 목록에 아이콘과 함께 등록됩니다.
- 새 버전 알림: 시작할 때 하루에 한 번까지 새 릴리스가 있는지 확인해 알립니다(설정 → 알림·도움말에서 끌 수 있고, 설치는 하지 않습니다).

## 주요 기능

- LLM 연결: ChatGPT 계정 외에 API 키(OpenAI·Claude·Gemini)와 로컬 LLM(Ollama, OpenAI 호환)을 연결하고, 연결·모델을 골라 번역과 AI 도우미에 사용.
- 번역: 저장소별 번역 요청 사항(규칙)과 용어집, 페이지 재번역에서 다른 연결·모델 선택, 재시도 원인 표시. 원문 배치를 지키는 번역 조판(수식·표·참고문헌·다단 처리) 개선.
- 메모: 여러 메모와 제목, Markdown·LaTeX(KaTeX) 줄 안 라이브 렌더링(글머리·번호·할 일 목록 포함, Enter로 목록 이어 쓰기), 그림 붙여넣기, 그림 설명·AI 설명의 원문 쪽 연결. 고른 메모만 펼치고 높이 조절·넓은 편집기 제공.
- AI 도우미: 근거 쪽이 달린 AI 요약·선택 설명·질문과 여러 자료 비교. 결과는 메모처럼 접힌 카드로 보이고 크게 보기 가능.
- 리더: 문장 선택 시 밑줄·하이라이트·주석 도구 막대와 단축키(U·H·N), 지우개로 밑줄 지우기, 주석 추가·그림 설명을 PDF 도구 줄에서 바로 사용. 펜·형광펜·도형 색은 `+`의 색 패널에서 더하고(형광펜은 종이 위에서 파스텔로 보이는 색), 텍스트 상자에 배경·테두리, PageUp/PageDown·방향키로 스크롤.
- 저장소 사이: 고른 자료나 저장소 전체를 이 PC의 다른 저장소로 복사·이동(메모·주석·필기·번역·노트북 포함, 받는 폴더와 폴더 구조 선택).
- 노트북: 원문 옆 노트북에 출처 카드·그림으로 넣기·텍스트 상자 서식, 새 메모를 만들어 바로 넣기, 페이지 크기(사용자 지정 포함)와 다른 PDF 쪽 가져오기, 모든 필기 도구 사용.
- 라이브러리: 저장소 전체 태그·컬렉션, 폴더·문서 이름 바꾸기, 상단 검색 결과 미리보기, 읽기 진행률과 자동 읽기 상태, DOI로 서지 채우기, PDF 포함 전체 백업, 공유 폴더 동기화.
- 모양: 사용자 CSS 테마·스니펫, 밝게·어둡게 전환.

기존 번역에 새 번역 지침을 적용하려면 `다시 번역`을 눌러주세요. 그림 설명에는 이미지 입력을 지원하는 모델이 필요합니다.

## 검증 범위

단위 테스트와 패키징된 Linux 앱 통합 시험, Debian 패키지의 설치·덮어 설치·제거(Ubuntu 24.04)를 수행했습니다. LLM 인증·추론은 시험 토큰과 모의 응답으로 검증했으며, 실제 계정·API 키·로컬 모델의 사용량·번역 속도·정확도 및 Windows 실행은 별도 확인이 필요합니다. macOS용(베타)은 맥 빌드 서버에서 패키징된 앱의 기본 화면 시험을 통과한 것이며, 실제 맥에서의 사용은 확인되지 않았습니다. Windows·Linux x64 포터블 배포판과 Ubuntu·Debian 설치 패키지이며, 코드 서명·Windows 설치 마법사·자동 업데이트는 포함하지 않습니다.

글자층이 없는 쪽(스캔·그림으로 내보낸 슬라이드)은 로컬 OCR(영어)로 읽습니다. 수식·표·그림 안의 글자는 다시 조판하지 않고 원문 그대로 둡니다. 여러 PC 동기화는 공유 폴더(Google Drive·Dropbox 등의 PC 폴더)를 거치며, 클라우드 서비스에 직접 연결하지는 않습니다. 인증 토큰과 API 키는 OS 보안 저장소를 사용하고, 보안 저장소가 없으면 이번 실행 중에만 유지합니다.
"""


def app_name(root=ROOT):
    """The name file's values; without a name and an id of lower-case letters and digits there is no release."""
    name = json.loads((root / 'core' / 'app-name.json').read_text(encoding='utf-8'))
    if not name.get('name') or not re.fullmatch(r'[a-z][a-z0-9]*', name.get('id') or ''):
        raise SystemExit('core/app-name.json: a name and an id (lower-case letters and digits) are needed')
    return name


def names(name, version):
    """The packaged folders, the archives, the executables and the app's own licence beside them."""
    app_id = name['id']
    return {
        'targets': [f'{app_id}-win32-x64', f'{app_id}-linux-x64'],
        'windows': f'{app_id}-{version}-windows-x64.zip',
        'linux': f'{app_id}-{version}-linux-x64.tar.gz',
        'deb': f'{app_id}_{version}_amd64.deb',
        'executables': {'windows': f'{app_id}.exe', 'linux': app_id},
        'licence': f'LICENSE-{app_id.upper()}.txt',
    }


# What the app needs on a Debian or Ubuntu desktop. The libraries Ubuntu 24.04 renamed (…t64) are given with both names.
DEB_DEPENDS = ('libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, '
               'libatspi2.0-0 | libatspi2.0-0t64, libuuid1, libsecret-1-0, libgbm1, libasound2 | libasound2t64')
DEB_ICON_SIZES = (16, 24, 32, 48, 64, 128, 256, 512)
# The address the Debian package gives for its maintainer (a package must name one): the project's GitHub address.
DEB_MAINTAINER_ADDRESS = '126231346+abc-engineer@users.noreply.github.com'


def package_json(root=ROOT):
    return json.loads((root / 'package.json').read_text(encoding='utf-8'))


def deb_control(name, version, pkg, size_kib=0):
    """DEBIAN/control: the package as apt and the software centre show it."""
    maintainer = (name.get('store') or {}).get('publisherDisplayName') or name['product']
    homepage = re.sub(r'\.git$', '', (pkg.get('repository') or {}).get('url', ''))
    lines = [f"Package: {name['id']}", f'Version: {version}', 'Architecture: amd64',
             f'Maintainer: {maintainer} <{DEB_MAINTAINER_ADDRESS}>', f'Installed-Size: {size_kib}',
             f'Depends: {DEB_DEPENDS}', 'Section: science', 'Priority: optional']
    if homepage:
        lines.append(f'Homepage: {homepage}')
    lines.append(f"Description: {pkg.get('description') or name['name']}")
    return '\n'.join(lines) + '\n'


def desktop_entry(name, pkg):
    """The entry that puts the app in the applications list, with its icon. (It does not offer the app for PDFs:
    the app does not open a file it is started with.)"""
    app_id = name['id']
    return '\n'.join(['[Desktop Entry]', 'Type=Application', f"Name={name['name']}",
                      f"Comment={pkg.get('description') or name['name']}", f'Exec=/opt/{app_id}/{app_id}',
                      f'Icon={app_id}', 'Terminal=false', 'Categories=Office;',
                      f"StartupWMClass={name['product']}"]) + '\n'


def build_deb(root, release, name, version, n):
    """The Linux folder as a Debian package: /opt/<id>, a launcher in /usr/bin, the desktop entry and the icons.
    Nothing is made where dpkg-deb is not there (a release made on Windows); the tarball stands either way."""
    if not shutil.which('dpkg-deb'):
        print('dpkg-deb is not here: no Debian package was made')
        return None
    app_id, pkg, source = name['id'], package_json(root), release / n['targets'][1]
    with tempfile.TemporaryDirectory() as temp:
        tree = Path(temp) / 'deb'
        shutil.copytree(source, tree / 'opt' / app_id, symlinks=True)
        (tree / 'usr' / 'bin').mkdir(parents=True)
        (tree / 'usr' / 'bin' / app_id).symlink_to(f'/opt/{app_id}/{app_id}')
        applications = tree / 'usr' / 'share' / 'applications'
        applications.mkdir(parents=True)
        (applications / f'{app_id}.desktop').write_text(desktop_entry(name, pkg), encoding='utf-8')
        for size in DEB_ICON_SIZES:
            icon = root / 'brand' / 'png' / f'{app_id}-icon-{size}.png'
            if icon.exists():
                place = tree / 'usr' / 'share' / 'icons' / 'hicolor' / f'{size}x{size}' / 'apps'
                place.mkdir(parents=True)
                shutil.copyfile(icon, place / f'{app_id}.png')
        doc = tree / 'usr' / 'share' / 'doc' / app_id
        doc.mkdir(parents=True)
        shutil.copyfile(root / 'LICENSE', doc / 'copyright')
        size_kib = sum(f.lstat().st_size for f in tree.rglob('*') if f.is_file() or f.is_symlink()) // 1024
        debian = tree / 'DEBIAN'
        debian.mkdir()
        (debian / 'control').write_text(deb_control(name, version, pkg, size_kib), encoding='utf-8')
        # Chromium's sandbox helper must be set-uid root; the lists of applications and icons are read again.
        refresh = ('if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q || true; fi\n'
                   'if command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true; fi\n')
        scripts = {'postinst': f'#!/bin/sh\nset -e\nchmod 4755 /opt/{app_id}/chrome-sandbox\n{refresh}', 'postrm': f'#!/bin/sh\nset -e\n{refresh}'}
        for script, text in scripts.items():
            (debian / script).write_text(text, encoding='utf-8')
            (debian / script).chmod(0o755)
        # The same modes whatever the builder's umask: folders and what can be run 755, the rest 644.
        tree.chmod(0o755)
        for entry in tree.rglob('*'):
            if entry.is_symlink():
                continue
            entry.chmod(0o755 if entry.is_dir() or entry.stat().st_mode & 0o111 else 0o644)
        target = release / n['deb']
        # xz, which every dpkg reads (Ubuntu's own default, zstd, is not read by Debian 11 and earlier).
        subprocess.check_call(['dpkg-deb', '-Zxz', '--build', '--root-owner-group', str(tree), str(target)], stdout=subprocess.DEVNULL)
    return target


def name_change(name, root=ROOT):
    """The "name changed" section, docs/release/name-change.md filled from the name file; nothing once it is gone."""
    file = root / 'docs' / 'release' / 'name-change.md'
    if not file.exists():
        return ''
    text = re.sub(r'<!--.*?-->\s*', '', file.read_text(encoding='utf-8'), flags=re.S).strip()
    values = {'name': name['name'], 'previous': ', '.join(h['name'] for h in name.get('history', [])), 'citekeyPrefix': name['citekeyPrefix']}
    return re.sub(r'\{(name|previous|citekeyPrefix)\}', lambda m: values[m.group(1)], text) + '\n\n'


def release_notes(name, version, commit, root=ROOT):
    n = names(name, version)
    return (f"""{name['name']} {version} · source `{commit}`

라이선스: AGPL-3.0-only (압축을 푼 폴더의 `{n['licence']}`, 앱 안에서는 설정 → 알림·도움말 → `라이선스`). 서드파티 고지와 Electron · Chromium 고지도 모든 꾸러미(macOS 앱과 MSIX 포함)에 들어 있습니다. 이 판의 소스 코드는 이 릴리스의 태그(위 커밋)에서 받을 수 있습니다.

## 다운로드 및 실행

- Windows: `{n['windows']}` 전체 압축을 풀고 폴더 안의 `{n['executables']['windows']}`를 실행하세요. 코드 서명이 없어 "Windows의 PC 보호" 창이 뜨면 `추가 정보`를 누른 뒤 `실행`을 누르세요.
- Linux: `{n['linux']}` 전체 압축을 풀고 폴더 안의 `{n['executables']['linux']}`를 실행하세요.
- Ubuntu·Debian: `{n['deb']}`를 받아 `sudo apt install ./{n['deb']}`로 설치하면 앱 목록에 등록됩니다.
- macOS(베타): Apple 실리콘은 `{name['id']}-{version}-macos-arm64.zip`, 인텔 맥은 `{name['id']}-{version}-macos-x64.zip`의 압축을 풀고 `{name['id']}.app`을 우클릭해 `열기`로 실행하세요. Apple 서명·공증이 없어 처음 열 때 경고가 뜹니다. "손상되었다"고 나오면 터미널에서 `xattr -cr <앱 경로>`를 한 번 실행하세요. 이 파일은 릴리스가 만들어진 몇 분 뒤에 붙고, 무결성은 `SHA256SUMS-macos.txt`로 확인합니다.
- 실행 파일과 나머지 폴더를 함께 유지하세요.

## 받은 파일 확인

`SHA256SUMS.txt`(macOS는 `SHA256SUMS-macos.txt`)를 받은 파일과 같은 폴더에 두고 실행합니다.

- Windows (PowerShell): `Get-FileHash .\\{n['windows']} -Algorithm SHA256` — 나온 `Hash`를 `SHA256SUMS.txt`의 같은 이름 줄과 비교합니다(대소문자 무관).
- macOS: `shasum -a 256 -c SHA256SUMS-macos.txt --ignore-missing` — 받은 파일마다 `OK`가 나오면 같습니다.
- Linux: `sha256sum -c SHA256SUMS.txt --ignore-missing` — 받은 파일마다 `OK`가 나오면 같습니다.

""" + name_change(name, root) + fold_changes(CHANGES))


def fold_changes(text):
    """Each "## <version>에서 달라진 것" section as a section folded on the release page (<details>): the newest open,
    the earlier ones closed, each opened by its heading. Other sections stay as they are."""
    out, open_section, first = [], False, True
    for line in text.split('\n'):
        heading = re.match(r'^## (.+에서 달라진 것)\s*$', line)
        if line.startswith('## ') and open_section:
            out += ['', '</details>', '']; open_section = False
        if heading:
            out += [f'<details{" open" if first else ""}>', f'<summary><h2>{heading.group(1)}</h2></summary>', '']
            open_section, first = True, False
            continue
        out.append(line)
    if open_section:
        out += ['', '</details>']
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(out))


def main(root=ROOT):
    release = root / 'release'
    name = app_name(root)
    version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
    n = names(name, version)
    if '--dry-run' in sys.argv:
        try:
            commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True, stderr=subprocess.DEVNULL).strip()
        except (OSError, subprocess.CalledProcessError):
            commit = 'HEAD'
        pkg = package_json(root)
        print(json.dumps({**n, 'notes': release_notes(name, version, commit, root), 'control': deb_control(name, version, pkg), 'desktop': desktop_entry(name, pkg)}, ensure_ascii=False))
        return
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
    for target in n['targets']:
        # Licence terms travel with the app: the app's own (AGPL-3.0, under its own name: the folder's
        # LICENSE is Electron's and must stay) and the third-party notices.
        for source, packaged in [('LICENSE', n['licence']), ('THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.md'), ('COMMERCIAL.md', 'COMMERCIAL.md')]:
            if (root / source).exists():
                shutil.copyfile(root / source, release / target / packaged)
        (release / target / 'BUILD-INFO.json').write_text(json.dumps({
            'version': version, 'commit': commit, 'target': target,
            'license': 'AGPL-3.0-only', 'source': 'the repository this release belongs to, at the commit above',
            'translation': 'translation through a ChatGPT account, API keys (OpenAI, Claude, Gemini) or a local LLM',
            # What was checked for this build, as the release step says (APP_RELEASE_VERIFICATION), not a fixed claim.
            'verification': os.environ.get('APP_RELEASE_VERIFICATION', 'not recorded for this build'),
        }, indent=2) + '\n')

    windows, linux = release / n['windows'], release / n['linux']
    windows_target, linux_target = n['targets']
    with zipfile.ZipFile(windows, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for file in sorted((release / windows_target).rglob('*')):
            if file.is_file():
                archive.write(file, file.relative_to(release))
    with tarfile.open(linux, 'w:gz', compresslevel=6) as archive:
        archive.add(release / linux_target, arcname=linux_target)

    deb = build_deb(root, release, name, version, n)
    checksums = []
    for file in [windows, linux, *([deb] if deb else [])]:
        with file.open('rb') as stream:
            checksums.append(f'{hashlib.file_digest(stream, "sha256").hexdigest()}  {file.name}')
    (release / 'SHA256SUMS.txt').write_text('\n'.join(checksums) + '\n')
    (release / 'RELEASE-NOTES.md').write_text(release_notes(name, version, commit, root), encoding='utf-8')
    print(f'Archived {windows.name}, {linux.name}{", " + deb.name if deb else ""}, and SHA256SUMS.txt')


if __name__ == '__main__':
    main()
