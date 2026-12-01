# Jiwoo Kim — personal homepage

김지우의 개인 홈페이지예요. 주소는 https://diudiuus.com/ 이고(예전 주소 diudiuus.github.io로 들어와도 이리로 넘어와요), 영어가 기본이며 한국어(`/ko/`)도 있어요. Astro로 만들었고, `main` 브랜치에 push하면 GitHub Pages에 자동으로 배포돼요.

나중에 도메인(예: `jiwookim.dev`)을 사면 다음 순서로 연결해요.

1. `astro.config.mjs`의 `site`를 새 주소로 바꿔요.
2. `public/CNAME` 파일에 도메인 한 줄을 넣어요.
3. GitHub의 Settings → Pages에서 Custom domain을 입력해요.
4. 도메인 구매처에서 DNS를 설정해요.
5. `tests/dist/site.test.ts`의 주소 검사도 새 주소로 바꿔요.

## 내용 고치기

내용은 모두 `src/content/` 안의 YAML 파일에 있어요. 코드는 건드리지 않아도 돼요.

| 하고 싶은 일 | 방법 |
|---|---|
| 이름·소개·기술·링크 바꾸기 | `src/content/profile.yaml` 수정. GitHub·LinkedIn·Scholar 주소를 넣으면 버튼이 생겨요 |
| 프로젝트 추가 | `src/content/projects/`에서 파일 하나를 복사해 새 이름으로 저장하고 내용 수정 |
| 논문·발표 추가 | `src/content/research/`에서 같은 방법 |
| 경력·학력 추가 | `src/content/experience/`에서 같은 방법 |
| Life & Values(지향·취미·취향) | `src/content/beyond/`에 파일을 넣거나 고쳐요. 파일이 하나도 없으면 탭이 숨겨져요 |

파일 하나에 영어(`en:`)와 한국어(`ko:`)가 함께 들어가요. `ko:`를 비워두면 한국어 페이지에는 영어가 대신 보여요.

```yaml
# src/content/projects/my-new-project.yaml
order: 6               # 목록 순서 (작을수록 위)
org: Yonsei University
start: "2025-03"       # 따옴표 안에 "YYYY-MM"
end: "2025-12"         # 진행 중이면 이 줄을 지우세요
tags: [Graph, Anomaly detection]
links:
  - { label: Code, url: "https://github.com/..." }
en:
  title: ...
  summary: ...
  problem: ...
  approach: ...
  result: ...          # 선택. 수치가 있으면 좋아요
ko:
  title: ...
```

Life & Values(`src/content/beyond/`) 항목의 `kind`는 세 가지예요. `value`(지향)는 핵심어와 한 줄 설명으로(넓은 화면에서 네 개가 가로로 나란히), `hobby`(취미)는 한 줄씩 목록으로, `taste`(취향)는 "항목 | 내용" 한 줄씩 보여요. 취미나 취향 중 하나를 비우면 나머지가 전체 폭을 써요.

## 방문자 통계 켜기 (GoatCounter)

1. https://www.goatcounter.com 에서 무료로 가입하고, 사이트 코드(예: `jiwookim` → `jiwookim.goatcounter.com`)를 정해요.
2. `src/content/profile.yaml`의 `analytics.goatcounter`에 그 코드를 넣고 올리면 모든 페이지에서 집계가 시작돼요. 비워두면 꺼져요.
3. 통계는 `https://<코드>.goatcounter.com` 대시보드에서 봐요. 쿠키를 쓰지 않아 동의 배너가 필요 없어요.

## 사진·CV 바꾸기

- **사진:** 새 사진을 긴 변 800px 이하로 줄여 `public/images/profile.jpg`로 저장한 뒤, 위치 정보 같은 메타데이터를 지워요. 사진이 회전 정보에 의존하면(휴대폰 세로 사진에 흔함) 스크립트가 멈추고 안내해요. 그럴 땐 미리보기 앱에서 회전해 다시 저장한 뒤 실행하세요.

  ```bash
  sips -Z 800 새사진.jpg --out public/images/profile.jpg
  ```

  ```bash
  node scripts/strip-exif.mjs public/images/profile.jpg public/images/profile.jpg
  ```

- **CV:** `public/cv/Jiwoo_Kim_CV.pdf`를 바꿔 넣어요. **전화번호가 없는 버전**이어야 해요. 자동 검사가 전화번호를 찾으면 테스트가 실패하고, GitHub도 배포를 멈춰요.

`ko:`나 선택 항목(`result:` 등)은 비워둬도 돼요. 비어 있으면 영어가 대신 보이거나 그 줄이 생략돼요.

## 연락 폼 (Formspree)

Contact 탭(`/contact/`, `/ko/contact/`)의 폼은 [Formspree](https://formspree.io)로 메시지를 보내요.

- 메시지는 **Formspree 계정의 이메일**로 오고, Formspree 대시보드에도 30일 동안 남아요. 메일 제목은 항상 `New message from diudiuus.com`이라서 받은편지함에서 찾기 쉬워요. 받은 메일에서 바로 답장하면 보낸 사람에게 가요.
- 무료 플랜은 한 달 50건이에요. 한도의 50%·75%·90%에 닿으면 Formspree가 알림 메일을 보내요.
- 보이지 않는 함정 칸(`_gotcha`)이 자동 스팸을 걸러요.
- 다른 폼으로 바꾸려면 `src/lib/contact.ts`의 `FORMSPREE_ENDPOINT`만 고치면 돼요.

## 이야기 그래프 고치기

About의 "How it connects" 그래프는 `src/content/graph.yaml` 한 파일에서 나와요.

- 층은 세 개예요: 가운데 나(`me`) → 영역 → 일·논문. 가운데 점(`me`)은 적지 않아요.
- `nodes`는 점이에요. `type`은 `theme`(넓은 연구 영역, 안쪽 고리)이나 `work`(일·논문, 바깥 고리)예요. `label`은 두 언어 모두 영어로 쓰고, `sub`(작은 회색 글씨)와 `desc`(설명 한 문장)는 `en`/`ko`로 써요.
- `work`에는 `area`(속한 영역의 `id`)를 꼭 적어요. 일은 그 영역 바로 바깥에 놓이고, 같은 영역의 일은 옅은 띠로 묶여요.
- 점은 파일에 적힌 순서대로 왼쪽에서 시계 방향으로 놓여요. 영역을 적고 그 아래에 그 영역의 일을 적으면 돼요. 자리를 바꾸고 싶으면 순서를 바꾸세요.
- `link`를 달면 설명 칸에 "프로젝트 보기 →" 또는 "논문 보기 →"가 생겨요(`projects`나 `research`의 파일 이름).
- `links`는 선이고, `why`에 왜 이어지는지를 짧게 써요. 설명할 게 없는 선은 넣지 않아요. 선의 종류(나 → 영역, 영역 → 자기 일, 같은 영역 안, 영역을 넘나드는 점선)는 그림에서 알아서 정해져요. `stories`는 아래 이야기 버튼이에요.
- 다음 경우에는 **빌드가 실패**하고 무엇이 틀렸는지 알려 줘요.
  - 없는 점을 이을 때
  - 없는 프로젝트·논문을 가리킬 때
  - 일에 `area`가 없거나, 그 영역과 잇는 선이 없을 때
  - 이야기의 이웃한 두 점 사이에 선이 없을 때
- 이름표가 서로 겹치면 `npm test`가 실패해요. 그럴 땐 점의 순서를 바꾸거나 이름을 줄여 보세요.

## 로컬에서 보기 · 검사하기

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run test:dist
```

- `npm run dev`: http://localhost:4321 에서 미리 보기
- `npm test`: 내용 파일 형식, 날짜, 언어 처리 검사
- `npm run test:dist`: 사이트를 빌드한 뒤, 모든 페이지가 만들어졌는지, 전화번호·이메일 노출이나 예시 문구가 없는지 검사
